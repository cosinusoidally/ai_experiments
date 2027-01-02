(function (root) {
    var op = root.GuestVMBytecode;
    var NativeInterpreter = root.GuestVMNativeInterpreter;
    if (typeof module !== "undefined" && module.exports) {
        op = require("./bytecode.js");
        NativeInterpreter = require("./aot/native_interpreter.js");
    }
    var NativeExit = NativeInterpreter.Exit;

    function makeFrame(program, runtime, context, receiver, args, closure, callable,
                       returnRegister, caller, environmentOverride, nativeReturn) {
        args = args || [];
        receiver = runtime.normalizeCallReceiver(
            context, receiver, !!program.strict);
        var registers = [];
        runtime.initializeFrameRegisters(program, registers, receiver, args, callable);
        var environment = environmentOverride !== undefined ?
            environmentOverride : runtime.makeCallEnvironment(
                program, receiver, args, closure, callable);
        var frame = {program: program, code: program.code, constants: program.constants,
                registers: registers, pc: 0,
                context: context,
                environment: environment,
                returnRegister: returnRegister};
        frame.heapAddress = runtime.heapRecords.allocateFrame(
            runtime.programAddress(program), environment ? environment.heapAddress : 0,
            caller ? caller.heapAddress : 0, returnRegister,
            program.registerCount || 0, context ? context.heapAddress : 0,
            callable ? callable.heapAddress : 0,
            callable && !program.strict ? args.length : 0);
        /* Publishing must precede register spilling: converting a register
         * value can allocate (notably when interning a string) and therefore
         * collect. The new frame is otherwise only a host local at that point
         * and is not yet reachable from Execution.frames. */
        if (context) {
            runtime.heapRecords.setContextActiveFrame(context.heapAddress,
                                                      frame.heapAddress);
        }
        if (callable && !program.strict) {
            var incomingIndex = 0;
            while (incomingIndex < args.length) {
                runtime.writeHeapValue(runtime.heapRecords.frameIncomingArgumentCell(
                    frame.heapAddress, incomingIndex), args[incomingIndex]);
                incomingIndex++;
            }
        }
        if (runtime.nativeInterpreter) {
            runtime.heapRecords.setFramePC(frame.heapAddress, 0);
            var initializedRegister = 0;
            while (initializedRegister < frame.registers.length) {
                if (frame.registers[initializedRegister] !== undefined) {
                    runtime.spillFrameRegister(frame, initializedRegister);
                }
                initializedRegister++;
            }
        } else runtime.spillFrame(frame);
        /* Portable compilation/call preparation need not imply a portable
         * return. Native execution already knows how to copy the result,
         * restore contexts and retire a normal callee. Publish that ownership
         * only after initialization; root entries and constructors keep their
         * existing embedding/receiver continuations. */
        if (runtime.nativeInterpreter && nativeReturn && caller) {
            runtime.heapRecords.setFrameReturnMode(frame.heapAddress,
                runtime.heapRecords.constructor.FrameReturnModes.CALL);
        }
        frame.nativeHeapCurrent = true;
        return frame;
    }

    function Execution(program, runtime, context) {
        this.runtime = runtime;
        this.context = context;
        this.frames = [makeFrame(program, runtime, context,
                                 undefined, [], null, null, -1)];
        this.pendingHostCall = null;
        this.status = "ready";
        this.value = undefined;
        this.exception = undefined;
        this.injectedHostException = undefined;
        this.hasInjectedHostException = false;
        this.totalInstructions = 0;
        this.compiledEntry = null;
        /* Budget suspension owns a heap continuation, not a materialized
         * program/environment view. Mirrors are rebuilt at semantic edges. */
        this.nativeContinuationFrame = 0;
        this.nativeRunning = false;
        this.allocationRetryFrame = 0;
        this.allocationRetryPC = -1;
        runtime.heapRecords.setContextActiveFrame(context.heapAddress,
                                                  this.frames[0].heapAddress);
    }

    Execution.fromFunction = function (callable, runtime, context, receiver, args) {
        if (!callable || callable.guestType !== "bytecodeFunction") {
            throw new TypeError("entry value is not a guest bytecode function" +
                " (type " + (callable && callable.guestType || typeof callable) +
                ", address " + (callable && callable.heapAddress || 0) + ")");
        }
        runtime.assertOwned(callable);
        var homeContext = runtime.functionHomeContext(callable, context);
        if (!context || context.destroyed) context = homeContext;
        var execution = new Execution(callable.program, runtime, context);
        while (execution.frames.length) {
            execution.releaseFrame(execution.frames.pop());
        }
        execution.frames = [makeFrame(callable.program, runtime,
            homeContext, receiver, args || [], runtime.functionClosure(callable),
            callable, -1)];
        runtime.heapRecords.setContextActiveFrame(
            homeContext.heapAddress,
            execution.frames[0].heapAddress);
        if (runtime.threadedCompiler) {
            var compiled = runtime.threadedCompiler.compile(callable.program);
            if (compiled) {
                execution.compiledEntry = {fn: compiled, callable: callable,
                    context: homeContext, receiver: receiver,
                    args: args || []};
            }
        }
        return execution;
    };

    Execution.prototype.result = function (status, used) {
        if (!this.nativeFrameRoot()) {
            this.spillFrames();
            this.runtime.heapRecords.setContextActiveFrame(this.context.heapAddress, 0);
            /* Portable/semantic frames publish their youngest owner in each
             * context. Native budget continuations already publish these
             * roots and must not overwrite them with stale mirror contexts. */
            var frameIndex = 0;
            while (frameIndex < this.frames.length) {
                var publishedFrame = this.frames[frameIndex++];
                if (publishedFrame.context) {
                    this.runtime.heapRecords.setContextActiveFrame(
                        publishedFrame.context.heapAddress,
                        publishedFrame.heapAddress);
                }
            }
        }
        var result = {status: status, instructions: used,
                      totalInstructions: this.totalInstructions};
        if (status === "completed") result.value = this.value;
        else if (status === "threw") result.exception = this.exception;
        else if (status === "hostCall") {
            result.call = {name: this.pendingHostCall.callable.name,
                           receiver: this.pendingHostCall.receiver,
                           arguments: this.pendingHostCall.args};
        }
        return result;
    };

    Execution.prototype.spillFrames = function () {
        if (this.nativeFrameRoot()) return;
        var index = 0;
        while (index < this.frames.length) {
            var frame = this.frames[index++];
            if (!this.runtime.nativeInterpreter || !frame.nativeHeapCurrent) {
                this.runtime.spillFrame(frame);
                frame.nativeHeapCurrent = true;
            }
        }
    };

    Execution.prototype.reloadNativeOperand = function (frame, register) {
        if (register >= 0) {
            var registerCount = this.runtime.heapRecords.frameRegisterCount(
                frame.heapAddress);
            if (register >= registerCount) {
                throw new Error("native frame/program mismatch: frame=" +
                    frame.heapAddress + " program=" +
                    this.runtime.heapRecords.frameProgram(frame.heapAddress) +
                    " register=" + register + " registerCount=" +
                    registerCount + " pc=" + frame.pc);
            }
            this.runtime.reloadFrameRegister(frame, register);
        }
    };

    Execution.prototype.reloadNativeOperands = function (frame, pc, opcode) {
        var code = frame.code;
        var constants = frame.constants;
        if (opcode === op.SET_GLOBAL || opcode === op.SET_NAME) {
            this.reloadNativeOperand(frame, code[pc + 2]);
        } else if (opcode === op.ENTER_WITH) {
            this.reloadNativeOperand(frame, code[pc + 1]);
        } else if (opcode === op.MOVE) {
            this.reloadNativeOperand(frame, code[pc + 2]);
        } else if (opcode === op.GET_PROPERTY || opcode === op.PREPARE_PROPERTY_KEY ||
                   opcode === op.HAS_ENUMERATION_KEY) {
            this.reloadNativeOperand(frame, code[pc + 2]);
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if (opcode === op.CHECK_PROPERTY_BASE) {
            this.reloadNativeOperand(frame, code[pc + 1]);
        } else if (opcode === op.SET_PROPERTY) {
            this.reloadNativeOperand(frame, code[pc + 1]);
            this.reloadNativeOperand(frame, code[pc + 2]);
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if ((opcode >= op.ADD && opcode <= op.GREATER_EQUAL) ||
                   opcode === op.ADD_INT32 || opcode === op.SUBTRACT_INT32 ||
                   (opcode >= op.BIT_AND &&
                    opcode <= op.SHIFT_UNSIGNED_RIGHT) || opcode === op.IN ||
                   opcode === op.INSTANCEOF) {
            this.reloadNativeOperand(frame, code[pc + 2]);
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if (opcode === op.NOT || opcode === op.NEGATE ||
                   opcode === op.TO_INT32 ||
                   opcode === op.POSITIVE || opcode === op.BIT_NOT ||
                   opcode === op.TYPEOF || opcode === op.GET_KEYS) {
            this.reloadNativeOperand(frame, code[pc + 2]);
        } else if (opcode === op.JUMP_IF_FALSE || opcode === op.THROW) {
            this.reloadNativeOperand(frame, code[pc + 1]);
        } else if (opcode === op.CALL || opcode === op.CALL_EVAL) {
            this.reloadNativeOperand(frame, code[pc + 2]);
            this.reloadNativeOperand(frame, code[pc + 3]);
            var callRegisters = constants[code[pc + 4]];
            var callIndex = 0;
            while (callIndex < callRegisters.length) {
                this.reloadNativeOperand(frame, callRegisters[callIndex++]);
            }
        } else if (opcode === op.CONSTRUCT) {
            this.reloadNativeOperand(frame, code[pc + 2]);
            var constructRegisters = constants[code[pc + 3]];
            var constructIndex = 0;
            while (constructIndex < constructRegisters.length) {
                this.reloadNativeOperand(
                    frame, constructRegisters[constructIndex++]);
            }
        } else if (opcode === op.DELETE_PROPERTY) {
            this.reloadNativeOperand(frame, code[pc + 2]);
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if (opcode === op.SET_LOCAL) {
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if (opcode === op.GET_PROPERTY_CONST ||
                   opcode === op.DELETE_PROPERTY_CONST) {
            this.reloadNativeOperand(frame, code[pc + 2]);
        } else if (opcode === op.SET_PROPERTY_CONST) {
            this.reloadNativeOperand(frame, code[pc + 1]);
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if (opcode === op.DEFINE_DATA_PROPERTY || opcode === op.DEFINE_GETTER ||
                   opcode === op.DEFINE_SETTER) {
            this.reloadNativeOperand(frame, code[pc + 1]);
            this.reloadNativeOperand(frame, code[pc + 2]);
            this.reloadNativeOperand(frame, code[pc + 3]);
        } else if (opcode === op.RETURN) {
            this.reloadNativeOperand(frame, code[pc + 1]);
        }
    };

    Execution.prototype.fallbackHasDestination = function (opcode) {
        return op.DESTINATION_OPERANDS[opcode] === 1;
    };

    Execution.prototype.synchronizeFallbackStep = function (frame, pc, opcode) {
        var index = 0;
        var live = false;
        while (index < this.frames.length) {
            if (this.frames[index++] === frame) live = true;
        }
        if (!live) return;
        this.runtime.spillFramePC(frame);
        /* A guest CALL or CONSTRUCT only schedules its callee at this point.
         * Its destination is not defined until that callee returns.  In that
         * case another frame is now on top, and publishing the caller's host
         * register would copy a stale value over the authoritative heap slot.
         * Stale handles are expected after native execution and may already
         * name records reclaimed by GC.  Synchronous semantic operations keep
         * this frame on top and still publish their completed destination.
         * An embedder call also suspends before producing its result, but
         * keeps the caller on top. Do not publish that stale destination
         * while the host request is pending either. completeHostCall owns it. */
        var pendingResult = this.pendingHostCall &&
            this.pendingHostCall.frame === frame &&
            this.pendingHostCall.destination === frame.code[pc + 1];
        if (this.fallbackHasDestination(opcode) &&
            this.frames[this.frames.length - 1] === frame && !pendingResult) {
            this.runtime.spillFrameRegister(frame, frame.code[pc + 1]);
        }
        frame.nativeHeapCurrent = true;
    };

    Execution.prototype.finish = function (status, value, used) {
        this.status = status;
        if (status === "completed") this.value = value;
        else this.exception = value;
        if (this.context.execution === this) this.context.execution = null;
        return this.result(status, used);
    };

    Execution.prototype.handleException = function (error) {
        this.materializeNativeFrames();
        while (this.frames.length) {
            var frame = this.frames[this.frames.length - 1];
            var handler = this.runtime.heapRecords.popFrameHandler(
                frame.heapAddress);
            if (handler) {
                var bindingSlot =
                    this.runtime.heapRecords.handlerBindingSlot(handler) | 0;
                var target = this.runtime.heapRecords.handlerTarget(handler);
                var handlerEnvironment =
                    this.runtime.heapRecords.handlerEnvironment(handler);
                var lexicalBinding = this.runtime.linearHeap.flags(handler) &
                    this.runtime.heapRecords.constructor.HandlerFlags.LEXICAL_BINDING;
                this.runtime.linearHeap.freeRecord(handler,
                                                   "exception handler");
                frame.environment = handlerEnvironment ?
                    this.runtime.adoptEnvironment(
                        handlerEnvironment,
                        frame.program.bindingSlots || {}).handle : null;
                this.runtime.heapRecords.setFrameEnvironment(
                    frame.heapAddress, handlerEnvironment);
                var caughtValue = this.runtime.importCaughtException(error);
                if (lexicalBinding) {
                    frame.environment = this.runtime.makeCatchEnvironment(
                        handlerEnvironment, frame.constants[bindingSlot], caughtValue);
                    this.runtime.heapRecords.setFrameEnvironment(
                        frame.heapAddress, frame.environment.heapAddress);
                } else if (bindingSlot >= 0) {
                    this.runtime.setBinding(frame.context, frame.environment,
                        frame.program.bindings[bindingSlot], caughtValue);
                } else {
                    this.runtime.setBinding(frame.context, frame.environment,
                        frame.constants[-bindingSlot - 1], caughtValue);
                }
                frame.pc = target;
                /* Handler search runs in the semantic reference path, but the
                 * selected continuation belongs to the authoritative heap
                 * frame. Publish it before re-entering the native engine;
                 * otherwise that engine sees the stale post-call PC and can
                 * execute the try block's POP_CATCH for a second time. */
                if (this.runtime.nativeInterpreter) {
                    this.runtime.spillFramePC(frame);
                    frame.nativeHeapCurrent = true;
                }
                return true;
            }
            this.frames.pop();
            this.releaseFrame(frame);
        }
        return false;
    };

    Execution.prototype.releaseFrame = function (frame) {
        var handler;
        while ((handler = this.runtime.heapRecords.popFrameHandler(
                    frame.heapAddress))) {
            this.runtime.linearHeap.freeRecord(handler,
                                               "frame-handler cleanup");
        }
        /* A frame can belong to a different context from the execution's
         * entry frame (for example, a function exported by a loaded script).
         * Clear that context's published root before reclaiming the frame.
         * Completion also publishes the entry context, but doing this at the
         * lifetime boundary prevents nested and cross-context calls from ever
         * leaving a dangling heap edge between those two operations. */
        var frameContext = this.runtime.heapRecords.frameContext(
            frame.heapAddress);
        if (frameContext &&
            this.runtime.heapRecords.contextActiveFrame(frameContext) ===
                frame.heapAddress) {
            var caller = this.runtime.heapRecords.frameCaller(
                frame.heapAddress);
            if (caller && this.runtime.heapRecords.frameContext(caller) !==
                          frameContext) {
                caller = 0;
            }
            this.runtime.heapRecords.setContextActiveFrame(frameContext,
                                                            caller);
        }
        if (this.runtime.nativeInterpreter) {
            this.runtime.nativeInterpreter.releaseFrameRoot(frame.heapAddress);
        }
        this.runtime.linearHeap.freeRecord(frame.heapAddress,
                                           "execution frame");
    };

    Execution.prototype.nativeFrameRoot = function () {
        if (this.nativeRunning) return this.runtime.heapRecords.engineCurrentFrame(
            this.runtime.nativeInterpreter.stateAddress);
        return this.nativeContinuationFrame;
    };

    Execution.prototype.materializeNativeFrames = function () {
        var address = this.nativeFrameRoot();
        if (!address) return this.frames[this.frames.length - 1];
        var frame = this.synchronizeNativeFrames(address);
        this.nativeContinuationFrame = 0;
        return frame;
    };

    /* A native collection can reclaim an old mirror's program while its
     * frame address is reused. Compare canonical metadata identity without
     * validating/dereferencing the old program's former heap record. */
    Execution.prototype.frameMirrorMatches = function (frame, address) {
        if (frame.heapAddress !== address) return false;
        var program = this.runtime.heapRecords.frameProgram(address);
        return frame.program.heapAddress === program &&
            this.runtime.programMetadata["$" + program] === frame.program;
    };

    Execution.prototype.synchronizeNativeFrames = function (currentFrameAddress) {
        /* Native execution commonly yields from the same logical call chain as
         * the preceding fallback.  Rebuilding maps and arrays for that chain
         * dominates short semantic exits.  First verify every authoritative
         * caller link; only then reuse the existing frame objects and refresh
         * the fields which native execution may have changed. */
        var matchingAddress = currentFrameAddress;
        var matchingIndex = this.frames.length - 1;
        while (matchingIndex >= 0 && matchingAddress &&
               this.frameMirrorMatches(this.frames[matchingIndex], matchingAddress)) {
            matchingAddress = this.runtime.heapRecords.frameCaller(
                matchingAddress);
            matchingIndex--;
        }
        if (matchingIndex < 0 && matchingAddress === 0 && this.frames.length) {
            var refreshIndex = 0;
            while (refreshIndex < this.frames.length) {
                this.refreshNativeFrame(this.frames[refreshIndex++]);
            }
            return this.frames[this.frames.length - 1];
        }
        var existing = {};
        var index = 0;
        while (index < this.frames.length) {
            existing["$" + this.frames[index].heapAddress] = this.frames[index];
            index++;
        }
        var addresses = [];
        var address = currentFrameAddress;
        while (address) {
            addresses.push(address);
            address = this.runtime.heapRecords.frameCaller(address);
        }
        var synchronizedFrames = [];
        index = addresses.length - 1;
        while (index >= 0) {
            address = addresses[index--];
            var frame = existing["$" + address];
            var authoritativeProgram =
                this.runtime.heapRecords.frameProgram(address);
            if (frame && !this.frameMirrorMatches(frame, address)) {
                frame = null;
            }
            if (!frame) {
                var programAddress = authoritativeProgram;
                var program = this.runtime.adoptHeapProgram(programAddress);
                var contextAddress = this.runtime.heapRecords.frameContext(address);
                var context = this.runtime.contextForHeapAddress(contextAddress);
                var environmentAddress =
                    this.runtime.heapRecords.frameEnvironment(address);
                var environmentMetadata = environmentAddress ?
                    this.runtime.environmentMetadata["$" + environmentAddress] : null;
                if (environmentAddress && !environmentMetadata) {
                    environmentMetadata = this.runtime.adoptEnvironment(
                        environmentAddress, program.bindingSlots || {});
                }
                frame = {program: program, code: program.code,
                         constants: program.constants, registers: [],
                         pc: this.runtime.heapRecords.framePC(address),
                         context: context || this.context,
                         environment: environmentMetadata ?
                                      environmentMetadata.handle : null,
                         returnRegister:
                            this.runtime.heapRecords.frameReturnSlot(address),
                         heapAddress: address, nativeHeapCurrent: true};
            }
            /* Native return caches frame records and a later call may reuse
             * the same address for the same program with a new lexical
             * environment.  Address plus program is therefore not a call
             * incarnation identity.  Refresh all per-invocation fields from
             * the authoritative guest frame whenever native execution yields. */
            this.refreshNativeFrame(frame);
            synchronizedFrames.push(frame);
        }
        this.frames = synchronizedFrames;
        return synchronizedFrames[synchronizedFrames.length - 1];
    };

    Execution.prototype.refreshNativeFrame = function (frame) {
        var address = frame.heapAddress;
        var contextAddress = this.runtime.heapRecords.frameContext(address);
        if (!frame.context || frame.context.heapAddress !== contextAddress) {
            frame.context = this.runtime.contextForHeapAddress(contextAddress);
        }
        var environmentAddress =
            this.runtime.heapRecords.frameEnvironment(address);
        var environmentMetadata = environmentAddress ?
            this.runtime.environmentMetadata["$" + environmentAddress] : null;
        if (environmentAddress && !environmentMetadata) {
            environmentMetadata = this.runtime.adoptEnvironment(
                environmentAddress, frame.program.bindingSlots || {});
        }
        frame.environment = environmentMetadata ?
                            environmentMetadata.handle : null;
        frame.pc = this.runtime.heapRecords.framePC(address);
        frame.returnRegister =
            this.runtime.heapRecords.frameReturnSlot(address);
        frame.nativeHeapCurrent = true;
    };

    Execution.prototype.resume = function (budget) {
        if (this.status === "completed" || this.status === "threw" ||
            this.status === "aborted") throw new Error("execution is no longer resumable");
        if (this.pendingHostCall) {
            throw new Error("pending host call must be completed before resume");
        }
        if (budget === undefined) budget = Infinity;
        budget = Number(budget);
        if (budget < 0 || budget !== budget ||
            (budget !== Infinity && budget !== Math.floor(budget))) {
            throw new RangeError("instruction budget must be a non-negative integer or Infinity");
        }

        this.status = "running";
        var used = 0;
        if (this.runtime.nativeInterpreter) this.compiledEntry = null;
        if (this.compiledEntry && budget === Infinity) {
            var entry = this.compiledEntry;
            this.compiledEntry = null;
            while (this.frames.length) {
                this.releaseFrame(this.frames.pop());
            }
            this.runtime.heapRecords.setContextActiveFrame(
                this.context.heapAddress, 0);
            try {
                var compiledValue;
                if (this.runtime.profileOpcodeCounts) {
                    var compiledStarted = new Date().getTime();
                    try {
                        compiledValue = entry.fn(this.runtime, entry.context,
                            entry.receiver, entry.args,
                            this.runtime.functionClosure(entry.callable),
                            entry.callable);
                    } finally {
                        this.runtime.threadedCompiler.recordProfile(
                            entry.callable.name || "<anonymous>",
                            new Date().getTime() - compiledStarted);
                    }
                } else {
                    compiledValue = entry.fn(this.runtime, entry.context,
                        entry.receiver, entry.args,
                        this.runtime.functionClosure(entry.callable), entry.callable);
                }
                this.runtime.gcSafePoint();
                return this.finish("completed", compiledValue, 0);
            } catch (compiledError) {
                return this.finish("threw", this.runtime.locateError(
                    compiledError, entry.callable.program), 0);
            }
        }
        if (this.compiledEntry) this.compiledEntry = null;
        if (this.hasInjectedHostException) {
            var injected = this.injectedHostException;
            this.injectedHostException = undefined;
            this.hasInjectedHostException = false;
            if (!this.handleException(injected)) {
                return this.finish("threw", injected, 0);
            }
        }
        try {
            while (this.frames.length) {
                if (budget === 0) {
                    this.status = "budget";
                    return this.result("budget", used);
                }
                if (this.runtime.nativeInterpreter) {
                    var nativeFrame = this.frames[this.frames.length - 1];
                    if (!this.nativeContinuationFrame && !nativeFrame.nativeHeapCurrent) {
                        this.runtime.spillFrame(nativeFrame);
                        nativeFrame.nativeHeapCurrent = true;
                    }
                    var nativeBudget = budget === Infinity ? 2147483647 : budget;
                    var nativeAddress = this.nativeContinuationFrame || nativeFrame.heapAddress;
                    this.nativeRunning = true;
                    var nativeReason;
                    try {
                        nativeReason = this.runtime.nativeInterpreter.runFrame(nativeAddress, nativeBudget);
                    } finally {
                        this.nativeContinuationFrame = this.runtime.heapRecords.engineCurrentFrame(
                            this.runtime.nativeInterpreter.stateAddress);
                        this.nativeRunning = false;
                    }
                    var nativeInstructions = this.runtime.heapRecords.engineInstructionCount(
                        this.runtime.nativeInterpreter.stateAddress);
                    used += nativeInstructions;
                    this.totalInstructions += nativeInstructions;
                    if (budget !== Infinity) budget -= nativeInstructions;
                    if (nativeReason === NativeExit.BUDGET) {
                        this.status = "budget";
                        return this.result("budget", used);
                    }
                    var nativeResult = this.runtime.nativeInterpreter.describeRunResult(nativeReason);
                    var synchronizationStarted =
                        this.runtime.profileOpcodeCounts ?
                        new Date().getTime() : 0;
                    nativeFrame = this.materializeNativeFrames();
                    if (synchronizationStarted) {
                        this.runtime.nativeInterpreter.synchronizationCount++;
                        this.runtime.nativeInterpreter.synchronizationElapsedMs +=
                            new Date().getTime() - synchronizationStarted;
                    }
                    nativeFrame.pc = nativeResult.pc;
                    if (nativeResult.reason === NativeExit.RETURN) {
                        var nativeReturnValue = this.runtime.readHeapValue(
                            nativeResult.resultCell);
                        var nativeReturnedFrame = this.frames.pop();
                        if (nativeReturnedFrame.constructReceiver &&
                            (!nativeReturnValue || !nativeReturnValue.guestType)) {
                            nativeReturnValue = nativeReturnedFrame.constructReceiver;
                        }
                        this.releaseFrame(nativeReturnedFrame);
                        if (!this.frames.length) {
                            return this.finish("completed", nativeReturnValue, used);
                        }
                        var nativeCaller = this.frames[this.frames.length - 1];
                        nativeCaller.registers[nativeReturnedFrame.returnRegister] =
                            nativeReturnValue;
                        this.runtime.spillFrameRegister(nativeCaller,
                            nativeReturnedFrame.returnRegister);
                        nativeCaller.nativeHeapCurrent = true;
                        continue;
                    }
                    if (nativeResult.reason === NativeExit.ALLOCATION) {
                        if (this.allocationRetryFrame !== nativeFrame.heapAddress ||
                            this.allocationRetryPC !== nativeResult.pc) {
                            this.allocationRetryFrame = nativeFrame.heapAddress;
                            this.allocationRetryPC = nativeResult.pc;
                            this.runtime.gcPending = true;
                            this.runtime.gcSafePoint();
                            nativeFrame.nativeHeapCurrent = true;
                            continue;
                        }
                        if (this.runtime.nativeInterpreter.recoverAllocationHeadroom()) {
                            nativeFrame.nativeHeapCurrent = true;
                            continue;
                        }
                        /* Collection and request-sized headroom could not
                         * make this operation native.
                         * Clear the retry guard and let the semantic path
                         * either allocate from the rebuilt free list or report
                         * a genuine out-of-memory error. */
                        this.allocationRetryFrame = 0;
                        this.allocationRetryPC = -1;
                        nativeResult.reason = NativeExit.UNSUPPORTED;
                    } else {
                        this.allocationRetryFrame = 0;
                        this.allocationRetryPC = -1;
                    }
                    if (nativeResult.reason !== NativeExit.UNSUPPORTED) {
                        throw new Error("unknown native interpreter exit " +
                                        nativeResult.reason);
                    }
                    if (this.runtime.nativeInterpreter.
                            prepareSemanticFallback(nativeResult.opcode)) {
                        this.runtime.gcPending = true;
                        this.runtime.gcSafePoint();
                        nativeFrame.nativeHeapCurrent = true;
                    }
                    if (budget === 0) {
                        this.status = "budget";
                        return this.result("budget", used);
                    }
                    this.reloadNativeOperands(
                        nativeFrame, nativeResult.pc, nativeResult.opcode);
                    if (this.runtime.profileOpcodeCounts &&
                        nativeResult.opcode === op.SET_PROPERTY) {
                        this.runtime.nativeInterpreter.notePropertyFallback(
                            nativeFrame, nativeResult.pc);
                    } else if (this.runtime.profileOpcodeCounts &&
                               nativeResult.opcode === op.GET_PROPERTY_CONST) {
                        this.runtime.nativeInterpreter.noteConstantPropertyFallback(
                            nativeFrame, nativeResult.pc);
                    }
                }
                var frame = this.frames[this.frames.length - 1];
                var code = frame.code;
                var constants = frame.constants;
                var registers = frame.registers;
                var pc = frame.pc;
                var opcode = code[pc];
                if (this.runtime.profileOpcodeCounts) {
                    this.runtime.countOpcode(opcode, frame.program.name);
                }
                var target;
                var left;
                var right;
                var index;
                var args;
                budget--;
                used++;
                this.totalInstructions++;

                if (opcode === op.CONST) {
                    registers[code[pc + 1]] = constants[code[pc + 2]];
                    frame.pc = pc + 3;
                } else if (opcode === op.GET_THIS) {
                    registers[code[pc + 1]] = this.runtime.evalThisBinding(
                        frame.context, frame.environment);
                    frame.pc = pc + 2;
                } else if (opcode === op.GET_GLOBAL) {
                    registers[code[pc + 1]] = this.runtime.getGlobal(
                        frame.context, constants[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.SET_GLOBAL) {
                    this.runtime.setGlobal(frame.context,
                        constants[code[pc + 1]], registers[code[pc + 2]],
                        !!frame.program.strict);
                    frame.pc = pc + 3;
                } else if (opcode === op.ENTER_WITH) {
                    frame.environment = this.runtime.makeObjectEnvironment(
                        frame.environment, registers[code[pc + 1]]);
                    this.runtime.heapRecords.setFrameEnvironment(
                        frame.heapAddress, frame.environment.heapAddress);
                    frame.pc = pc + 2;
                } else if (opcode === op.LEAVE_WITH) {
                    frame.environment = this.runtime.environmentParent(
                        frame.environment);
                    this.runtime.heapRecords.setFrameEnvironment(
                        frame.heapAddress,
                        frame.environment ? frame.environment.heapAddress : 0);
                    frame.pc = pc + 1;
                } else if (opcode === op.GET_NAME_RECEIVER) {
                    registers[code[pc + 1]] = this.runtime.getBindingReceiver(
                        frame.environment, constants[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.GET_NAME) {
                    registers[code[pc + 1]] = this.runtime.getBinding(
                        frame.context, frame.environment,
                        constants[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.SET_NAME) {
                    this.runtime.setBinding(frame.context, frame.environment,
                        constants[code[pc + 1]], registers[code[pc + 2]],
                        !!frame.program.strict);
                    frame.pc = pc + 3;
                } else if (opcode === op.TYPEOF_NAME) {
                    registers[code[pc + 1]] = this.runtime.typeOfBinding(
                        frame.context, frame.environment,
                        constants[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.DELETE_NAME) {
                    registers[code[pc + 1]] = this.runtime.deleteBinding(
                        frame.context, frame.environment,
                        constants[code[pc + 2]], !!frame.program.strict);
                    frame.pc = pc + 3;
                } else if (opcode === op.INVALID_ASSIGNMENT) {
                    throw new ReferenceError("invalid assignment target");
                } else if (opcode === op.GET_LOCAL) {
                    registers[code[pc + 1]] = this.runtime.getEnvironmentSlot(
                        frame.environment, code[pc + 2], code[pc + 3]);
                    frame.pc = pc + 4;
                } else if (opcode === op.SET_LOCAL) {
                    this.runtime.setEnvironmentSlot(frame.environment,
                        code[pc + 1], code[pc + 2], registers[code[pc + 3]], !!frame.program.strict);
                    frame.pc = pc + 4;
                } else if (opcode === op.MOVE) {
                    /* Compiler temporaries and contiguous call arguments often
                     * form long MOVE runs. Dispatch the run here while keeping
                     * every bytecode visible to budgets and profiling. */
                    while (true) {
                        registers[code[pc + 1]] = registers[code[pc + 2]];
                        pc += 3;
                        if (budget === 0 || code[pc] !== op.MOVE) break;
                        budget--;
                        used++;
                        this.totalInstructions++;
                        if (this.runtime.profileOpcodeCounts) {
                            this.runtime.countOpcode(op.MOVE, frame.program.name);
                        }
                    }
                    frame.pc = pc;
                } else if (opcode === op.CHECK_PROPERTY_BASE) {
                    var propertyBase = registers[code[pc + 1]];
                    if (propertyBase === null || propertyBase === undefined) {
                        throw new TypeError("cannot access property of null or undefined");
                    }
                    frame.pc = pc + 2;
                } else if (opcode === op.PREPARE_PROPERTY_KEY) {
                    propertyBase = registers[code[pc + 2]];
                    if (propertyBase === null || propertyBase === undefined) {
                        throw new TypeError("cannot access property of null or undefined");
                    }
                    registers[code[pc + 1]] = this.runtime.propertyKey(registers[code[pc + 3]]);
                    frame.pc = pc + 4;
                } else if (opcode === op.GET_PROPERTY) {
                    registers[code[pc + 1]] = this.runtime.getProperty(
                        registers[code[pc + 2]], registers[code[pc + 3]]);
                    frame.pc = pc + 4;
                } else if (opcode === op.SET_PROPERTY) {
                    this.runtime.setProperty(registers[code[pc + 1]],
                                             registers[code[pc + 2]],
                                             registers[code[pc + 3]],
                                             !!frame.program.strict);
                    frame.pc = pc + 4;
                } else if (opcode === op.DEFINE_DATA_PROPERTY) {
                    this.runtime.defineDataProperty(registers[code[pc + 1]],
                        registers[code[pc + 2]], registers[code[pc + 3]],
                        this.runtime.heapRecords.constructor.Attributes.DEFAULT);
                    frame.pc = pc + 4;
                } else if (opcode === op.DEFINE_GETTER ||
                           opcode === op.DEFINE_SETTER) {
                    this.runtime.defineLiteralAccessor(
                        registers[code[pc + 1]], registers[code[pc + 2]],
                        registers[code[pc + 3]],
                        opcode === op.DEFINE_SETTER);
                    frame.pc = pc + 4;
                } else if (opcode === op.GET_PROPERTY_CONST) {
                    registers[code[pc + 1]] = this.runtime.getProperty(
                        registers[code[pc + 2]], constants[code[pc + 3]]);
                    frame.pc = pc + 4;
                } else if (opcode === op.SET_PROPERTY_CONST) {
                    this.runtime.setProperty(registers[code[pc + 1]],
                                             constants[code[pc + 2]],
                                             registers[code[pc + 3]],
                                             !!frame.program.strict);
                    frame.pc = pc + 4;
                } else if (opcode === op.IN) {
                    registers[code[pc + 1]] = this.runtime.hasProperty(
                        registers[code[pc + 3]], registers[code[pc + 2]]);
                    frame.pc = pc + 4;
                } else if (opcode === op.INSTANCEOF) {
                    registers[code[pc + 1]] = this.runtime.instanceOf(
                        registers[code[pc + 2]], registers[code[pc + 3]]);
                    frame.pc = pc + 4;
                } else if ((opcode >= op.ADD && opcode <= op.GREATER_EQUAL) ||
                       opcode === op.ADD_INT32 || opcode === op.SUBTRACT_INT32 ||
                       (opcode >= op.BIT_AND && opcode <= op.SHIFT_UNSIGNED_RIGHT)) {
                    target = code[pc + 1];
                    left = registers[code[pc + 2]];
                    right = registers[code[pc + 3]];
                    if (opcode === op.ADD_INT32) registers[target] =
                        (typeof left === "number" && typeof right === "number" ?
                            left + right : this.runtime.toNumber(
                                this.runtime.add(left, right))) | 0;
                    else if (opcode === op.SUBTRACT_INT32) registers[target] =
                        (typeof left === "number" && typeof right === "number" ?
                            left - right : this.runtime.toNumber(left) -
                            this.runtime.toNumber(right)) | 0;
                    else if (opcode === op.ADD) registers[target] = this.runtime.add(left, right);
                    else if (opcode === op.SUBTRACT) registers[target] =
                        this.runtime.toNumber(left) - this.runtime.toNumber(right);
                    else if (opcode === op.MULTIPLY) registers[target] =
                        this.runtime.toNumber(left) * this.runtime.toNumber(right);
                    else if (opcode === op.DIVIDE) registers[target] =
                        this.runtime.toNumber(left) / this.runtime.toNumber(right);
                    else if (opcode === op.REMAINDER) registers[target] =
                        this.runtime.toNumber(left) % this.runtime.toNumber(right);
                    else if (opcode === op.STRICT_EQUAL) registers[target] = left === right;
                    else if (opcode === op.EQUAL) registers[target] = this.runtime.equal(left, right);
                    else if (opcode === op.LESS) registers[target] =
                        this.runtime.relational(left, right, "less");
                    else if (opcode === op.LESS_EQUAL) registers[target] =
                        this.runtime.relational(left, right, "lessEqual");
                    else if (opcode === op.GREATER) registers[target] =
                        this.runtime.relational(left, right, "greater");
                    else if (opcode === op.GREATER_EQUAL) registers[target] =
                        this.runtime.relational(left, right, "greaterEqual");
                    else if (opcode === op.BIT_AND) registers[target] =
                        this.runtime.toNumber(left) & this.runtime.toNumber(right);
                    else if (opcode === op.BIT_OR) registers[target] =
                        this.runtime.toNumber(left) | this.runtime.toNumber(right);
                    else if (opcode === op.BIT_XOR) registers[target] =
                        this.runtime.toNumber(left) ^ this.runtime.toNumber(right);
                    else if (opcode === op.SHIFT_LEFT) registers[target] =
                        this.runtime.toNumber(left) << this.runtime.toNumber(right);
                    else if (opcode === op.SHIFT_RIGHT) registers[target] =
                        this.runtime.toNumber(left) >> this.runtime.toNumber(right);
                    else registers[target] = this.runtime.toNumber(left) >>>
                        this.runtime.toNumber(right);
                    frame.pc = pc + 4;
                } else if (opcode === op.TO_INT32) {
                    registers[code[pc + 1]] = this.runtime.toNumber(
                        registers[code[pc + 2]]) | 0;
                    frame.pc = pc + op.WIDTHS[op.TO_INT32];
                } else if (opcode === op.NOT) {
                    registers[code[pc + 1]] = !this.runtime.truthy(registers[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.NEGATE) {
                    registers[code[pc + 1]] = -this.runtime.toNumber(
                        registers[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.POSITIVE) {
                    registers[code[pc + 1]] = this.runtime.toNumber(
                        registers[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.BIT_NOT) {
                    registers[code[pc + 1]] = ~this.runtime.toNumber(
                        registers[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.TYPEOF) {
                    registers[code[pc + 1]] = this.runtime.typeOf(registers[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.TYPEOF_GLOBAL) {
                    registers[code[pc + 1]] = this.runtime.typeOfGlobal(
                        frame.context, constants[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.DELETE_PROPERTY) {
                    registers[code[pc + 1]] = this.runtime.deleteProperty(
                        registers[code[pc + 2]], registers[code[pc + 3]],
                        !!frame.program.strict);
                    frame.pc = pc + 4;
                } else if (opcode === op.DELETE_PROPERTY_CONST) {
                    registers[code[pc + 1]] = this.runtime.deleteProperty(
                        registers[code[pc + 2]], constants[code[pc + 3]],
                        !!frame.program.strict);
                    frame.pc = pc + 4;
                } else if (opcode === op.GET_KEYS) {
                    registers[code[pc + 1]] = this.runtime.enumerableKeys(registers[code[pc + 2]]);
                    frame.pc = pc + 3;
                } else if (opcode === op.HAS_ENUMERATION_KEY) {
                    var enumerationSource = registers[code[pc + 3]];
                    registers[code[pc + 1]] = enumerationSource !== null &&
                        enumerationSource !== undefined && this.runtime.hasProperty(
                            this.runtime.toObject(enumerationSource), registers[code[pc + 2]]);
                    frame.pc = pc + 4;
                } else if (opcode === op.JUMP) {
                    if (code[pc + 1] <= pc &&
                        !this.runtime.nativeInterpreter) {
                        this.runtime.gcSafePoint();
                    }
                    frame.pc = code[pc + 1];
                } else if (opcode === op.JUMP_IF_FALSE) {
                    frame.pc = !this.runtime.truthy(registers[code[pc + 1]]) ?
                               code[pc + 2] : pc + 3;
                } else if (opcode === op.CALL || opcode === op.CALL_EVAL) {
                    args = [];
                    var argumentRegisters = constants[code[pc + 4]];
                    index = 0;
                    while (index < argumentRegisters.length) {
                        args[index] = registers[argumentRegisters[index]];
                        index++;
                    }
                    var callableValue = registers[code[pc + 2]];
                    if (this.runtime.nativeInterpreter &&
                        (this.runtime.profileOpcodeCounts ||
                         this.runtime.logHostCalls)) {
                        this.runtime.nativeInterpreter.noteFallbackCall(
                            callableValue, args, frame, pc);
                    }
                    var receiver = code[pc + 3] < 0 ? undefined :
                                   registers[code[pc + 3]];
                    if (callableValue &&
                        callableValue.intrinsicKind === "functionCall") {
                        callableValue = receiver;
                        receiver = args.length ? args[0] : undefined;
                        args = args.slice(1);
                    } else if (callableValue &&
                        callableValue.intrinsicKind === "functionApply" &&
                        !this.runtime.heapRecords.functionClosure(callableValue.heapAddress)) {
                        callableValue = receiver;
                        receiver = args.length ? args[0] : undefined;
                        if (args.length > 1 && args[1] !== null &&
                            args[1] !== undefined) {
                            if (!args[1].guestType ||
                                args[1].guestType !== "array") {
                                throw new TypeError("apply arguments must be array-like");
                            }
                            args = this.runtime.arrayToHost(args[1]);
                        } else args = [];
                    }
                    var destination = code[pc + 1];
                    var directEval = (opcode === op.CALL_EVAL || code[pc + 3] === -2) &&
                        callableValue && callableValue.directEval;
                    frame.pc = pc + 5;
                    var calleeContext = frame.context;
                    if (callableValue && callableValue.guestType ===
                        "bytecodeFunction") {
                        calleeContext = this.runtime.functionHomeContext(
                            callableValue, frame.context);
                        receiver = this.runtime.normalizeCallReceiver(
                            calleeContext, receiver, !!callableValue.program.strict);
                    }
                    if (directEval) {
                        if (!args.length || typeof args[0] !== "string") {
                            registers[destination] = args.length ?
                                args[0] : undefined;
                        } else {
                            var evalProgram;
                            if (this.runtime.evalCompilerRoot) {
                                var evalCompiler = this.runtime.retained(
                                    this.runtime.evalCompilerRoot);
                                var compiledEval = this.runtime.interpretGuest(
                                    evalCompiler, undefined,
                                    [args[0], "<eval>",
                                     !!frame.program.strict], frame.context);
                                if (!compiledEval || compiledEval.guestType !==
                                        "bytecodeFunction") {
                                    throw new TypeError(
                                        "self-hosted eval compiler returned " +
                                        "a non-callable program");
                                }
                                evalProgram = compiledEval.program;
                                var guestDeclarations =
                                    this.runtime.getProperty(compiledEval,
                                        "__guestVMEvalDeclarations");
                                if (guestDeclarations &&
                                    guestDeclarations.guestType === "array") {
                                    evalProgram.evalDeclarations =
                                        this.runtime.arrayToHost(
                                            guestDeclarations);
                                }
                                var guestFunctions = this.runtime.getProperty(compiledEval,
                                    "__guestVMEvalFunctionDeclarations");
                                if (guestFunctions && guestFunctions.guestType === "array") {
                                    evalProgram.evalFunctionDeclarations = this.runtime.arrayToHost(guestFunctions);
                                }
                            } else {
                                evalProgram = frame.context.compileEval(
                                    args[0], "<eval>", !!frame.program.strict,
                                    frame.program, frame.environment);
                            }
                            if (evalProgram.evalDeclarations) {
                                this.runtime.declareEvalBindings(
                                    frame.context, frame.environment,
                                    evalProgram.evalDeclarations, evalProgram.evalFunctionDeclarations);
                            }
                            var evalReceiver = this.runtime.evalThisBinding(
                                frame.context, frame.environment);
                            var evalFrame = makeFrame(evalProgram, this.runtime,
                                frame.context, evalReceiver, [], frame.environment,
                                null, destination, frame,
                                evalProgram.evalCode ? undefined :
                                    frame.environment, true);
                            this.frames.push(evalFrame);
                        }
                    } else if (callableValue && callableValue.guestType === "bytecodeFunction") {
                        var threaded = budget === Infinity &&
                            this.runtime.threadedCompiler &&
                            this.runtime.threadedCompiler.compile(callableValue.program);
                        if (threaded) {
                            if (this.runtime.profileOpcodeCounts) {
                                var compiledStarted = new Date().getTime();
                                try {
                                    registers[destination] = threaded(this.runtime,
                                        calleeContext,
                                        receiver, args, this.runtime.functionClosure(callableValue),
                                        callableValue);
                                } finally {
                                    this.runtime.threadedCompiler.recordProfile(
                                        callableValue.name || "<anonymous>",
                                        new Date().getTime() - compiledStarted);
                                }
                            } else {
                                registers[destination] = threaded(this.runtime,
                                    calleeContext, receiver,
                                    args, this.runtime.functionClosure(callableValue), callableValue);
                            }
                        } else {
                            this.frames.push(makeFrame(callableValue.program, this.runtime,
                                calleeContext, receiver, args,
                                this.runtime.functionClosure(callableValue), callableValue,
                                destination, frame, undefined, true));
                        }
                        if (!this.runtime.nativeInterpreter) {
                            this.runtime.gcSafePoint();
                        }
                    } else if (callableValue && callableValue.guestType === "function" &&
                               callableValue.callMode === "host") {
                        if (this.runtime.forbidHostCalls) {
                            var forbiddenCallError = new Error(
                                "guest attempted host call " +
                                (callableValue.name || "<anonymous>"));
                            forbiddenCallError.name = "HostCallError";
                            throw forbiddenCallError;
                        }
                        this.runtime.logHostCallTransition(
                            "embedder-call", callableValue, receiver, args,
                            frame, pc);
                        this.pendingHostCall = {callable: callableValue,
                                                receiver: receiver, args: args,
                                                frame: frame, destination: destination,
                                                locationPc: pc};
                        this.status = "hostCall";
                        if (this.runtime.nativeInterpreter) {
                            this.synchronizeFallbackStep(frame, pc, opcode);
                        }
                        return this.result("hostCall", used);
                    } else {
                        registers[destination] = this.runtime.call(
                            callableValue, receiver, args, frame.context);
                        if (!this.runtime.nativeInterpreter) {
                            this.runtime.gcSafePoint();
                        }
                    }
                } else if (opcode === op.CONSTRUCT) {
                    args = [];
                    var constructorArgumentRegisters = constants[code[pc + 3]];
                    index = 0;
                    while (index < constructorArgumentRegisters.length) {
                        args[index] = registers[constructorArgumentRegisters[index]];
                        index++;
                    }
                    var constructorValue = registers[code[pc + 2]];
                    if (this.runtime.nativeInterpreter &&
                        (this.runtime.profileOpcodeCounts ||
                         this.runtime.logHostCalls)) {
                        this.runtime.nativeInterpreter.noteFallbackCall(
                            constructorValue, args, frame, pc,
                            "native-fallback-construct");
                    }
                    var constructDestination = code[pc + 1];
                    frame.pc = pc + op.WIDTHS[op.CONSTRUCT];
                    if (constructorValue && constructorValue.guestType === "function" &&
                        constructorValue.callMode === "host") {
                        if (this.runtime.forbidHostCalls) {
                            var forbiddenConstructError = new Error(
                                "guest attempted host constructor " +
                                (constructorValue.name || "<anonymous>"));
                            forbiddenConstructError.name = "HostCallError";
                            throw forbiddenConstructError;
                        }
                        this.runtime.logHostCallTransition(
                            "embedder-construct", constructorValue,
                            undefined, args, frame, pc);
                        this.pendingHostCall = {callable: constructorValue,
                                                receiver: undefined, args: args,
                                                frame: frame,
                                                destination: constructDestination,
                                                construct: true,
                                                locationPc: pc};
                        this.status = "hostCall";
                        if (this.runtime.nativeInterpreter) {
                            this.synchronizeFallbackStep(frame, pc, opcode);
                        }
                        return this.result("hostCall", used);
                    }
                    if (constructorValue &&
                        constructorValue.guestType === "bytecodeFunction") {
                        var constructedReceiver = this.runtime.makeObject();
                        var constructorPrototype = this.runtime.getProperty(
                            constructorValue, "prototype");
                        if (constructorPrototype && constructorPrototype.guestType) {
                            this.runtime.setPrototype(constructedReceiver,
                                                      constructorPrototype);
                        }
                        var constructorContext = this.runtime.functionHomeContext(
                            constructorValue, frame.context);
                        var constructorFrame = makeFrame(constructorValue.program,
                            this.runtime, constructorContext,
                            constructedReceiver, args, this.runtime.functionClosure(constructorValue),
                            constructorValue, constructDestination, frame);
                        constructorFrame.constructReceiver = constructedReceiver;
                        this.frames.push(constructorFrame);
                        if (!this.runtime.nativeInterpreter) {
                            this.runtime.gcSafePoint();
                        }
                    } else {
                        registers[constructDestination] = this.runtime.construct(
                            constructorValue, args, frame.context, constants[code[pc + 4]]);
                        if (!this.runtime.nativeInterpreter) {
                            this.runtime.gcSafePoint();
                        }
                    }
                } else if (opcode === op.MAKE_FUNCTION) {
                    registers[code[pc + 1]] = this.runtime.makeGuestFunction(
                        constants[code[pc + 2]], frame.environment, frame.context);
                    if (!this.runtime.nativeInterpreter) {
                        this.runtime.gcSafePoint();
                    }
                    frame.pc = pc + 3;
                } else if (opcode === op.MAKE_OBJECT) {
                    registers[code[pc + 1]] = this.runtime.makeObject();
                    if (!this.runtime.nativeInterpreter) {
                        this.runtime.gcSafePoint();
                    }
                    frame.pc = pc + 2;
                } else if (opcode === op.MAKE_ARRAY) {
                    registers[code[pc + 1]] = this.runtime.makeArrayLiteral(
                        code[pc + 2]);
                    if (!this.runtime.nativeInterpreter) {
                        this.runtime.gcSafePoint();
                    }
                    frame.pc = pc + 3;
                } else if (opcode === op.MAKE_REGEXP) {
                    registers[code[pc + 1]] = this.runtime.makeRegExp(
                        constants[code[pc + 2]], constants[code[pc + 3]]);
                    if (!this.runtime.nativeInterpreter) {
                        this.runtime.gcSafePoint();
                    }
                    frame.pc = pc + 4;
                } else if (opcode === op.THROW) {
                    var thrownValue = registers[code[pc + 1]];
                    thrownValue = this.runtime.locateError(
                        thrownValue, frame.program, pc);
                    this.runtime.reportExceptionState(thrownValue, frame);
                    if (!this.handleException(thrownValue)) {
                        return this.finish("threw", thrownValue, used);
                    }
                } else if (opcode === op.PUSH_CATCH || opcode === op.PUSH_CATCH_SCOPE) {
                    this.runtime.heapRecords.pushFrameHandler(
                        frame.heapAddress, code[pc + 1], code[pc + 2],
                        opcode === op.PUSH_CATCH_SCOPE ?
                            this.runtime.heapRecords.constructor.HandlerFlags.LEXICAL_BINDING : 0);
                    frame.pc = pc + 3;
                } else if (opcode === op.POP_CATCH) {
                    var poppedHandler = this.runtime.heapRecords.popFrameHandler(
                        frame.heapAddress);
                    if (!poppedHandler) {
                        throw new Error("catch-handler stack underflow");
                    }
                    this.runtime.linearHeap.freeRecord(poppedHandler,
                                                       "POP_CATCH");
                    frame.pc = pc + 1;
                } else if (opcode === op.RETURN) {
                    var returnValue = registers[code[pc + 1]];
                    var returnedFrame = this.frames.pop();
                    if (returnedFrame.constructReceiver &&
                        (!returnValue || !returnValue.guestType)) {
                        returnValue = returnedFrame.constructReceiver;
                    }
                    this.releaseFrame(returnedFrame);
                    if (!this.frames.length) return this.finish("completed", returnValue, used);
                    var caller = this.frames[this.frames.length - 1];
                    caller.registers[returnedFrame.returnRegister] = returnValue;
                } else {
                    throw new Error("invalid guest opcode " + opcode + " at " + pc);
                }
                if (this.runtime.nativeInterpreter) {
                    this.synchronizeFallbackStep(frame, pc, opcode);
                    this.runtime.gcSafePoint();
                }
            }
            return this.finish("completed", undefined, used);
        } catch (error) {
            if (this.nativeFrameRoot()) {
                frame = this.materializeNativeFrames();
                pc = frame ? frame.pc : 0;
            }
            error = this.runtime.locateError(error, frame && frame.program, pc);
            this.runtime.reportExceptionState(error, frame);
            if (this.handleException(error)) {
                if (this.runtime.nativeInterpreter && this.frames.length) {
                    /* handleException publishes the catch PC and binding to
                     * the authoritative heap. The semantic register array is
                     * intentionally only partially reloaded at native exits;
                     * marking it newer here would spill stale registers over
                     * live native values before entering the catch block. */
                    this.frames[this.frames.length - 1].nativeHeapCurrent = true;
                }
                var resumed = this.resume(budget);
                resumed.instructions += used;
                return resumed;
            }
            return this.finish("threw", error, used);
        }
    };

    Execution.prototype.completeHostCall = function (value) {
        if (!this.pendingHostCall) throw new Error("execution has no pending host call");
        this.runtime.assertOwned(value);
        this.pendingHostCall.frame.registers[this.pendingHostCall.destination] = value;
        if (this.runtime.nativeInterpreter) {
            this.runtime.spillFrameRegister(this.pendingHostCall.frame,
                                            this.pendingHostCall.destination);
            this.pendingHostCall.frame.nativeHeapCurrent = true;
        }
        this.pendingHostCall = null;
        this.status = "ready";
        this.runtime.gcSafePoint();
    };

    Execution.prototype.failHostCall = function (error) {
        if (!this.pendingHostCall) throw new Error("execution has no pending host call");
        this.runtime.assertOwned(error);
        var call = this.pendingHostCall;
        error = this.runtime.locateError(error, call.frame.program, call.locationPc);
        this.pendingHostCall = null;
        this.status = "ready";
        this.injectedHostException = error;
        this.hasInjectedHostException = true;
    };

    Execution.prototype.serviceHostCall = function () {
        if (!this.pendingHostCall) throw new Error("execution has no pending host call");
        var call = this.pendingHostCall;
        var result;
        try {
            result = call.callable.callback(
                call.receiver, call.args, call.frame.context);
        } catch (error) {
            this.failHostCall(error);
            return;
        }
        /* completeHostCall also publishes the result and may run a collection.
         * An internal VM failure there must propagate as-is: pendingHostCall has
         * already been consumed, so treating it as a callback exception both
         * hides the useful error and attempts to complete the same call twice. */
        this.completeHostCall(result);
    };

    Execution.prototype.abort = function () {
        if (this.status === "completed" || this.status === "threw") return;
        this.materializeNativeFrames();
        while (this.frames.length) {
            this.releaseFrame(this.frames.pop());
        }
        if (this.context && this.context.heapAddress) {
            this.runtime.heapRecords.setContextActiveFrame(
                this.context.heapAddress, 0);
        }
        this.pendingHostCall = null;
        this.injectedHostException = undefined;
        this.hasInjectedHostException = false;
        this.status = "aborted";
        if (this.context.execution === this) this.context.execution = null;
    };

    root.GuestVMExecution = Execution;
    if (typeof module !== "undefined" && module.exports) module.exports = Execution;
}(this));
