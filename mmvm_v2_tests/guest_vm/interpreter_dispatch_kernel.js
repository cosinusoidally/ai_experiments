/* Bytecode dispatch kernel. Runtime field accessors, dependencies and constants
 * are supplied by the shared kernel compiler, not by host JavaScript calls. */
(function (root) {
    function interpreterKernel(heapBase, frame, platformServices,
                               arrayLengthKey,
                               arrayPrototype, stringSupport, budget, state) {
        /* Layout namespaces and scalar dependencies are supplied explicitly
         * by nativeKernelBindings. Ordinary var declarations are mutable JS
         * locals; their spelling never changes their semantics. */

        var currentContext = frameContext(heapBase, frame);
        var currentProgram = frameProgram(heapBase, frame);
        setEngineAllocationFailed(heapBase, state, 0);
        setEngineCurrentFrame(heapBase, state, frame);
        setContextActiveFrame(heapBase, currentContext, frame);
        /* Execution-local native address, refreshed whenever the frame changes.
         * No absolute code/heap pointer is stored in a guest program record. */
        var bytecodeAddress = executionBytecodeAddressKernel(
            heapBase, state, currentProgram, stringSupport);
        var bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
        /* The decoded view and its bounds travel together. Refresh both on
         * frame changes and explicit program-code invalidation, not on each
         * lookahead. This is execution-local metadata, not a persisted pointer. */
        if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
            heapBase, state, frame, 0);
        var constantCells = executionProgramConstantsKernel(
            heapBase, state, currentProgram);
        if (constantCells === 0) return bytecodePreparationExitKernel(
            heapBase, state, frame, 0);
        constantCells = constantCells + RecordLayout.VECTOR_CELLS;
        var globalObject = contextGlobal(heapBase, currentContext);
        var framePC = frame + FRAME_PC;
        var registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
        var environment = frameEnvironment(heapBase, frame);
        var pc = frameSavedPC(heapBase, frame);
        /* Every completed opcode consumes one budget unit, including fused
         * instructions. Derive the completed count only when it is needed;
         * do not maintain a second counter on the dispatch hot path. */
        var initialBudget = budget;
        /* During native execution only the GC-control intrinsic changes this
         * configuration. Refresh after CALL; embedder changes resume through
         * a fresh kernel invocation. Remaining stress work stays in state. */
        var gcStressInterval = engineGCStressInterval(heapBase, state);
        while (budget > 0) {
            var opcode = load32(bytecodeAddress + pc * WORD_BYTES);
            /* Stress only at an opcode boundary, before temporary allocation
             * state exists. Use the ordinary suspended-frame collection path,
             * never collect in the middle of constructing a heap record. */
            if (gcStressInterval !== 0) {
                var stressRemaining = engineGCStressRemaining(heapBase, state);
                if (stressRemaining === 0) {
                    setEngineAllocationFailed(heapBase, state, 1);
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                setEngineGCStressRemaining(heapBase, state, stressRemaining - 1);
            }
            if (PROFILE_OPCODES !== 0) {
                setOpcodeExecutionCount(heapBase, state, opcode,
                    opcodeExecutionCount(heapBase, state, opcode) + 1);
            }
            /* Unsupported opcodes take the dispatch body's default exit;
             * they do not need a second range filter on every iteration. */
            beginOpcodeDispatch(opcode, Bytecode.CONST, OP_LAST);
            if (opcode === Bytecode.CHECK_PROPERTY_BASE) {
                var checkedBase = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.CHECK_PROPERTY_BASE, FIRST_OPERAND,
                    bytecodePayloadWord(0, bytecodeAddress, pc + FIRST_OPERAND));
                var checkedTag = valueCellTag(0, checkedBase);
                if (checkedTag === VALUE_TAG_UNDEFINED || checkedTag === VALUE_TAG_NULL) {
                    return propertyAccessTypeErrorKernel(heapBase, state, frame, pc,
                        opcode, initialBudget - budget, stringSupport);
                }
                pc = pc + TWO_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.PREPARE_PROPERTY_KEY) {
                var preparedTargetIndex = bytecodePayloadWord(0, bytecodeAddress, pc + FIRST_OPERAND);
                var preparedBase = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.PREPARE_PROPERTY_KEY, SECOND_OPERAND,
                    bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND));
                var preparedKey = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.PREPARE_PROPERTY_KEY, THIRD_OPERAND,
                    bytecodePayloadWord(0, bytecodeAddress, pc + THIRD_OPERAND));
                var preparedBaseTag = valueCellTag(0, preparedBase);
                if (preparedBaseTag === VALUE_TAG_UNDEFINED || preparedBaseTag === VALUE_TAG_NULL) {
                    return propertyAccessTypeErrorKernel(heapBase, state, frame, pc,
                        opcode, initialBudget - budget, stringSupport);
                }
                if (propertyKeyNeedsConversionKernel(heapBase, preparedKey) !== 0) {
                    if (enterPropertyOperationKernel(heapBase, state, frame, pc,
                            PropertyOperation.KEY,
                            instructionRegisterCellAddress(0, registerAddress, Bytecode.PREPARE_PROPERTY_KEY,
                                FIRST_OPERAND, preparedTargetIndex), preparedKey, 0, 0,
                            stringSupport, arrayPrototype) === 0) {
                        return unsupportedExitKernel(heapBase, state, frame, pc, opcode, initialBudget - budget);
                    }
                    return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                }
                copyValueCell(instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.PREPARE_PROPERTY_KEY, FIRST_OPERAND, preparedTargetIndex), preparedKey);
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.TO_INT32) {
                var conversionTarget = bytecodeRegisterCellAddress(0, registerAddress,
                    bytecodePayloadWord(0, bytecodeAddress, pc + FIRST_OPERAND));
                var conversionSource = bytecodeRegisterCellAddress(0, registerAddress,
                    bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND));
                if (PROFILE_OPCODES !== 0) {
                    recordOpcodeOperandTagsKernel(heapBase, state, opcode,
                        valueCellTag(0, conversionSource), -1);
                }
                if (primitiveCellToInt32Kernel(
                        conversionTarget, conversionSource) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.ADD_INT32 || opcode === Bytecode.SUBTRACT_INT32) {
                var integerTarget = bytecodeRegisterCellAddress(0, registerAddress,
                    bytecodePayloadWord(0, bytecodeAddress, pc + FIRST_OPERAND));
                var integerLeft = bytecodeRegisterCellAddress(0, registerAddress,
                    bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND));
                var integerRight = bytecodeRegisterCellAddress(0, registerAddress,
                    bytecodePayloadWord(0, bytecodeAddress, pc + THIRD_OPERAND));
                if (valueCellTag(0, integerLeft) !== VALUE_TAG_INT32 ||
                    valueCellTag(0, integerRight) !== VALUE_TAG_INT32) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var integerResult = 0;
                if (opcode === Bytecode.ADD_INT32) {
                    integerResult = (valueCellInt32(0, integerLeft) +
                        valueCellInt32(0, integerRight)) | 0;
                } else {
                    integerResult = (valueCellInt32(0, integerLeft) -
                        valueCellInt32(0, integerRight)) | 0;
                }
                setValueCellInt32(integerTarget, integerResult);
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.CONST) {
                var constantTargetOperand = load32(bytecodeAddress +
                                            (pc + FIRST_OPERAND) * WORD_BYTES);
                var constantIndex = load32(bytecodeAddress +
                                           (pc + SECOND_OPERAND) * WORD_BYTES);
                var constantSource = heapBase + constantCells +
                                     constantIndex * RecordLayout.VALUE_CELL_BYTES;
                var constantDestination = bytecodeRegisterCellAddress(
                    0, registerAddress, constantTargetOperand);
                copyValueCell(constantDestination, constantSource);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.GET_THIS) {
                var getThisTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var getThisTarget = registerAddress +
                    getThisTargetIndex * RecordLayout.VALUE_CELL_BYTES;
                var thisBindingCell = environmentThisCellKernel(heapBase, environment);
                if (thisBindingCell === 0) setValueCellReference(getThisTarget, globalObject);
                else copyValueCell(getThisTarget, thisBindingCell);
                pc = pc + TWO_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.ENTER_WITH) {
                var withSourceIndex = load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var withSource = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.ENTER_WITH, FIRST_OPERAND, withSourceIndex);
                var withSourceTag = valueCellTag(0, withSource);
                var withObject = 0;
                if (withSourceTag === VALUE_TAG_REFERENCE &&
                        objectReferenceIsObjectKernel(heapBase, valueCellReference(0, withSource)) !== 0) {
                    withObject = valueCellReference(0, withSource);
                } else {
                    if (withSourceTag === VALUE_TAG_UNDEFINED || withSourceTag === VALUE_TAG_NULL) return typeErrorAtInstructionKernel(
                        heapBase, state, frame, pc, opcode, initialBudget - budget,
                        stringSupport, RuntimeSupportLayout.TO_OBJECT_NULL_MESSAGE);
                    var withBox = engineScratchRightAddress(heapBase, state);
                    if (boxPrimitiveKernel(heapBase, state, withBox, withSource, stringSupport) === 0) return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, initialBudget - budget);
                    withObject = valueCellReference(0, withBox);
                }
                var withEnvironment = allocateObjectEnvironmentKernel(heapBase, state, environment, withObject);
                if (withEnvironment === 0) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, initialBudget - budget);
                environment = withEnvironment;
                setFrameEnvironment(heapBase, frame, environment);
                pc = pc + TWO_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.LEAVE_WITH) {
                if (environment === 0) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, initialBudget - budget);
                environment = environmentParent(heapBase, environment);
                setFrameEnvironment(heapBase, frame, environment);
                pc = pc + 1;
            } else if (opcode === Bytecode.GET_NAME_RECEIVER) {
                var receiverTargetIndex = load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var receiverNameIndex = load32(bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var receiverNameCell = constantCells + heapBase + receiverNameIndex * RecordLayout.VALUE_CELL_BYTES;
                if (valueCellTag(0, receiverNameCell) !== VALUE_TAG_REFERENCE) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, initialBudget - budget);
                if (recordType(heapBase, valueCellReference(0, receiverNameCell)) !== RecordLayout.HEAP_TYPE_STRING) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, initialBudget - budget);
                var resolvedReceiver = namedBindingObjectKernel(heapBase, state, environment, receiverNameCell, stringSupport, 1);
                if (resolvedReceiver === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, initialBudget - budget);
                var receiverDestination = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.GET_NAME_RECEIVER, FIRST_OPERAND, receiverTargetIndex);
                if (resolvedReceiver === 0) setValueCellUndefined(receiverDestination);
                else setValueCellReference(receiverDestination, resolvedReceiver);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.GET_GLOBAL || opcode === Bytecode.GET_NAME) {
                var globalTargetIndex = load32(
                    bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var globalConstantIndex = load32(
                    bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var globalKeyCell = heapBase + constantCells +
                                    globalConstantIndex * RecordLayout.VALUE_CELL_BYTES;
                if (load32(globalKeyCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var globalKey = load32(globalKeyCell + RecordLayout.VALUE_CELL_LOW);
                var globalProperty = 0;
                var namedBindingCell = 0;
                if (opcode === Bytecode.GET_NAME) {
                    var bindingObject = namedBindingObjectKernel(heapBase, state, environment, globalKeyCell, stringSupport, 0);
                    if (bindingObject === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, initialBudget - budget);
                    if (bindingObject !== 0) {
                        var bindingObjectCell = engineScratchRightAddress(heapBase, state);
                        setValueCellReference(bindingObjectCell, bindingObject);
                        var bindingGet = executeNamedPropertyGetKernel(heapBase, state, frame, pc, opcode,
                            initialBudget - budget, bindingObjectCell, globalKeyCell,
                            instructionRegisterCellAddress(0, registerAddress,
                                [Bytecode.GET_GLOBAL, Bytecode.GET_NAME], FIRST_OPERAND, globalTargetIndex),
                            stringSupport, arrayLengthKey, arrayPrototype, OwnDataProbeResult.NEEDS_FULL_LOOKUP);
                        if (bindingGet === PropertyInstructionResult.FRAME_ENTERED) return resumeEnteredPropertyFrameKernel(
                            heapBase, state, initialBudget - budget);
                        if (bindingGet !== PropertyInstructionResult.COMPLETED) return bindingGet;
                        globalProperty = PROPERTY_FOUND_SENTINEL;
                    } else {
                        namedBindingCell = resolveNamedBindingCellKernel(heapBase, state, environment, globalKey);
                        if (namedBindingCell === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedDiagnosticExitKernel(
                            heapBase, state, frame, pc, opcode, initialBudget - budget);
                    }
                }
                if (namedBindingCell !== 0) {
                    copyValueCell(instructionRegisterCellAddress(0, registerAddress,
                        [Bytecode.GET_GLOBAL, Bytecode.GET_NAME], FIRST_OPERAND, globalTargetIndex), namedBindingCell);
                    globalProperty = PROPERTY_FOUND_SENTINEL;
                } else if (globalProperty === 0) globalProperty = findCachedOwnObjectPropertyKernel(
                    heapBase, state, globalObject, globalKey, RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
                var globalAccessor = 0;
                if (globalProperty > 0) {
                    var globalPropertyDescriptor = ownPropertyEntryDescriptorKernel(
                        heapBase, globalObject, globalProperty);
                    if ((propertyDescriptorAttributes(0, globalPropertyDescriptor) &
                         RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
                        globalAccessor = 1;
                        globalProperty = 0;
                    } else {
                        var globalValue = propertyDescriptorValueCell(0, globalPropertyDescriptor);
                        var globalDestination = registerAddress +
                            globalTargetIndex * RecordLayout.VALUE_CELL_BYTES;
                        copyValueCell(globalDestination, globalValue);
                        globalProperty = PROPERTY_FOUND_SENTINEL;
                    }
                }
                if (globalProperty === 0) {
                    if (globalAccessor === 1 ||
                            namedPropertyOwnerKernel(heapBase, state, globalObject, globalKey) !== 0) {
                        var globalReceiver = engineScratchRightAddress(heapBase, state);
                        setValueCellReference(globalReceiver, globalObject);
                        var globalGet = executeNamedPropertyGetKernel(heapBase, state, frame, pc, opcode,
                            initialBudget - budget, globalReceiver, globalKeyCell,
                            instructionRegisterCellAddress(0, registerAddress,
                                [Bytecode.GET_GLOBAL, Bytecode.GET_NAME], FIRST_OPERAND, globalTargetIndex),
                            stringSupport, arrayLengthKey, arrayPrototype, OwnDataProbeResult.NEEDS_FULL_LOOKUP);
                        if (globalGet === PropertyInstructionResult.FRAME_ENTERED) return resumeEnteredPropertyFrameKernel(
                            heapBase, state, initialBudget - budget);
                        if (globalGet !== PropertyInstructionResult.COMPLETED) return globalGet;
                        pc = pc + THREE_WORD_INSTRUCTION;
                    } else {
                    var missingGlobalDestination = registerAddress +
                        globalTargetIndex * RecordLayout.VALUE_CELL_BYTES;
                    var referenceErrorRaised =
                        raiseReferenceErrorKernel(
                            heapBase, state, frame, missingGlobalDestination,
                            globalKey, stringSupport);
                    if (referenceErrorRaised === 0) {
                        return unsupportedExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                    frame = engineCurrentFrame(heapBase, state);
                    currentContext = frameContext(heapBase, frame);
                    currentProgram = frameProgram(heapBase, frame);
                    bytecodeAddress = executionBytecodeAddressKernel(
                        heapBase, state, currentProgram, stringSupport);
                    bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                    if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                        heapBase, state, frame, initialBudget - budget + 1);
                    constantCells = executionProgramConstantsKernel(
                        heapBase, state, currentProgram) + RecordLayout.VECTOR_CELLS;
                    globalObject = contextGlobal(
                        heapBase, currentContext);
                    framePC = frame + FRAME_PC;
                    registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
                    environment = frameEnvironment(heapBase, frame);
                    pc = frameSavedPC(heapBase, frame);
                    }
                } else {
                    pc = pc + THREE_WORD_INSTRUCTION;
                }
            } else if (opcode === Bytecode.SET_NAME) {
                var bindingSetNameIndex = load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var bindingSetSourceIndex = load32(bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var bindingSetName = heapBase + constantCells + bindingSetNameIndex * RecordLayout.VALUE_CELL_BYTES;
                var bindingSetSource = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.SET_NAME, SECOND_OPERAND, bindingSetSourceIndex);
                var bindingSetResult = setNamedBindingKernel(heapBase, state, frame, pc, opcode,
                    initialBudget - budget, environment, bindingSetName, bindingSetSource,
                    globalObject, stringSupport, arrayLengthKey, arrayPrototype);
                if (bindingSetResult === PropertyInstructionResult.FRAME_ENTERED) return resumeEnteredPropertyFrameKernel(
                    heapBase, state, initialBudget - budget);
                if (bindingSetResult !== PropertyInstructionResult.COMPLETED) return bindingSetResult;
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.SET_GLOBAL) {
                var setGlobalConstantIndex = load32(
                    bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var setGlobalSourceIndex = load32(
                    bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var setGlobalKeyCell = heapBase + constantCells +
                    setGlobalConstantIndex * RecordLayout.VALUE_CELL_BYTES;
                if (load32(setGlobalKeyCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var setGlobalKey = load32(setGlobalKeyCell + RecordLayout.VALUE_CELL_LOW);
                var setGlobalRecord = findCachedOwnObjectPropertyKernel(
                    heapBase, state, globalObject, setGlobalKey, RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
                var setGlobalDescriptor = 0;
                var setGlobalAttributes = 0;
                if (setGlobalRecord !== 0) {
                    setGlobalDescriptor = ownPropertyEntryDescriptorKernel(heapBase, globalObject, setGlobalRecord);
                    setGlobalAttributes = propertyDescriptorAttributes(0, setGlobalDescriptor);
                }
                if ((setGlobalAttributes & (PROPERTY_ATTRIBUTE_WRITABLE |
                        RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR)) === PROPERTY_ATTRIBUTE_WRITABLE) {
                    var setGlobalValue = propertyDescriptorValueCell(0, setGlobalDescriptor);
                    var setGlobalSource = registerAddress +
                        setGlobalSourceIndex * RecordLayout.VALUE_CELL_BYTES;
                    copyValueCell(setGlobalValue, setGlobalSource);
                } else {
                    /* A global binding is an object-environment reference.
                     * Missing own entries can inherit setters/read-only data;
                     * raw append would bypass [[CanPut]] and extensibility. */
                    var globalSet = setNamedBindingKernel(heapBase, state, frame, pc, opcode,
                        initialBudget - budget, 0, setGlobalKeyCell,
                        instructionRegisterCellAddress(0, registerAddress,
                            Bytecode.SET_GLOBAL, SECOND_OPERAND, setGlobalSourceIndex),
                        globalObject, stringSupport, arrayLengthKey, arrayPrototype);
                    if (globalSet === PropertyInstructionResult.FRAME_ENTERED) return resumeEnteredPropertyFrameKernel(
                        heapBase, state, initialBudget - budget);
                    if (globalSet !== PropertyInstructionResult.COMPLETED) return globalSet;
                }
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.MOVE) {
                var moveTargetOperand = load32(bytecodeAddress +
                                        (pc + FIRST_OPERAND) * WORD_BYTES);
                var moveSourceOperand = load32(bytecodeAddress +
                                             (pc + SECOND_OPERAND) * WORD_BYTES);
                var moveSource = bytecodeRegisterCellAddress(
                    0, registerAddress, moveSourceOperand);
                var moveDestination = bytecodeRegisterCellAddress(
                    0, registerAddress, moveTargetOperand);
                copyValueCell(moveDestination, moveSource);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.GET_PROPERTY) {
                var arrayGetTargetOperand = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var arrayGetObjectOperand = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var arrayGetKeyOperand = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var arrayGetObjectCell = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.GET_PROPERTY, SECOND_OPERAND, arrayGetObjectOperand);
                var arrayGetKeyCell = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.GET_PROPERTY, THIRD_OPERAND, arrayGetKeyOperand);
                if (propertyKeyNeedsConversionKernel(heapBase, arrayGetKeyCell) !== 0) {
                    if (enterPropertyOperationKernel(heapBase, state, frame, pc, PropertyOperation.GET,
                            instructionRegisterCellAddress(0, registerAddress, Bytecode.GET_PROPERTY,
                                FIRST_OPERAND, arrayGetTargetOperand),
                            arrayGetObjectCell, arrayGetKeyCell, 0, stringSupport, arrayPrototype) === 0) {
                        return unsupportedExitKernel(heapBase, state, frame, pc, opcode, initialBudget - budget);
                    }
                    return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                }
                var arrayGetSupported = 1;
                var arrayGetObjectTag = load32(arrayGetObjectCell);
                if (arrayGetObjectTag !== RecordLayout.VALUE_TAG_REFERENCE) {
                    if (arrayGetObjectTag === VALUE_TAG_UNDEFINED ||
                            arrayGetObjectTag === VALUE_TAG_NULL) {
                        return propertyAccessTypeErrorKernel(heapBase, state, frame,
                            pc, opcode, initialBudget - budget, stringSupport);
                    }
                    if (arrayGetObjectTag !== VALUE_TAG_INT32) {
                        if (arrayGetObjectTag !== VALUE_TAG_DOUBLE) {
                            if (arrayGetObjectTag !== VALUE_TAG_TRUE) {
                                if (arrayGetObjectTag !== VALUE_TAG_FALSE) {
                                    arrayGetSupported = 0;
                                }
                            }
                        }
                    }
                }
                var arrayGetKeyTag = load32(arrayGetKeyCell);
                var arrayGetIndex = 0;
                if (arrayGetKeyTag === VALUE_TAG_INT32) {
                    arrayGetIndex = load32(arrayGetKeyCell + RecordLayout.VALUE_CELL_LOW);
                    if (arrayGetSupported === 1 && arrayGetIndex < 0) arrayGetSupported = 3;
                } else if (arrayGetKeyTag === VALUE_TAG_DOUBLE) {
                    if (arrayGetSupported === 1 && negativeNumericPropertyKeyKernel(arrayGetKeyCell) === 1) {
                        arrayGetSupported = 3;
                    } else {
                    arrayGetIndex = toInt32F64(loadNumberF64(
                        arrayGetKeyCell + RecordLayout.VALUE_CELL_LOW, arrayGetKeyTag));
                    setEngineScratchLeft(heapBase, state, arrayGetIndex);
                    if (equalF64(loadNumberF64(
                            arrayGetKeyCell + RecordLayout.VALUE_CELL_LOW, arrayGetKeyTag),
                            loadI32F64(engineScratchLeftAddress(
                                heapBase, state))) === 0) {
                        if (arrayGetSupported === 1) arrayGetSupported = 3;
                    }
                    }
                } else if (arrayGetKeyTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    /* A string key selects named lookup only after the
                     * receiver has passed ToObject's null/undefined guard. */
                    if (recordType(heapBase, valueCellReference(0, arrayGetKeyCell)) === RecordLayout.HEAP_TYPE_STRING) {
                        arrayGetIndex = propertyKeyIndexKernel(heapBase, valueCellReference(0, arrayGetKeyCell));
                        if (arrayGetSupported === 1 && arrayGetIndex < 0) arrayGetSupported = 3;
                    } else if (arrayGetSupported === 1) arrayGetSupported = 3;
                } else {
                    if (arrayGetSupported === 1) arrayGetSupported = 3;
                }
                var arrayGetObject = valueCellReference(0, arrayGetObjectCell);
                var arrayGetOriginalObjectType = 0;
                if (arrayGetObjectTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    arrayGetOriginalObjectType = recordType(
                        heapBase, arrayGetObject);
                } else if (arrayGetSupported !== 0) {
                    var primitivePrototypeIndex =
                        RuntimeSupportLayout.NUMBER_PROTOTYPE;
                    if (arrayGetObjectTag === VALUE_TAG_TRUE) {
                        primitivePrototypeIndex =
                            RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
                    } else if (arrayGetObjectTag === VALUE_TAG_FALSE) {
                        primitivePrototypeIndex =
                            RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
                    }
                    var primitivePrototypeCell = vectorCellAddress(
                        heapBase, stringSupport, primitivePrototypeIndex);
                    arrayGetObject = valueCellReference(
                        0, primitivePrototypeCell);
                    arrayGetOriginalObjectType = RecordLayout.HEAP_TYPE_OBJECT;
                }
                if (arrayGetSupported === 1) {
                    var arrayGetObjectType = recordType(
                        heapBase, arrayGetObject);
                    if (arrayGetObjectType === RecordLayout.HEAP_TYPE_STRING) {
                        var indexedStringTarget = instructionRegisterCellAddress(
                            0, registerAddress, Bytecode.GET_PROPERTY, FIRST_OPERAND, arrayGetTargetOperand);
                        var indexedStringLength = stringLength(
                            heapBase, arrayGetObject);
                        if (arrayGetIndex >= indexedStringLength) {
                            setValueCellUndefined(indexedStringTarget);
                            arrayGetSupported = 4;
                        } else {
                            var indexedStringCode = stringCharacterCodeUnit(
                                heapBase, arrayGetObject,
                                arrayGetIndex) & 65535;
                            if (indexedStringCode < 256) {
                                copyValueCell(indexedStringTarget,
                                    vectorCellAddress(heapBase, stringSupport,
                                        STRING_SUPPORT_ASCII_BASE +
                                        indexedStringCode));
                                arrayGetSupported = 4;
                            } else {
                                var indexedStringBytes =
                                    (STRING_CHARS + 2 + 7) & -8;
                                if (reserveNativeAllocationKernel(
                                        heapBase, state,
                                        indexedStringBytes) === 0) {
                                    return unsupportedExitKernel(
                                        heapBase, state, frame, pc, opcode,
                                        (initialBudget - budget));
                                }
                                var indexedString = engineHeapBump(
                                    heapBase, state);
                                if (indexedString + indexedStringBytes >
                                        engineHeapLimit(heapBase, state)) {
                                    return unsupportedExitKernel(
                                        heapBase, state, frame, pc, opcode,
                                        (initialBudget - budget));
                                }
                                setRecordType(heapBase, indexedString,
                                    RecordLayout.HEAP_TYPE_STRING);
                                setRecordSize(heapBase, indexedString,
                                    indexedStringBytes);
                                setRecordMark(heapBase, indexedString, 0);
                                setRecordFlags(heapBase, indexedString, 0);
                                setStringLength(heapBase, indexedString, 1);
                                initializeUnhashedStringKernel(heapBase, indexedString);
                                setStringCharacterByte(
                                    heapBase, indexedString, 0,
                                    indexedStringCode & 255);
                                setStringCharacterByte(
                                    heapBase, indexedString, 1,
                                    (indexedStringCode >>> 8) & 255);
                                setEngineHeapBump(heapBase, state,
                                    indexedString + indexedStringBytes);
                                setValueCellReference(
                                    indexedStringTarget, indexedString);
                                arrayGetSupported = 4;
                            }
                        }
                    } else if (arrayGetObjectType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                        var arrayGetViewKind = bufferViewKind(
                            heapBase, arrayGetObject);
                        if (arrayGetViewKind !== BUFFER_KIND_ARRAY_BUFFER) {
                            arrayGetSupported = 2;
                        } else arrayGetSupported = 0;
                    } else if (arrayGetObjectType !== RecordLayout.HEAP_TYPE_ARRAY) {
                        if (arrayGetObjectType === RecordLayout.HEAP_TYPE_OBJECT) {
                            arrayGetSupported = 5;
                        } else arrayGetSupported = 0;
                    }
                }
                if (arrayGetSupported === 3) {
                    var namedGetKey = propertyNameReferenceKernel(
                        heapBase, state, arrayGetKeyCell, stringSupport, platformServices);
                    if (namedGetKey === 0) arrayGetSupported = 0;
                }
                if (arrayGetSupported <= 2) {
                    if (arrayGetIndex < 0) arrayGetSupported = 0;
                }
                var arrayGetTarget = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.GET_PROPERTY, FIRST_OPERAND, arrayGetTargetOperand);
                var indexedGetterEntered = 0;
                var arrayGetVector = 0, arrayGetLength = 0;
                if (arrayGetSupported === 1 && arrayGetOriginalObjectType === RecordLayout.HEAP_TYPE_ARRAY && arrayGetIndex >= 0) {
                    arrayGetVector = arrayElements(heapBase, arrayGetObject);
                    arrayGetLength = vectorLength(heapBase, arrayGetVector);
                    var indexedOwner = arrayGetObject, indexedDescriptor = 0, inheritedIndexedCell = 0;
                    if (arrayPropertyHead(heapBase, arrayGetObject) !== 0) indexedDescriptor = indexedOwnPropertyDescriptorKernel(
                        heapBase, state, arrayGetObject, arrayGetIndex);
                    var indexedDensePresent = 0;
                    if (arrayGetIndex < arrayGetLength && valueCellTag(0,
                            vectorCellAddress(heapBase, arrayGetVector, arrayGetIndex)) !== 0) indexedDensePresent = 1;
                    if (indexedDescriptor === 0 && indexedDensePresent === 0) {
                        indexedOwner = objectPrototypeReferenceKernel(heapBase, arrayGetObject);
                        while (indexedOwner !== 0 && indexedDescriptor === 0 && inheritedIndexedCell === 0) {
                            indexedDescriptor = indexedOwnPropertyDescriptorKernel(heapBase, state, indexedOwner, arrayGetIndex);
                            if (indexedDescriptor === 0 && recordType(heapBase, indexedOwner) === RecordLayout.HEAP_TYPE_ARRAY) {
                                var inheritedElements = arrayElements(heapBase, indexedOwner);
                                if (arrayGetIndex < vectorLength(heapBase, inheritedElements)) {
                                    var inheritedCell = vectorCellAddress(heapBase, inheritedElements, arrayGetIndex);
                                    if (valueCellTag(0, inheritedCell) !== 0) inheritedIndexedCell = inheritedCell;
                                }
                            }
                            if (indexedDescriptor === 0 && inheritedIndexedCell === 0) indexedOwner = objectPrototypeReferenceKernel(heapBase, indexedOwner);
                        }
                    }
                    if (inheritedIndexedCell !== 0) {
                        copyValueCell(arrayGetTarget, inheritedIndexedCell);
                        arrayGetSupported = 4;
                    }
                    if (indexedDescriptor !== 0) {
                        var indexedDescriptorCell = propertyDescriptorValueCell(0, indexedDescriptor);
                        if ((propertyDescriptorAttributes(0, indexedDescriptor) &
                             RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
                            if (valueCellTag(0, indexedDescriptorCell) === VALUE_TAG_UNDEFINED) {
                                setValueCellUndefined(arrayGetTarget);
                            } else {
                                indexedGetterEntered = enterPropertyGetterKernel(
                                    heapBase, state, frame, indexedDescriptorCell,
                                    arrayGetTarget, currentContext, stringSupport,
                                    arrayPrototype, bytecodeAddress, registerAddress, pc,
                                    arrayGetObjectCell, FOUR_WORD_INSTRUCTION);
                                if (indexedGetterEntered !== 1) {
                                    return unsupportedDiagnosticExitKernel(
                                        heapBase, state, frame, pc, opcode, initialBudget - budget);
                                }
                            }
                        } else {
                            var indexedMappedCell = 0;
                            if (recordType(heapBase, indexedOwner) === RecordLayout.HEAP_TYPE_ARRAY) indexedMappedCell = argumentsMappedCellKernel(
                                heapBase, indexedOwner, arrayGetIndex);
                            if (indexedMappedCell !== 0) indexedDescriptorCell = indexedMappedCell;
                            copyValueCell(arrayGetTarget, indexedDescriptorCell);
                        }
                        arrayGetSupported = 4;
                    }
                }
                if (arrayGetSupported === 5) {
                    var indexedWrapper = primitiveWrapperValueCellKernel(heapBase, arrayGetObject, stringSupport);
                    var indexedWrappedString = 0;
                    if (indexedWrapper !== 0 && valueCellTag(0, indexedWrapper) === VALUE_TAG_REFERENCE) {
                        var indexedWrappedValue = valueCellReference(0, indexedWrapper);
                        if (recordType(heapBase, indexedWrappedValue) === RecordLayout.HEAP_TYPE_STRING &&
                                arrayGetIndex >= 0 && arrayGetIndex < stringLength(heapBase, indexedWrappedValue)) indexedWrappedString = indexedWrappedValue;
                    }
                    if (indexedWrappedString !== 0) arrayGetSupported = stringIndexedValueKernel(
                        heapBase, state, arrayGetTarget, indexedWrappedString, arrayGetIndex, stringSupport);
                    else arrayGetSupported = numericPropertyAccessKernel(
                        heapBase, state, arrayGetTarget, arrayGetObject, arrayGetIndex, 0, NUMERIC_PROPERTY_READ);
                    if (arrayGetSupported === 1) arrayGetSupported = 4;
                    else {
                        /* Numeric probes handle data properties only. An
                         * accessor still needs ordinary lookup so its getter
                         * executes with the original receiver. */
                        namedGetKey = propertyNameReferenceKernel(heapBase,
                            state, arrayGetKeyCell, stringSupport, platformServices);
                        arrayGetSupported = 0;
                        if (namedGetKey !== 0) arrayGetSupported = 3;
                    }
                }
                if (arrayGetSupported === 3) {
                    var normalizedGetKey = engineScratchLeftAddress(heapBase, state);
                    setValueCellReference(normalizedGetKey, namedGetKey);
                    var namedOwnProbe = tryOwnDataPropertyGetKernel(heapBase, state,
                        arrayGetObjectCell, normalizedGetKey, arrayGetTarget);
                    var namedGetResult = PropertyInstructionResult.COMPLETED;
                    if (namedOwnProbe !== OwnDataProbeResult.COMPLETED) {
                        namedGetResult = executeNamedPropertyGetKernel(heapBase, state, frame, pc, opcode,
                            initialBudget - budget, arrayGetObjectCell, normalizedGetKey, arrayGetTarget,
                            stringSupport, arrayLengthKey, arrayPrototype, namedOwnProbe);
                    }
                    if (namedGetResult === PropertyInstructionResult.FRAME_ENTERED) {
                        return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                    }
                    if (namedGetResult !== PropertyInstructionResult.COMPLETED) return namedGetResult;
                    arrayGetSupported = 4;
                }
                if (arrayGetSupported === 0) {
                    var rejectedReceiverKind = arrayGetObjectTag;
                    var rejectedKeyKind = arrayGetKeyTag;
                    if (rejectedReceiverKind === RecordLayout.VALUE_TAG_REFERENCE) {
                        rejectedReceiverKind = CALL_DIAGNOSTIC_REFERENCE_KIND_BASE +
                            recordType(heapBase, valueCellReference(0, arrayGetObjectCell));
                    }
                    if (rejectedKeyKind === RecordLayout.VALUE_TAG_REFERENCE) {
                        rejectedKeyKind = CALL_DIAGNOSTIC_REFERENCE_KIND_BASE +
                            recordType(heapBase, valueCellReference(0, arrayGetKeyCell));
                    }
                    setEngineCallRejectReason(heapBase, state,
                        CALL_DIAGNOSTIC_PROPERTY_PAIR_BASE +
                        rejectedReceiverKind * CALL_DIAGNOSTIC_VALUE_KIND_RADIX +
                        rejectedKeyKind);
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                if (arrayGetSupported === 4) {
                    /* Named lookup already populated the target cell. */
                } else if (arrayGetSupported === 2) {
                    var indexedBufferLength = bufferViewLength(
                        heapBase, arrayGetObject);
                    if (arrayGetIndex >= indexedBufferLength) {
                        setValueCellUndefined(arrayGetTarget);
                    } else {
                        var indexedBufferBacking = bufferViewBacking(
                            heapBase, arrayGetObject);
                        var indexedBufferPointer = bufferBackingPointer(
                            heapBase, indexedBufferBacking);
                        if (indexedBufferPointer === 0) {
                            return unsupportedExitKernel(
                                heapBase, state, frame, pc, opcode,
                                (initialBudget - budget));
                        }
                        var indexedViewKind = bufferViewKind(
                            heapBase, arrayGetObject);
                        var indexedViewAddress = indexedBufferPointer +
                            bufferViewOffset(heapBase, arrayGetObject);
                        var indexedViewValue = 0;
                        var indexedByteView = 0;
                        if (indexedViewKind === BUFFER_KIND_NATIVE) indexedByteView = 1;
                        if (indexedViewKind === BUFFER_KIND_UINT8) indexedByteView = 1;
                        if (indexedViewKind === BUFFER_KIND_INT8) indexedByteView = 1;
                        if (indexedViewKind === BUFFER_KIND_UINT8_CLAMPED) indexedByteView = 1;
                        if (indexedByteView === 1) {
                            indexedViewValue = loadRaw8(
                                indexedViewAddress + arrayGetIndex);
                            if (indexedViewKind === BUFFER_KIND_INT8) {
                                if ((indexedViewValue & 128) !== 0) {
                                    indexedViewValue = indexedViewValue - 256;
                                }
                            }
                        } else if (indexedViewKind === BUFFER_KIND_UINT16) {
                            indexedViewAddress = indexedViewAddress +
                                arrayGetIndex * 2;
                            indexedViewValue = loadRaw8(indexedViewAddress) |
                                (loadRaw8(indexedViewAddress + 1) << 8);
                        } else if (indexedViewKind === BUFFER_KIND_INT16) {
                            indexedViewAddress = indexedViewAddress +
                                arrayGetIndex * 2;
                            indexedViewValue = loadRaw8(indexedViewAddress) |
                                (loadRaw8(indexedViewAddress + 1) << 8);
                            if ((indexedViewValue & 32768) !== 0) {
                                indexedViewValue = indexedViewValue - 65536;
                            }
                        } else if (indexedViewKind === BUFFER_KIND_UINT32) {
                            indexedViewValue = loadRaw32(indexedViewAddress +
                                arrayGetIndex * 4);
                        } else if (indexedViewKind === BUFFER_KIND_INT32) {
                            indexedViewValue = loadRaw32(indexedViewAddress +
                                arrayGetIndex * 4);
                        }
                        if (indexedViewKind === BUFFER_KIND_FLOAT32) {
                            setValueCellDoubleBits(arrayGetTarget, 0, 0);
                            storeF64(arrayGetTarget + RecordLayout.VALUE_CELL_LOW,
                                loadRawF32(indexedViewAddress + arrayGetIndex * 4));
                        } else if (indexedViewKind === BUFFER_KIND_FLOAT64) {
                            store32(arrayGetTarget, VALUE_TAG_DOUBLE);
                            storeF64(arrayGetTarget + RecordLayout.VALUE_CELL_LOW,
                                loadF64(indexedViewAddress + arrayGetIndex * 8));
                        } else {
                            var indexedViewStored = 0;
                            if (indexedViewKind === BUFFER_KIND_UINT32) {
                                if (indexedViewValue < 0) {
                                    var indexedUnsignedMantissa =
                                        indexedViewValue & IEEE754_ABSOLUTE_MASK;
                                    setValueCellDoubleBits(arrayGetTarget, indexedUnsignedMantissa <<
                                        UINT32_MANTISSA_LOW_SHIFT,
                                        POSITIVE_2147483648_HIGH |
                                        (indexedUnsignedMantissa >>>
                                         UINT32_MANTISSA_HIGH_SHIFT));
                                    indexedViewStored = 1;
                                }
                            }
                            if (indexedViewStored === 0) {
                                setValueCellInt32(arrayGetTarget, indexedViewValue);
                            }
                        }
                    }
                    /* Consume a following conversion only after the original
                     * read has completed. Keep that result cell intact unless
                     * the next instruction itself overwrites it. */
                    var indexedConversionPC = pc + FOUR_WORD_INSTRUCTION;
                    if (budget > 1 && gcStressInterval === 0 &&
                        indexedConversionPC + THREE_WORD_INSTRUCTION <=
                            bytecodeWordCount) {
                        if (bytecodePayloadWord(0, bytecodeAddress,
                                indexedConversionPC) === Bytecode.TO_INT32 &&
                            bytecodePayloadWord(0, bytecodeAddress,
                                indexedConversionPC + SECOND_OPERAND) ===
                                    arrayGetTargetOperand) {
                            var indexedConversionTarget = bytecodeRegisterCellAddress(
                                0, registerAddress, bytecodePayloadWord(
                                    0, bytecodeAddress,
                                    indexedConversionPC + FIRST_OPERAND));
                            if (PROFILE_OPCODES !== 0) {
                                recordOpcodeOperandTagsKernel(heapBase, state,
                                    Bytecode.TO_INT32, valueCellTag(0, arrayGetTarget), -1);
                            }
                            if (primitiveCellToInt32Kernel(indexedConversionTarget,
                                    arrayGetTarget) === 1) {
                                pc = pc + THREE_WORD_INSTRUCTION;
                                budget = budget - 1;
                                if (PROFILE_OPCODES !== 0) {
                                    setOpcodeExecutionCount(heapBase, state, Bytecode.TO_INT32,
                                        opcodeExecutionCount(heapBase, state,
                                            Bytecode.TO_INT32) + 1);
                                }
                            }
                        }
                    }
                } else {
                if (arrayGetIndex >= arrayGetLength) {
                    setValueCellUndefined(arrayGetTarget);
                } else {
                    var arrayGetSource = heapBase + arrayGetVector +
                        RecordLayout.VECTOR_CELLS + arrayGetIndex * RecordLayout.VALUE_CELL_BYTES;
                    var arrayGetTag = load32(arrayGetSource);
                    if (arrayGetTag === 0) {
                        setValueCellUndefined(arrayGetTarget);
                    } else {
                        var mappedArgumentSource =
                            argumentsMappedCellKernel(
                                heapBase, arrayGetObject, arrayGetIndex);
                        if (mappedArgumentSource !== 0) {
                            arrayGetSource = mappedArgumentSource;
                            arrayGetTag = load32(arrayGetSource);
                        }
                        copyValueCell(arrayGetTarget, arrayGetSource);
                    }
                }
                }
                if (indexedGetterEntered === 1) {
                    frame = engineCurrentFrame(heapBase, state);
                    currentContext = frameContext(heapBase, frame);
                    currentProgram = frameProgram(heapBase, frame);
                    bytecodeAddress = executionBytecodeAddressKernel(
                        heapBase, state, currentProgram, stringSupport);
                    bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                    if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                        heapBase, state, frame, initialBudget - budget + 1);
                    constantCells = executionProgramConstantsKernel(
                        heapBase, state, currentProgram) + RecordLayout.VECTOR_CELLS;
                    globalObject = contextGlobal(heapBase, currentContext);
                    framePC = frame + FRAME_PC;
                    registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
                    environment = frameEnvironment(heapBase, frame);
                    pc = 0;
                } else pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.SET_PROPERTY &&
                    (nonnegativeNumericPropertyKeyKernel(instructionRegisterCellAddress(0, registerAddress,
                        Bytecode.SET_PROPERTY, SECOND_OPERAND,
                        load32(bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES))) === 1 ||
                     nonnegativeStringIndexPropertyKeyKernel(heapBase,
                        instructionRegisterCellAddress(0, registerAddress, Bytecode.SET_PROPERTY, SECOND_OPERAND,
                            bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND))) !== 0)) {
                /* Numeric indexing stays on the dense/typed-array path.
                 * All other keys share the named-write dispatch below.
                 * SET_PROPERTY operands remain canonical register indices
                 * even when the read/arithmetic families are predecoded. */
                var arraySetObjectIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var arraySetKeyIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var arraySetSourceIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var arraySetObjectCell = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.SET_PROPERTY, FIRST_OPERAND, arraySetObjectIndex);
                var arraySetKeyCell = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.SET_PROPERTY, SECOND_OPERAND, arraySetKeyIndex);
                var arraySetSupported = 1;
                if (load32(arraySetObjectCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
                    arraySetSupported = 0;
                }
                var arraySetKeyTag = load32(arraySetKeyCell);
                var arraySetIndex = 0;
                if (arraySetKeyTag === VALUE_TAG_INT32) {
                    arraySetIndex = load32(arraySetKeyCell + RecordLayout.VALUE_CELL_LOW);
                } else if (arraySetKeyTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    arraySetIndex = propertyKeyIndexKernel(heapBase, valueCellReference(0, arraySetKeyCell));
                } else if (arraySetKeyTag === VALUE_TAG_DOUBLE) {
                    arraySetIndex = toInt32F64(loadNumberF64(
                        arraySetKeyCell + RecordLayout.VALUE_CELL_LOW, arraySetKeyTag));
                    setEngineScratchLeft(heapBase, state, arraySetIndex);
                    if (equalF64(loadNumberF64(
                            arraySetKeyCell + RecordLayout.VALUE_CELL_LOW, arraySetKeyTag),
                            loadI32F64(engineScratchLeftAddress(
                                heapBase, state))) === 0) {
                        arraySetSupported = 0;
                    }
                } else arraySetSupported = 0;
                var arraySetObject = load32(
                    arraySetObjectCell + RecordLayout.VALUE_CELL_LOW);
                if (arraySetSupported === 1) {
                    var arraySetObjectType = recordType(
                        heapBase, arraySetObject);
                    if (arraySetObjectType === RecordLayout.HEAP_TYPE_OBJECT) {
                        var arraySetWrapped = primitiveWrapperValueCellKernel(heapBase, arraySetObject, stringSupport);
                        if (arraySetWrapped !== 0 && valueCellTag(0, arraySetWrapped) === VALUE_TAG_REFERENCE) {
                            var arraySetWrappedValue = valueCellReference(0, arraySetWrapped);
                            if (recordType(heapBase, arraySetWrappedValue) === RecordLayout.HEAP_TYPE_STRING &&
                                    arraySetIndex >= 0 && arraySetIndex < stringLength(heapBase, arraySetWrappedValue)) return rejectedPropertyWriteKernel(
                                heapBase, state, frame, pc, opcode, initialBudget - budget, stringSupport,
                                FOUR_WORD_INSTRUCTION, PropertyWriteAction.NON_WRITABLE);
                        }
                    }
                    if (arraySetObjectType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                        var arraySetViewKind = bufferViewKind(
                            heapBase, arraySetObject);
                        if (arraySetViewKind !== BUFFER_KIND_ARRAY_BUFFER) {
                            arraySetSupported = 2;
                        } else arraySetSupported = 0;
                    } else if (arraySetObjectType !== RecordLayout.HEAP_TYPE_ARRAY) {
                        if (arraySetObjectType === RecordLayout.HEAP_TYPE_OBJECT) {
                            var numericSetResult = numericPropertyAccessKernel(
                                heapBase, state, 0, arraySetObject,
                                arraySetIndex, instructionRegisterCellAddress(
                                    0, registerAddress, Bytecode.SET_PROPERTY, THIRD_OPERAND, arraySetSourceIndex),
                                NUMERIC_PROPERTY_WRITE);
                            if (numericSetResult === 1) {
                                arraySetSupported = 3;
                            } else arraySetSupported = 0;
                        } else arraySetSupported = 0;
                    }
                }
                /* Ordinary-object writes above have already converted the
                 * signed integer to a property name. Only indexed storage
                 * must reject a negative offset. */
                if (arraySetSupported <= 2 && arraySetIndex < 0) {
                    arraySetSupported = 0;
                }
                var arraySetVector = 0;
                if (arraySetSupported === 1) {
                    if (objectIsExtensibleKernel(heapBase, arraySetObject) === 0) arraySetSupported = 0;
                    else if (arrayPropertyHead(heapBase, arraySetObject) !== 0) {
                        if (indexedOwnPropertyDescriptorKernel(heapBase, state, arraySetObject, arraySetIndex) !== 0) arraySetSupported = 0;
                        else if (arrayReserved(heapBase, arraySetObject) === 0 &&
                                (arrayLength(heapBase, arraySetObject) >= 0 &&
                                 arraySetIndex >= arrayLength(heapBase, arraySetObject))) {
                            var setLengthEntry = findOwnPropertyEntryKernel(heapBase, state, arraySetObject, arrayLengthKey);
                            if (setLengthEntry !== 0 && (ownPropertyEntryAttributesKernel(heapBase,
                                    arraySetObject, setLengthEntry) & PROPERTY_ATTRIBUTE_WRITABLE) === 0) arraySetSupported = 0;
                        }
                    }
                }
                if (arraySetSupported === 1) {
                    arraySetVector = arrayElements(heapBase, arraySetObject);
                    var arraySetCapacity = vectorCapacity(
                        heapBase, arraySetVector);
                    if (denseArrayIndexKernel(arraySetIndex, arraySetCapacity,
                            engineNativeMaximumLimit(heapBase, state),
                            RecordLayout.VALUE_CELL_BYTES) === 0) arraySetSupported = 0;
                }
                if (arraySetSupported === 1) {
                    if (arraySetIndex >= arraySetCapacity) {
                        /* Representation policy already selected dense
                         * storage. An allocation-pressure miss is not a
                         * reason to install indexed descriptors permanently:
                         * leave the write uncommitted, collect/grow and retry.
                         * Share the constructor/intrinsic growth transaction. */
                        if (ensureArrayCapacityKernel(heapBase, state,
                                arraySetObject, arraySetIndex + 1) === 0) {
                            return unsupportedExitKernel(heapBase, state,
                                frame, pc, opcode, initialBudget - budget);
                        }
                        arraySetVector = arrayElements(heapBase, arraySetObject);
                    }
                }
                var arraySetSource = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.SET_PROPERTY, THIRD_OPERAND, arraySetSourceIndex);
                if (arraySetSupported === 1) {
                    var argumentEnvironment = arrayReserved(heapBase, arraySetObject);
                    if (argumentEnvironment !== 0 && argumentEnvironment !== RecordLayout.ARGUMENTS_UNMAPPED_ENVIRONMENT) {
                        var argumentPresent = 0;
                        if (arraySetIndex < vectorLength(heapBase, arraySetVector)) {
                            if (valueCellTag(0, vectorCellAddress(heapBase, arraySetVector, arraySetIndex)) !== 0) argumentPresent = 1;
                        }
                        if (argumentPresent === 0) {
                            if (detachArgumentMappingKernel(heapBase, state, arraySetObject, arraySetIndex) === 0) {
                                return unsupportedExitKernel(heapBase, state, frame, pc, opcode, initialBudget - budget);
                            }
                        }
                    }
                    var mappedArgumentDestination =
                        argumentsMappedCellKernel(
                            heapBase, arraySetObject, arraySetIndex);
                    var arraySetLength = vectorLength(
                        heapBase, arraySetVector);
                    /* Recycled vectors retain their old bytes.  Extending a
                     * sparse array must clear the intervening cells to the
                     * internal absent-element tag (zero).  An explicit ES
                     * `undefined` value is still an existing property and
                     * therefore cannot represent a hole for `in`, key
                     * enumeration, or hasOwnProperty. */
                    var arraySetHole = arraySetLength;
                    while (arraySetHole < arraySetIndex) {
                        var arraySetHoleCell = heapBase + arraySetVector +
                            RecordLayout.VECTOR_CELLS +
                            arraySetHole * RecordLayout.VALUE_CELL_BYTES;
                        setValueCellTag(0, arraySetHoleCell, 0);
                        arraySetHole = arraySetHole + 1;
                    }
                    var arraySetDestination = heapBase + arraySetVector +
                        RecordLayout.VECTOR_CELLS + arraySetIndex * RecordLayout.VALUE_CELL_BYTES;
                    copyValueCell(arraySetDestination, arraySetSource);
                    if (mappedArgumentDestination !== 0) {
                        copyValueCell(mappedArgumentDestination,
                                      arraySetSource);
                    }
                    if (arraySetIndex >= arraySetLength) {
                        setVectorLength(heapBase, arraySetVector,
                                        arraySetIndex + 1);
                    }
                    if (arrayLength(heapBase, arraySetObject) >= 0 &&
                            arraySetIndex >= arrayLength(heapBase, arraySetObject)) {
                        setArrayLength(heapBase, arraySetObject, arraySetIndex + 1);
                    }
                } else if (arraySetSupported === 2) {
                    var indexedSetViewKind = bufferViewKind(heapBase, arraySetObject);
                    var indexedSetBufferLength = bufferViewLength(
                        heapBase, arraySetObject);
                    var indexedSetBufferValid = 1;
                    if (arraySetIndex >= indexedSetBufferLength) {
                        /* Node silently ignores an indexed write outside the
                         * Buffer view. */
                        indexedSetBufferValid = 2;
                    }
                    var indexedSetBufferBacking = bufferViewBacking(
                        heapBase, arraySetObject);
                    var indexedSetBufferPointer = bufferBackingPointer(
                        heapBase, indexedSetBufferBacking);
                    if (indexedSetBufferPointer === 0) {
                        indexedSetBufferValid = 0;
                    }
                    var indexedSetBufferTag = load32(arraySetSource);
                    if (indexedSetBufferTag !== VALUE_TAG_INT32) {
                        if (indexedSetBufferTag !== VALUE_TAG_DOUBLE &&
                                indexedSetViewKind !== BUFFER_KIND_UINT8_CLAMPED) {
                            indexedSetBufferValid = 0;
                        }
                    }
                    if (indexedSetBufferValid === 0) {
                        return unsupportedExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                    if (indexedSetBufferValid === 1) {
                        var indexedSetValue = 0;
                        if (indexedSetViewKind === BUFFER_KIND_UINT8_CLAMPED) {
                            indexedSetValue = clampedByteValueKernel(arraySetSource);
                            if (indexedSetValue < 0) return unsupportedExitKernel(
                                heapBase, state, frame, pc, opcode, initialBudget - budget);
                        } else if (indexedSetBufferTag === VALUE_TAG_INT32) {
                            indexedSetValue = valueCellInt32(0, arraySetSource);
                        } else indexedSetValue = doubleCellToInt32Kernel(arraySetSource);
                        var indexedSetAddress = indexedSetBufferPointer +
                            bufferViewOffset(heapBase, arraySetObject);
                        var indexedSetByteView = 0;
                        if (indexedSetViewKind === BUFFER_KIND_NATIVE) indexedSetByteView = 1;
                        if (indexedSetViewKind === BUFFER_KIND_UINT8) indexedSetByteView = 1;
                        if (indexedSetViewKind === BUFFER_KIND_INT8) indexedSetByteView = 1;
                        if (indexedSetViewKind === BUFFER_KIND_UINT8_CLAMPED) indexedSetByteView = 1;
                        if (indexedSetByteView === 1) {
                            storeRaw8(indexedSetAddress + arraySetIndex,
                                      indexedSetValue);
                        } else if (indexedSetViewKind === BUFFER_KIND_UINT16) {
                            indexedSetAddress = indexedSetAddress +
                                arraySetIndex * 2;
                            storeRaw8(indexedSetAddress, indexedSetValue);
                            storeRaw8(indexedSetAddress + 1,
                                      indexedSetValue >>> 8);
                        } else if (indexedSetViewKind === BUFFER_KIND_INT16) {
                            indexedSetAddress = indexedSetAddress +
                                arraySetIndex * 2;
                            storeRaw8(indexedSetAddress, indexedSetValue);
                            storeRaw8(indexedSetAddress + 1,
                                      indexedSetValue >>> 8);
                        } else if (indexedSetViewKind === BUFFER_KIND_UINT32) {
                            storeRaw32(indexedSetAddress + arraySetIndex * 4,
                                       indexedSetValue);
                        } else if (indexedSetViewKind === BUFFER_KIND_INT32) {
                            storeRaw32(indexedSetAddress + arraySetIndex * 4,
                                       indexedSetValue);
                        } else if (indexedSetViewKind === BUFFER_KIND_FLOAT32) {
                            storeRawF32(indexedSetAddress + arraySetIndex * 4,
                                loadNumberF64(arraySetSource + RecordLayout.VALUE_CELL_LOW,
                                              indexedSetBufferTag));
                        } else if (indexedSetViewKind === BUFFER_KIND_FLOAT64) {
                            storeF64(indexedSetAddress + arraySetIndex * 8,
                                loadNumberF64(arraySetSource + RecordLayout.VALUE_CELL_LOW,
                                              indexedSetBufferTag));
                        }
                    }
                } else if (arraySetSupported !== 3) {
                    var sparseSetResult = executeNamedPropertySetKernel(heapBase, state,
                        frame, pc, opcode, initialBudget - budget, arraySetObjectCell,
                        arraySetKeyCell, instructionRegisterCellAddress(0, registerAddress,
                            Bytecode.SET_PROPERTY, THIRD_OPERAND, arraySetSourceIndex),
                        stringSupport, arrayLengthKey, arrayPrototype, InstructionWords.SET_PROPERTY);
                    if (sparseSetResult === PropertyInstructionResult.FRAME_ENTERED) {
                        return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                    }
                    if (sparseSetResult !== PropertyInstructionResult.COMPLETED) return sparseSetResult;
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.SET_PROPERTY_CONST || opcode === Bytecode.SET_PROPERTY) {
                var setPropertyObjectIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var setPropertyKeyIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var setPropertySourceIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var setPropertyObjectCell = instructionRegisterCellAddress(
                    0, registerAddress, [Bytecode.SET_PROPERTY, Bytecode.SET_PROPERTY_CONST],
                    FIRST_OPERAND, setPropertyObjectIndex);
                var setPropertyKeyCell = heapBase + constantCells +
                    setPropertyKeyIndex * RecordLayout.VALUE_CELL_BYTES;
                if (opcode === Bytecode.SET_PROPERTY) {
                    setPropertyKeyCell = instructionRegisterCellAddress(
                        0, registerAddress, Bytecode.SET_PROPERTY,
                        SECOND_OPERAND, setPropertyKeyIndex);
                }
                var setPropertySourceCell = instructionRegisterCellAddress(0, registerAddress,
                    [Bytecode.SET_PROPERTY, Bytecode.SET_PROPERTY_CONST], THIRD_OPERAND, setPropertySourceIndex);
                if ((opcode === Bytecode.SET_PROPERTY_CONST ||
                     (valueCellTag(0, setPropertyKeyCell) === RecordLayout.VALUE_TAG_REFERENCE &&
                      recordType(heapBase, valueCellReference(0, setPropertyKeyCell)) ===
                          RecordLayout.HEAP_TYPE_STRING)) && tryOwnDataPropertySetKernel(
                        heapBase, state, setPropertyObjectCell, setPropertyKeyCell, setPropertySourceCell) !== 0) {
                    pc = pc + FOUR_WORD_INSTRUCTION;
                } else {
                var namedSetResult = executeNamedPropertySetKernel(heapBase, state, frame, pc, opcode,
                    initialBudget - budget, setPropertyObjectCell, setPropertyKeyCell,
                    setPropertySourceCell, stringSupport, arrayLengthKey, arrayPrototype,
                    InstructionWords.SET_PROPERTY_CONST);
                if (namedSetResult === PropertyInstructionResult.FRAME_ENTERED) {
                    return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                }
                if (namedSetResult !== PropertyInstructionResult.COMPLETED) return namedSetResult;
                pc = pc + FOUR_WORD_INSTRUCTION;
                }
            } else if (opcode === Bytecode.REMAINDER) {
                var remainderTargetOperand = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var remainderLeftOperand = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var remainderRightOperand = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var remainderLeft = bytecodeRegisterCellAddress(
                    0, registerAddress, remainderLeftOperand);
                var remainderRight = bytecodeRegisterCellAddress(
                    0, registerAddress, remainderRightOperand);
                var remainderLeftTag = load32(remainderLeft);
                var remainderRightTag = load32(remainderRight);
                var remainderNumeric = 1;
                if (remainderLeftTag !== VALUE_TAG_INT32) {
                    if (remainderLeftTag !== VALUE_TAG_DOUBLE) {
                        remainderNumeric = 0;
                    }
                }
                if (remainderRightTag !== VALUE_TAG_INT32) {
                    if (remainderRightTag !== VALUE_TAG_DOUBLE) {
                        remainderNumeric = 0;
                    }
                }
                if (remainderNumeric === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var remainderTarget = bytecodeRegisterCellAddress(
                    0, registerAddress, remainderTargetOperand);
                var remainderIntegerFast = 0;
                var remainderLeftValue = 0;
                var remainderRightValue = 0;
                if (remainderLeftTag === VALUE_TAG_INT32) {
                    if (remainderRightTag === VALUE_TAG_INT32) {
                        remainderLeftValue = load32(
                            remainderLeft + RecordLayout.VALUE_CELL_LOW);
                        remainderRightValue = load32(
                            remainderRight + RecordLayout.VALUE_CELL_LOW);
                        if (remainderRightValue !== 0) {
                            remainderIntegerFast = 1;
                            if (remainderLeftValue === MINIMUM_INT32) {
                                if (remainderRightValue === -1) {
                                    remainderIntegerFast = 0;
                                }
                            }
                            if (remainderLeftValue < 0) {
                                if (remainderLeftValue %
                                    remainderRightValue === 0) {
                                    remainderIntegerFast = 0;
                                }
                            }
                        }
                    }
                }
                if (remainderIntegerFast === 1) {
                    setValueCellInt32(remainderTarget, remainderLeftValue % remainderRightValue);
                } else {
                    store32(remainderTarget, VALUE_TAG_DOUBLE);
                    storeF64(remainderTarget + RecordLayout.VALUE_CELL_LOW,
                        remainderF64(loadNumberF64(
                            remainderLeft + RecordLayout.VALUE_CELL_LOW,
                            remainderLeftTag),
                            loadNumberF64(remainderRight + RecordLayout.VALUE_CELL_LOW,
                                          remainderRightTag)));
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode < Bytecode.REMAINDER) {
                if (opcode >= Bytecode.ADD) {
                    var arithmeticTargetOperand = load32(
                        bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                    var arithmeticLeftOperand = load32(
                        bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                    var arithmeticRightOperand = load32(
                        bytecodeAddress + (pc + THIRD_OPERAND) * WORD_BYTES);
                    var arithmeticTarget = bytecodeRegisterCellAddress(
                        0, registerAddress, arithmeticTargetOperand);
                    var arithmeticLeft = bytecodeRegisterCellAddress(
                        0, registerAddress, arithmeticLeftOperand);
                    var arithmeticRight = bytecodeRegisterCellAddress(
                        0, registerAddress, arithmeticRightOperand);
                    var arithmeticLeftTag = load32(arithmeticLeft);
                    var arithmeticRightTag = load32(arithmeticRight);
                    if (PROFILE_OPCODES !== 0) {
                        recordOpcodeOperandTagsKernel(heapBase, state, opcode,
                            arithmeticLeftTag, arithmeticRightTag);
                    }
                    /* Resolve integer arithmetic before preparing string
                     * concatenation and ToPrimitive. Overflow leaves both
                     * inputs untouched for the ordinary double path. */
                    var integerArithmetic = 0;
                    if (arithmeticLeftTag === VALUE_TAG_INT32 &&
                        arithmeticRightTag === VALUE_TAG_INT32) {
                        integerArithmetic = integerAddSubtractKernel(
                            arithmeticTarget, arithmeticLeft, arithmeticRight,
                            opcode);
                    }
                    if (integerArithmetic === 0) {
                    if (opcode === Bytecode.ADD) {
                        var additionNeedsGuest = 0;
                        if (arithmeticLeftTag === RecordLayout.VALUE_TAG_REFERENCE &&
                            recordType(heapBase, valueCellReference(0, arithmeticLeft)) !== RecordLayout.HEAP_TYPE_STRING) {
                            if (defaultAdditionPrimitiveKernel(heapBase, state,
                                engineScratchLeftAddress(heapBase, state), arithmeticLeft, stringSupport) === 1) {
                                arithmeticLeft = engineScratchLeftAddress(heapBase, state);
                                arithmeticLeftTag = RecordLayout.VALUE_TAG_REFERENCE;
                            } else additionNeedsGuest = 1;
                        }
                        if (arithmeticRightTag === RecordLayout.VALUE_TAG_REFERENCE &&
                            recordType(heapBase, valueCellReference(0, arithmeticRight)) !== RecordLayout.HEAP_TYPE_STRING) {
                            if (defaultAdditionPrimitiveKernel(heapBase, state,
                                engineScratchRightAddress(heapBase, state), arithmeticRight, stringSupport) === 1) {
                                arithmeticRight = engineScratchRightAddress(heapBase, state);
                                arithmeticRightTag = RecordLayout.VALUE_TAG_REFERENCE;
                            } else additionNeedsGuest = 1;
                        }
                        if (additionNeedsGuest !== 0) {
                            /* Restart from both original operands: a left conversion
                             * can change the right operand's conversion methods. */
                            var leftInput = bytecodeRegisterCellAddress(0, registerAddress, arithmeticLeftOperand);
                            var rightInput = bytecodeRegisterCellAddress(0, registerAddress, arithmeticRightOperand);
                            var dateHints = 0;
                            if (objectClassIndexKernel(heapBase, leftInput, stringSupport) === OBJECT_CLASS_DATE)
                                dateHints = AdditionDateHint.LEFT;
                            if (objectClassIndexKernel(heapBase, rightInput, stringSupport) === OBJECT_CLASS_DATE)
                                dateHints = dateHints | AdditionDateHint.RIGHT;
                            var hintsCell = engineScratchLeftAddress(heapBase, state);
                            setValueCellInt32(hintsCell, dateHints);
                            if (enterPropertyOperationKernel(heapBase, state, frame, pc, PropertyOperation.ADD,
                                    arithmeticTarget, leftInput, rightInput, hintsCell, stringSupport, arrayPrototype) === 0)
                                return unsupportedExitKernel(heapBase, state, frame, pc, opcode, initialBudget - budget);
                            return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                        }
                    }
                    var stringConcatenation = 0;
                    var concatenationLeftIsString = 0;
                    var concatenationRightIsString = 0;
                    var concatenationLeftIsInteger = 0;
                    var concatenationRightIsInteger = 0;
                    var concatenationLeftIsDouble = 0;
                    var concatenationRightIsDouble = 0;
                    var concatenationLeftInteger = 0;
                    var concatenationRightInteger = 0;
                    var concatenationLeft = 0;
                    var concatenationRight = 0;
                    var arithmeticConvertedResult = 0;
                    if (opcode === Bytecode.ADD) {
                        if (arithmeticLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            concatenationLeft = load32(
                                arithmeticLeft + RecordLayout.VALUE_CELL_LOW);
                            if (recordType(heapBase, concatenationLeft) ===
                                RecordLayout.HEAP_TYPE_STRING) {
                                concatenationLeftIsString = 1;
                            }
                        }
                        if (arithmeticRightTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            concatenationRight = load32(
                                arithmeticRight + RecordLayout.VALUE_CELL_LOW);
                            if (recordType(heapBase, concatenationRight) ===
                                RecordLayout.HEAP_TYPE_STRING) {
                                concatenationRightIsString = 1;
                            }
                        }
                        if (concatenationRightIsString === 1) {
                            if (arithmeticLeftTag === VALUE_TAG_UNDEFINED) {
                                concatenationLeftIsString = 1;
                                concatenationLeft = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.TYPE_UNDEFINED));
                            } else if (arithmeticLeftTag === VALUE_TAG_NULL) {
                                concatenationLeftIsString = 1;
                                concatenationLeft = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.NULL_STRING));
                            } else if (arithmeticLeftTag === VALUE_TAG_TRUE) {
                                concatenationLeftIsString = 1;
                                concatenationLeft = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.TRUE_STRING));
                            } else if (arithmeticLeftTag === VALUE_TAG_FALSE) {
                                concatenationLeftIsString = 1;
                                concatenationLeft = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.FALSE_STRING));
                            }
                        }
                        if (concatenationLeftIsString === 1) {
                            if (arithmeticRightTag === VALUE_TAG_UNDEFINED) {
                                concatenationRightIsString = 1;
                                concatenationRight = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.TYPE_UNDEFINED));
                            } else if (arithmeticRightTag === VALUE_TAG_NULL) {
                                concatenationRightIsString = 1;
                                concatenationRight = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.NULL_STRING));
                            } else if (arithmeticRightTag === VALUE_TAG_TRUE) {
                                concatenationRightIsString = 1;
                                concatenationRight = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.TRUE_STRING));
                            } else if (arithmeticRightTag === VALUE_TAG_FALSE) {
                                concatenationRightIsString = 1;
                                concatenationRight = valueCellReference(0,
                                    vectorCellAddress(heapBase, stringSupport,
                                        RuntimeSupportLayout.FALSE_STRING));
                            }
                        }
                        if (arithmeticLeftTag === VALUE_TAG_INT32) {
                            concatenationLeftIsInteger = 1;
                            concatenationLeftInteger = load32(
                                arithmeticLeft + RecordLayout.VALUE_CELL_LOW);
                        } else if (arithmeticLeftTag === VALUE_TAG_DOUBLE) {
                            concatenationLeftInteger = toInt32F64(
                                loadNumberF64(arithmeticLeft + RecordLayout.VALUE_CELL_LOW,
                                              arithmeticLeftTag));
                            setEngineScratchLeft(
                                heapBase, state, concatenationLeftInteger);
                            if (equalF64(loadNumberF64(
                                    arithmeticLeft + RecordLayout.VALUE_CELL_LOW,
                                    arithmeticLeftTag),
                                loadI32F64(engineScratchLeftAddress(
                                    heapBase, state))) === 1) {
                                concatenationLeftIsInteger = 1;
                            } else concatenationLeftIsDouble = 1;
                        }
                        if (arithmeticRightTag === VALUE_TAG_INT32) {
                            concatenationRightIsInteger = 1;
                            concatenationRightInteger = load32(
                                arithmeticRight + RecordLayout.VALUE_CELL_LOW);
                        } else if (arithmeticRightTag === VALUE_TAG_DOUBLE) {
                            concatenationRightInteger = toInt32F64(
                                loadNumberF64(arithmeticRight + RecordLayout.VALUE_CELL_LOW,
                                              arithmeticRightTag));
                            setEngineScratchRight(
                                heapBase, state, concatenationRightInteger);
                            if (equalF64(loadNumberF64(
                                    arithmeticRight + RecordLayout.VALUE_CELL_LOW,
                                    arithmeticRightTag),
                                loadI32F64(engineScratchRightAddress(
                                    heapBase, state))) === 1) {
                                concatenationRightIsInteger = 1;
                            } else concatenationRightIsDouble = 1;
                        }
                        if (concatenationLeftIsString === 1) {
                            if (concatenationRightIsString === 1) {
                                stringConcatenation = 1;
                            } else if (concatenationRightIsInteger === 1) {
                                stringConcatenation = 1;
                            } else if (concatenationRightIsDouble === 1) {
                                stringConcatenation = 1;
                            }
                        } else if (concatenationRightIsString === 1) {
                            if (concatenationLeftIsInteger === 1) {
                                stringConcatenation = 1;
                            } else if (concatenationLeftIsDouble === 1) {
                                stringConcatenation = 1;
                            }
                        }
                        if (concatenationLeftIsString === 1) {
                            if (concatenationRightIsString === 1) {
                                stringConcatenation = 2;
                            }
                        }
                    }
                    if (stringConcatenation === 2) {
                        var ropeConcatenation = concatenateStringsKernel(
                            heapBase, state, concatenationLeft,
                            concatenationRight);
                        if (ropeConcatenation === 0) {
                            setEngineCallRejectReason(
                                heapBase, state,
                                CALL_DIAGNOSTIC_STRING_CONCATENATION_FAILED);
                            return unsupportedDiagnosticExitKernel(
                                heapBase, state, frame, pc, opcode,
                                (initialBudget - budget));
                        }
                        setValueCellReference(arithmeticTarget, ropeConcatenation);
                    } else if (stringConcatenation === 1) {
                        var concatenationNative = 0;
                        var concatenationLeftNative = 0;
                        var concatenationRightNative = 0;
                        var concatenationNeedsNative =
                            concatenationLeftIsDouble;
                        if (concatenationRightIsDouble === 1) {
                            concatenationNeedsNative = 1;
                        }
                        if (concatenationNeedsNative === 1) {
                            var concatenationServices = platformServices;
                            var concatenationMalloc = platformMallocPointer(
                                heapBase, concatenationServices);
                            if (concatenationMalloc !== 0) {
                                concatenationNative = callNativeI32(
                                    concatenationMalloc, NUMBER_FORMAT_SCRATCH_BYTES * 2);
                            }
                            if (concatenationNative === 0) {
                                return unsupportedExitKernel(
                                    heapBase, state, frame, pc, opcode,
                                    (initialBudget - budget));
                            }
                            concatenationLeftNative = concatenationNative;
                            concatenationRightNative = concatenationNative + NUMBER_FORMAT_SCRATCH_BYTES;
                        }
                        var concatenationLeftLength = 0;
                        var concatenationLeftNumber = 0;
                        var concatenationLeftNegative = 0;
                        if (concatenationLeftIsString === 1) {
                            concatenationLeftLength = stringLength(
                                heapBase, concatenationLeft);
                        } else if (concatenationLeftIsDouble === 1) {
                            concatenationLeftLength = shortestDoubleAsciiKernel(
                                heapBase, platformServices, arithmeticLeft,
                                concatenationLeftNative);
                        } else {
                            concatenationLeftNumber =
                                concatenationLeftInteger;
                            if (concatenationLeftNumber > 0) {
                                concatenationLeftNumber =
                                    0 - concatenationLeftNumber;
                            } else if (concatenationLeftNumber < 0) {
                                concatenationLeftNegative = 1;
                            }
                            concatenationLeftLength =
                                1 + concatenationLeftNegative;
                            var concatenationLeftMeasure =
                                concatenationLeftNumber;
                            while (concatenationLeftMeasure <= -10) {
                                concatenationLeftMeasure = divideI32(
                                    concatenationLeftMeasure, 10);
                                concatenationLeftLength =
                                    concatenationLeftLength + 1;
                            }
                        }
                        var concatenationRightLength = 0;
                        var concatenationRightNumber = 0;
                        var concatenationRightNegative = 0;
                        if (concatenationRightIsString === 1) {
                            concatenationRightLength = stringLength(
                                heapBase, concatenationRight);
                        } else if (concatenationRightIsDouble === 1) {
                            concatenationRightLength = shortestDoubleAsciiKernel(
                                heapBase, platformServices, arithmeticRight,
                                concatenationRightNative);
                        } else {
                            concatenationRightNumber =
                                concatenationRightInteger;
                            if (concatenationRightNumber > 0) {
                                concatenationRightNumber =
                                    0 - concatenationRightNumber;
                            } else if (concatenationRightNumber < 0) {
                                concatenationRightNegative = 1;
                            }
                            concatenationRightLength =
                                1 + concatenationRightNegative;
                            var concatenationRightMeasure =
                                concatenationRightNumber;
                            while (concatenationRightMeasure <= -10) {
                                concatenationRightMeasure = divideI32(
                                    concatenationRightMeasure, 10);
                                concatenationRightLength =
                                    concatenationRightLength + 1;
                            }
                        }
                        var concatenationLength = concatenationLeftLength +
                                                  concatenationRightLength;
                        var concatenationValid = 1;
                        if (concatenationLeftLength < 0) concatenationValid = 0;
                        if (concatenationRightLength < 0) concatenationValid = 0;
                        if (concatenationLength < concatenationLeftLength) {
                            concatenationValid = 0;
                        }
                        var concatenationBytes =
                            (STRING_CHARS + concatenationLength * 2 + 7) & -8;
                        if (concatenationBytes >= STRING_CHARS) {
                            if (reserveNativeAllocationKernel(
                                    heapBase, state,
                                    concatenationBytes) === 0) {
                                concatenationValid = 0;
                            }
                        }
                        var concatenationAddress = engineHeapBump(
                            heapBase, state);
                        if (concatenationBytes < STRING_CHARS) {
                            concatenationValid = 0;
                        }
                        if (concatenationAddress + concatenationBytes >
                            engineHeapLimit(heapBase, state)) {
                            concatenationValid = 0;
                        }
                        if (concatenationValid === 0) {
                            if (concatenationNative !== 0) {
                                var concatenationInvalidFree = callNativeI32(
                                    platformFreePointer(
                                        heapBase, concatenationServices),
                                    concatenationNative);
                            }
                            return unsupportedExitKernel(
                                heapBase, state, frame, pc, opcode,
                                (initialBudget - budget));
                        }
                        setRecordType(heapBase, concatenationAddress,
                                      RecordLayout.HEAP_TYPE_STRING);
                        setRecordSize(heapBase, concatenationAddress,
                                      concatenationBytes);
                        setRecordMark(heapBase, concatenationAddress, 0);
                        setRecordFlags(heapBase, concatenationAddress, 0);
                        setStringLength(heapBase, concatenationAddress,
                                        concatenationLength);
                        var concatenationIndex = 0;
                        while (concatenationIndex < concatenationLength) {
                            var concatenationCode = 0;
                            if (concatenationIndex < concatenationLeftLength) {
                                if (concatenationLeftIsString === 1) {
                                    concatenationCode = stringCharacterCodeUnit(
                                        heapBase, concatenationLeft,
                                        concatenationIndex) & 65535;
                                } else if (concatenationLeftIsDouble === 1) {
                                    concatenationCode = loadRaw8(
                                        concatenationLeftNative +
                                        concatenationIndex);
                                } else if (concatenationIndex <
                                           concatenationLeftNegative) {
                                    concatenationCode = 45;
                                } else {
                                    var concatenationLeftPlace =
                                        concatenationLeftLength -
                                        concatenationIndex - 1;
                                    var concatenationLeftDigits =
                                        concatenationLeftNumber;
                                    while (concatenationLeftPlace > 0) {
                                        concatenationLeftDigits = divideI32(
                                            concatenationLeftDigits, 10);
                                        concatenationLeftPlace =
                                            concatenationLeftPlace - 1;
                                    }
                                    concatenationCode = 48 -
                                        (concatenationLeftDigits % 10);
                                }
                            } else {
                                var concatenationRightIndex =
                                    concatenationIndex -
                                    concatenationLeftLength;
                                if (concatenationRightIsString === 1) {
                                    concatenationCode = stringCharacterCodeUnit(
                                        heapBase, concatenationRight,
                                        concatenationRightIndex) & 65535;
                                } else if (concatenationRightIsDouble === 1) {
                                    concatenationCode = loadRaw8(
                                        concatenationRightNative +
                                        concatenationRightIndex);
                                } else if (concatenationRightIndex <
                                           concatenationRightNegative) {
                                    concatenationCode = 45;
                                } else {
                                    var concatenationRightPlace =
                                        concatenationRightLength -
                                        concatenationRightIndex - 1;
                                    var concatenationRightDigits =
                                        concatenationRightNumber;
                                    while (concatenationRightPlace > 0) {
                                        concatenationRightDigits = divideI32(
                                            concatenationRightDigits, 10);
                                        concatenationRightPlace =
                                            concatenationRightPlace - 1;
                                    }
                                    concatenationCode = 48 -
                                        (concatenationRightDigits % 10);
                                }
                            }
                            setStringCharacterByte(heapBase,
                                concatenationAddress, concatenationIndex * 2,
                                concatenationCode & 255);
                            setStringCharacterByte(heapBase,
                                concatenationAddress,
                                concatenationIndex * 2 + 1,
                                (concatenationCode >>> 8) & 255);
                            concatenationIndex = concatenationIndex + 1;
                        }
                        initializeUnhashedStringKernel(heapBase, concatenationAddress);
                        if (concatenationNative !== 0) {
                            var concatenationFreeResult = callNativeI32(
                                platformFreePointer(
                                    heapBase, concatenationServices),
                                concatenationNative);
                        }
                        setValueCellReference(arithmeticTarget, concatenationAddress);
                        setEngineHeapBump(heapBase, state,
                            concatenationAddress + concatenationBytes);
                    } else {
                    if (arithmeticLeftTag === VALUE_TAG_NULL) {
                        setValueCellInt32(engineScratchLeftAddress(heapBase, state), 0);
                        arithmeticLeft = engineScratchLeftAddress(
                            heapBase, state);
                        arithmeticLeftTag = VALUE_TAG_INT32;
                    } else if (arithmeticLeftTag === VALUE_TAG_FALSE) {
                        setValueCellInt32(engineScratchLeftAddress(heapBase, state), 0);
                        arithmeticLeft = engineScratchLeftAddress(
                            heapBase, state);
                        arithmeticLeftTag = VALUE_TAG_INT32;
                    } else if (arithmeticLeftTag === VALUE_TAG_TRUE) {
                        setValueCellInt32(engineScratchLeftAddress(heapBase, state), 1);
                        arithmeticLeft = engineScratchLeftAddress(
                            heapBase, state);
                        arithmeticLeftTag = VALUE_TAG_INT32;
                    }
                    if (arithmeticRightTag === VALUE_TAG_NULL) {
                        setValueCellInt32(engineScratchRightAddress(heapBase, state), 0);
                        arithmeticRight = engineScratchRightAddress(
                            heapBase, state);
                        arithmeticRightTag = VALUE_TAG_INT32;
                    } else if (arithmeticRightTag === VALUE_TAG_FALSE) {
                        setValueCellInt32(engineScratchRightAddress(heapBase, state), 0);
                        arithmeticRight = engineScratchRightAddress(
                            heapBase, state);
                        arithmeticRightTag = VALUE_TAG_INT32;
                    } else if (arithmeticRightTag === VALUE_TAG_TRUE) {
                        setValueCellInt32(engineScratchRightAddress(heapBase, state), 1);
                        arithmeticRight = engineScratchRightAddress(
                            heapBase, state);
                        arithmeticRightTag = VALUE_TAG_INT32;
                    }
                    var arithmeticUndefined = 0;
                    if (arithmeticLeftTag === VALUE_TAG_UNDEFINED) {
                        arithmeticUndefined = 1;
                    } else if (arithmeticRightTag === VALUE_TAG_UNDEFINED) {
                        arithmeticUndefined = 1;
                    }
                    if (arithmeticUndefined === 1) {
                        /* A known NaN result does not erase observable
                         * object coercion (or string-valued ToPrimitive for
                         * addition). Do not commit the shortcut until both
                         * remaining operands are primitives. */
                        if (arithmeticLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            if (recordType(heapBase, valueCellReference(0,
                                    arithmeticLeft)) !== RecordLayout.HEAP_TYPE_STRING) {
                                return unsupportedExitKernel(heapBase, state,
                                    frame, pc, opcode, initialBudget - budget);
                            }
                        }
                        if (arithmeticRightTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            if (recordType(heapBase, valueCellReference(0,
                                    arithmeticRight)) !== RecordLayout.HEAP_TYPE_STRING) {
                                return unsupportedExitKernel(heapBase, state,
                                    frame, pc, opcode, initialBudget - budget);
                            }
                        }
                        setValueCellDoubleBits(
                            arithmeticTarget, 0, IEEE754_QUIET_NAN_HIGH);
                    } else {
                    var arithmeticNeedsConversion = 0;
                    if (arithmeticLeftTag !== VALUE_TAG_INT32) {
                        if (arithmeticLeftTag !== VALUE_TAG_DOUBLE) {
                            arithmeticNeedsConversion = 1;
                        }
                    }
                    if (arithmeticRightTag !== VALUE_TAG_INT32) {
                        if (arithmeticRightTag !== VALUE_TAG_DOUBLE) {
                            arithmeticNeedsConversion = 1;
                        }
                    }
                    if (opcode !== Bytecode.ADD) {
                    if (arithmeticNeedsConversion === 1) {
                        var arithmeticConversionValid = 0;
                        var arithmeticLeftF64InScratch = 1;
                        if (arithmeticTarget === arithmeticRight) {
                            arithmeticLeftF64InScratch = 0;
                            arithmeticConversionValid =
                                convertValueToNumberKernel(
                                    heapBase, arithmeticTarget,
                                    arithmeticRight, platformServices,
                                    stringSupport);
                            if (arithmeticConversionValid === 1) {
                                var convertedArithmeticRightTag =
                                    valueCellTag(0, arithmeticTarget);
                                storeF64(engineScratchLeftAddress(
                                    heapBase, state), loadNumberF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        convertedArithmeticRightTag));
                                arithmeticConversionValid =
                                    convertValueToNumberKernel(
                                        heapBase, arithmeticTarget,
                                        arithmeticLeft, platformServices,
                                        stringSupport);
                            }
                        } else {
                            arithmeticConversionValid =
                                convertValueToNumberKernel(
                                    heapBase, arithmeticTarget,
                                    arithmeticLeft, platformServices,
                                    stringSupport);
                            if (arithmeticConversionValid === 1) {
                                var convertedArithmeticLeftTag =
                                    valueCellTag(0, arithmeticTarget);
                                storeF64(engineScratchLeftAddress(
                                    heapBase, state), loadNumberF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        convertedArithmeticLeftTag));
                                arithmeticConversionValid =
                                    convertValueToNumberKernel(
                                        heapBase, arithmeticTarget,
                                        arithmeticRight, platformServices,
                                        stringSupport);
                            }
                        }
                        if (arithmeticConversionValid === 1) {
                            var convertedArithmeticOtherTag =
                                valueCellTag(0, arithmeticTarget);
                            if (arithmeticLeftF64InScratch === 1) {
                                if (opcode === Bytecode.SUBTRACT) {
                                    storeF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        subtractF64(
                                            loadF64(engineScratchLeftAddress(
                                                heapBase, state)),
                                            loadNumberF64(
                                                arithmeticTarget +
                                                    RecordLayout.VALUE_CELL_LOW,
                                                convertedArithmeticOtherTag)));
                                } else if (opcode === Bytecode.MULTIPLY) {
                                    storeF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        multiplyF64(
                                            loadF64(engineScratchLeftAddress(
                                                heapBase, state)),
                                            loadNumberF64(
                                                arithmeticTarget +
                                                    RecordLayout.VALUE_CELL_LOW,
                                                convertedArithmeticOtherTag)));
                                } else {
                                    storeF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        divideF64(
                                            loadF64(engineScratchLeftAddress(
                                                heapBase, state)),
                                            loadNumberF64(
                                                arithmeticTarget +
                                                    RecordLayout.VALUE_CELL_LOW,
                                                convertedArithmeticOtherTag)));
                                }
                            } else {
                                if (opcode === Bytecode.SUBTRACT) {
                                    storeF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        subtractF64(
                                            loadNumberF64(
                                                arithmeticTarget +
                                                    RecordLayout.VALUE_CELL_LOW,
                                                convertedArithmeticOtherTag),
                                            loadF64(engineScratchLeftAddress(
                                                heapBase, state))));
                                } else if (opcode === Bytecode.MULTIPLY) {
                                    storeF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        multiplyF64(
                                            loadNumberF64(
                                                arithmeticTarget +
                                                    RecordLayout.VALUE_CELL_LOW,
                                                convertedArithmeticOtherTag),
                                            loadF64(engineScratchLeftAddress(
                                                heapBase, state))));
                                } else {
                                    storeF64(
                                        arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                        divideF64(
                                            loadNumberF64(
                                                arithmeticTarget +
                                                    RecordLayout.VALUE_CELL_LOW,
                                                convertedArithmeticOtherTag),
                                            loadF64(engineScratchLeftAddress(
                                                heapBase, state))));
                                }
                            }
                            store32(arithmeticTarget, VALUE_TAG_DOUBLE);
                            arithmeticConvertedResult = 1;
                        }
                    }
                    }
                    if (arithmeticConvertedResult === 0) {
                    if (arithmeticLeftTag !== VALUE_TAG_INT32) {
                        if (arithmeticLeftTag !== VALUE_TAG_DOUBLE) {
                            setEngineCallRejectReason(heapBase, state,
                                CALL_DIAGNOSTIC_ARITHMETIC_PAIR_BASE +
                                arithmeticLeftTag *
                                CALL_DIAGNOSTIC_TAG_RADIX +
                                arithmeticRightTag);
                            return unsupportedDiagnosticExitKernel(
                                heapBase, state, frame, pc, opcode,
                                (initialBudget - budget));
                        }
                    }
                    if (arithmeticRightTag !== VALUE_TAG_INT32) {
                        if (arithmeticRightTag !== VALUE_TAG_DOUBLE) {
                            setEngineCallRejectReason(heapBase, state,
                                CALL_DIAGNOSTIC_ARITHMETIC_PAIR_BASE +
                                arithmeticLeftTag *
                                CALL_DIAGNOSTIC_TAG_RADIX +
                                arithmeticRightTag);
                            return unsupportedDiagnosticExitKernel(
                                heapBase, state, frame, pc, opcode,
                                (initialBudget - budget));
                        }
                    }
                        store32(arithmeticTarget, VALUE_TAG_DOUBLE);
                        if (opcode === Bytecode.ADD) {
                            storeF64(arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                addF64(loadNumberF64(
                                           arithmeticLeft + RecordLayout.VALUE_CELL_LOW,
                                           arithmeticLeftTag),
                                       loadNumberF64(
                                           arithmeticRight + RecordLayout.VALUE_CELL_LOW,
                                           arithmeticRightTag)));
                        } else if (opcode === Bytecode.SUBTRACT) {
                            storeF64(arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                subtractF64(loadNumberF64(
                                                arithmeticLeft + RecordLayout.VALUE_CELL_LOW,
                                                arithmeticLeftTag),
                                            loadNumberF64(
                                                arithmeticRight + RecordLayout.VALUE_CELL_LOW,
                                                arithmeticRightTag)));
                        } else if (opcode === Bytecode.MULTIPLY) {
                            storeF64(arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                multiplyF64(loadNumberF64(
                                                arithmeticLeft + RecordLayout.VALUE_CELL_LOW,
                                                arithmeticLeftTag),
                                            loadNumberF64(
                                                arithmeticRight + RecordLayout.VALUE_CELL_LOW,
                                                arithmeticRightTag)));
                        } else {
                            storeF64(arithmeticTarget + RecordLayout.VALUE_CELL_LOW,
                                divideF64(loadNumberF64(
                                              arithmeticLeft + RecordLayout.VALUE_CELL_LOW,
                                              arithmeticLeftTag),
                                          loadNumberF64(
                                              arithmeticRight + RecordLayout.VALUE_CELL_LOW,
                                              arithmeticRightTag)));
                        }
                    }
                    }
                    }
                    }
                    pc = pc + FOUR_WORD_INSTRUCTION;
                } else {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
            } else if (opcode <= Bytecode.GREATER_EQUAL) {
                if (opcode >= Bytecode.STRICT_EQUAL) {
                    var comparisonTargetOperand = load32(
                        bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                    var comparisonLeftOperand = load32(
                        bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                    var comparisonRightOperand = load32(
                        bytecodeAddress + (pc + THIRD_OPERAND) * WORD_BYTES);
                    var comparisonTarget = bytecodeRegisterCellAddress(
                        0, registerAddress, comparisonTargetOperand);
                    var comparisonLeft = bytecodeRegisterCellAddress(
                        0, registerAddress, comparisonLeftOperand);
                    var comparisonRight = bytecodeRegisterCellAddress(
                        0, registerAddress, comparisonRightOperand);
                    var comparisonLeftTag = load32(comparisonLeft);
                    var comparisonRightTag = load32(comparisonRight);
                    if (PROFILE_OPCODES !== 0) {
                        recordOpcodeOperandTagsKernel(heapBase, state, opcode,
                            comparisonLeftTag, comparisonRightTag);
                    }
                    var comparisonValid = 0;
                    var comparisonValue = 0;
                    if (comparisonLeftTag === VALUE_TAG_INT32 &&
                        comparisonRightTag === VALUE_TAG_INT32) {
                        var comparisonLeftInteger = valueCellInt32(0, comparisonLeft);
                        var comparisonRightInteger = valueCellInt32(0, comparisonRight);
                        if (opcode === Bytecode.LESS) {
                            comparisonValue = comparisonLeftInteger < comparisonRightInteger;
                        } else if (opcode === Bytecode.LESS_EQUAL) {
                            comparisonValue = comparisonLeftInteger <= comparisonRightInteger;
                        } else if (opcode === Bytecode.GREATER) {
                            comparisonValue = comparisonLeftInteger > comparisonRightInteger;
                        } else if (opcode === Bytecode.GREATER_EQUAL) {
                            comparisonValue = comparisonLeftInteger >= comparisonRightInteger;
                        } else {
                            comparisonValue = comparisonLeftInteger === comparisonRightInteger;
                        }
                    } else {
                    var comparisonIsEquality = 0;
                    var comparisonUsesStrings = 0;
                    var comparisonStringOrder = 0;
                    var comparisonUsesConvertedNumbers = 0;
                    if (opcode === Bytecode.STRICT_EQUAL) comparisonIsEquality = 1;
                    else if (opcode === Bytecode.EQUAL) comparisonIsEquality = 1;
                    if (comparisonIsEquality === 1) {
                        comparisonValid = 1;
                        if (comparisonLeftTag === VALUE_TAG_INT32) {
                            if (comparisonRightTag === VALUE_TAG_INT32) {
                                comparisonValue = equalF64(loadNumberF64(
                                    comparisonLeft + RecordLayout.VALUE_CELL_LOW,
                                    comparisonLeftTag), loadNumberF64(
                                    comparisonRight + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                            } else if (comparisonRightTag === VALUE_TAG_DOUBLE) {
                                comparisonValue = equalF64(loadNumberF64(
                                    comparisonLeft + RecordLayout.VALUE_CELL_LOW,
                                    comparisonLeftTag), loadNumberF64(
                                    comparisonRight + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                            }
                        } else if (comparisonLeftTag === VALUE_TAG_DOUBLE) {
                            if (comparisonRightTag === VALUE_TAG_INT32) {
                                comparisonValue = equalF64(loadNumberF64(
                                    comparisonLeft + RecordLayout.VALUE_CELL_LOW,
                                    comparisonLeftTag), loadNumberF64(
                                    comparisonRight + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                            } else if (comparisonRightTag === VALUE_TAG_DOUBLE) {
                                comparisonValue = equalF64(loadNumberF64(
                                    comparisonLeft + RecordLayout.VALUE_CELL_LOW,
                                    comparisonLeftTag), loadNumberF64(
                                    comparisonRight + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                            }
                        } else if (comparisonLeftTag === comparisonRightTag) {
                            if (comparisonLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                                var strictLeftReference = load32(
                                    comparisonLeft + RecordLayout.VALUE_CELL_LOW);
                                var strictRightReference = load32(
                                    comparisonRight + RecordLayout.VALUE_CELL_LOW);
                                if (strictLeftReference ===
                                    strictRightReference) {
                                    comparisonValue = 1;
                                } else if (recordType(heapBase,
                                    strictLeftReference) === RecordLayout.HEAP_TYPE_STRING) {
                                    if (recordType(heapBase,
                                        strictRightReference) ===
                                        RecordLayout.HEAP_TYPE_STRING) {
                                        var strictStringLength = stringLength(
                                            heapBase, strictLeftReference);
                                        if (strictStringLength === stringLength(
                                            heapBase, strictRightReference)) {
                                            comparisonValue = 1;
                                            var strictStringIndex = 0;
                                            while (strictStringIndex <
                                                   strictStringLength) {
                                                if ((stringCharacterCodeUnit(
                                                    heapBase,
                                                    strictLeftReference,
                                                    strictStringIndex) &
                                                    65535) !==
                                                    (stringCharacterCodeUnit(
                                                    heapBase,
                                                    strictRightReference,
                                                    strictStringIndex) &
                                                    65535)) {
                                                    comparisonValue = 0;
                                                    strictStringIndex =
                                                        strictStringLength;
                                                } else strictStringIndex =
                                                    strictStringIndex + 1;
                                            }
                                        }
                                    }
                                }
                            } else comparisonValue = 1;
                        }
                        if (opcode === Bytecode.EQUAL) {
                            var looseLeftNumeric = 0;
                            var looseRightNumeric = 0;
                            if (comparisonLeftTag === VALUE_TAG_INT32) {
                                looseLeftNumeric = 1;
                            } else if (comparisonLeftTag === VALUE_TAG_DOUBLE) {
                                looseLeftNumeric = 1;
                            }
                            if (comparisonRightTag === VALUE_TAG_INT32) {
                                looseRightNumeric = 1;
                            } else if (comparisonRightTag === VALUE_TAG_DOUBLE) {
                                looseRightNumeric = 1;
                            }
                            if (comparisonLeftTag !== comparisonRightTag) {
                                if (looseLeftNumeric === 1) {
                                    if (looseRightNumeric === 1) {
                                        /* Numeric cross-tag equality was
                                         * handled above. */
                                    } else if (comparisonRightTag ===
                                               VALUE_TAG_FALSE) {
                                        var looseRightBoolean =
                                            engineScratchRightAddress(
                                                heapBase, state);
                                        store32(looseRightBoolean, 0);
                                        comparisonValue = equalF64(
                                            loadNumberF64(comparisonLeft +
                                                RecordLayout.VALUE_CELL_LOW,
                                                comparisonLeftTag),
                                            loadI32F64(looseRightBoolean));
                                    } else if (comparisonRightTag ===
                                               VALUE_TAG_TRUE) {
                                        looseRightBoolean =
                                            engineScratchRightAddress(
                                                heapBase, state);
                                        store32(looseRightBoolean, 1);
                                        comparisonValue = equalF64(
                                            loadNumberF64(comparisonLeft +
                                                RecordLayout.VALUE_CELL_LOW,
                                                comparisonLeftTag),
                                            loadI32F64(looseRightBoolean));
                                    } else if (comparisonRightTag ===
                                               VALUE_TAG_UNDEFINED) {
                                        comparisonValue = 0;
                                    } else if (comparisonRightTag ===
                                               VALUE_TAG_NULL) {
                                        comparisonValue = 0;
                                    } else comparisonValid = 0;
                                } else if (looseRightNumeric === 1) {
                                    if (comparisonLeftTag === VALUE_TAG_FALSE) {
                                        var looseLeftBoolean =
                                            engineScratchLeftAddress(
                                                heapBase, state);
                                        store32(looseLeftBoolean, 0);
                                        comparisonValue = equalF64(
                                            loadI32F64(looseLeftBoolean),
                                            loadNumberF64(
                                                comparisonRight +
                                                RecordLayout.VALUE_CELL_LOW,
                                                comparisonRightTag));
                                    } else if (comparisonLeftTag ===
                                               VALUE_TAG_TRUE) {
                                        looseLeftBoolean =
                                            engineScratchLeftAddress(
                                                heapBase, state);
                                        store32(looseLeftBoolean, 1);
                                        comparisonValue = equalF64(
                                            loadI32F64(looseLeftBoolean),
                                            loadNumberF64(
                                                comparisonRight +
                                                RecordLayout.VALUE_CELL_LOW,
                                                comparisonRightTag));
                                    } else if (comparisonLeftTag ===
                                               VALUE_TAG_UNDEFINED) {
                                        comparisonValue = 0;
                                    } else if (comparisonLeftTag ===
                                               VALUE_TAG_NULL) {
                                        comparisonValue = 0;
                                    } else comparisonValid = 0;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_UNDEFINED) {
                                    if (comparisonRightTag === VALUE_TAG_NULL) {
                                        comparisonValue = 1;
                                    } else comparisonValue = 0;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_NULL) {
                                    if (comparisonRightTag ===
                                        VALUE_TAG_UNDEFINED) {
                                        comparisonValue = 1;
                                    } else comparisonValue = 0;
                                } else if (comparisonRightTag ===
                                           VALUE_TAG_UNDEFINED) {
                                    comparisonValue = 0;
                                } else if (comparisonRightTag ===
                                           VALUE_TAG_NULL) {
                                    comparisonValue = 0;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_FALSE) {
                                    if (comparisonRightTag === VALUE_TAG_TRUE) {
                                        comparisonValue = 0;
                                    } else comparisonValid = 0;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_TRUE) {
                                    if (comparisonRightTag === VALUE_TAG_FALSE) {
                                        comparisonValue = 0;
                                    } else comparisonValid = 0;
                                } else comparisonValid = 0;
                            } else if (comparisonLeftTag ===
                                       RecordLayout.VALUE_TAG_REFERENCE) {
                                var looseLeftReference = load32(
                                    comparisonLeft + RecordLayout.VALUE_CELL_LOW);
                                var looseRightReference = load32(
                                    comparisonRight + RecordLayout.VALUE_CELL_LOW);
                                var looseLeftString = 0;
                                var looseRightString = 0;
                                if (recordType(heapBase,
                                    looseLeftReference) === RecordLayout.HEAP_TYPE_STRING) {
                                    looseLeftString = 1;
                                }
                                if (recordType(heapBase,
                                    looseRightReference) === RecordLayout.HEAP_TYPE_STRING) {
                                    looseRightString = 1;
                                }
                                if (looseLeftString !== looseRightString) {
                                    /* Object-to-primitive conversion is
                                     * served by the semantic path until it is
                                     * fully native. */
                                    comparisonValid = 0;
                                }
                            }
                            if (comparisonValid === 0) {
                                var looseDefaultLeftObject = 0;
                                var looseDefaultRightObject = 0;
                                if (comparisonLeftTag ===
                                        RecordLayout.VALUE_TAG_REFERENCE) {
                                    looseDefaultLeftObject =
                                        objectUsesDefaultPrimitiveConversionKernel(
                                            heapBase,
                                            valueCellReference(
                                                0, comparisonLeft),
                                            stringSupport);
                                }
                                if (comparisonRightTag ===
                                        RecordLayout.VALUE_TAG_REFERENCE) {
                                    looseDefaultRightObject =
                                        objectUsesDefaultPrimitiveConversionKernel(
                                            heapBase,
                                            valueCellReference(
                                                0, comparisonRight),
                                            stringSupport);
                                }
                                if (looseDefaultLeftObject === 1) {
                                    comparisonValid = 1;
                                    comparisonValue = 0;
                                    if (comparisonRightTag ===
                                            RecordLayout.VALUE_TAG_REFERENCE) {
                                        var looseRightStringReference =
                                            valueCellReference(
                                                0, comparisonRight);
                                        if (recordType(heapBase,
                                                looseRightStringReference) ===
                                                RecordLayout.HEAP_TYPE_STRING) {
                                            comparisonValue =
                                                stringKeysEqualKernel(
                                                    heapBase,
                                                    looseRightStringReference,
                                                    valueCellReference(
                                                        0,
                                                        vectorCellAddress(
                                                            heapBase,
                                                            stringSupport,
                                                            RuntimeSupportLayout.OBJECT_OBJECT_STRING)));
                                        }
                                    }
                                } else if (looseDefaultRightObject === 1) {
                                    comparisonValid = 1;
                                    comparisonValue = 0;
                                    if (comparisonLeftTag ===
                                            RecordLayout.VALUE_TAG_REFERENCE) {
                                        var looseLeftStringReference =
                                            valueCellReference(
                                                0, comparisonLeft);
                                        if (recordType(heapBase,
                                                looseLeftStringReference) ===
                                                RecordLayout.HEAP_TYPE_STRING) {
                                            comparisonValue =
                                                stringKeysEqualKernel(
                                                    heapBase,
                                                    looseLeftStringReference,
                                                    valueCellReference(
                                                        0,
                                                        vectorCellAddress(
                                                            heapBase,
                                                            stringSupport,
                                                            RuntimeSupportLayout.OBJECT_OBJECT_STRING)));
                                        }
                                    }
                                }
                            }
                            if (comparisonValid === 0) {
                                var looseLeftConvertible = 0;
                                var looseRightConvertible = 0;
                                if (comparisonLeftTag === VALUE_TAG_INT32) {
                                    looseLeftConvertible = 1;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_DOUBLE) {
                                    looseLeftConvertible = 1;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_FALSE) {
                                    looseLeftConvertible = 1;
                                } else if (comparisonLeftTag ===
                                           VALUE_TAG_TRUE) {
                                    looseLeftConvertible = 1;
                                } else if (comparisonLeftTag ===
                                           RecordLayout.VALUE_TAG_REFERENCE) {
                                    if (recordType(heapBase,
                                            valueCellReference(
                                                0, comparisonLeft)) ===
                                            RecordLayout.HEAP_TYPE_STRING) {
                                        looseLeftConvertible = 1;
                                    }
                                }
                                if (comparisonRightTag === VALUE_TAG_INT32) {
                                    looseRightConvertible = 1;
                                } else if (comparisonRightTag ===
                                           VALUE_TAG_DOUBLE) {
                                    looseRightConvertible = 1;
                                } else if (comparisonRightTag ===
                                           VALUE_TAG_FALSE) {
                                    looseRightConvertible = 1;
                                } else if (comparisonRightTag ===
                                           VALUE_TAG_TRUE) {
                                    looseRightConvertible = 1;
                                } else if (comparisonRightTag ===
                                           RecordLayout.VALUE_TAG_REFERENCE) {
                                    if (recordType(heapBase,
                                            valueCellReference(
                                                0, comparisonRight)) ===
                                            RecordLayout.HEAP_TYPE_STRING) {
                                        looseRightConvertible = 1;
                                    }
                                }
                                if (looseLeftConvertible === 1) {
                                if (looseRightConvertible === 1) {
                                    comparisonValid =
                                        convertValueToNumberKernel(
                                            heapBase, comparisonTarget,
                                            comparisonLeft,
                                            platformServices,
                                            stringSupport);
                                    if (comparisonValid === 1) {
                                        var looseConvertedLeftTag =
                                            valueCellTag(
                                                0, comparisonTarget);
                                        storeF64(engineScratchLeftAddress(
                                            heapBase, state), loadNumberF64(
                                                comparisonTarget +
                                                RecordLayout.VALUE_CELL_LOW,
                                                looseConvertedLeftTag));
                                        comparisonValid =
                                            convertValueToNumberKernel(
                                                heapBase, comparisonTarget,
                                                comparisonRight,
                                                platformServices,
                                                stringSupport);
                                    }
                                    if (comparisonValid === 1) {
                                        var looseConvertedRightTag =
                                            valueCellTag(
                                                0, comparisonTarget);
                                        comparisonValue = equalF64(
                                            loadF64(
                                                engineScratchLeftAddress(
                                                    heapBase, state)),
                                            loadNumberF64(
                                                comparisonTarget +
                                                RecordLayout.VALUE_CELL_LOW,
                                                looseConvertedRightTag));
                                    }
                                }
                                }
                            }
                        }
                    } else {
                        /* Ordinary default objects become "[object Object]"
                         * before relational comparison. Preserve string-vs-
                         * string ordering rather than forcing both to NaN. */
                        if (comparisonLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            if (objectUsesDefaultPrimitiveConversionKernel(heapBase,
                                    valueCellReference(0, comparisonLeft), stringSupport) === 1) {
                                comparisonLeft = vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.OBJECT_OBJECT_STRING);
                            }
                        }
                        if (comparisonRightTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            if (objectUsesDefaultPrimitiveConversionKernel(heapBase,
                                    valueCellReference(0, comparisonRight), stringSupport) === 1) {
                                comparisonRight = vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.OBJECT_OBJECT_STRING);
                            }
                        }
                        var relationalLeftString = 0;
                        var relationalRightString = 0;
                        if (comparisonLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            if (recordType(heapBase, valueCellReference(
                                    0, comparisonLeft)) === RecordLayout.HEAP_TYPE_STRING) {
                                relationalLeftString = 1;
                            }
                        }
                        if (comparisonRightTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            if (recordType(heapBase, valueCellReference(
                                    0, comparisonRight)) === RecordLayout.HEAP_TYPE_STRING) {
                                relationalRightString = 1;
                            }
                        }
                        if (relationalLeftString === 1) {
                        if (relationalRightString === 1) {
                            comparisonUsesStrings = 1;
                            comparisonValid = 1;
                            var relationalLeft = valueCellReference(
                                0, comparisonLeft);
                            var relationalRight = valueCellReference(
                                0, comparisonRight);
                            var relationalLeftLength = stringLength(
                                heapBase, relationalLeft);
                            var relationalRightLength = stringLength(
                                heapBase, relationalRight);
                            var relationalLength = relationalLeftLength;
                            if (relationalRightLength < relationalLength) {
                                relationalLength = relationalRightLength;
                            }
                            var relationalIndex = 0;
                            while (relationalIndex < relationalLength) {
                                var relationalLeftCharacter =
                                    stringCharacterCodeUnit(
                                        heapBase, relationalLeft,
                                        relationalIndex) & 65535;
                                var relationalRightCharacter =
                                    stringCharacterCodeUnit(
                                        heapBase, relationalRight,
                                        relationalIndex) & 65535;
                                if (relationalLeftCharacter <
                                        relationalRightCharacter) {
                                    comparisonStringOrder = -1;
                                    relationalIndex = relationalLength;
                                } else if (relationalLeftCharacter >
                                          relationalRightCharacter) {
                                    comparisonStringOrder = 1;
                                    relationalIndex = relationalLength;
                                } else relationalIndex = relationalIndex + 1;
                            }
                            if (comparisonStringOrder === 0) {
                                if (relationalLeftLength <
                                        relationalRightLength) {
                                    comparisonStringOrder = -1;
                                } else if (relationalLeftLength >
                                          relationalRightLength) {
                                    comparisonStringOrder = 1;
                                }
                            }
                        }
                        }
                        if (comparisonUsesStrings === 0) {
                            comparisonValid = convertValueToNumberKernel(
                                heapBase, comparisonTarget,
                                comparisonLeft, platformServices,
                                stringSupport);
                            if (comparisonValid === 1) {
                                var convertedLeftTag = valueCellTag(
                                    0, comparisonTarget);
                                storeF64(engineScratchLeftAddress(
                                    heapBase, state), loadNumberF64(
                                        comparisonTarget + RecordLayout.VALUE_CELL_LOW,
                                        convertedLeftTag));
                                comparisonValid = convertValueToNumberKernel(
                                    heapBase, comparisonTarget,
                                    comparisonRight, platformServices,
                                    stringSupport);
                            }
                            if (comparisonValid === 1) {
                                comparisonRightTag = valueCellTag(
                                    0, comparisonTarget);
                                comparisonUsesConvertedNumbers = 1;
                            }
                        }
                    }
                    if (comparisonValid === 0) {
                        var comparisonLeftKind = comparisonLeftTag;
                        var comparisonRightKind = comparisonRightTag;
                        if (comparisonLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            comparisonLeftKind =
                                CALL_DIAGNOSTIC_REFERENCE_KIND_BASE +
                                recordType(heapBase, valueCellReference(
                                    0, comparisonLeft));
                        }
                        if (comparisonRightTag === RecordLayout.VALUE_TAG_REFERENCE) {
                            comparisonRightKind =
                                CALL_DIAGNOSTIC_REFERENCE_KIND_BASE +
                                recordType(heapBase, valueCellReference(
                                    0, comparisonRight));
                        }
                        setEngineCallRejectReason(heapBase, state,
                            CALL_DIAGNOSTIC_COMPARISON_PAIR_BASE +
                            comparisonLeftKind *
                            CALL_DIAGNOSTIC_VALUE_KIND_RADIX +
                            comparisonRightKind);
                        return unsupportedDiagnosticExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                    if (comparisonIsEquality === 1) {
                        /* Equality was completed above for supported tags. */
                    } else if (comparisonUsesStrings === 1) {
                        if (opcode === Bytecode.LESS) {
                            if (comparisonStringOrder < 0) comparisonValue = 1;
                        } else if (opcode === Bytecode.LESS_EQUAL) {
                            if (comparisonStringOrder <= 0) comparisonValue = 1;
                        } else if (opcode === Bytecode.GREATER) {
                            if (comparisonStringOrder > 0) comparisonValue = 1;
                        } else {
                            if (comparisonStringOrder >= 0) comparisonValue = 1;
                        }
                    } else if (comparisonUsesConvertedNumbers === 1) {
                        if (opcode === Bytecode.LESS) {
                            comparisonValue = lessF64(
                                loadF64(engineScratchLeftAddress(
                                    heapBase, state)),
                                loadNumberF64(
                                    comparisonTarget + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                        } else if (opcode === Bytecode.LESS_EQUAL) {
                            comparisonValue = lessEqualF64(
                                loadF64(engineScratchLeftAddress(
                                    heapBase, state)),
                                loadNumberF64(
                                    comparisonTarget + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                        } else if (opcode === Bytecode.GREATER) {
                            comparisonValue = greaterF64(
                                loadF64(engineScratchLeftAddress(
                                    heapBase, state)),
                                loadNumberF64(
                                    comparisonTarget + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                        } else {
                            comparisonValue = greaterEqualF64(
                                loadF64(engineScratchLeftAddress(
                                    heapBase, state)),
                                loadNumberF64(
                                    comparisonTarget + RecordLayout.VALUE_CELL_LOW,
                                    comparisonRightTag));
                        }
                    } else if (opcode === Bytecode.LESS) {
                        comparisonValue = lessF64(
                            loadNumberF64(comparisonLeft + RecordLayout.VALUE_CELL_LOW, comparisonLeftTag),
                            loadNumberF64(comparisonRight + RecordLayout.VALUE_CELL_LOW, comparisonRightTag));
                    } else if (opcode === Bytecode.LESS_EQUAL) {
                        comparisonValue = lessEqualF64(
                            loadNumberF64(comparisonLeft + RecordLayout.VALUE_CELL_LOW, comparisonLeftTag),
                            loadNumberF64(comparisonRight + RecordLayout.VALUE_CELL_LOW, comparisonRightTag));
                    } else if (opcode === Bytecode.GREATER) {
                        comparisonValue = greaterF64(
                            loadNumberF64(comparisonLeft + RecordLayout.VALUE_CELL_LOW, comparisonLeftTag),
                            loadNumberF64(comparisonRight + RecordLayout.VALUE_CELL_LOW, comparisonRightTag));
                    } else {
                        comparisonValue = greaterEqualF64(
                            loadNumberF64(comparisonLeft + RecordLayout.VALUE_CELL_LOW, comparisonLeftTag),
                            loadNumberF64(comparisonRight + RecordLayout.VALUE_CELL_LOW, comparisonRightTag));
                    }
                    }
                    setValueCellTag(0, comparisonTarget, comparisonValue + VALUE_TAG_FALSE);
                    pc = pc + FOUR_WORD_INSTRUCTION;
                    /* Inequality is represented by an equality followed by
                     * NOT. Consume that boolean-only producer with the same
                     * boundary rules as a directly following branch. Both
                     * result registers remain materialized, including when
                     * the slice ends between the NOT and the branch. */
                    if (budget > 1 && gcStressInterval === 0 &&
                            pc + THREE_WORD_INSTRUCTION <= bytecodeWordCount &&
                            bytecodePayloadWord(0, bytecodeAddress, pc) === Bytecode.NOT &&
                            bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND) ===
                                comparisonTargetOperand) {
                        comparisonTargetOperand = bytecodePayloadWord(
                            0, bytecodeAddress, pc + FIRST_OPERAND);
                        comparisonValue = comparisonValue ^ 1;
                        setValueCellTag(0, bytecodeRegisterCellAddress(
                            0, registerAddress, comparisonTargetOperand),
                            comparisonValue + VALUE_TAG_FALSE);
                        pc = pc + THREE_WORD_INSTRUCTION;
                        budget = budget - 1;
                        if (PROFILE_OPCODES !== 0) {
                            setOpcodeExecutionCount(heapBase, state, Bytecode.NOT,
                                opcodeExecutionCount(heapBase, state, Bytecode.NOT) + 1);
                        }
                    }
                    if (budget > 1 && gcStressInterval === 0 &&
                            booleanBranchMatchesKernel(bytecodeAddress, bytecodeWordCount,
                                pc, comparisonTargetOperand)) {
                        if (comparisonValue === 0) {
                            pc = bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND);
                        } else pc = pc + THREE_WORD_INSTRUCTION;
                        budget = budget - 1;
                        if (PROFILE_OPCODES !== 0) {
                            setOpcodeExecutionCount(heapBase, state, Bytecode.JUMP_IF_FALSE,
                                opcodeExecutionCount(heapBase, state, Bytecode.JUMP_IF_FALSE) + 1);
                        }
                    }
                } else {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
            } else if (opcode === Bytecode.NOT) {
                var notTargetOperand = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var notSourceOperand = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var notSource = bytecodeRegisterCellAddress(
                    0, registerAddress, notSourceOperand);
                var notTarget = bytecodeRegisterCellAddress(
                    0, registerAddress, notTargetOperand);
                var notTag = load32(notSource);
                var notValue = 0;
                if (notTag === VALUE_TAG_UNDEFINED) notValue = 1;
                else if (notTag === VALUE_TAG_NULL) notValue = 1;
                else if (notTag === VALUE_TAG_FALSE) notValue = 1;
                else if (notTag === VALUE_TAG_TRUE) notValue = 0;
                else if (notTag === VALUE_TAG_INT32) {
                    if (load32(notSource + RecordLayout.VALUE_CELL_LOW) === 0) notValue = 1;
                } else if (notTag === VALUE_TAG_DOUBLE) {
                    var notDoubleLow = load32(notSource + RecordLayout.VALUE_CELL_LOW);
                    var notDoubleHigh = load32(notSource + RecordLayout.VALUE_CELL_HIGH) &
                                        IEEE754_ABSOLUTE_MASK;
                    if (notDoubleHigh === 0) {
                        if (notDoubleLow === 0) notValue = 1;
                    } else if (notDoubleHigh > IEEE754_EXPONENT_MASK) {
                        notValue = 1;
                    } else if (notDoubleHigh === IEEE754_EXPONENT_MASK) {
                        if (notDoubleLow !== 0) notValue = 1;
                    }
                } else if (notTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    var notReference = load32(notSource + RecordLayout.VALUE_CELL_LOW);
                    if (recordType(heapBase, notReference) === RecordLayout.HEAP_TYPE_STRING) {
                        if (stringLength(heapBase, notReference) === 0) {
                            notValue = 1;
                        }
                    }
                } else {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                setValueCellTag(0, notTarget, VALUE_TAG_FALSE + notValue);
                pc = pc + THREE_WORD_INSTRUCTION;
                /* Use the same two-instruction budget/GC contract as the
                 * comparison branch above. Keep the boolean register written:
                 * another path may still read it after the branch. */
                if (budget > 1 && gcStressInterval === 0 &&
                        booleanBranchMatchesKernel(bytecodeAddress, bytecodeWordCount,
                            pc, notTargetOperand)) {
                    if (notValue === 0) {
                        pc = bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND);
                    } else pc = pc + THREE_WORD_INSTRUCTION;
                    budget = budget - 1;
                    if (PROFILE_OPCODES !== 0) {
                        setOpcodeExecutionCount(heapBase, state, Bytecode.JUMP_IF_FALSE,
                            opcodeExecutionCount(heapBase, state, Bytecode.JUMP_IF_FALSE) + 1);
                    }
                }
            } else if (opcode === Bytecode.NEGATE) {
                var negateTargetOperand = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var negateSourceOperand = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var negateSource = bytecodeRegisterCellAddress(
                    0, registerAddress, negateSourceOperand);
                var negateTarget = bytecodeRegisterCellAddress(
                    0, registerAddress, negateTargetOperand);
                var negateTag = load32(negateSource);
                if (negateTag === VALUE_TAG_INT32) {
                    var negateInteger = load32(negateSource + RecordLayout.VALUE_CELL_LOW);
                    if (negateInteger === 0) {
                        setValueCellDoubleBits(negateTarget, 0,
                            IEEE754_SIGN_BIT);
                    } else if (negateInteger === IEEE754_SIGN_BIT) {
                        setValueCellDoubleBits(negateTarget, 0,
                            POSITIVE_2147483648_HIGH);
                    } else {
                        setValueCellInt32(negateTarget, -negateInteger);
                    }
                } else if (negateTag === VALUE_TAG_DOUBLE) {
                    setValueCellDoubleBits(negateTarget, load32(negateSource + RecordLayout.VALUE_CELL_LOW),
                        load32(negateSource + RecordLayout.VALUE_CELL_HIGH) ^
                            IEEE754_SIGN_BIT);
                } else {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.POSITIVE) {
                var positiveTargetOperand = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var positiveSourceOperand = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var positiveSource = bytecodeRegisterCellAddress(
                    0, registerAddress, positiveSourceOperand);
                var positiveTag = load32(positiveSource);
                var positiveTarget = bytecodeRegisterCellAddress(
                    0, registerAddress, positiveTargetOperand);
                var positiveConverted = 0;
                if (positiveTag !== VALUE_TAG_INT32) {
                    if (positiveTag !== VALUE_TAG_DOUBLE) {
                        positiveConverted = convertValueToNumberKernel(
                            heapBase, positiveTarget, positiveSource,
                            platformServices, stringSupport);
                        if (positiveConverted === 0) {
                            return unsupportedExitKernel(
                                heapBase, state, frame, pc, opcode, (initialBudget - budget));
                        }
                    }
                }
                if (positiveConverted === 0) copyValueCell(positiveTarget, positiveSource);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.JUMP) {
                pc = load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
            } else if (opcode === Bytecode.JUMP_IF_FALSE) {
                var conditionOperand = load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var condition = bytecodeRegisterCellAddress(0, registerAddress, conditionOperand);
                var conditionTag = load32(condition);
                var falseCondition = 0;
                if (conditionTag === VALUE_TAG_UNDEFINED) falseCondition = 1;
                else if (conditionTag === VALUE_TAG_NULL) falseCondition = 1;
                else if (conditionTag === VALUE_TAG_FALSE) falseCondition = 1;
                else if (conditionTag === VALUE_TAG_INT32) {
                    if (load32(condition + RecordLayout.VALUE_CELL_LOW) === 0) falseCondition = 1;
                } else if (conditionTag === VALUE_TAG_DOUBLE) {
                    var conditionDoubleLow = load32(
                        condition + RecordLayout.VALUE_CELL_LOW);
                    var conditionDoubleHigh = load32(
                        condition + RecordLayout.VALUE_CELL_HIGH) & IEEE754_ABSOLUTE_MASK;
                    if (conditionDoubleHigh === 0) {
                        if (conditionDoubleLow === 0) falseCondition = 1;
                    } else if (conditionDoubleHigh > IEEE754_EXPONENT_MASK) {
                        falseCondition = 1;
                    } else if (conditionDoubleHigh === IEEE754_EXPONENT_MASK) {
                        if (conditionDoubleLow !== 0) falseCondition = 1;
                    }
                } else if (conditionTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    var conditionReference = load32(
                        condition + RecordLayout.VALUE_CELL_LOW);
                    if (recordType(heapBase, conditionReference) ===
                        RecordLayout.HEAP_TYPE_STRING) {
                        if (stringLength(heapBase, conditionReference) ===
                            0) falseCondition = 1;
                    }
                }
                if (falseCondition === 1) {
                    pc = load32(bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                } else pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.THROW) {
                var throwRegister = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var throwSource = registerAddress +
                    throwRegister * RecordLayout.VALUE_CELL_BYTES;
                var throwUnwound = unwindExceptionKernel(
                    heapBase, state, frame, throwSource);
                if (throwUnwound === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                frame = engineCurrentFrame(heapBase, state);
                currentContext = frameContext(heapBase, frame);
                currentProgram = frameProgram(heapBase, frame);
                bytecodeAddress = executionBytecodeAddressKernel(
                    heapBase, state, currentProgram, stringSupport);
                bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                    heapBase, state, frame, initialBudget - budget + 1);
                constantCells = executionProgramConstantsKernel(
                    heapBase, state, currentProgram) + RecordLayout.VECTOR_CELLS;
                globalObject = contextGlobal(heapBase, currentContext);
                framePC = frame + FRAME_PC;
                registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
                environment = frameEnvironment(heapBase, frame);
                pc = frameSavedPC(heapBase, frame);
            } else if (opcode === Bytecode.CALL || opcode === Bytecode.CALL_EVAL || opcode === Bytecode.CONSTRUCT) {
                var callOperation = 1;
                if (opcode === Bytecode.CONSTRUCT) callOperation = 2;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_NONE);
                var callTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var callFunctionIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var callArgumentsOperand = FOUR_WORD_INSTRUCTION;
                if (callOperation === CALL_OPERATION_CONSTRUCT) {
                    callArgumentsOperand = THIRD_OPERAND;
                }
                var callArgumentsIndex = load32(
                    bytecodeAddress +
                    (pc + callArgumentsOperand) * WORD_BYTES);
                var callFunctionCell = registerAddress +
                    callFunctionIndex * RecordLayout.VALUE_CELL_BYTES;
                var callArgumentsCell = heapBase + constantCells +
                    callArgumentsIndex * RecordLayout.VALUE_CELL_BYTES;
                var diagnosticCallableTag = valueCellTag(
                    0, callFunctionCell);
                var diagnosticCallableKind =
                    CALL_DIAGNOSTIC_VALUE_TAG_BASE + diagnosticCallableTag;
                var callIntrinsicId = NativeIntrinsics.NONE;
                if (diagnosticCallableTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    var diagnosticCallable = valueCellReference(
                        0, callFunctionCell);
                    var diagnosticCallableType = recordType(
                        heapBase, diagnosticCallable);
                    diagnosticCallableKind =
                        CALL_DIAGNOSTIC_HEAP_TYPE_BASE +
                        diagnosticCallableType;
                    if (diagnosticCallableType ===
                            RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                        callIntrinsicId = nativeFunctionMetadata(
                            heapBase, diagnosticCallable);
                        diagnosticCallableKind =
                            CALL_DIAGNOSTIC_INTRINSIC_BASE + callIntrinsicId;
                    }
                }
                setEngineCallRejectReason(
                    heapBase, state, diagnosticCallableKind);
                var bytecodeCallHandled = 0;
                var callableValueValid = 0;
                if (diagnosticCallableTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    if (diagnosticCallableType ===
                            RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                        callableValueValid = 1;
                    } else if (diagnosticCallableType ===
                               RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                        callableValueValid = 1;
                    }
                }
                if (callableValueValid === 0) {
                    var invalidCallTarget = registerAddress +
                        callTargetIndex * RecordLayout.VALUE_CELL_BYTES;
                    var invalidCallRaised = 0;
                    if (opcode === Bytecode.CONSTRUCT) {
                        invalidCallRaised = raiseConstructorErrorKernel(heapBase, state, frame,
                            invalidCallTarget, stringSupport, bytecodeAddress, pc);
                    } else invalidCallRaised = raiseTypeErrorKernel(
                        heapBase, state, frame, invalidCallTarget, stringSupport);
                    if (invalidCallRaised === 0) {
                        return unsupportedDiagnosticExitKernel(
                            heapBase, state, frame, pc, opcode,
                            (initialBudget - budget));
                    }
                    frame = engineCurrentFrame(heapBase, state);
                    currentContext = frameContext(heapBase, frame);
                    currentProgram = frameProgram(heapBase, frame);
                    bytecodeAddress = executionBytecodeAddressKernel(
                        heapBase, state, currentProgram, stringSupport);
                    bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                    if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                        heapBase, state, frame, initialBudget - budget + 1);
                    constantCells = executionProgramConstantsKernel(
                        heapBase, state, currentProgram) + RecordLayout.VECTOR_CELLS;
                    globalObject = contextGlobal(
                        heapBase, currentContext);
                    framePC = frame + FRAME_PC;
                    registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
                    environment = frameEnvironment(heapBase, frame);
                    pc = frameSavedPC(heapBase, frame);
                    bytecodeCallHandled = 2;
                } else if (diagnosticCallableType === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION ||
                        callIntrinsicId === NativeIntrinsics.FUNCTION_CALL ||
                        callIntrinsicId === NativeIntrinsics.FUNCTION_APPLY) {
                    /* Classification above already established the callable
                     * kind. Only bytecode functions and call/apply forwarding
                     * can enter a bytecode frame here; ordinary intrinsics go
                     * directly to their dispatcher without a failed setup. */
                    bytecodeCallHandled = bytecodeCallKernel(
                        heapBase, state, frame, callFunctionCell,
                        callArgumentsCell, callOperation, callTargetIndex,
                        currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, framePC, 0, 0, 0, 0);
                }
                var callFrameEntered = bytecodeCallHandled;
                var intrinsicDispatchResult = 0;
                if (bytecodeCallHandled === 0) {
                    intrinsicDispatchResult = intrinsicCallKernel(
                        heapBase, state, frame, callFunctionCell,
                        callArgumentsCell, callOperation, callTargetIndex,
                        currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, opcode, (initialBudget - budget),
                        platformServices, load32(bytecodeAddress +
                            (pc + THIRD_OPERAND) * WORD_BYTES), 0);
                    if (intrinsicDispatchResult === EXIT_UNSUPPORTED) {
                        return EXIT_UNSUPPORTED;
                    }
                    if (intrinsicDispatchResult ===
                            INTRINSIC_RESULT_FRAME_ENTERED) {
                        callFrameEntered = 1;
                    } else if (intrinsicDispatchResult ===
                               INTRINSIC_RESULT_EXCEPTION_HANDLED) {
                        callFrameEntered = 1;
                    } else if (intrinsicDispatchResult !==
                               INTRINSIC_RESULT_COMPLETE) {
                        return unsupportedDiagnosticExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    } else pc = pc + FIVE_WORD_INSTRUCTION;
                }
                if (callFrameEntered === 1) {
                    frame = engineCurrentFrame(heapBase, state);
                    currentContext = frameContext(heapBase, frame);
                    currentProgram = frameProgram(heapBase, frame);
                    bytecodeAddress = executionBytecodeAddressKernel(
                        heapBase, state, currentProgram, stringSupport);
                    bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                    if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                        heapBase, state, frame, initialBudget - budget + 1);
                    constantCells = executionProgramConstantsKernel(
                        heapBase, state, currentProgram) + RecordLayout.VECTOR_CELLS;
                    globalObject = contextGlobal(heapBase, currentContext);
                    framePC = frame + FRAME_PC;
                    registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
                    environment = frameEnvironment(heapBase, frame);
                    if (intrinsicDispatchResult ===
                            INTRINSIC_RESULT_EXCEPTION_HANDLED) {
                        pc = frameSavedPC(heapBase, frame);
                    } else pc = 0;
                }
                /* ProgramSetCode can edit the active program from a normal
                 * intrinsic call. Rebuild only after such invalidation, not
                 * on every instruction or every ordinary call. */
                if (BYTECODE_REGISTER_SCALE !== RecordLayout.VALUE_CELL_BYTES &&
                    bytecodeExecutionCache(heapBase,
                        programBytecode(heapBase, currentProgram)) === 0) {
                    setFramePC(heapBase, frame, pc);
                    bytecodeAddress = executionBytecodeAddressKernel(
                        heapBase, state, currentProgram, stringSupport);
                    bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                    if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                        heapBase, state, frame, initialBudget - budget + 1);
                }
                gcStressInterval = engineGCStressInterval(heapBase, state);
            } else if (opcode === Bytecode.LEAVE_WITH) {
                environment = environmentParent(heapBase, environment);
                setFrameEnvironment(heapBase, frame, environment);
                pc = pc + 1;
            } else if (opcode === Bytecode.PUSH_CATCH || opcode === Bytecode.PUSH_CATCH_SCOPE) {
                if (reserveNativeAllocationKernel(
                        heapBase, state, HANDLER_RECORD_BYTES) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var pushedHandler = engineHeapBump(heapBase, state);
                if (pushedHandler + HANDLER_RECORD_BYTES >
                    engineHeapLimit(heapBase, state)) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                setRecordType(heapBase, pushedHandler, RecordLayout.HEAP_TYPE_HANDLER);
                setRecordSize(heapBase, pushedHandler, HANDLER_RECORD_BYTES);
                setRecordMark(heapBase, pushedHandler, 0);
                setRecordFlags(heapBase, pushedHandler, 0);
                if (opcode === Bytecode.PUSH_CATCH_SCOPE) {
                    setRecordFlags(heapBase, pushedHandler, RecordLayout.HANDLER_LEXICAL_BINDING_FLAG);
                }
                setHandlerNext(heapBase, pushedHandler,
                               frameHandler(heapBase, frame));
                setHandlerTarget(heapBase, pushedHandler, load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES));
                setHandlerBindingSlot(heapBase, pushedHandler, load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES));
                setHandlerReserved(heapBase, pushedHandler, environment);
                setFrameHandler(heapBase, frame, pushedHandler);
                setEngineHeapBump(heapBase, state,
                                  pushedHandler + HANDLER_RECORD_BYTES);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.POP_CATCH) {
                var poppedHandler = frameHandler(heapBase, frame);
                if (poppedHandler === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                setFrameHandler(heapBase, frame,
                                handlerNext(heapBase, poppedHandler));
                pc = pc + 1;
            } else if (opcode === Bytecode.RETURN) {
                setEngineCallRejectReason(heapBase, state, CALL_REJECT_NONE);
                var returnIndex = load32(bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var returnResult = returnFromBytecodeKernel(
                    heapBase, state, frame, registerAddress, returnIndex, pc,
                    (initialBudget - budget), stringSupport);
                if (returnResult !== BYTECODE_RETURN_RESUMED &&
                        returnResult !== NATIVE_INTERNAL_RESUME) return returnResult;
                frame = engineCurrentFrame(heapBase, state);
                currentContext = frameContext(heapBase, frame);
                currentProgram = frameProgram(heapBase, frame);
                bytecodeAddress = executionBytecodeAddressKernel(
                    heapBase, state, currentProgram, stringSupport);
                bytecodeWordCount = bytecodeLength(heapBase, programBytecode(heapBase, currentProgram));
                if (bytecodeAddress === 0) return bytecodePreparationExitKernel(
                    heapBase, state, frame, initialBudget - budget + 1);
                constantCells = executionProgramConstantsKernel(
                    heapBase, state, currentProgram) + RecordLayout.VECTOR_CELLS;
                globalObject = contextGlobal(heapBase, currentContext);
                framePC = frame + FRAME_PC;
                registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
                environment = frameEnvironment(heapBase, frame);
                pc = frameSavedPC(heapBase, frame);
            } else if (opcode === Bytecode.MAKE_FUNCTION) {
                var makeFunctionTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var makeFunctionProgramIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var makeFunctionProgramCell = heapBase + constantCells +
                    makeFunctionProgramIndex * RecordLayout.VALUE_CELL_BYTES;
                if (valueCellTag(0, makeFunctionProgramCell) !==
                    RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var makeFunctionProgram = valueCellReference(
                    0, makeFunctionProgramCell);
                var makeFunctionBytes = programCallableRecordBytesKernel(
                    programFlags(heapBase, makeFunctionProgram) & PROGRAM_FLAG_STRICT,
                    programSelfBindingName(heapBase, makeFunctionProgram));
                if (reserveNativeAllocationKernel(
                        heapBase, state, makeFunctionBytes) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var makeFunctionAddress = engineHeapBump(heapBase, state);
                var makeFunctionEnd = makeFunctionAddress + makeFunctionBytes;
                if (makeFunctionEnd > engineHeapLimit(heapBase, state)) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var makeFunctionInitializedEnd = initializeProgramCallableKernel(
                    heapBase, makeFunctionAddress, makeFunctionProgram,
                    currentContext, stringSupport);
                if (makeFunctionInitializedEnd !== makeFunctionEnd) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, initialBudget - budget);
                }
                if (programSelfBindingName(heapBase, makeFunctionProgram) !== 0) {
                    setEnvironmentParent(heapBase, functionClosure(heapBase, makeFunctionAddress), environment);
                } else setFunctionClosure(heapBase, makeFunctionAddress, environment);
                setValueCellReference(frameRegisterCellAddress(
                    heapBase, frame, makeFunctionTargetIndex),
                    makeFunctionAddress);
                setEngineHeapBump(heapBase, state, makeFunctionEnd);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.MAKE_OBJECT) {
                var makeObjectTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                if (allocateObjectKernel(heapBase, state,
                    frameRegisterCellAddress(heapBase, frame,
                                             makeObjectTargetIndex),
                    stringSupport) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + TWO_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.MAKE_ARRAY) {
                var makeArrayTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var makeArrayCapacity = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                if (allocateArrayKernel(heapBase, state,
                    frameRegisterCellAddress(heapBase, frame,
                                             makeArrayTargetIndex),
                    makeArrayCapacity, arrayPrototype) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.MAKE_REGEXP) {
                var makeRegexpTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var makeRegexpPatternIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var makeRegexpFlagsIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var makeRegexpPatternCell = valueCellAddress(
                    heapBase, constantCells, makeRegexpPatternIndex);
                var makeRegexpFlagsCell = valueCellAddress(
                    heapBase, constantCells, makeRegexpFlagsIndex);
                if (allocateRegexpKernel(heapBase, state,
                    frameRegisterCellAddress(heapBase, frame,
                                             makeRegexpTargetIndex),
                    makeRegexpPatternCell, makeRegexpFlagsCell,
                    stringSupport) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode <= Bytecode.BIT_NOT) {
                if (opcode >= Bytecode.BIT_AND) {
                    if (opcode <= Bytecode.SHIFT_UNSIGNED_RIGHT) {
                    var bitTargetOperand = load32(
                        bytecodeAddress +
                        (pc + FIRST_OPERAND) * WORD_BYTES);
                    var bitLeftOperand = load32(
                        bytecodeAddress +
                        (pc + SECOND_OPERAND) * WORD_BYTES);
                    var bitRightOperand = load32(
                        bytecodeAddress +
                        (pc + THIRD_OPERAND) * WORD_BYTES);
                    var bitTarget = bytecodeRegisterCellAddress(0, registerAddress, bitTargetOperand);
                    var bitLeft = bytecodeRegisterCellAddress(0, registerAddress, bitLeftOperand);
                    var bitRight = bytecodeRegisterCellAddress(0, registerAddress, bitRightOperand);
                    var bitLeftTag = load32(bitLeft);
                    var bitRightTag = load32(bitRight);
                    if (PROFILE_OPCODES !== 0) {
                        recordOpcodeOperandTagsKernel(heapBase, state, opcode,
                            bitLeftTag, bitRightTag);
                    }
                    var bitLeftValue = 0;
                    var bitRightValue = 0;
                    /* Keep the overwhelmingly common integer pair on one
                     * short path. Primitive coercions retain the general
                     * path, including modulo conversion of large doubles. */
                    if (bitLeftTag === VALUE_TAG_INT32 &&
                        bitRightTag === VALUE_TAG_INT32) {
                        bitLeftValue = valueCellInt32(0, bitLeft);
                        bitRightValue = valueCellInt32(0, bitRight);
                    } else {
                    if (bitLeftTag === RecordLayout.VALUE_TAG_REFERENCE) {
                        var bitConvertedLeft = engineScratchLeftAddress(heapBase, state);
                        if (convertValueToNumberKernel(heapBase, bitConvertedLeft,
                                bitLeft, platformServices, stringSupport) === 0) {
                            setEngineCallRejectReason(heapBase, state,
                                CALL_DIAGNOSTIC_HEAP_TYPE_BASE +
                                recordType(heapBase, valueCellReference(0, bitLeft)));
                            return unsupportedDiagnosticExitKernel(heapBase, state,
                                frame, pc, opcode, initialBudget - budget);
                        }
                        bitLeft = bitConvertedLeft;
                        bitLeftTag = valueCellTag(0, bitLeft);
                    }
                    if (bitRightTag === RecordLayout.VALUE_TAG_REFERENCE) {
                        var bitConvertedRight = engineScratchRightAddress(heapBase, state);
                        if (convertValueToNumberKernel(heapBase, bitConvertedRight,
                                bitRight, platformServices, stringSupport) === 0) {
                            setEngineCallRejectReason(heapBase, state,
                                CALL_DIAGNOSTIC_HEAP_TYPE_BASE +
                                recordType(heapBase, valueCellReference(0, bitRight)));
                            return unsupportedDiagnosticExitKernel(heapBase, state,
                                frame, pc, opcode, initialBudget - budget);
                        }
                        bitRight = bitConvertedRight;
                        bitRightTag = valueCellTag(0, bitRight);
                    }
                    var bitValid = 0;
                    if (bitLeftTag === VALUE_TAG_INT32) bitValid = 1;
                    else if (bitLeftTag === VALUE_TAG_DOUBLE) bitValid = 1;
                    else if (bitLeftTag === VALUE_TAG_FALSE) bitValid = 1;
                    else if (bitLeftTag === VALUE_TAG_TRUE) bitValid = 1;
                    else if (bitLeftTag === VALUE_TAG_NULL) bitValid = 1;
                    else if (bitLeftTag === VALUE_TAG_UNDEFINED) bitValid = 1;
                    var bitRightValid = 0;
                    if (bitRightTag === VALUE_TAG_INT32) bitRightValid = 1;
                    else if (bitRightTag === VALUE_TAG_DOUBLE) bitRightValid = 1;
                    else if (bitRightTag === VALUE_TAG_FALSE) bitRightValid = 1;
                    else if (bitRightTag === VALUE_TAG_TRUE) bitRightValid = 1;
                    else if (bitRightTag === VALUE_TAG_NULL) bitRightValid = 1;
                    else if (bitRightTag === VALUE_TAG_UNDEFINED) bitRightValid = 1;
                    if (bitRightValid === 0) {
                        bitValid = 0;
                    }
                    if (bitValid === 0) {
                        return unsupportedExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                    if (bitLeftTag === VALUE_TAG_TRUE) bitLeftValue = 1;
                    else if (bitLeftTag === VALUE_TAG_INT32) {
                        bitLeftValue = load32(bitLeft + RecordLayout.VALUE_CELL_LOW);
                    } else if (bitLeftTag === VALUE_TAG_DOUBLE) {
                        bitLeftValue = doubleCellToInt32Kernel(bitLeft);
                    }
                    if (bitRightTag === VALUE_TAG_TRUE) bitRightValue = 1;
                    else if (bitRightTag === VALUE_TAG_INT32) {
                        bitRightValue = load32(bitRight + RecordLayout.VALUE_CELL_LOW);
                    } else if (bitRightTag === VALUE_TAG_DOUBLE) {
                        bitRightValue = doubleCellToInt32Kernel(bitRight);
                    }
                    }
                    var bitResult = 0;
                    if (opcode === Bytecode.BIT_AND) {
                        bitResult = bitLeftValue & bitRightValue;
                    } else if (opcode === Bytecode.BIT_OR) {
                        bitResult = bitLeftValue | bitRightValue;
                    } else if (opcode === Bytecode.BIT_XOR) {
                        bitResult = bitLeftValue ^ bitRightValue;
                    } else if (opcode === Bytecode.SHIFT_LEFT) {
                        bitResult = bitLeftValue << bitRightValue;
                    } else if (opcode === Bytecode.SHIFT_RIGHT) {
                        bitResult = bitLeftValue >> bitRightValue;
                    } else {
                        bitResult = bitLeftValue >>> bitRightValue;
                    }
                    if (opcode === Bytecode.SHIFT_UNSIGNED_RIGHT) {
                        /* Kernel-dialect >>> has the observable JS result: an
                         * unsigned Number. The JS backend represents its upper
                         * half as a positive double while the i386 backend's
                         * working register carries the same bits as a negative
                         * signed word. Neither representation fits an INT32
                         * value cell. */
                        var unsignedNeedsDouble = 0;
                        if (bitResult < 0) unsignedNeedsDouble = 1;
                        else if (bitResult > MAX_SIGNED_INT32) {
                            unsignedNeedsDouble = 1;
                        }
                        if (unsignedNeedsDouble === 1) {
                            var unsignedMantissa = bitResult &
                                                   IEEE754_ABSOLUTE_MASK;
                            setValueCellDoubleBits(bitTarget,
                                    unsignedMantissa <<
                                    UINT32_MANTISSA_LOW_SHIFT,
                                    POSITIVE_2147483648_HIGH |
                                    (unsignedMantissa >>>
                                     UINT32_MANTISSA_HIGH_SHIFT));
                        } else {
                            setValueCellInt32(bitTarget, bitResult);
                        }
                    } else {
                        setValueCellInt32(bitTarget, bitResult);
                    }
                    pc = pc + FOUR_WORD_INSTRUCTION;
                    } else if (opcode === Bytecode.BIT_NOT) {
                    var bitNotTargetOperand = load32(
                        bytecodeAddress +
                        (pc + FIRST_OPERAND) * WORD_BYTES);
                    var bitNotSourceOperand = load32(
                        bytecodeAddress +
                        (pc + SECOND_OPERAND) * WORD_BYTES);
                    var bitNotSource = bytecodeRegisterCellAddress(
                        0, registerAddress, bitNotSourceOperand);
                    var bitNotTag = load32(bitNotSource);
                    var bitNotValid = 0;
                    if (bitNotTag === VALUE_TAG_INT32) bitNotValid = 1;
                    else if (bitNotTag === VALUE_TAG_DOUBLE) bitNotValid = 1;
                    else if (bitNotTag === VALUE_TAG_FALSE) bitNotValid = 1;
                    else if (bitNotTag === VALUE_TAG_TRUE) bitNotValid = 1;
                    else if (bitNotTag === VALUE_TAG_NULL) bitNotValid = 1;
                    else if (bitNotTag === VALUE_TAG_UNDEFINED) bitNotValid = 1;
                    if (bitNotValid === 0) {
                        return unsupportedExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                    var bitNotTarget = bytecodeRegisterCellAddress(
                        0, registerAddress, bitNotTargetOperand);
                    var bitNotValue = 0;
                    if (bitNotTag === VALUE_TAG_TRUE) bitNotValue = 1;
                    else if (bitNotTag === VALUE_TAG_INT32) {
                        bitNotValue = load32(bitNotSource + RecordLayout.VALUE_CELL_LOW);
                    } else if (bitNotTag === VALUE_TAG_DOUBLE) {
                        bitNotValue = doubleCellToInt32Kernel(bitNotSource);
                    }
                    setValueCellInt32(bitNotTarget, ~bitNotValue);
                    pc = pc + THREE_WORD_INSTRUCTION;
                    } else {
                        return unsupportedExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                } else {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
            } else if (opcode === Bytecode.TYPEOF) {
                var typeofTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var typeofSourceIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var typeofResult = typeofValueKernel(heapBase,
                    frameRegisterCellAddress(heapBase, frame,
                                             typeofTargetIndex),
                    frameRegisterCellAddress(heapBase, frame,
                                             typeofSourceIndex),
                    stringSupport);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.TYPEOF_NAME) {
                var typeofNameTargetIndex = load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var typeofNameIndex = load32(bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var typeofNameCell = heapBase + constantCells + typeofNameIndex * RecordLayout.VALUE_CELL_BYTES;
                var typeofNameTarget = instructionRegisterCellAddress(0, registerAddress,
                    Bytecode.TYPEOF_NAME, FIRST_OPERAND, typeofNameTargetIndex);
                var typeofNameResult = typeofNamedBindingKernel(heapBase, state, frame, pc, opcode,
                    initialBudget - budget, environment, typeofNameCell, typeofNameTarget,
                    globalObject, stringSupport, arrayPrototype);
                if (typeofNameResult === PropertyInstructionResult.FRAME_ENTERED) return resumeEnteredPropertyFrameKernel(
                    heapBase, state, initialBudget - budget);
                if (typeofNameResult !== PropertyInstructionResult.COMPLETED) return typeofNameResult;
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.TYPEOF_GLOBAL) {
                var typeofGlobalTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var typeofGlobalConstantIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var typeofGlobalKeyCell = heapBase + constantCells +
                    typeofGlobalConstantIndex * RecordLayout.VALUE_CELL_BYTES;
                var typeofGlobalKey = valueCellReference(
                    0, typeofGlobalKeyCell);
                var typeofGlobalFoundProperty = findCachedOwnObjectPropertyKernel(
                    heapBase, state, globalObject, typeofGlobalKey, RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
                var typeofGlobalValueCell = 0;
                if (typeofGlobalFoundProperty !== 0) {
                    typeofGlobalValueCell = ownPropertyEntryValueCellKernel(
                        heapBase, globalObject, typeofGlobalFoundProperty);
                }
                var typeofGlobalResult = typeofValueKernel(heapBase,
                    frameRegisterCellAddress(heapBase, frame,
                                             typeofGlobalTargetIndex),
                    typeofGlobalValueCell, stringSupport);
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.DELETE_NAME) {
                var deleteNameTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var deleteNameConstantIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var deleteNameKeyCell = heapBase + constantCells +
                    deleteNameConstantIndex * RecordLayout.VALUE_CELL_BYTES;
                if (valueCellTag(0, deleteNameKeyCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var deleteNameKey = valueCellReference(
                    0, deleteNameKeyCell);
                if (recordType(heapBase, deleteNameKey) !==
                        RecordLayout.HEAP_TYPE_STRING) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var deleteNameObject = namedBindingObjectKernel(heapBase, state, environment,
                    deleteNameKeyCell, stringSupport, 0);
                if (deleteNameObject === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                var deleteNameTarget = frameRegisterCellAddress(
                    heapBase, frame, deleteNameTargetIndex);
                var deleteNameLocal = 0;
                if (deleteNameObject === 0) {
                    deleteNameLocal = resolveNamedBindingCellKernel(heapBase, state, environment, deleteNameKey);
                    if (deleteNameLocal === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, initialBudget - budget);
                    if (deleteNameLocal === 0) deleteNameObject = globalObject;
                }
                if (deleteNameLocal !== 0) {
                    setValueCellFalse(deleteNameTarget);
                } else {
                    setValueCellReference(deleteNameTarget, deleteNameObject);
                    var deleteNameResult = deletePropertyInstructionKernel(heapBase, state, frame, pc, opcode,
                        initialBudget - budget, stringSupport,
                        deleteNameTarget, deleteNameTarget,
                        deleteNameKeyCell,
                        programFlags(heapBase, currentProgram) &
                            PROGRAM_FLAG_STRICT, arrayLengthKey, arrayPrototype);
                    if (deleteNameResult !== PropertyDeleteResult.HANDLED) return deleteNameResult;
                }
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.DELETE_PROPERTY) {
                var deleteTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var deleteObjectIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var deleteKeyIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var deleteResult = deletePropertyInstructionKernel(heapBase, state, frame, pc, opcode,
                        initialBudget - budget, stringSupport,
                        instructionRegisterCellAddress(
                            0, registerAddress, Bytecode.DELETE_PROPERTY,
                            FIRST_OPERAND, deleteTargetIndex),
                        instructionRegisterCellAddress(
                            0, registerAddress, Bytecode.DELETE_PROPERTY,
                            SECOND_OPERAND, deleteObjectIndex),
                        instructionRegisterCellAddress(
                            0, registerAddress, Bytecode.DELETE_PROPERTY,
                            THIRD_OPERAND, deleteKeyIndex),
                        programFlags(heapBase, currentProgram) &
                            PROGRAM_FLAG_STRICT, arrayLengthKey, arrayPrototype);
                if (deleteResult !== PropertyDeleteResult.HANDLED) return deleteResult;
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.DELETE_PROPERTY_CONST) {
                var deleteConstantTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var deleteConstantObjectIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var deleteConstantKeyIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var deleteConstantResult = deletePropertyInstructionKernel(heapBase, state, frame, pc, opcode,
                        initialBudget - budget, stringSupport,
                        instructionRegisterCellAddress(
                            0, registerAddress, Bytecode.DELETE_PROPERTY_CONST,
                            FIRST_OPERAND, deleteConstantTargetIndex),
                        instructionRegisterCellAddress(
                            0, registerAddress, Bytecode.DELETE_PROPERTY_CONST,
                            SECOND_OPERAND, deleteConstantObjectIndex),
                        heapBase + constantCells +
                            deleteConstantKeyIndex * RecordLayout.VALUE_CELL_BYTES,
                        programFlags(heapBase, currentProgram) &
                            PROGRAM_FLAG_STRICT, arrayLengthKey, arrayPrototype);
                if (deleteConstantResult !== PropertyDeleteResult.HANDLED) return deleteConstantResult;
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.IN) {
                var inTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var inKeyIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var inObjectIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var inTarget = instructionRegisterCellAddress(0, registerAddress, Bytecode.IN, FIRST_OPERAND, inTargetIndex);
                var inKey = instructionRegisterCellAddress(0, registerAddress, Bytecode.IN, SECOND_OPERAND, inKeyIndex);
                var inObject = instructionRegisterCellAddress(0, registerAddress, Bytecode.IN, THIRD_OPERAND, inObjectIndex);
                var inNeedsGuest = propertyKeyNeedsConversionKernel(heapBase, inKey);
                if (valueCellTag(0, inObject) !== RecordLayout.VALUE_TAG_REFERENCE) inNeedsGuest = 1;
                else if (objectReferenceIsObjectKernel(heapBase, valueCellReference(0, inObject)) === 0) inNeedsGuest = 1;
                if (inNeedsGuest !== 0) {
                    if (enterPropertyOperationKernel(heapBase, state, frame, pc, PropertyOperation.HAS,
                            inTarget, inKey, inObject, 0, stringSupport, arrayPrototype) === 0) {
                        return unsupportedExitKernel(heapBase, state, frame, pc, opcode, initialBudget - budget);
                    }
                    return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                }
                if (hasPropertyKernel(heapBase, state,
                        inTarget, inKey, inObject,
                        arrayLengthKey, stringSupport) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.INSTANCEOF) {
                var instanceTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var instanceValueIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var instanceConstructorIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                if (instanceofKernel(heapBase,
                    frameRegisterCellAddress(heapBase, frame,
                                             instanceTargetIndex),
                    frameRegisterCellAddress(heapBase, frame,
                                             instanceValueIndex),
                    frameRegisterCellAddress(heapBase, frame,
                                             instanceConstructorIndex),
                    stringSupport) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.HAS_ENUMERATION_KEY) {
                if (hasEnumerationKeyKernel(heapBase, state,
                        frameRegisterCellAddress(heapBase, frame,
                            bytecodePayloadWord(0, bytecodeAddress, pc + FIRST_OPERAND)),
                        frameRegisterCellAddress(heapBase, frame,
                            bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND)),
                        frameRegisterCellAddress(heapBase, frame,
                            bytecodePayloadWord(0, bytecodeAddress, pc + THIRD_OPERAND)),
                        arrayLengthKey, stringSupport) === 0) {
                    return unsupportedExitKernel(heapBase, state, frame, pc,
                        opcode, initialBudget - budget);
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.GET_KEYS) {
                var keysTargetIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var keysSourceIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                if (getKeysKernel(heapBase, state,
                    frameRegisterCellAddress(heapBase, frame,
                                             keysTargetIndex),
                    frameRegisterCellAddress(heapBase, frame,
                                             keysSourceIndex),
                    arrayPrototype, arrayLengthKey, EnumerationMode.INHERITED_ENUMERABLE, stringSupport) === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                pc = pc + THREE_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.GET_LOCAL) {
                var localTargetOperand = load32(
                    bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var localDepth = load32(
                    bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var localSlot = load32(
                    bytecodeAddress + (pc + THIRD_OPERAND) * WORD_BYTES);
                var localDestination = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.GET_LOCAL, FIRST_OPERAND, localTargetOperand);
                var localBinding = resolveLocalBindingCellKernel(
                    heapBase, environment, localDepth, localSlot);
                if (localBinding === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                copyValueCell(localDestination, localBinding);
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.SET_LOCAL) {
                var setLocalDepth = load32(
                    bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES);
                var setLocalSlot = load32(
                    bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES);
                var setLocalSourceOperand = load32(
                    bytecodeAddress + (pc + THIRD_OPERAND) * WORD_BYTES);
                var setLocalSource = instructionRegisterCellAddress(
                    0, registerAddress, Bytecode.SET_LOCAL, THIRD_OPERAND, setLocalSourceOperand);
                var setLocalBinding = resolveLocalBindingCellKernel(
                    heapBase, environment, setLocalDepth, setLocalSlot);
                if (setLocalBinding === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                if ((recordFlags(heapBase, environmentCellOwnerKernel(heapBase, setLocalBinding, setLocalSlot)) &
                        RecordLayout.ENVIRONMENT_IMMUTABLE_BINDING_FLAG) !== 0) {
                    if ((programFlags(heapBase, currentProgram) & PROGRAM_FLAG_STRICT) !== 0) {
                        return typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
                            initialBudget - budget, stringSupport, RuntimeSupportLayout.IMMUTABLE_BINDING_MESSAGE);
                    }
                } else copyValueCell(setLocalBinding, setLocalSource);
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.GET_PROPERTY_CONST) {
                var constantGetObject = instructionRegisterCellAddress(0, registerAddress, Bytecode.GET_PROPERTY_CONST,
                    SECOND_OPERAND, bytecodePayloadWord(0, bytecodeAddress, pc + SECOND_OPERAND));
                var constantGetKey = heapBase + constantCells +
                    bytecodePayloadWord(0, bytecodeAddress, pc + THIRD_OPERAND) * RecordLayout.VALUE_CELL_BYTES;
                var constantGetTarget = instructionRegisterCellAddress(0, registerAddress, Bytecode.GET_PROPERTY_CONST,
                    FIRST_OPERAND, bytecodePayloadWord(0, bytecodeAddress, pc + FIRST_OPERAND));
                var constantOwnProbe = tryOwnDataPropertyGetKernel(heapBase, state,
                    constantGetObject, constantGetKey, constantGetTarget);
                if (constantOwnProbe === OwnDataProbeResult.COMPLETED) {
                    pc = pc + FOUR_WORD_INSTRUCTION;
                } else {
                var constantGetResult = executeNamedPropertyGetKernel(heapBase, state, frame, pc, opcode,
                    initialBudget - budget, constantGetObject, constantGetKey, constantGetTarget,
                    stringSupport, arrayLengthKey, arrayPrototype, constantOwnProbe);
                if (constantGetResult === PropertyInstructionResult.FRAME_ENTERED) {
                    return resumeEnteredPropertyFrameKernel(heapBase, state, initialBudget - budget);
                }
                if (constantGetResult !== PropertyInstructionResult.COMPLETED) return constantGetResult;
                pc = pc + FOUR_WORD_INSTRUCTION;
                }
            } else if (opcode === Bytecode.DEFINE_DATA_PROPERTY) {
                if (defineLiteralDataKernel(heapBase, state,
                    instructionRegisterCellAddress(0, registerAddress,
                        Bytecode.DEFINE_DATA_PROPERTY, FIRST_OPERAND,
                        load32(bytecodeAddress + (pc + FIRST_OPERAND) * WORD_BYTES)),
                    instructionRegisterCellAddress(0, registerAddress,
                        Bytecode.DEFINE_DATA_PROPERTY, SECOND_OPERAND,
                        load32(bytecodeAddress + (pc + SECOND_OPERAND) * WORD_BYTES)),
                    instructionRegisterCellAddress(0, registerAddress,
                        Bytecode.DEFINE_DATA_PROPERTY, THIRD_OPERAND,
                        load32(bytecodeAddress + (pc + THIRD_OPERAND) * WORD_BYTES))) !== 1) {
                    return unsupportedExitKernel(heapBase, state, frame, pc,
                        opcode, initialBudget - budget);
                }
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else if (opcode === Bytecode.DEFINE_GETTER || opcode === Bytecode.DEFINE_SETTER) {
                var accessorObjectIndex = load32(
                    bytecodeAddress +
                    (pc + FIRST_OPERAND) * WORD_BYTES);
                var accessorKeyIndex = load32(
                    bytecodeAddress +
                    (pc + SECOND_OPERAND) * WORD_BYTES);
                var accessorCallableIndex = load32(
                    bytecodeAddress +
                    (pc + THIRD_OPERAND) * WORD_BYTES);
                var accessorObjectCell = instructionRegisterCellAddress(
                    0, registerAddress, [Bytecode.DEFINE_GETTER, Bytecode.DEFINE_SETTER],
                    FIRST_OPERAND, accessorObjectIndex);
                var accessorKeyCell = instructionRegisterCellAddress(
                    0, registerAddress, [Bytecode.DEFINE_GETTER, Bytecode.DEFINE_SETTER],
                    SECOND_OPERAND, accessorKeyIndex);
                var accessorCallableCell = instructionRegisterCellAddress(
                    0, registerAddress, [Bytecode.DEFINE_GETTER, Bytecode.DEFINE_SETTER],
                    THIRD_OPERAND, accessorCallableIndex);
                if (valueCellTag(0, accessorObjectCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                if (valueCellTag(0, accessorKeyCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                if (valueCellTag(0, accessorCallableCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var accessorObject = valueCellReference(
                    0, accessorObjectCell);
                var accessorKey = valueCellReference(0, accessorKeyCell);
                var accessorCallable = valueCellReference(
                    0, accessorCallableCell);
                var accessorObjectType = recordType(
                    heapBase, accessorObject);
                var accessorCallableType = recordType(
                    heapBase, accessorCallable);
                var accessorObjectSupported = 1;
                if (accessorObjectType < RecordLayout.HEAP_TYPE_OBJECT) {
                    accessorObjectSupported = 0;
                } else if (accessorObjectType >
                           RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                    accessorObjectSupported = 0;
                }
                if (accessorObjectSupported === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                if (recordType(heapBase, accessorKey) !== RecordLayout.HEAP_TYPE_STRING) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var accessorCallableSupported = 0;
                if (accessorCallableType === RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                    accessorCallableSupported = 1;
                } else if (accessorCallableType ===
                           RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                    accessorCallableSupported = 1;
                }
                if (accessorCallableSupported === 0) {
                    return unsupportedExitKernel(
                        heapBase, state, frame, pc, opcode, (initialBudget - budget));
                }
                var accessorFirstProperty = lastOwnPropertyEntryKernel(heapBase, accessorObject);
                var accessorProperty = accessorFirstProperty;
                var accessorFound = 0;
                while (accessorProperty !== 0) {
                    if (stringKeysEqualKernel(
                            heapBase,
                            ownPropertyEntryKeyKernel(heapBase, accessorObject, accessorProperty),
                            accessorKey) === 1) {
                        accessorFound = accessorProperty;
                        accessorProperty = 0;
                    } else {
                        accessorProperty = previousOwnPropertyEntryKernel(heapBase, accessorObject, accessorProperty);
                    }
                }
                if (accessorFound === 0) {
                    accessorFound = appendOwnPropertyEntryKernel(
                        heapBase, state, accessorObject, accessorKey, 0);
                    if (accessorFound === 0) {
                        return unsupportedExitKernel(
                            heapBase, state, frame, pc, opcode, (initialBudget - budget));
                    }
                } else if ((ownPropertyEntryAttributesKernel(heapBase, accessorObject, accessorFound) &
                            RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) === 0) {
                    setValueCellUndefined(
                        ownPropertyEntryValueCellKernel(heapBase, accessorObject, accessorFound));
                    setOwnPropertyEntrySetterKernel(heapBase, accessorObject, accessorFound, 0);
                }
                setOwnPropertyEntryAttributesKernel(heapBase, accessorObject, accessorFound,
                    RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR |
                    PROPERTY_ATTRIBUTE_ENUMERABLE |
                    PROPERTY_ATTRIBUTE_CONFIGURABLE);
                if (opcode === Bytecode.DEFINE_SETTER) {
                    setOwnPropertyEntrySetterKernel(heapBase, accessorObject, accessorFound, accessorCallable);
                } else {
                    copyValueCell(
                        ownPropertyEntryValueCellKernel(heapBase, accessorObject, accessorFound),
                        accessorCallableCell);
                }
                /* Cached entries identify own slots, not cached descriptor
                 * values or attributes. Appends already advance the storage
                 * epoch; replacing this slot does not invalidate other owners. */
                pc = pc + FOUR_WORD_INSTRUCTION;
            } else {
                return unsupportedExitKernel(
                    heapBase, state, frame, pc, opcode, (initialBudget - budget));
            }
            budget = budget - 1;
        }
        setEngineExitReason(heapBase, state, EXIT_BUDGET);
        setEnginePC(heapBase, state, pc);
        setEngineResult(heapBase, state, 0);
        setEngineInstructions(heapBase, state, (initialBudget - budget));
        setFramePC(heapBase, frame, pc);
        return EXIT_BUDGET;
    }

    var functions = {
        interpreterKernel: interpreterKernel
    };
    var kernels = {functions: functions};
    root.GuestVMInterpreterDispatchKernel = kernels;
    if (typeof module !== "undefined" && module.exports) module.exports = kernels;
}(this));
