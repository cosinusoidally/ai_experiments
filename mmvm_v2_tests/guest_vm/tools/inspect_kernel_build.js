/* Inspect a from-source kernel build on either bootstrap host. Redirect
 * stdout to an ignored artifact when comparing builds. This reports logical
 * function/local names, not just opaque differences in machine-code bytes.
 *
 * js_min.exe guest_vm/tools/inspect_kernel_build.js [function-name]
 * js_runner.exe artifacts/snap guest_vm/tools/inspect_kernel_build.js [function-name]
 * node guest_vm/tools/inspect_kernel_build.js [function-name]
 * Add --predecode first to inspect the opt-in operand view. --symbols reports
 * sorted code-relative labels for native debugger/profiler attribution.
 * --blocks [function-name] reports the shared control-flow block graph.
 * --code-digests compares per-function machine-code fingerprints across hosts.
 * --calls [function-name] reports retained and expanded calls in lowered IR.
 * --source function-name prints the host-supplied source used for lowering.
 */
(function (shellArguments) {
    var nodeHost = typeof module !== "undefined" && module.exports;
    var VM, Intrinsics, args, report;
    if (nodeHost) {
        VM = require("../vm.js");
        Intrinsics = require("../native_intrinsics.js");
        args = process.argv.slice(2);
        report = function (line) { console.log(line); };
    } else {
        /* Inspect current source, not the implementation embedded in a seed. */
        GuestVM = undefined;
        load("guest_vm/guest_vm.js");
        VM = GuestVM;
        Intrinsics = GuestVMNativeIntrinsics;
        args = shellArguments;
        report = print;
    }
    var predecode = args[0] === "--predecode";
    if (predecode) args = args.slice(1);
    var blocksOnly = args[0] === "--blocks";
    if (blocksOnly) args = args.slice(1);
    var registersOnly = args[0] === "--registers";
    if (registersOnly) args = args.slice(1);
    var callsOnly = args[0] === "--calls";
    if (callsOnly) args = args.slice(1);
    var sourceOnly = args[0] === "--source";
    if (sourceOnly) args = args.slice(1);
    if (args[0] === "--numbers") {
        var conversion = nodeHost ? require("../binary64.js") : GuestVMBinary64;
        var hashing = nodeHost ? require("../string_hash.js") : GuestVMStringHash;
        /* Exercise binary64 rounding at the FNV product's magnitude. This
         * is a numeric-encoding sample, not another hash implementation. */
        var samples = [1.7976931348623157e308, 5e-324, hashing.prime,
                       hashing.offsetBasis * hashing.prime];
        var sampleIndex = 0;
        while (sampleIndex < samples.length) {
            var sample = samples[sampleIndex++];
            var bits = conversion.encode(sample);
            report(sample + " low=" + bits.low + " high=" + bits.high);
        }
        report("pow(2,1023)=" + Math.pow(2, 1023));
        var compilerClass = nodeHost ? require("../aot/kernel_compiler.js") :
            GuestVMKernelCompiler;
        report("fingerprint=" + new compilerClass().sourceFingerprint(
            "function sample(a) { return a + 1; }"));
        return;
    }
    var builtinsOnly = args[0] === "--builtins";
    var vm = new VM({nativeInterpreter: !builtinsOnly, retainNativeBuildIR: true,
                     nativeOperandPredecode: predecode});
    try {
        if (builtinsOnly) {
            var metadata = vm.runtime.functionMetadata;
            var key;
            for (key in metadata) {
                var callable = metadata[key];
                if (callable.nativeIntrinsic >= Intrinsics.UINT8_ARRAY_CONSTRUCTOR &&
                    callable.nativeIntrinsic <= Intrinsics.INT16_ARRAY_CONSTRUCTOR) {
                    var viewPrototype = vm.runtime.getProperty(callable, "prototype");
                    report(callable.name + " constructor=" + callable.heapAddress +
                        " prototype=" + viewPrototype.heapAddress +
                        " constructor owns element size=" + vm.runtime.hasOwnProperty(
                            callable, "BYTES_PER_ELEMENT") +
                        " prototype owns element size=" + vm.runtime.hasOwnProperty(
                            viewPrototype, "BYTES_PER_ELEMENT"));
                }
            }
            return;
        }
        var engine = vm.runtime.nativeInterpreter;
        if (args[0] === "--inlining") {
            var inlining = engine.ir.inlining;
            report("inlined call sites: " + inlining.callSites);
            var forwarded = 0, functionIndex = 0;
            while (functionIndex < engine.ir.functions.length) {
                var forwarding = engine.ir.functions[functionIndex++].localForwarding;
                if (forwarding) forwarded += forwarding.eliminatedAssignments;
            }
            report("forwarded single-use local assignments: " + forwarded);
            var candidateIndex = 0;
            while (candidateIndex < inlining.eligibleFunctions.length) {
                var candidate = inlining.eligibleFunctions[candidateIndex++];
                report(candidate.name + ": " + candidate.nodes + " IR nodes");
            }
            return;
        }
        var functions = engine.ir.functions;
        var labels = engine.nativeResult.symbols;
        if (args[0] === "--code-digests") {
            /* A quick cross-host diagnostic, not a replacement for comparing
             * complete snapshots. Reuse the common exact hash arithmetic. */
            var hashing = nodeHost ? require("../string_hash.js") : GuestVMStringHash;
            var ranges = [], rangeIndex;
            for (rangeIndex = 0; rangeIndex < functions.length; rangeIndex++) {
                var name = functions[rangeIndex].name;
                ranges.push({name: name, start: labels["kernel_function_" + name]});
            }
            ranges.sort(function (left, right) { return left.start - right.start; });
            for (rangeIndex = 0; rangeIndex < ranges.length; rangeIndex++) {
                var range = ranges[rangeIndex];
                var end = rangeIndex + 1 < ranges.length ? ranges[rangeIndex + 1].start : engine.nativeResult.length;
                var hash = hashing.offsetBasis, byteIndex = range.start;
                while (byteIndex < end) {
                    hash = hashing.step(hash, engine.nativeResult.bytes ?
                        engine.nativeResult.bytes[byteIndex] : peek8(engine.nativeResult.pointer + byteIndex));
                    byteIndex++;
                }
                report(range.name + " " + range.start + " " + (end - range.start) + " " + (hash >>> 0));
            }
            return;
        }
        if (args[0] === "--symbols") {
            var symbols = [], symbol;
            for (symbol in labels) {
                if (Object.prototype.hasOwnProperty.call(labels, symbol)) {
                    symbols.push({name: symbol, offset: labels[symbol]});
                }
            }
            symbols.sort(function (left, right) { return left.offset - right.offset; });
            for (var symbolIndex = 0; symbolIndex < symbols.length; symbolIndex++) {
                report(symbols[symbolIndex].offset + " " + symbols[symbolIndex].name);
            }
            return;
        }
        var index = 0;
        while (index < functions.length) {
            var fn = functions[index++];
            if (args[0] === "--storage") {
                var storage = fn.localStorage;
                if (storage) report(fn.name + ": " + storage.logicalCount +
                    " logical locals, " + storage.storageCount +
                    " storage slots, " + storage.passes + " liveness passes");
                continue;
            }
            if (args[0] === "--fingerprints") {
                var fingerprintCompiler = nodeHost ?
                    require("../aot/kernel_compiler.js") : GuestVMKernelCompiler;
                report(fn.name + " " + new fingerprintCompiler().sourceFingerprint(fn.source));
                continue;
            }
            if (args.length && fn.name !== args[0]) continue;
            if (sourceOnly) {
                report(fn.source);
                continue;
            }
            if (callsOnly) {
                var calls = {}, callKeys = [];
                var visitCalls = function (node) {
                    if (!node || typeof node !== "object") return;
                    var kind = node.op === "inline_call_i32" ? "inline" :
                        node.op === "call_kernel_i32" ? "direct" : null;
                    if (kind) {
                        var callKey = kind + " " + node.name;
                        if (!Object.prototype.hasOwnProperty.call(calls, callKey)) {
                            calls[callKey] = 0;
                            callKeys.push(callKey);
                        }
                        calls[callKey]++;
                    }
                    for (var childKey in node) {
                        if (Object.prototype.hasOwnProperty.call(node, childKey) &&
                                childKey !== "debugLocation") visitCalls(node[childKey]);
                    }
                };
                visitCalls(fn.body);
                callKeys.sort();
                report(fn.name + " lowered calls (static sites, not execution counts):");
                for (var callIndex = 0; callIndex < callKeys.length; callIndex++) {
                    report("  " + callKeys[callIndex] + " x" + calls[callKeys[callIndex]]);
                }
                continue;
            }
            if (registersOnly) {
                report(fn.name);
                var allocation = engine.nativeResult.registerAllocation[fn.name];
                var register;
                for (register in allocation) {
                    if (Object.prototype.hasOwnProperty.call(allocation, register)) {
                        report("  " + register + " = " + allocation[register]);
                    }
                }
                continue;
            }
            if (blocksOnly) {
                var FlowCompiler = nodeHost ? require("../aot/kernel_compiler.js") :
                    GuestVMKernelCompiler;
                var flow = FlowCompiler.buildControlFlow(fn.body);
                report(fn.name + " entry=block" + flow.entry.id +
                    " blocks=" + flow.blocks.length);
                var blockIndex = 0;
                while (blockIndex < flow.blocks.length) {
                    var block = flow.blocks[blockIndex++], operations = [];
                    var statementIndex = 0;
                    while (statementIndex < block.statements.length) {
                        operations.push(block.statements[statementIndex++].op);
                    }
                    var edge = block.terminator, successor = edge.kind;
                    if (edge.kind === "jump") successor += " block" + edge.target.id;
                    else if (edge.kind === "branch") {
                        successor += " " + edge.test.op + " ? block" +
                            edge.consequent.id + " : block" + edge.alternate.id;
                    }
                    report("  block" + block.id + " [" +
                        operations.join(", ") + "] -> " + successor);
                }
                continue;
            }
            report(fn.name + " @" + labels["kernel_function_" + fn.name] +
                " args=" + fn.parameters.join(",") +
                " locals=" + fn.locals.join(","));
            if (args.length) report(fn.source);
        }
    } finally {
        vm.destroy();
    }
}(typeof arguments !== "undefined" ? arguments : []));
