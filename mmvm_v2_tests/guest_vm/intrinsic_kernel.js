/* Built-in call kernels: call dispatch, indexed storage and numeric primitives.
 * Bodies use the shared kernel bindings/dependency graph. No host built-in
 * implementation supplies guest language semantics. */
(function (root) {
    function intrinsicCallKernel(
            heapBase, state, frame, callFunctionCell, callArgumentsCell,
            callOperation, callTargetIndex, currentContext, stringSupport,
            arrayPrototype, bytecodeAddress, registerAddress, pc, opcode,
            instructions, platformServices, callReceiverIndex, explicitTargetCell) {
        var receiverIndex = -1;
        var intrinsicCallValid = 1;
        if (load32(callFunctionCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            intrinsicCallValid = 0;
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_FUNCTION_CELL);
        }
        if (load32(callArgumentsCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            intrinsicCallValid = 0;
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT_CELL);
        }
        var intrinsicFunction = load32(
            callFunctionCell + RecordLayout.VALUE_CELL_LOW);
        if (intrinsicCallValid === 1) {
            if (recordType(heapBase, intrinsicFunction) !==
                    RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                intrinsicCallValid = 0;
                setEngineCallRejectReason(
                    heapBase, state,
                    CALL_REJECT_INTRINSIC_FUNCTION_RECORD);
            }
        }
        var intrinsicId = 0;
        if (intrinsicCallValid === 1) {
            intrinsicId = load32(
                heapBase + intrinsicFunction + NATIVE_FUNCTION_METADATA);
            if (intrinsicId < NativeIntrinsics.PEEK8) {
                intrinsicCallValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_INTRINSIC_ID);
            }
            else if (intrinsicId > NativeIntrinsics.LAST_ID) {
                intrinsicCallValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_INTRINSIC_ID);
            }
        }
        if (intrinsicCallValid === 1) {
            /* Standalone diagnostics have no host function object to name.
             * Preserve the stable intrinsic ID unless a more specific reject
             * reason below replaces it. */
            setEngineCallRejectReason(
                heapBase, state,
                CALL_DIAGNOSTIC_INTRINSIC_BASE + intrinsicId);
        }
        var isErrorConstructor = 0;
        if (intrinsicId >= NativeIntrinsics.FIRST_ERROR_CONSTRUCTOR) {
            if (intrinsicId <= NativeIntrinsics.LAST_ERROR_CONSTRUCTOR) {
                isErrorConstructor = 1;
            }
        }
        if (callOperation === CALL_OPERATION_CONSTRUCT) {
            var constructible = isErrorConstructor;
            if (intrinsicId === NativeIntrinsics.DATE_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.BOUND_FUNCTION) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.ARRAY_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.FUNCTION_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.REGEXP_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.BUFFER_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.OBJECT_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.BOOLEAN_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.ARRAY_BUFFER_CONSTRUCTOR) constructible = 1;
            else if (intrinsicId === NativeIntrinsics.UINT8_CLAMPED_ARRAY_CONSTRUCTOR) constructible = 1;
            if (intrinsicId >= INTRINSIC_FIRST_TYPED_ARRAY_CONSTRUCTOR) {
                if (intrinsicId <= INTRINSIC_LAST_TYPED_ARRAY_CONSTRUCTOR) {
                    constructible = 1;
                }
            }
            if (constructible === 0) {
                intrinsicCallValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_INTRINSIC_CALL_FORM);
            }
        }
        var intrinsicArgumentsArray = load32(
            callArgumentsCell + RecordLayout.VALUE_CELL_LOW);
        var intrinsicArgumentsVector = 0;
        var intrinsicArgumentCount = 0;
        if (intrinsicCallValid === 1) {
            intrinsicArgumentsVector = argumentRegisterVectorKernel(
                heapBase, state, intrinsicArgumentsArray);
            if (intrinsicArgumentsVector === 0) {
                intrinsicCallValid = 0;
                setEngineCallRejectReason(
                    heapBase, state,
                    CALL_REJECT_INTRINSIC_ARGUMENT_ARRAY);
            }
            else {
                intrinsicArgumentCount = load32(
                    heapBase + intrinsicArgumentsVector + RecordLayout.VECTOR_LENGTH);
            }
        }
        /* Bytecode targets are handled by bytecodeCallKernel. Forward native
         * targets through the same intrinsic dispatcher, with an explicit
         * receiver and an argument descriptor vector that omits thisArg.
         * Never rewrite the caller's immutable bytecode or argument list. */
        while (intrinsicCallValid === 1 &&
               intrinsicId === NativeIntrinsics.FUNCTION_CALL) {
            if (callReceiverIndex < 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            var forwardedFunctionCell = valueCellAddress(
                0, registerAddress, callReceiverIndex);
            if (valueCellTag(0, forwardedFunctionCell) !==
                    RecordLayout.VALUE_TAG_REFERENCE) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            intrinsicFunction = valueCellReference(0, forwardedFunctionCell);
            /* A chain such as call.call(fn, receiver) can reach bytecode
             * after the first forwarding step. Enter that target through
             * the same traced call protocol instead of treating it as a
             * missing native intrinsic. Preserve the original return slot. */
            if (recordType(heapBase, intrinsicFunction) === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                var forwardedReceiver = engineScratchRightAddress(heapBase, state);
                var forwardedDescriptors = intrinsicArgumentsVector;
                if (intrinsicArgumentCount === 0) setValueCellUndefined(forwardedReceiver);
                else {
                    forwardedReceiver = programArgumentCellKernel(heapBase, intrinsicArgumentsVector, registerAddress, 0);
                    forwardedDescriptors = argumentRegisterTailKernel(heapBase, state, intrinsicArgumentsVector);
                    if (forwardedDescriptors === 0) return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                if (bytecodeCallKernel(heapBase, state, frame, forwardedFunctionCell, 0,
                        CALL_OPERATION_CALL, callTargetIndex, currentContext, stringSupport,
                        arrayPrototype, bytecodeAddress, registerAddress, pc, frame + FRAME_PC,
                        forwardedReceiver, FIVE_WORD_INSTRUCTION, 0, forwardedDescriptors) === 1) {
                    return INTRINSIC_RESULT_FRAME_ENTERED;
                }
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            if (recordType(heapBase, intrinsicFunction) !==
                    RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            intrinsicId = nativeFunctionMetadata(heapBase, intrinsicFunction);
            if (intrinsicId < NativeIntrinsics.PEEK8 ||
                intrinsicId > NativeIntrinsics.LAST_ID) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            callReceiverIndex = -1;
            if (intrinsicArgumentCount > 0) {
                var forwardedThisDescriptor = vectorCellAddress(
                    heapBase, intrinsicArgumentsVector, 0);
                if (valueCellTag(0, forwardedThisDescriptor) !==
                        VALUE_TAG_INT32) {
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                callReceiverIndex = valueCellInt32(0, forwardedThisDescriptor);
                var forwardedArguments = argumentRegisterTailKernel(
                    heapBase, state, intrinsicArgumentsVector);
                if (forwardedArguments === 0) {
                    setEngineCallRejectReason(
                        heapBase, state, CALL_REJECT_HEAP_SPACE);
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                intrinsicArgumentsVector = forwardedArguments;
                intrinsicArgumentCount = intrinsicArgumentCount - 1;
            }
            setEngineCallRejectReason(heapBase, state,
                CALL_DIAGNOSTIC_INTRINSIC_BASE + intrinsicId);
        }
        isErrorConstructor = 0;
        if (intrinsicId === NativeIntrinsics.BOUND_FUNCTION) {
            return boundFunctionCallKernel(heapBase, state, frame,
                intrinsicFunction, intrinsicArgumentsVector, intrinsicArgumentCount,
                callOperation, callTargetIndex, currentContext, stringSupport,
                arrayPrototype, bytecodeAddress, registerAddress, pc, opcode,
                instructions, platformServices, explicitTargetCell);
        }
        if (intrinsicId === NativeIntrinsics.FUNCTION_BIND) {
            var bindResultCell = explicitTargetCell;
            if (bindResultCell === 0) bindResultCell = valueCellAddress(
                0, registerAddress, callTargetIndex);
            var bindReceiver = engineScratchRightAddress(heapBase, state);
            setValueCellUndefined(bindReceiver);
            if (callReceiverIndex >= 0) bindReceiver = valueCellAddress(
                0, registerAddress, callReceiverIndex);
            var bindResult = functionBindKernel(heapBase, state, bindResultCell,
                bindReceiver,
                intrinsicArgumentsVector, intrinsicArgumentCount, registerAddress,
                stringSupport);
            if (bindResult !== 2) return bindResult;
            if (allocateTypeErrorKernel(heapBase, state, bindResultCell, stringSupport) === 1) {
                if (unwindExceptionKernel(heapBase, state, frame, bindResultCell) === 1) {
                    return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                }
            }
            return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        if (intrinsicId === NativeIntrinsics.FUNCTION_APPLY) {
            var applyTargetCell = explicitTargetCell;
            if (applyTargetCell === 0) applyTargetCell = valueCellAddress(
                0, registerAddress, callTargetIndex);
            return applyNativeIntrinsicKernel(heapBase, state, frame,
                intrinsicArgumentsVector, intrinsicArgumentCount, callTargetIndex,
                currentContext, stringSupport, arrayPrototype, bytecodeAddress,
                registerAddress, pc, opcode, instructions, platformServices,
                callReceiverIndex, applyTargetCell, intrinsicFunction);
        }
        if (intrinsicId >= NativeIntrinsics.FIRST_ERROR_CONSTRUCTOR &&
            intrinsicId <= NativeIntrinsics.LAST_ERROR_CONSTRUCTOR) {
            isErrorConstructor = 1;
        }
        var intrinsicCallMetadata = 0;
        if (intrinsicCallValid === 1) {
            var callMetadataTable = valueCellReference(0, vectorCellAddress(
                heapBase, stringSupport, RuntimeSupportLayout.INTRINSIC_CALL_METADATA));
            intrinsicCallMetadata = integerVectorValue(heapBase, callMetadataTable, intrinsicId);
            var requiredIntrinsicArguments = intrinsicCallMetadata & IntrinsicCallLayout.MINIMUM_MASK;
            if (intrinsicArgumentCount < requiredIntrinsicArguments) {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                intrinsicCallValid = 0;
                setEngineCallRejectReason(
                    heapBase, state,
                    CALL_DIAGNOSTIC_ARGUMENT_COUNT_BASE + intrinsicId);
            }
        }
        if (intrinsicCallValid === 0) {
            return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        var intrinsicTarget = registerAddress +
            callTargetIndex * RecordLayout.VALUE_CELL_BYTES;
        if (explicitTargetCell !== 0) intrinsicTarget = explicitTargetCell;
        /* Select the handler family once after call forwarding and arity
         * validation. String calls must not walk object/math/array dispatch
         * or enter an array handler merely to discover it is inapplicable. */
        if ((intrinsicCallMetadata >>> IntrinsicCallLayout.FAMILY_SHIFT) ===
                IntrinsicCallLayout.STRING) {
            var stringResult = stringIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport, arrayPrototype, bytecodeAddress, pc,
                intrinsicId, platformServices, callReceiverIndex);
            if (stringResult !== 0) return stringResult;
            if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                    callTargetIndex, currentContext, stringSupport, arrayPrototype,
                    bytecodeAddress, registerAddress, pc, callReceiverIndex,
                    intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
            return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        var intrinsicHandled = 0;
        if (intrinsicId === NativeIntrinsics.REGEXP_REPLACE_CONTENTS) {
            var regexpTargetCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 0);
            var regexpReplacementCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 1);
            var regexpReplaced = 0;
            if (regexpTargetCell !== 0 && regexpReplacementCell !== 0 &&
                    valueCellTag(0, regexpTargetCell) === VALUE_TAG_REFERENCE &&
                    valueCellTag(0, regexpReplacementCell) === VALUE_TAG_REFERENCE) {
                regexpReplaced = replaceRegExpContentsKernel(heapBase,
                    valueCellReference(0, regexpTargetCell),
                    valueCellReference(0, regexpReplacementCell));
            }
            if (regexpReplaced === 1) setValueCellTrue(intrinsicTarget);
            else setValueCellFalse(intrinsicTarget);
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_PROTO_GET ||
                intrinsicId === NativeIntrinsics.OBJECT_PROTO_SET) {
            var protoReceiver = 0;
            if (callReceiverIndex >= 0) protoReceiver = valueCellAddress(0, registerAddress, callReceiverIndex);
            var protoArgument = programArgumentCellKernel(heapBase, intrinsicArgumentsVector, registerAddress, 0);
            intrinsicHandled = legacyPrototypeAccessorKernel(heapBase, intrinsicTarget,
                protoReceiver, protoArgument, stringSupport, intrinsicId);
            if (intrinsicHandled === 0) {
                var protoError = engineScratchRightAddress(heapBase, state);
                if (allocateTypeErrorKernel(heapBase, state, protoError, stringSupport) === 1 &&
                        unwindExceptionKernel(heapBase, state, frame, protoError) === 1) {
                    return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                }
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_GET_PROTOTYPE_OF) {
            var prototypeSource = programArgumentCellKernel(heapBase, intrinsicArgumentsVector, registerAddress, 0);
            if (prototypeSource !== 0 && valueCellTag(0, prototypeSource) === VALUE_TAG_REFERENCE &&
                    objectReferenceIsObjectKernel(heapBase, valueCellReference(0, prototypeSource)) !== 0) {
                var prototypeReference = objectPrototypeReferenceKernel(heapBase, valueCellReference(0, prototypeSource));
                if (prototypeReference === 0) {
                    setValueCellUndefined(intrinsicTarget);
                    setValueCellTag(0, intrinsicTarget, VALUE_TAG_NULL);
                } else setValueCellReference(intrinsicTarget, prototypeReference);
                intrinsicHandled = 1;
            } else {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_INDEXED_VIEW_LENGTH) {
            var indexedViewArgument = programArgumentCellKernel(heapBase, intrinsicArgumentsVector, registerAddress, 0);
            var indexedViewSize = -1;
            if (indexedViewArgument !== 0 && valueCellTag(0, indexedViewArgument) === RecordLayout.VALUE_TAG_REFERENCE) {
                var indexedView = valueCellReference(0, indexedViewArgument);
                if (recordType(heapBase, indexedView) === RecordLayout.HEAP_TYPE_BUFFER_VIEW &&
                        bufferViewKind(heapBase, indexedView) !== BUFFER_KIND_ARRAY_BUFFER) indexedViewSize = bufferViewLength(heapBase, indexedView);
            }
            setValueCellInt32(intrinsicTarget, indexedViewSize);
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.GUEST_BUILTIN) {
            if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                    callTargetIndex, currentContext, stringSupport, arrayPrototype,
                    bytecodeAddress, registerAddress, pc, callReceiverIndex,
                    intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
            return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_TO_STRING && callReceiverIndex >= 0) {
            intrinsicHandled = arrayBuiltinStringKernel(heapBase, state, intrinsicTarget,
                valueCellAddress(0, registerAddress, callReceiverIndex), stringSupport);
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_TO_STRING && callReceiverIndex >= 0) {
            intrinsicHandled = objectToStringKernel(heapBase, intrinsicTarget,
                valueCellAddress(0, registerAddress, callReceiverIndex), stringSupport);
        }
        if (intrinsicId === NativeIntrinsics.TRY_COPY_INT32_ARRAY) {
            intrinsicHandled = copyInt32ArrayIntrinsicKernel(heapBase,
                intrinsicTarget, registerAddress, intrinsicArgumentsVector,
                intrinsicArgumentCount);
        }
        if (intrinsicId === NativeIntrinsics.OPCODE_COUNTER_WORD) {
            /* A raw signed counter word; callers use >>> 0 and modulo-2^32
             * deltas. Disabled profiling and invalid indices yield undefined.
             * No counter allocation, reset, or host transition is needed. */
            var sampledCounterIndex = -1;
            if (PROFILE_OPCODES !== 0) {
                if (intrinsicArgumentCount > 0) {
                    var counterIndexCell = programArgumentCellKernel(
                        heapBase, intrinsicArgumentsVector, registerAddress, 0);
                    if (counterIndexCell !== 0) {
                        var counterIndexTag = valueCellTag(0, counterIndexCell);
                        if ((counterIndexTag === VALUE_TAG_INT32) |
                            (counterIndexTag === VALUE_TAG_DOUBLE)) {
                            var counterIndex = toInt32F64(loadNumberF64(
                                counterIndexCell + RecordLayout.VALUE_CELL_LOW, counterIndexTag));
                            store32(engineScratchLeftAddress(heapBase, state), counterIndex);
                            if (equalF64(loadNumberF64(
                                counterIndexCell + RecordLayout.VALUE_CELL_LOW, counterIndexTag),
                                loadI32F64(engineScratchLeftAddress(heapBase, state))) === 0) {
                                counterIndex = -1;
                            }
                            if (counterIndex >= 0) {
                                if (counterIndex < RecordLayout.ENGINE_OPCODE_COUNT) {
                                    sampledCounterIndex = counterIndex;
                                }
                            }
                        }
                    }
                }
            }
            /* CALL's destination may alias an argument register. Read and
             * validate the argument before writing the result cell. */
            if (sampledCounterIndex >= 0) {
                setValueCellInt32(intrinsicTarget, opcodeExecutionCount(
                    heapBase, state, sampledCounterIndex));
            } else setValueCellUndefined(intrinsicTarget);
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.GC_STRESS_CONTROL) {
            if (intrinsicArgumentCount > 0) {
                var stressCell = programArgumentCellKernel(
                    heapBase, intrinsicArgumentsVector, registerAddress, 0);
                if (stressCell === 0) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
                var stressTag = valueCellTag(0, stressCell);
                var stressInterval = RecordLayout.GC_STRESS_DEFAULT_INTERVAL;
                if (stressTag !== VALUE_TAG_TRUE) {
                    if ((stressTag !== VALUE_TAG_INT32) &
                        (stressTag !== VALUE_TAG_DOUBLE)) return unsupportedDiagnosticExitKernel(
                            heapBase, state, frame, pc, opcode, instructions);
                    stressInterval = toInt32F64(loadNumberF64(
                        stressCell + RecordLayout.VALUE_CELL_LOW, stressTag));
                }
                if (stressInterval < 0) return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
                setEngineGCStressInterval(heapBase, state, stressInterval);
                setEngineGCStressRemaining(heapBase, state, stressInterval);
                setValueCellInt32(intrinsicTarget, stressInterval);
            } else setValueCellInt32(intrinsicTarget,
                    engineGCCollections(heapBase, state));
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.THROW_TYPE_ERROR) {
            var restrictedError = allocateErrorKernel(
                heapBase, state, intrinsicTarget,
                valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
                    RuntimeSupportLayout.RESTRICTED_PROPERTY_MESSAGE)),
                RuntimeSupportLayout.TYPE_ERROR_PROTOTYPE, stringSupport);
            if (restrictedError === 1) {
                if (unwindExceptionKernel(heapBase, state, frame, intrinsicTarget) === 1) {
                    return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                }
            }
            return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_IS_PROTOTYPE_OF) {
            var prototypeReceiver = 0;
            if (callReceiverIndex >= 0) {
                prototypeReceiver = valueCellAddress(0, registerAddress, callReceiverIndex);
            }
            var prototypeArgument = programArgumentCellKernel(
                heapBase, intrinsicArgumentsVector, registerAddress, 0);
            var prototypeResult = objectIsPrototypeOfKernel(
                heapBase, intrinsicTarget, prototypeReceiver, prototypeArgument);
            if (prototypeResult !== 1) return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_KEYS ||
                intrinsicId === NativeIntrinsics.OBJECT_GET_OWN_PROPERTY_NAMES) {
            var keysSource = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 0);
            var keysLengthKey = valueCellReference(0, vectorCellAddress(
                heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY));
            var keysMode = EnumerationMode.OWN_ENUMERABLE;
            if (intrinsicId === NativeIntrinsics.OBJECT_GET_OWN_PROPERTY_NAMES) keysMode = EnumerationMode.OWN_NAMES;
            intrinsicHandled = getKeysKernel(heapBase, state, intrinsicTarget,
                keysSource, arrayPrototype, keysLengthKey, keysMode, stringSupport);
            if (intrinsicHandled !== 1) {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_PREVENT_EXTENSIONS || intrinsicId === NativeIntrinsics.OBJECT_IS_EXTENSIBLE) {
            var extensibilityArgument = programArgumentCellKernel(heapBase, intrinsicArgumentsVector, registerAddress, 0);
            var preventExtensions = 0;
            if (intrinsicId === NativeIntrinsics.OBJECT_PREVENT_EXTENSIONS) preventExtensions = 1;
            intrinsicHandled = objectExtensibilityKernel(heapBase, intrinsicTarget, extensibilityArgument, preventExtensions);
            if (intrinsicHandled === 0) {
                var extensibilityError = engineScratchRightAddress(heapBase, state);
                if (allocateTypeErrorKernel(heapBase, state, extensibilityError, stringSupport) === 1) {
                    if (unwindExceptionKernel(heapBase, state, frame, extensibilityError) === 1) return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                }
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.BOOLEAN_CONSTRUCTOR) {
            var booleanValue = 0;
            if (intrinsicArgumentCount > 0) {
                var booleanCell = programArgumentCellKernel(
                    heapBase, intrinsicArgumentsVector, registerAddress, 0);
                if (booleanCell === 0) {
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                booleanValue = valueCellTruthyKernel(heapBase, booleanCell);
            }
            if (booleanValue === 1) setValueCellTrue(intrinsicTarget);
            else setValueCellFalse(intrinsicTarget);
            if (callOperation === CALL_OPERATION_CONSTRUCT &&
                    boxPrimitiveKernel(heapBase, state, intrinsicTarget, intrinsicTarget, stringSupport) === 0) {
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.DATE_NOW) {
            var nowPointer = platformGettimeofdayPointer(
                heapBase, platformServices);
            if (nowPointer === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            var nowTimeval = engineScratchLeftAddress(heapBase, state);
            if (callNativeI32(nowPointer, nowTimeval, 0) !== 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            store32(intrinsicTarget + RecordLayout.VALUE_CELL_LOW, 1000);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW, addF64(
                multiplyF64(loadI32F64(nowTimeval),
                    loadI32F64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW)),
                truncateF64(divideF64(loadI32F64(nowTimeval + 4),
                    loadI32F64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW)))));
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.ENCODE_URI_COMPONENT) {
            intrinsicHandled = uriStringIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                intrinsicId);
            if (intrinsicHandled !== 1) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        var uriDecodeComponent = -1;
        if (intrinsicId === NativeIntrinsics.DECODE_URI_COMPONENT) {
            uriDecodeComponent = 1;
        }
        if (intrinsicId === NativeIntrinsics.DECODE_URI) uriDecodeComponent = 0;
        if (uriDecodeComponent >= 0) {
            intrinsicHandled = decodeURIIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                uriDecodeComponent);
            if (intrinsicHandled === URI_DECODE_MALFORMED) {
                var uriErrorAllocated = allocateErrorKernel(heapBase, state,
                    intrinsicTarget, valueCellReference(0, vectorCellAddress(
                        heapBase, stringSupport,
                        RuntimeSupportLayout.MALFORMED_URI_MESSAGE)),
                    RuntimeSupportLayout.URI_ERROR_PROTOTYPE, stringSupport);
                if (uriErrorAllocated === 1) {
                    if (unwindExceptionKernel(
                            heapBase, state, frame, intrinsicTarget) === 1) {
                        return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                    }
                }
            }
            if (intrinsicHandled !== 1) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.LEGACY_UNESCAPE) {
            intrinsicHandled = uriStringIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                intrinsicId);
            if (intrinsicHandled !== 1) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        var isTypedArrayConstructor = 0;
        if (intrinsicId === NativeIntrinsics.ARRAY_BUFFER_CONSTRUCTOR) {
            isTypedArrayConstructor = 1;
        } else if (intrinsicId === NativeIntrinsics.UINT8_CLAMPED_ARRAY_CONSTRUCTOR) {
            isTypedArrayConstructor = 1;
        } else if (intrinsicId >=
                   INTRINSIC_FIRST_TYPED_ARRAY_CONSTRUCTOR) {
            if (intrinsicId <= INTRINSIC_LAST_TYPED_ARRAY_CONSTRUCTOR) {
                isTypedArrayConstructor = 1;
            }
        }
        if (isTypedArrayConstructor === 1) {
            intrinsicHandled = typedArrayConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                intrinsicId, stringSupport);
            if (intrinsicHandled === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                intrinsicHandled = 0;
            }
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_IS_ARRAY) {
            var isArrayCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 0);
            var isArrayResult = 0;
            if (intrinsicArgumentCount > 0 && isArrayCell !== 0) {
                if (valueCellTag(0, isArrayCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                    var isArrayObject = valueCellReference(0, isArrayCell);
                    if (recordType(heapBase, isArrayObject) === RecordLayout.HEAP_TYPE_ARRAY) {
                        if (arrayReserved(heapBase, isArrayObject) === 0) isArrayResult = 1;
                    }
                }
            }
            if (isArrayResult === 1) setValueCellTrue(intrinsicTarget);
            else setValueCellFalse(intrinsicTarget);
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.EVAL) {
            intrinsicHandled = evalIntrinsicKernel(
                heapBase, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount);
            if (intrinsicHandled === 2) {
                var directEvalCall = 0;
                /* Nonzero explicit targets belong to the internal forwarding
                 * protocol (bind/call/apply), not the original syntactic call.
                 * Keep its opcode for diagnostics without inheriting direct
                 * eval eligibility through that forwarding boundary. */
                if (explicitTargetCell === 0) {
                    if (callReceiverIndex === -2 || opcode === Bytecode.CALL_EVAL) {
                        directEvalCall = 1;
                    }
                }
                if (compileEvalKernel(heapBase, state, frame,
                        intrinsicArgumentsVector, registerAddress,
                        callTargetIndex, currentContext, stringSupport,
                        arrayPrototype, bytecodeAddress, pc, directEvalCall) !== 1) {
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                return INTRINSIC_RESULT_FRAME_ENTERED;
            }
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        } else if (isErrorConstructor === 1) {
            intrinsicHandled = errorConstructorKernel(heapBase, state,
                intrinsicTarget, registerAddress, intrinsicArgumentsVector,
                intrinsicArgumentCount, stringSupport, platformServices,
                intrinsicId, pc, opcode, instructions, frame);
        } else if (intrinsicId === NativeIntrinsics.BUFFER_IS_BUFFER) {
            intrinsicHandled = bufferIsBufferKernel(heapBase, intrinsicTarget,
                registerAddress, intrinsicArgumentsVector, intrinsicArgumentCount);
        } else if (intrinsicId === NativeIntrinsics.PROGRAM_CREATE) {
            intrinsicHandled = programCreateKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                currentContext,
                stringSupport);
        } else if (intrinsicId === NativeIntrinsics.PROGRAM_SET_CODE) {
            intrinsicHandled = programSetCodeKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector);
        } else if (intrinsicId ===
                   NativeIntrinsics.PROGRAM_SET_CONSTANT) {
            intrinsicHandled = programSetConstantKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector);
        } else if (intrinsicId === NativeIntrinsics.PROGRAM_SET_VECTOR) {
            intrinsicHandled = programSetVectorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector);
        }
        if (intrinsicId === NativeIntrinsics.PROGRAM_SET_BINDING_NAME) {
            intrinsicHandled = programSetBindingNameKernel(heapBase, intrinsicTarget,
                registerAddress, intrinsicArgumentsVector);
            if (intrinsicHandled !== 1) return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        if (intrinsicId >= NativeIntrinsics.PROGRAM_CREATE) {
        if (intrinsicId <= NativeIntrinsics.PROGRAM_SET_VECTOR) {
        if (intrinsicHandled !== 1) {
            if (intrinsicHandled === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
            }
            return unsupportedDiagnosticExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        }
        }
        if (intrinsicId === NativeIntrinsics.FUNCTION_CONSTRUCTOR) {
            currentContext = userExecutionContextKernel(heapBase, frame);
            var functionCompilerCell = vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.FUNCTION_COMPILER);
            if (valueCellTag(0, functionCompilerCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                var functionCallerAdvance = FIVE_WORD_INSTRUCTION;
                if (callOperation === CALL_OPERATION_CONSTRUCT) functionCallerAdvance = FOUR_WORD_INSTRUCTION;
                var functionCompilerReceiver = engineScratchRightAddress(heapBase, state);
                setValueCellUndefined(functionCompilerReceiver);
                /* Call the compiler normally, even for new Function(...).
                 * Its argument count is read from the descriptor vector;
                 * call mode must never be inferred from that count. */
                var functionCompileEntered = bytecodeCallKernel(
                    heapBase, state, frame, functionCompilerCell,
                    callArgumentsCell, CALL_OPERATION_CALL, callTargetIndex,
                    currentContext, stringSupport, arrayPrototype,
                    bytecodeAddress, registerAddress, pc, frame + FRAME_PC,
                    functionCompilerReceiver, functionCallerAdvance, 0, intrinsicArgumentsVector);
                if (functionCompileEntered !== 1) {
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                setRecordFlags(heapBase, engineCurrentFrame(heapBase, state),
                    FRAME_FLAG_FUNCTION_COMPILE);
                return INTRINSIC_RESULT_FRAME_ENTERED;
            }
            intrinsicHandled = functionConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                currentContext, stringSupport);
            if (intrinsicHandled === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                intrinsicHandled = 0;
            }
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.REGEXP_CONSTRUCTOR) {
            if (functionClosure(heapBase, intrinsicFunction) !== 0) {
                if (enterGuestConstructorKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callOperation,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            intrinsicHandled = regexpConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport, callOperation);
            if (intrinsicHandled === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                intrinsicHandled = 0;
            }
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_CONSTRUCTOR) {
            intrinsicHandled = arrayConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                arrayPrototype, intrinsicId);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_CONSTRUCTOR) {
            intrinsicHandled = objectConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        var isDateIntrinsic = 0;
        if (intrinsicId === NativeIntrinsics.DATE_SET_TIME) isDateIntrinsic = 1;
        if (intrinsicId >= NativeIntrinsics.NUMBER_CONSTRUCTOR) {
        if (intrinsicId <= NativeIntrinsics.DATE_GET_TIME) {
            isDateIntrinsic = 1;
        }
        }
        if (intrinsicId >= NativeIntrinsics.DATE_GET_DATE) {
        if (intrinsicId <= NativeIntrinsics.DATE_GET_DAY) {
            isDateIntrinsic = 1;
        }
        }
        if (intrinsicId === NativeIntrinsics.DATE_GET_TIMEZONE_OFFSET) isDateIntrinsic = 1;
        if (isDateIntrinsic === 1) {
            if (intrinsicId === NativeIntrinsics.DATE_CONSTRUCTOR &&
                    callOperation === CALL_OPERATION_CALL) {
                /* A bare embedding runtime has not installed the guest Date
                 * library. Preserve its existing semantic-adapter path:
                 * treating Call as numeric Construct would return an object.
                 * Normal standalone images install the guest implementation
                 * and enter it below, without a semantic exit. */
                if (functionClosure(heapBase, intrinsicFunction) === 0) {
                    setEngineCallRejectReason(heapBase, state,
                        CALL_REJECT_INTRINSIC_CALL_FORM);
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, opcode, instructions);
                }
                if (enterGuestConstructorKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callOperation,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            receiverIndex = -1;
            if (intrinsicId !== NativeIntrinsics.NUMBER_CONSTRUCTOR) {
            if (intrinsicId !== NativeIntrinsics.DATE_CONSTRUCTOR) {
                receiverIndex = callReceiverIndex;
            }
            }
            intrinsicHandled = dateIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                receiverIndex, intrinsicId, stringSupport,
                intrinsicArgumentsVector, platformServices);
            if (intrinsicHandled === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                intrinsicHandled = 0;
            }
            if (intrinsicHandled === 0) {
                if (intrinsicId === NativeIntrinsics.DATE_CONSTRUCTOR &&
                        functionClosure(heapBase, intrinsicFunction) !== 0) {
                    if (enterGuestConstructorKernel(heapBase, state, frame, intrinsicFunction,
                            callTargetIndex, currentContext, stringSupport, arrayPrototype,
                            bytecodeAddress, registerAddress, pc, callOperation,
                            intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                    return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
                }
                if (intrinsicId !== NativeIntrinsics.NUMBER_CONSTRUCTOR &&
                        intrinsicId !== NativeIntrinsics.DATE_CONSTRUCTOR) {
                    var dateReceiverError = typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
                        instructions, stringSupport, RuntimeSupportLayout.DATE_RECEIVER_MESSAGE);
                    if (dateReceiverError === NATIVE_INTERNAL_RESUME) return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                    return dateReceiverError;
                }
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicId === NativeIntrinsics.GET_DLSYM) {
            setValueCellInt32(intrinsicTarget, platformDlsymPointer(heapBase,
                    platformServices));
            intrinsicHandled = 1;
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.FUNCTION_TO_STRING) {
            var functionStringReceiverIndex = callReceiverIndex;
            var functionStringReceiverCell = 0;
            if (functionStringReceiverIndex >= 0) {
                functionStringReceiverCell = valueCellAddress(
                    0, registerAddress, functionStringReceiverIndex);
            }
            intrinsicHandled = functionToStringKernel(
                heapBase, intrinsicTarget, functionStringReceiverCell);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.STRING_CONSTRUCTOR) {
            var stringConstructorResult = stringConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport, platformServices, intrinsicId, pc, opcode,
                instructions, frame);
            if (stringConstructorResult === 1) {
                intrinsicHandled = 1;
            } else if (stringConstructorResult === EXIT_UNSUPPORTED) {
                /* Allocation retry is not semantic conversion failure. */
                return EXIT_UNSUPPORTED;
            } else {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.OBJECT_HAS_OWN_PROPERTY) {
            intrinsicHandled = objectHasOwnPropertyKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, bytecodeAddress, pc,
                intrinsicId, callReceiverIndex, stringSupport);
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.OBJECT_GET_OWN_PROPERTY_DESCRIPTOR) {
            intrinsicHandled = objectOwnPropertyDescriptorKernel(heapBase, state,
                intrinsicTarget, registerAddress, intrinsicArgumentsVector,
                intrinsicArgumentCount, stringSupport, RuntimeSupportLayout.DESCRIPTOR_KEYS_BASE);
            if (intrinsicHandled === 0) {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.OBJECT_DEFINE_PROPERTY) {
            var definePropertyResult = objectDefinePropertyKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, valueCellReference(0, vectorCellAddress(
                    heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY)), stringSupport);
            if (definePropertyResult === 1) intrinsicHandled = 1;
            else if (definePropertyResult === DEFINE_PROPERTY_REJECTED) {
                var descriptorError = engineScratchRightAddress(heapBase, state);
                if (allocateTypeErrorKernel(heapBase, state, descriptorError, stringSupport) === 1) {
                    if (unwindExceptionKernel(heapBase, state, frame, descriptorError) === 1) {
                        return INTRINSIC_RESULT_EXCEPTION_HANDLED;
                    }
                }
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            else if (definePropertyResult === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            } else {
                /* Conversion/getter work runs in an ordinary guest activation.
                 * Its locals are traced and its calls/throws use the same
                 * scheduler as application code. Private normalized primitives
                 * have no implementation closure and cannot recurse here. */
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.OBJECT_CREATE) {
            intrinsicHandled = objectCreateKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount);
            if (intrinsicHandled === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.FFI_CALL) {
            var ffiCallResult = ffiCallKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                intrinsicId, pc, opcode, instructions, frame);
            if (ffiCallResult === EXIT_UNSUPPORTED) {
                return EXIT_UNSUPPORTED;
            }
            if (ffiCallResult === 1) intrinsicHandled = 1;
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.NUMBER_TO_STRING) {
            var numberStringResult = numberToStringKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                bytecodeAddress, pc, stringSupport, platformServices,
                callReceiverIndex);
            if (numberStringResult === 1) intrinsicHandled = 1;
            else if (numberStringResult === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            } else {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.BOOLEAN_VALUE_OF ||
                intrinsicId === NativeIntrinsics.BOOLEAN_TO_STRING) {
            intrinsicHandled = booleanPrototypeCallKernel(heapBase, state, frame,
                intrinsicTarget, registerAddress, callReceiverIndex, stringSupport, intrinsicId);
            if (intrinsicHandled !== 0) return intrinsicHandled;
            return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.NUMBER_VALUE_OF) {
            var numberReceiver = 0;
            if (callReceiverIndex >= 0) {
                numberReceiver = valueCellAddress(0, registerAddress, callReceiverIndex);
                if (valueCellTag(0, numberReceiver) === VALUE_TAG_REFERENCE) {
                    numberReceiver = primitiveWrapperValueCellKernel(heapBase,
                        valueCellReference(0, numberReceiver), stringSupport);
                }
            }
            if (numberReceiver !== 0 && (valueCellTag(0, numberReceiver) === VALUE_TAG_INT32 ||
                    valueCellTag(0, numberReceiver) === VALUE_TAG_DOUBLE)) {
                copyValueCell(intrinsicTarget, numberReceiver);
                intrinsicHandled = 1;
            } else {
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        var isNumberFormatIntrinsic = 0;
        if (intrinsicId === NativeIntrinsics.NUMBER_TO_PRECISION) {
            isNumberFormatIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.NUMBER_TO_FIXED) {
            isNumberFormatIntrinsic = 1;
        }
        if (isNumberFormatIntrinsic === 1) {
            var precisionResult = numberFormatKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                bytecodeAddress, pc, intrinsicId,
                platformServices, callReceiverIndex);
            if (precisionResult === 1) intrinsicHandled = 1;
            else if (precisionResult === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            } else {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.MATH_RANDOM) {
            /* xorshift32 state belongs to this guest engine. Lazy seeding
             * reads the process clock through direct FFI, not during snapshot
             * construction. Sampling frequency must not determine the stream. */
            var randomValue = engineRandomState(heapBase, state);
            if (randomValue === 0) {
                randomValue = nativeCollectorClockKernel(heapBase, state, platformServices) ^
                    frame ^ RANDOM_FALLBACK_SEED;
                if (randomValue === 0) randomValue = RANDOM_FALLBACK_SEED;
            }
            randomValue = randomValue ^ (randomValue << RANDOM_SHIFT_LEFT_FIRST);
            randomValue = randomValue ^ (randomValue >>> RANDOM_SHIFT_RIGHT);
            randomValue = randomValue ^ (randomValue << RANDOM_SHIFT_LEFT_SECOND);
            setEngineRandomState(heapBase, state, randomValue);
            setEngineScratchLeft(heapBase, state, randomValue >>> RANDOM_OUTPUT_SHIFT);
            setEngineScratchRight(heapBase, state, RANDOM_OUTPUT_SCALE);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW, divideF64(
                loadI32F64(engineScratchLeftAddress(heapBase, state)),
                loadI32F64(engineScratchRightAddress(heapBase, state))));
            intrinsicHandled = 1;
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.PARSE_FLOAT) {
            intrinsicHandled = parseFloatIntrinsicKernel(
                heapBase, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                platformServices);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.IS_NAN) {
            intrinsicHandled = isNaNIntrinsicKernel(
                heapBase, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                platformServices);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.PARSE_INT) {
            intrinsicHandled = parseIntIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount, platformServices);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
            var genericArraySupportIndex = 0;
            if (intrinsicId === NativeIntrinsics.ARRAY_PUSH) genericArraySupportIndex = RuntimeSupportLayout.ARRAY_PUSH_GENERIC;
            else if (intrinsicId === NativeIntrinsics.ARRAY_SLICE) genericArraySupportIndex = RuntimeSupportLayout.ARRAY_SLICE_GENERIC;
            if (genericArraySupportIndex !== 0) {
                var genericArrayReceiver = engineScratchRightAddress(heapBase, state);
                if (callReceiverIndex >= 0) {
                    genericArrayReceiver = valueCellAddress(0, registerAddress, callReceiverIndex);
                } else setValueCellUndefined(genericArrayReceiver);
                if (valueCellTag(0, genericArrayReceiver) !== RecordLayout.VALUE_TAG_REFERENCE ||
                    recordType(heapBase, valueCellReference(0, genericArrayReceiver)) !== RecordLayout.HEAP_TYPE_ARRAY) {
                    var genericArrayHelperCell = vectorCellAddress(heapBase, stringSupport,
                        genericArraySupportIndex);
                    if (valueCellTag(0, genericArrayHelperCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                        var genericArrayEntered = bytecodeCallKernel(
                            heapBase, state, frame, genericArrayHelperCell, 0,
                            CALL_OPERATION_CALL, callTargetIndex, currentContext,
                            stringSupport, arrayPrototype, bytecodeAddress,
                            registerAddress, pc, frame + FRAME_PC,
                            genericArrayReceiver, FIVE_WORD_INSTRUCTION, 0,
                            intrinsicArgumentsVector);
                        if (genericArrayEntered === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                    }
                }
            }
            var arrayIntrinsicResult = arrayIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                arrayPrototype, bytecodeAddress, pc, opcode, intrinsicId,
                instructions, frame, callReceiverIndex, stringSupport);
            if (arrayIntrinsicResult === EXIT_UNSUPPORTED) {
                return EXIT_UNSUPPORTED;
            }
            if (arrayIntrinsicResult === 1) intrinsicHandled = 1;
        }
        if (intrinsicHandled === 0) {
        var isMathIntrinsic = 0;
        /* IDs are not a Math-only interval: ARRAY_PUSH lies between ABS and
         * FLOOR. Classify explicitly so a declined array fast path can never
         * enter a numeric kernel with an unrelated calling convention. */
        if (intrinsicId === NativeIntrinsics.MATH_SQRT || intrinsicId === NativeIntrinsics.MATH_MIN ||
            intrinsicId === NativeIntrinsics.MATH_ABS || intrinsicId === NativeIntrinsics.MATH_MAX ||
            intrinsicId === NativeIntrinsics.MATH_FLOOR || intrinsicId === NativeIntrinsics.MATH_CEIL ||
            intrinsicId === NativeIntrinsics.MATH_ROUND || intrinsicId === NativeIntrinsics.MATH_SIN ||
            intrinsicId === NativeIntrinsics.MATH_COS) isMathIntrinsic = 1;
        if (intrinsicId === NativeIntrinsics.MATH_POW) {
            isMathIntrinsic = 1;
        }
        if (intrinsicId === NativeIntrinsics.MATH_ATAN2) {
            isMathIntrinsic = 1;
        }
        if (intrinsicId === NativeIntrinsics.MATH_ATAN) {
            isMathIntrinsic = 1;
        }
        if (intrinsicId === NativeIntrinsics.MATH_LOG) {
            isMathIntrinsic = 1;
        }
        if (intrinsicId === NativeIntrinsics.MATH_TAN) isMathIntrinsic = 1;
        if (isMathIntrinsic === 1) {
            intrinsicHandled = mathIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                intrinsicId);
            if (intrinsicHandled === 0) {
                /* Numeric leaves deliberately decline conversions and ES
                 * special cases. Public Math callables carry their guest
                 * algorithm; private numeric leaves have no such closure. */
                if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                        callTargetIndex, currentContext, stringSupport, arrayPrototype,
                        bytecodeAddress, registerAddress, pc, callReceiverIndex,
                        intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.TYPED_ARRAY_SET) {
            intrinsicHandled = typedArraySetKernel(
                heapBase, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                bytecodeAddress, pc, callReceiverIndex);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.BUFFER_COPY) {
            var copyReceiverIndex = callReceiverIndex;
            var copyReceiverCell = 0;
            if (copyReceiverIndex >= 0) {
                copyReceiverCell = valueCellAddress(
                    0, registerAddress, copyReceiverIndex);
            }
            intrinsicHandled = bufferCopyKernel(
                heapBase, intrinsicTarget, copyReceiverCell,
                registerAddress, intrinsicArgumentsVector,
                intrinsicArgumentCount);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.BUFFER_CONSTRUCTOR) {
            intrinsicHandled = bufferConstructorKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.BUFFER_ALLOC) {
            intrinsicHandled = bufferAllocKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.STRING_REPLACE) {
            var replaceReceiverIndex = callReceiverIndex;
            var replaceReceiverCell = 0;
            if (replaceReceiverIndex >= 0) {
                replaceReceiverCell = valueCellAddress(
                    0, registerAddress, replaceReceiverIndex);
            }
            intrinsicHandled = stringReplaceKernel(
                heapBase, state, intrinsicTarget, replaceReceiverCell,
                registerAddress, intrinsicArgumentsVector);
            if (intrinsicHandled !== 1) {
                if (intrinsicHandled === 2) {
                    setEngineCallRejectReason(
                        heapBase, state, CALL_REJECT_HEAP_SPACE);
                }
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        }
        if (intrinsicId === NativeIntrinsics.REGEXP_TEST) {
            intrinsicHandled = regexpTestKernel(
                heapBase, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, stringSupport,
                bytecodeAddress, pc, callReceiverIndex);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        if (intrinsicHandled === 0) {
            if (enterGuestBuiltinKernel(heapBase, state, frame, intrinsicFunction,
                    callTargetIndex, currentContext, stringSupport, arrayPrototype,
                    bytecodeAddress, registerAddress, pc, callReceiverIndex,
                    intrinsicArgumentsVector) === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
            intrinsicHandled = bufferIntrinsicKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport, bytecodeAddress, pc, intrinsicId,
                callReceiverIndex, platformServices);
            if (intrinsicHandled === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        return intrinsicHandled;
    }

    function argumentRegisterTailKernel(heapBase, state, sourceVector) {
        var length = vectorLength(heapBase, sourceVector) - 1;
        var bytes = RecordLayout.VECTOR_CELLS + length * RecordLayout.VALUE_CELL_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var targetVector = engineHeapBump(heapBase, state);
        setRecordType(heapBase, targetVector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, targetVector, bytes);
        setRecordMark(heapBase, targetVector, 0);
        setRecordFlags(heapBase, targetVector, 0);
        setVectorLength(heapBase, targetVector, length);
        setVectorCapacity(heapBase, targetVector, length);
        var index = 0;
        while (index < length) {
            copyValueCell(vectorCellAddress(heapBase, targetVector, index),
                vectorCellAddress(heapBase, sourceVector, index + 1));
            index = index + 1;
        }
        setEngineHeapBump(heapBase, state, targetVector + bytes);
        return targetVector;
    }

    function functionToStringKernel(heapBase, targetCell, receiverCell) {
        if (receiverCell === 0) return 0;
        if (valueCellTag(0, receiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var callable = valueCellReference(0, receiverCell);
        if (recordType(heapBase, callable) !==
                RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
        var program = functionMetadata(heapBase, callable);
        if (recordType(heapBase, program) !== RecordLayout.HEAP_TYPE_PROGRAM) return 0;
        var source = programSource(heapBase, program);
        if (source === 0) return 0;
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        setValueCellReference(targetCell, source);
        return 1;
    }

    function ffiCallKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, intrinsicArgumentCount, intrinsicId,
            pc, opcode, instructions, frame) {
        var intrinsicHandled = 0;
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.FFI_CALL) {
            var ffiValid = 1;
            if (intrinsicArgumentCount < 1) ffiValid = 0;
            if (intrinsicArgumentCount > 9) ffiValid = 0;
            var ffiPointer = 0;
            var ffiArg0 = 0;
            var ffiArg1 = 0;
            var ffiArg2 = 0;
            var ffiArg3 = 0;
            var ffiArg4 = 0;
            var ffiArg5 = 0;
            var ffiArg6 = 0;
            var ffiArg7 = 0;
            var ffiConvertIndex = 0;
            while (ffiConvertIndex < intrinsicArgumentCount) {
                var ffiRegisterCell = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    ffiConvertIndex * RecordLayout.VALUE_CELL_BYTES;
                if (load32(ffiRegisterCell) !== VALUE_TAG_INT32) {
                    ffiValid = 0;
                }
                var ffiRegister = load32(
                    ffiRegisterCell + RecordLayout.VALUE_CELL_LOW);
                var ffiValueCell = registerAddress +
                    ffiRegister * RecordLayout.VALUE_CELL_BYTES;
                var ffiValueTag = load32(ffiValueCell);
                var ffiValue = 0;
                if (ffiValueTag === VALUE_TAG_INT32) {
                    ffiValue = load32(ffiValueCell + RecordLayout.VALUE_CELL_LOW);
                } else if (ffiValueTag === VALUE_TAG_DOUBLE) {
                    ffiValue = doubleCellToInt32Kernel(ffiValueCell);
                } else if (ffiValueTag === VALUE_TAG_NULL) {
                    ffiValue = 0;
                } else if (ffiValueTag === VALUE_TAG_UNDEFINED) {
                    ffiValue = 0;
                } else if (ffiValueTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    var ffiReference = load32(
                        ffiValueCell + RecordLayout.VALUE_CELL_LOW);
                    if (recordType(heapBase, ffiReference) ===
                        RecordLayout.HEAP_TYPE_STRING) {
                        var ffiStringLength = stringLength(
                            heapBase, ffiReference);
                        var ffiStringBytes =
                            (BUFFER_BACKING_DATA + ffiStringLength +
                             1 + 7) & -8;
                        if (reserveNativeAllocationKernel(
                                heapBase, state,
                                ffiStringBytes) === 0) ffiValid = 0;
                        var ffiStringBacking = engineHeapBump(
                            heapBase, state);
                        if (ffiStringBacking + ffiStringBytes >
                            engineHeapLimit(heapBase, state)) {
                            ffiValid = 0;
                        } else {
                            setRecordType(heapBase, ffiStringBacking,
                                          RecordLayout.HEAP_TYPE_BUFFER_BACKING);
                            setRecordSize(heapBase, ffiStringBacking,
                                          ffiStringBytes);
                            setRecordMark(heapBase, ffiStringBacking, 0);
                            setRecordFlags(heapBase, ffiStringBacking, 0);
                            ffiValue = heapBase + ffiStringBacking +
                                       BUFFER_BACKING_DATA;
                            setBufferBackingPointer(
                                heapBase, ffiStringBacking, ffiValue);
                            setBufferBackingLength(
                                heapBase, ffiStringBacking,
                                ffiStringLength + 1);
                            setBufferBackingMetadata(
                                heapBase, ffiStringBacking, 0);
                            var ffiCharacterIndex = 0;
                            while (ffiCharacterIndex < ffiStringLength) {
                                storeRaw8(ffiValue + ffiCharacterIndex,
                                    stringCharacterCodeUnit(
                                        heapBase, ffiReference,
                                        ffiCharacterIndex) & 255);
                                ffiCharacterIndex =
                                    ffiCharacterIndex + 1;
                            }
                            storeRaw8(ffiValue + ffiStringLength, 0);
                            setEngineHeapBump(heapBase, state,
                                ffiStringBacking + ffiStringBytes);
                        }
                    } else if (recordType(heapBase, ffiReference) === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                        ffiValue = bufferBackingPointer(heapBase,
                            bufferViewBacking(heapBase, ffiReference)) +
                            bufferViewOffset(heapBase, ffiReference);
                    } else ffiValid = 0;
                } else ffiValid = 0;
                if (ffiConvertIndex === 0) ffiPointer = ffiValue;
                else if (ffiConvertIndex === 1) ffiArg0 = ffiValue;
                else if (ffiConvertIndex === 2) ffiArg1 = ffiValue;
                else if (ffiConvertIndex === 3) ffiArg2 = ffiValue;
                else if (ffiConvertIndex === 4) ffiArg3 = ffiValue;
                else if (ffiConvertIndex === 5) ffiArg4 = ffiValue;
                else if (ffiConvertIndex === 6) ffiArg5 = ffiValue;
                else if (ffiConvertIndex === 7) ffiArg6 = ffiValue;
                else if (ffiConvertIndex === 8) ffiArg7 = ffiValue;
                ffiConvertIndex = ffiConvertIndex + 1;
            }
            if (ffiPointer === 0) ffiValid = 0;
            if (ffiValid === 0) {
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
            var ffiResult = 0;
            if (intrinsicArgumentCount === 1) {
                ffiResult = callNativeI32(ffiPointer);
            } else if (intrinsicArgumentCount === 2) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0);
            } else if (intrinsicArgumentCount === 3) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1);
            } else if (intrinsicArgumentCount === 4) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1,
                                          ffiArg2);
            } else if (intrinsicArgumentCount === 5) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1,
                                          ffiArg2, ffiArg3);
            } else if (intrinsicArgumentCount === 6) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1,
                                          ffiArg2, ffiArg3, ffiArg4);
            } else if (intrinsicArgumentCount === 7) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1,
                                          ffiArg2, ffiArg3, ffiArg4,
                                          ffiArg5);
            } else if (intrinsicArgumentCount === 8) {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1,
                                          ffiArg2, ffiArg3, ffiArg4,
                                          ffiArg5, ffiArg6);
            } else {
                ffiResult = callNativeI32(ffiPointer, ffiArg0, ffiArg1,
                                          ffiArg2, ffiArg3, ffiArg4,
                                          ffiArg5, ffiArg6, ffiArg7);
            }
            setValueCellInt32(intrinsicTarget, ffiResult);
            intrinsicHandled = 1;
        }
        }
        return intrinsicHandled;
    }

    /* Validate a uint32 logical length without signed conversion/wraparound
     * accepting fractions or infinities. Publish its word through the engine
     * scratch field; -1 itself is a valid length, not an error sentinel. */
    function arrayLengthArgumentKernel(heapBase, state, cell) {
        var tag = valueCellTag(0, cell), length = 0;
        if (tag === VALUE_TAG_INT32) {
            length = valueCellInt32(0, cell);
            if (length < 0) return 0;
        } else if (tag === VALUE_TAG_DOUBLE) {
            var high = valueCellDoubleHigh(0, cell), low = valueCellDoubleLow(0, cell);
            if ((high & IEEE754_ABSOLUTE_MASK) !== 0 || low !== 0) {
                if (high < 0) return 0;
                var exponent = ((high >>> IEEE754_EXPONENT_SHIFT) & IEEE754_EXPONENT_VALUE_MASK) - IEEE754_EXPONENT_BIAS;
                if (exponent < 0 || exponent >= IEEE754_WORD_BITS) return 0;
                var highFractionBits = IEEE754_FRACTION_BITS - IEEE754_WORD_BITS;
                if (exponent <= highFractionBits) {
                    if (low !== 0 || (high & ((1 << (highFractionBits - exponent)) - 1)) !== 0) return 0;
                } else if ((low & ((1 << (IEEE754_FRACTION_BITS - exponent)) - 1)) !== 0) return 0;
                length = toInt32F64(loadF64(valueCellPayloadAddress(0, cell)));
            }
        } else if (tag === VALUE_TAG_TRUE) length = 1;
        else if (tag !== VALUE_TAG_FALSE && tag !== VALUE_TAG_NULL) return 0;
        setEngineScratchRight(heapBase, state, length);
        return 1;
    }

    function arrayConstructorKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, intrinsicArgumentCount,
            arrayPrototype, intrinsicId) {
        var intrinsicHandled = 0;
        if (intrinsicId === NativeIntrinsics.ARRAY_CONSTRUCTOR) {
            var arrayConstructValid = 1;
            var arrayConstructLength = intrinsicArgumentCount;
            var arrayConstructCopiesArguments = 1;
            if (intrinsicArgumentCount === 1) {
                var arrayLengthCell = programArgumentCellKernel(heapBase, intrinsicArgumentsVector, registerAddress, 0);
                if (arrayLengthCell === 0) arrayConstructValid = 0;
                else {
                    var arrayLengthTag = valueCellTag(0, arrayLengthCell);
                    if (arrayLengthTag === VALUE_TAG_INT32 || arrayLengthTag === VALUE_TAG_DOUBLE) {
                        arrayConstructValid = arrayLengthArgumentKernel(heapBase, state, arrayLengthCell);
                        arrayConstructLength = engineScratchRight(heapBase, state);
                        arrayConstructCopiesArguments = 0;
                    }
                }
            }
            if (arrayConstructValid === 0) return 0;
            var arrayConstructCapacity = arrayConstructLength;
            if (arrayConstructCopiesArguments === 0) arrayConstructCapacity = initialArrayCapacityKernel(
                arrayConstructLength, engineNativeMaximumLimit(heapBase, state), RecordLayout.VALUE_CELL_BYTES);
            if (arrayConstructCapacity < RecordLayout.INITIAL_ARRAY_CAPACITY) {
                arrayConstructCapacity = RecordLayout.INITIAL_ARRAY_CAPACITY;
            }
            var arrayConstructVectorBytes = RecordLayout.VECTOR_CELLS +
                arrayConstructCapacity * RecordLayout.VALUE_CELL_BYTES;
            var arrayConstructBytes = arrayConstructVectorBytes +
                ARRAY_RECORD_BYTES;
            if (reserveNativeAllocationKernel(
                    heapBase, state, arrayConstructBytes) === 0) {
                arrayConstructValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
            }
            var arrayConstructVector = engineHeapBump(heapBase, state);
            var arrayConstructObject = arrayConstructVector +
                arrayConstructVectorBytes;
            if (arrayConstructObject + ARRAY_RECORD_BYTES >
                engineHeapLimit(heapBase, state)) {
                arrayConstructValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
            }
            if (arrayConstructValid === 1) {
                setRecordType(heapBase, arrayConstructVector,
                              RecordLayout.HEAP_TYPE_VALUE_VECTOR);
                setRecordSize(heapBase, arrayConstructVector,
                              arrayConstructVectorBytes);
                setRecordMark(heapBase, arrayConstructVector, 0);
                setRecordFlags(heapBase, arrayConstructVector, 0);
                var arrayConstructPhysicalLength = arrayConstructLength;
                if (arrayConstructPhysicalLength < 0 || arrayConstructPhysicalLength > arrayConstructCapacity) arrayConstructPhysicalLength = arrayConstructCapacity;
                setVectorLength(heapBase, arrayConstructVector, arrayConstructPhysicalLength);
                setVectorCapacity(heapBase, arrayConstructVector,
                                  arrayConstructCapacity);
                var clearedConstructedArrayCells =
                    clearAbsentValueCellsKernel(
                    heapBase, arrayConstructVector, 0,
                    arrayConstructCapacity);
                var arrayConstructIndex = 0;
                if (arrayConstructCopiesArguments === 1) {
                    arrayConstructIndex = 0;
                    while (arrayConstructIndex <
                           intrinsicArgumentCount) {
                        var arrayArgumentDescriptor = heapBase +
                            intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                            arrayConstructIndex * RecordLayout.VALUE_CELL_BYTES;
                        if (valueCellTag(0,
                            arrayArgumentDescriptor) !==
                            VALUE_TAG_INT32) {
                            arrayConstructValid = 0;
                        } else {
                            var arrayArgumentRegister = valueCellInt32(
                                0, arrayArgumentDescriptor);
                            var arrayArgumentSource =
                                registerAddress + arrayArgumentRegister *
                                RecordLayout.VALUE_CELL_BYTES;
                            var arrayArgumentTarget = heapBase +
                                arrayConstructVector + RecordLayout.VECTOR_CELLS +
                                arrayConstructIndex * RecordLayout.VALUE_CELL_BYTES;
                            store32(arrayArgumentTarget,
                                    valueCellTag(0,
                                        arrayArgumentSource));
                            store32(arrayArgumentTarget +
                                    RecordLayout.VALUE_CELL_LOW,
                                    load32(arrayArgumentSource +
                                           RecordLayout.VALUE_CELL_LOW));
                            store32(arrayArgumentTarget +
                                    RecordLayout.VALUE_CELL_HIGH,
                                    load32(arrayArgumentSource +
                                           RecordLayout.VALUE_CELL_HIGH));
                        }
                        arrayConstructIndex =
                            arrayConstructIndex + 1;
                    }
                }
            }
            if (arrayConstructValid === 1) {
                initializeArrayHeaderKernel(heapBase, arrayConstructObject, arrayConstructVector, arrayPrototype,
                    arrayConstructLength);
                setValueCellReference(intrinsicTarget, arrayConstructObject);
                setEngineHeapBump(heapBase, state,
                    arrayConstructObject + ARRAY_RECORD_BYTES);
                intrinsicHandled = 1;
            }
        }
        return intrinsicHandled;
    }

    function stringConstructorKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, intrinsicArgumentCount,
            stringSupport, platformServices, intrinsicId, pc, opcode,
            instructions, frame) {
        var intrinsicHandled = 0;
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.STRING_CONSTRUCTOR) {
            var stringConvertValid = 1;
            var stringConvertAllocationFailed = 0;
            var stringConvertSourceCell = 0;
            var stringConvertTag = VALUE_TAG_UNDEFINED;
            if (intrinsicArgumentCount > 0) {
                var stringConvertRegisterCell = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
                if (valueCellTag(0, stringConvertRegisterCell) !==
                    VALUE_TAG_INT32) stringConvertValid = 0;
                var stringConvertRegister = load32(
                    stringConvertRegisterCell + RecordLayout.VALUE_CELL_LOW);
                stringConvertSourceCell = registerAddress +
                    stringConvertRegister * RecordLayout.VALUE_CELL_BYTES;
                stringConvertTag = valueCellTag(
                    0, stringConvertSourceCell);
            }
            var stringConvertExisting = 0;
            var stringConvertSignedDouble = 0;
            var stringConvertUnsigned = 0;
            var stringConvertUnsignedWord = 0;
            var stringConvertFormattedDouble = 0;
            if (intrinsicArgumentCount === 0) {
                var stringConvertEmptyCell = heapBase + stringSupport +
                    RecordLayout.VECTOR_CELLS + 2 * RecordLayout.VALUE_CELL_BYTES;
                stringConvertExisting = valueCellReference(
                    0, stringConvertEmptyCell);
            } else if (stringConvertTag === VALUE_TAG_UNDEFINED) {
                var stringConvertUndefinedCell = heapBase +
                    stringSupport + RecordLayout.VECTOR_CELLS +
                    RuntimeSupportLayout.TYPE_UNDEFINED * RecordLayout.VALUE_CELL_BYTES;
                stringConvertExisting = valueCellReference(
                    0, stringConvertUndefinedCell);
            } else if (stringConvertTag === VALUE_TAG_NULL) {
                stringConvertExisting = valueCellReference(0,
                    vectorCellAddress(heapBase, stringSupport,
                        RuntimeSupportLayout.NULL_STRING));
            } else if (stringConvertTag === VALUE_TAG_TRUE) {
                stringConvertExisting = valueCellReference(0,
                    vectorCellAddress(heapBase, stringSupport,
                        RuntimeSupportLayout.TRUE_STRING));
            } else if (stringConvertTag === VALUE_TAG_FALSE) {
                stringConvertExisting = valueCellReference(0,
                    vectorCellAddress(heapBase, stringSupport,
                        RuntimeSupportLayout.FALSE_STRING));
            } else if (stringConvertTag === RecordLayout.VALUE_TAG_REFERENCE) {
                stringConvertExisting = valueCellReference(
                    0, stringConvertSourceCell);
                if (recordType(heapBase,
                    stringConvertExisting) !== RecordLayout.HEAP_TYPE_STRING) {
                    /* Ordinary objects with unchanged conversion methods
                     * have a known string-hint ToPrimitive result. Keep the
                     * same guards used by numeric conversion: an override or
                     * accessor must still take the callback-capable path. */
                    if (objectUsesDefaultPrimitiveConversionKernel(heapBase,
                            stringConvertExisting, stringSupport) === 1) {
                        stringConvertExisting = valueCellReference(0,
                            vectorCellAddress(heapBase, stringSupport,
                                RuntimeSupportLayout.OBJECT_OBJECT_STRING));
                    } else stringConvertValid = 0;
                }
            } else if (stringConvertTag === VALUE_TAG_DOUBLE) {
                var stringConvertDoubleLow = load32(
                    stringConvertSourceCell + RecordLayout.VALUE_CELL_LOW);
                var stringConvertDoubleHigh = load32(
                    stringConvertSourceCell + RecordLayout.VALUE_CELL_HIGH);
                var stringConvertDoubleInteger = toInt32F64(
                    loadNumberF64(stringConvertSourceCell +
                                  RecordLayout.VALUE_CELL_LOW, stringConvertTag));
                setEngineScratchLeft(
                    heapBase, state, stringConvertDoubleInteger);
                /* Every integral value from 2^31 through 2^32-1 has
                 * exponent 31 and no fractional bits below bit 0.
                 * Decode that range without asking the host to format
                 * the unsigned result of >>> or a u32 buffer read. */
                if (equalF64(loadNumberF64(
                        stringConvertSourceCell + RecordLayout.VALUE_CELL_LOW,
                        stringConvertTag),
                        loadI32F64(engineScratchLeftAddress(
                            heapBase, state))) === 1) {
                    stringConvertSignedDouble = 1;
                } else {
                    if (stringConvertDoubleHigh < 0) {
                        stringConvertFormattedDouble = 1;
                    } else if ((stringConvertDoubleHigh &
                         IEEE754_EXPONENT_MASK) !==
                        POSITIVE_2147483648_HIGH) {
                        stringConvertFormattedDouble = 1;
                    } else if ((stringConvertDoubleLow &
                                UINT32_LOW_UNUSED_MASK) !== 0) {
                        stringConvertFormattedDouble = 1;
                    } else {
                        stringConvertUnsigned = 1;
                        stringConvertUnsignedWord = IEEE754_SIGN_BIT |
                            ((stringConvertDoubleHigh &
                              IEEE754_FRACTION_HIGH_MASK) <<
                             UINT32_MANTISSA_HIGH_SHIFT) |
                            (stringConvertDoubleLow >>>
                             UINT32_MANTISSA_LOW_SHIFT);
                    }
                }
            } else if (stringConvertTag !== VALUE_TAG_INT32) {
                stringConvertValid = 0;
            }
            if (stringConvertValid === 1) {
                if (stringConvertExisting !== 0) {
                    setValueCellReference(intrinsicTarget, stringConvertExisting);
                    intrinsicHandled = 1;
                } else if (stringConvertFormattedDouble === 1) {
                    var stringConvertFormatResult =
                        numberCellToStringKernel(
                            heapBase, state, intrinsicTarget,
                            stringConvertSourceCell, stringConvertTag,
                            platformServices);
                    if (stringConvertFormatResult === 1) {
                        intrinsicHandled = 1;
                    } else if (stringConvertFormatResult === 2) {
                        stringConvertAllocationFailed = 1;
                    }
                } else {
                    var stringConvertNegative = 0;
                    var stringConvertNumber = 0;
                    var stringConvertUnsignedLastDigit = 0;
                    var stringConvertLength = 10;
                    if (stringConvertUnsigned === 1) {
                        setEngineScratchLeft(heapBase, state, 10);
                        var stringConvertUnsignedQuotient = toInt32F64(
                            divideF64(loadNumberF64(
                                stringConvertSourceCell +
                                RecordLayout.VALUE_CELL_LOW, stringConvertTag),
                                loadI32F64(engineScratchLeftAddress(
                                    heapBase, state))));
                        stringConvertUnsignedLastDigit =
                            stringConvertUnsignedWord -
                            stringConvertUnsignedQuotient * 10;
                        stringConvertNumber =
                            0 - stringConvertUnsignedQuotient;
                    } else {
                        if (stringConvertSignedDouble === 1) {
                            stringConvertNumber =
                                stringConvertDoubleInteger;
                        } else {
                            stringConvertNumber = load32(
                                stringConvertSourceCell +
                                RecordLayout.VALUE_CELL_LOW);
                        }
                        if (stringConvertNumber > 0) {
                            stringConvertNumber =
                                0 - stringConvertNumber;
                        } else if (stringConvertNumber < 0) {
                            stringConvertNegative = 1;
                        }
                        stringConvertLength = 1 +
                            stringConvertNegative;
                        var stringConvertMeasure =
                            stringConvertNumber;
                        while (stringConvertMeasure <= -10) {
                            stringConvertMeasure = divideI32(
                                stringConvertMeasure, 10);
                            stringConvertLength =
                                stringConvertLength + 1;
                        }
                    }
                    var stringConvertBytes = (STRING_CHARS +
                        stringConvertLength * 2 + 7) & -8;
                    if (reserveNativeAllocationKernel(
                            heapBase, state,
                            stringConvertBytes) === 0) {
                        stringConvertValid = 0;
                        stringConvertAllocationFailed = 1;
                    }
                    var stringConvertResult = engineHeapBump(
                        heapBase, state);
                    if (stringConvertResult + stringConvertBytes >
                        engineHeapLimit(heapBase, state)) {
                        stringConvertValid = 0;
                        stringConvertAllocationFailed = 1;
                    }
                    if (stringConvertValid === 1) {
                        setRecordType(heapBase, stringConvertResult,
                                      RecordLayout.HEAP_TYPE_STRING);
                        setRecordSize(heapBase, stringConvertResult,
                                      stringConvertBytes);
                        setRecordMark(heapBase, stringConvertResult, 0);
                        setRecordFlags(heapBase, stringConvertResult, 0);
                        setStringLength(heapBase, stringConvertResult,
                                        stringConvertLength);
                        var stringConvertIndex =
                            stringConvertLength - 1;
                        while (stringConvertIndex >=
                               stringConvertNegative) {
                            var stringConvertDigit = 0;
                            if (stringConvertUnsigned === 1) {
                                if (stringConvertIndex === 9) {
                                    stringConvertDigit =
                                        stringConvertUnsignedLastDigit;
                                } else {
                                    stringConvertDigit = 0 -
                                        (stringConvertNumber % 10);
                                    stringConvertNumber = divideI32(
                                        stringConvertNumber, 10);
                                }
                            } else {
                                stringConvertDigit = 0 -
                                    (stringConvertNumber % 10);
                                stringConvertNumber = divideI32(
                                    stringConvertNumber, 10);
                            }
                            var stringConvertCode =
                                stringConvertDigit + 48;
                            setStringCharacterByte(heapBase,
                                stringConvertResult,
                                stringConvertIndex * 2,
                                stringConvertCode);
                            setStringCharacterByte(heapBase,
                                stringConvertResult,
                                stringConvertIndex * 2 + 1, 0);
                            stringConvertIndex =
                                stringConvertIndex - 1;
                        }
                        if (stringConvertNegative === 1) {
                            setStringCharacterByte(heapBase,
                                stringConvertResult, 0, 45);
                            setStringCharacterByte(heapBase,
                                stringConvertResult, 1, 0);
                        }
                        initializeUnhashedStringKernel(heapBase, stringConvertResult);
                        setEngineHeapBump(heapBase, state,
                            stringConvertResult + stringConvertBytes);
                        setValueCellReference(intrinsicTarget, stringConvertResult);
                        intrinsicHandled = 1;
                    }
                }
            }
            if (stringConvertAllocationFailed === 1) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
        }
        }
        return intrinsicHandled;
    }

    function objectHasOwnPropertyKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, bytecodeAddress, pc, intrinsicId,
            callReceiverIndex, stringSupport) {
        var intrinsicHandled = 0;
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.OBJECT_HAS_OWN_PROPERTY) {
            var ownReceiverIndex = callReceiverIndex;
            var ownValid = 1;
            if (ownReceiverIndex < 0) return 0;
            var ownReceiverCell = registerAddress +
                ownReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            var ownReceiverTag = valueCellTag(0, ownReceiverCell);
            if (ownReceiverTag === VALUE_TAG_NULL || ownReceiverTag === VALUE_TAG_UNDEFINED) return 0;
            var ownObject = 0, ownObjectType = RecordLayout.HEAP_TYPE_FREE;
            if (ownReceiverTag === RecordLayout.VALUE_TAG_REFERENCE) {
                ownObject = valueCellReference(0, ownReceiverCell);
                ownObjectType = recordType(heapBase, ownObject);
            }
            var ownProperty = 0;
            if (ownObjectType === RecordLayout.HEAP_TYPE_STRING || ownObject === 0) {
                /* ToObject creates a conceptual primitive wrapper. Strings
                 * expose their own length/character indices; other primitive
                 * wrappers have no own properties. No allocation is needed. */
                ownProperty = 0;
            } else if (objectReferenceIsObjectKernel(heapBase, ownObject) === 1) {
                ownProperty = lastOwnPropertyEntryKernel(heapBase, ownObject);
            } else ownValid = 0;
            var ownKeyRegisterCell = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
            if (valueCellTag(0, ownKeyRegisterCell) !==
                VALUE_TAG_INT32) return 0;
            var ownKeyRegister = load32(
                ownKeyRegisterCell + RecordLayout.VALUE_CELL_LOW);
            var ownKeyCell = registerAddress +
                ownKeyRegister * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, ownKeyCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) return 0;
            var ownKey = valueCellReference(0, ownKeyCell);
            if (ownValid === 1) {
                if (recordType(heapBase, ownKey) !== RecordLayout.HEAP_TYPE_STRING) {
                    ownValid = 0;
                }
            }
            var ownFound = 0;
            if (ownValid === 1 && ownObjectType === RecordLayout.HEAP_TYPE_BUFFER_VIEW &&
                    bufferViewKind(heapBase, ownObject) !== BUFFER_KIND_ARRAY_BUFFER) {
                var ownViewIndex = propertyKeyIndexKernel(heapBase, ownKey);
                if (ownViewIndex >= 0 && ownViewIndex < bufferViewLength(heapBase, ownObject)) {
                    ownFound = 1;
                    ownValid = 2;
                }
            }
            if (ownValid === 1 && (ownObjectType === RecordLayout.HEAP_TYPE_STRING || ownObject === 0)) {
                if (ownObjectType === RecordLayout.HEAP_TYPE_STRING) {
                    var ownStringLengthKey = valueCellReference(0, vectorCellAddress(
                        heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY));
                    var ownStringIndex = propertyKeyIndexKernel(heapBase, ownKey);
                    if (stringKeysEqualKernel(heapBase, ownKey, ownStringLengthKey) === 1 ||
                            (ownStringIndex >= 0 && ownStringIndex < stringLength(heapBase, ownObject))) ownFound = 1;
                }
                ownValid = 2;
            }
            if (ownValid === 1 && ownObjectType === RecordLayout.HEAP_TYPE_OBJECT) {
                /* Weak-table cleanup performs own checks for every entry.
                 * Use the ordinary packed-object index rather than turning
                 * that linear cleanup into a quadratic property scan. */
                if (findCachedOwnObjectPropertyKernel(heapBase, state, ownObject, ownKey,
                        RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES) !== 0) ownFound = 1;
                else if (stringWrapperOwnPropertyKeyKernel(heapBase, ownObject, ownKeyCell,
                        valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
                            RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY)), stringSupport) === 1) ownFound = 1;
                ownValid = 2;
            }
            if (ownValid === 1 && ownObjectType === RecordLayout.HEAP_TYPE_ARRAY) {
                var ownArrayIndex = propertyKeyIndexKernel(heapBase, ownKey);
                var ownElements = arrayElements(heapBase, ownObject);
                if (ownArrayIndex >= 0 &&
                    ownArrayIndex < vectorLength(heapBase, ownElements)) {
                    if (valueCellTag(0, vectorCellAddress(
                            heapBase, ownElements, ownArrayIndex)) !== 0) {
                        ownFound = 1;
                    }
                }
                if (arrayReserved(heapBase, ownObject) === 0) {
                    var ownLengthKey = valueCellReference(0, vectorCellAddress(
                        heapBase, stringSupport,
                        RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY));
                    if (stringKeysEqualKernel(
                            heapBase, ownKey, ownLengthKey) === 1) ownFound = 1;
                }
                if (ownFound === 1) ownValid = 2;
            }
            while (ownValid === 1) {
                if (ownProperty === 0) {
                    ownValid = 2;
                } else {
                    var ownStoredKey = ownPropertyEntryKeyKernel(heapBase, ownObject, ownProperty);
                    var ownMatches = 0;
                    if (ownStoredKey === ownKey) ownMatches = 1;
                    else if (stringLength(heapBase, ownStoredKey) ===
                             stringLength(heapBase, ownKey)) {
                        ownMatches = 1;
                        var ownCharacterIndex = 0;
                        while (ownCharacterIndex <
                               stringLength(heapBase, ownKey)) {
                            if ((stringCharacterCodeUnit(heapBase,
                                ownStoredKey, ownCharacterIndex) &
                                65535) !==
                                (stringCharacterCodeUnit(heapBase,
                                ownKey, ownCharacterIndex) & 65535)) {
                                ownMatches = 0;
                                ownCharacterIndex = stringLength(
                                    heapBase, ownKey);
                            } else ownCharacterIndex =
                                ownCharacterIndex + 1;
                        }
                    }
                    if (ownMatches === 1) {
                        ownFound = 1;
                        ownValid = 2;
                    } else ownProperty = previousOwnPropertyEntryKernel(heapBase, ownObject, ownProperty);
                }
            }
            if (ownValid === 2) {
                if (ownFound === 1) {
                    store32(intrinsicTarget, VALUE_TAG_TRUE);
                } else store32(intrinsicTarget, VALUE_TAG_FALSE);
                store32(intrinsicTarget + RecordLayout.VALUE_CELL_LOW, 0);
                store32(intrinsicTarget + RecordLayout.VALUE_CELL_HIGH, 0);
                intrinsicHandled = 1;
            }
        }
        }
        return intrinsicHandled;
    }

    function ensureArrayCapacityKernel(
            heapBase, state, array, requiredCapacity) {
        /* Keep the common no-growth check independent of backing-placement
         * machinery. The kernel compiler can inline this small guard into
         * array methods without duplicating the cold growth transaction. */
        var vector = arrayElements(heapBase, array);
        if (requiredCapacity <= vectorCapacity(heapBase, vector)) return 1;
        return growArrayCapacityKernel(heapBase, state, array, requiredCapacity);
    }

    function growArrayCapacityKernel(heapBase, state, array, requiredCapacity) {
        var vector = arrayElements(heapBase, array);
        var capacity = vectorCapacity(heapBase, vector);
        if (requiredCapacity > RecordLayout.MAX_VECTOR_LENGTH) return 0;
        var grownCapacity = grownArrayCapacityKernel(capacity, requiredCapacity);
        if (grownCapacity === 0) return 0;
        var grownBytes = RecordLayout.VECTOR_CELLS +
            grownCapacity * RecordLayout.VALUE_CELL_BYTES;
        var inlineVector = (recordFlags(heapBase, vector) & RecordLayout.VECTOR_BACKED_FLAG) === 0;
        if (inlineVector && grownBytes <= recordSize(heapBase, vector)) {
            /* A whole free span may have supplied more bytes than the
             * original logical capacity. Keep its physical record boundary. */
            var reused = clearAbsentValueCellsKernel(heapBase, vector, capacity, grownCapacity);
            setVectorCapacity(heapBase, vector, grownCapacity);
            return 1;
        }
        /* A vector at the active allocation frontier can grow without
         * retaining a second full backing. This is especially important for
         * large append-only arrays: copying requires both capacities to fit
         * simultaneously and leaves large fragmented free regions behind.
         * Respect the same arena/pressure limit as ordinary reservations. */
        var vectorEnd = vector + recordSize(heapBase, vector);
        var growthBytes = grownBytes - recordSize(heapBase, vector);
        var frontier = engineHeapBump(heapBase, state);
        var frontierLimit = engineHeapLimit(heapBase, state);
        var growTail = 0;
        if (engineNativeRegionActive(heapBase, state) === 0) {
            frontierLimit = nativeTailAllocationLimitKernel(
                heapBase, state, growthBytes, frontierLimit);
        } else if (vectorEnd === engineNativeTailBump(heapBase, state)) {
            /* Small intervening allocations can use an interior free arena
             * while the vector remains the last record of the global tail.
             * Growing that tail must not disturb the active arena cursor. */
            growTail = 1;
            frontier = engineNativeTailBump(heapBase, state);
            frontierLimit = nativeTailAllocationLimitKernel(heapBase, state,
                growthBytes, engineNativeTailLimit(heapBase, state));
        }
        if (inlineVector && vectorEnd === frontier && frontier <= frontierLimit &&
                growthBytes <= frontierLimit - frontier) {
            var extended = clearAbsentValueCellsKernel(
                heapBase, vector, capacity, grownCapacity);
            setVectorCapacity(heapBase, vector, grownCapacity);
            setRecordSize(heapBase, vector, grownBytes);
            if (growTail !== 0) setEngineNativeTailBump(heapBase, state, vector + grownBytes);
            else setEngineHeapBump(heapBase, state, vector + grownBytes);
            return 1;
        }
        if (reserveNativeAllocationKernel(
                heapBase, state, grownBytes) === 0) return 0;
        var grownVector = engineHeapBump(heapBase, state);
        if (grownVector + grownBytes >
            engineHeapLimit(heapBase, state)) return 0;
        setRecordType(heapBase, grownVector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, grownVector, grownBytes);
        setRecordMark(heapBase, grownVector, 0);
        setRecordFlags(heapBase, grownVector, 0);
        var length = vectorLength(heapBase, vector);
        setVectorLength(heapBase, grownVector, length);
        setVectorCapacity(heapBase, grownVector, grownCapacity);
        var index = 0;
        while (index < length) {
            var target = heapBase + grownVector + RecordLayout.VECTOR_CELLS +
                index * RecordLayout.VALUE_CELL_BYTES;
            var source = heapBase + vector + RecordLayout.VECTOR_CELLS +
                index * RecordLayout.VALUE_CELL_BYTES;
            copyValueCell(target, source);
            index = index + 1;
        }
        var cleared = clearAbsentValueCellsKernel(
            heapBase, grownVector, length, grownCapacity);
        setArrayElements(heapBase, array, grownVector);
        setEngineHeapBump(heapBase, state, grownVector + grownBytes);
        return 1;
    }

    /* Plain dense arrays have an implicit writable length. Descriptor-bearing
     * arrays require the full property algorithm rather than silently storing
     * a shadow property which the indexed-array reader would ignore. */
    function setArrayLengthKernel(heapBase, state, array, source, lengthKey) {
        if (arrayReserved(heapBase, array) !== 0) return 0;
        var property = lastOwnPropertyEntryKernel(heapBase, array);
        if (property !== 0) {
            var lengthEntry = findOwnPropertyEntryKernel(heapBase, state, array, lengthKey);
            if (lengthEntry !== 0 && (ownPropertyEntryAttributesKernel(heapBase,
                    array, lengthEntry) & PROPERTY_ATTRIBUTE_WRITABLE) === 0) return 0;
        }
        if (arrayLengthArgumentKernel(heapBase, state, source) === 0) return 0;
        var length = engineScratchRight(heapBase, state);
        while (property !== 0) {
            var propertyIndex = arrayIndexWordKernel(heapBase, ownPropertyEntryKeyKernel(heapBase, array, property));
            if (propertyIndex !== -1 && unsignedWordLessKernel(propertyIndex, length) === 0) return 0;
            property = previousOwnPropertyEntryKernel(heapBase, array, property);
        }
        var vector = arrayElements(heapBase, array);
        var previousLength = vectorLength(heapBase, vector);
        var physicalLength = length;
        if (physicalLength < 0 || physicalLength > vectorCapacity(heapBase, vector)) physicalLength = vectorCapacity(heapBase, vector);
        var first = previousLength;
        var end = physicalLength;
        if (physicalLength < previousLength) {
            first = physicalLength;
            end = previousLength;
        }
        var cleared = clearAbsentValueCellsKernel(heapBase, vector, first, end);
        setVectorLength(heapBase, vector, physicalLength);
        setArrayLength(heapBase, array, length);
        return 1;
    }

    function typedArraySetKernel(
            heapBase, intrinsicTarget, registerAddress, argumentsVector,
            argumentCount, bytecodeAddress, pc, callReceiverIndex) {
        if (argumentCount < 1) return 0;
        if (argumentCount > 2) return 0;
        var receiverIndex = callReceiverIndex;
        if (receiverIndex < 0) return 0;
        var receiverCell = registerAddress +
            receiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, receiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var targetView = valueCellReference(0, receiverCell);
        if (recordType(heapBase, targetView) !== RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            return 0;
        }
        var targetKind = bufferViewKind(heapBase, targetView);
        if (targetKind === BUFFER_KIND_NATIVE) targetKind = BUFFER_KIND_UINT8;
        if (targetKind === BUFFER_KIND_ARRAY_BUFFER) return 0;
        var sourceCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        if (valueCellTag(0, sourceCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var sourceArray = valueCellReference(0, sourceCell);
        var sourceVector = 0;
        var sourceLength = 0;
        var sourcePointer = 0;
        var clampSignedBytes = 0;
        if (recordType(heapBase, sourceArray) === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            var sourceKind = bufferViewKind(heapBase, sourceArray);
            if (sourceKind === BUFFER_KIND_NATIVE) sourceKind = BUFFER_KIND_UINT8;
            if (targetKind === BUFFER_KIND_UINT8_CLAMPED && sourceKind === BUFFER_KIND_INT8) clampSignedBytes = 1;
            /* Signed and unsigned byte views have identical set-copy bits:
             * numeric conversion modulo 256 preserves every source byte.
             * Wider cross-kind conversions are not raw-memory copies. */
            if (sourceKind !== targetKind &&
                    !(typedArrayElementBytesKernel(sourceKind) === 1 &&
                      typedArrayElementBytesKernel(targetKind) === 1)) return 0;
            sourceLength = bufferViewLength(heapBase, sourceArray);
            var sourceBacking = bufferViewBacking(heapBase, sourceArray);
            sourcePointer = bufferBackingPointer(heapBase, sourceBacking);
            if (heapBase === 0) sourcePointer = sourceBacking + BUFFER_BACKING_DATA;
            if (sourcePointer === 0) return 0;
            sourcePointer = sourcePointer + bufferViewOffset(heapBase, sourceArray);
        } else {
            if (recordType(heapBase, sourceArray) !== RecordLayout.HEAP_TYPE_ARRAY) return 0;
            if (targetKind === BUFFER_KIND_FLOAT32 || targetKind === BUFFER_KIND_FLOAT64) return 0;
            sourceVector = arrayElements(heapBase, sourceArray);
            sourceLength = vectorLength(heapBase, sourceVector);
        }
        var targetOffset = 0;
        if (argumentCount > 1) {
            var offsetCell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 1);
            if (offsetCell === 0) return 0;
            var offsetTag = valueCellTag(0, offsetCell);
            if (offsetTag !== VALUE_TAG_UNDEFINED) {
                if (offsetTag !== VALUE_TAG_INT32) {
                    if (offsetTag !== VALUE_TAG_DOUBLE) return 0;
                }
                targetOffset = toInt32F64(loadNumberF64(
                    offsetCell + RecordLayout.VALUE_CELL_LOW, offsetTag));
            }
        }
        if (targetOffset < 0) return 0;
        if (sourceLength > bufferViewLength(heapBase, targetView) -
                targetOffset) return 0;
        var backing = bufferViewBacking(heapBase, targetView);
        var pointer = bufferBackingPointer(heapBase, backing);
        if (heapBase === 0) pointer = backing + BUFFER_BACKING_DATA;
        if (pointer === 0) return 0;
        pointer = pointer + bufferViewOffset(heapBase, targetView);
        var bytes = typedArrayElementBytesKernel(targetKind);
        if (sourcePointer !== 0) {
            /* Equal element kinds preserve exact bits, including float NaN
             * payloads. Copy backwards for overlapping rightward moves. */
            var copyTarget = pointer + targetOffset * bytes;
            var copyBytes = sourceLength * bytes;
            var copyIndex = 0;
            var copyDistance = copyTarget - sourcePointer;
            if (copyDistance > 0 && copyDistance < copyBytes) {
                copyIndex = copyBytes;
                while (copyIndex > 0) {
                    copyIndex = copyIndex - 1;
                    storeRaw8(copyTarget + copyIndex, loadRaw8(sourcePointer + copyIndex));
                }
            } else {
                while (copyIndex < copyBytes) {
                    storeRaw8(copyTarget + copyIndex, loadRaw8(sourcePointer + copyIndex));
                    copyIndex = copyIndex + 1;
                }
            }
            /* The overlap-safe copy preserves the original source first.
             * Converting signed bytes to clamped bytes then maps negatives to
             * zero; unsigned/clamped byte copies retain their exact bits. */
            if (clampSignedBytes) {
                var clampIndex = 0;
                while (clampIndex < sourceLength) {
                    if (loadRaw8(copyTarget + clampIndex) >= 128) storeRaw8(copyTarget + clampIndex, 0);
                    clampIndex = clampIndex + 1;
                }
            }
            setValueCellUndefined(intrinsicTarget);
            return 1;
        }
        var index = 0;
        while (index < sourceLength) {
            var elementCell = vectorCellAddress(
                heapBase, sourceVector, index);
            var elementTag = valueCellTag(0, elementCell);
            var value = 0;
            if (targetKind === BUFFER_KIND_UINT8_CLAMPED) {
                value = clampedByteValueKernel(elementCell);
                if (value < 0) return 0;
            } else {
            if (elementTag !== VALUE_TAG_INT32) {
                if (elementTag !== VALUE_TAG_DOUBLE) return 0;
            }
            value = toInt32F64(loadNumberF64(
                elementCell + RecordLayout.VALUE_CELL_LOW, elementTag));
            }
            var destination = pointer + (targetOffset + index) * bytes;
            storeRaw8(destination, value);
            if (bytes > 1) storeRaw8(destination + 1, value >>> 8);
            if (bytes > 2) {
                storeRaw8(destination + 2, value >>> 16);
                storeRaw8(destination + 3, value >>> 24);
            }
            index = index + 1;
        }
        setValueCellUndefined(intrinsicTarget);
        return 1;
    }

    function arrayIntrinsicKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, intrinsicArgumentCount,
            arrayPrototype, bytecodeAddress, pc, opcode, intrinsicId, instructions,
            frame, callReceiverIndex, stringSupport) {
        var intrinsicHandled = 0;
        if (callReceiverIndex >= 0) {
            var guardedReceiver = valueCellAddress(0, registerAddress, callReceiverIndex);
            if (valueCellTag(0, guardedReceiver) === RecordLayout.VALUE_TAG_REFERENCE) {
                var guardedArray = valueCellReference(0, guardedReceiver);
                if (recordType(heapBase, guardedArray) === RecordLayout.HEAP_TYPE_ARRAY &&
                    (arrayPropertyHead(heapBase, guardedArray) !== 0 ||
                     arrayLength(heapBase, guardedArray) !== vectorLength(heapBase, arrayElements(heapBase, guardedArray)) ||
                     objectIsExtensibleKernel(heapBase, guardedArray) === 0)) return 0;
            }
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_REVERSE) {
            var reverseReceiverIndex = callReceiverIndex;
            if (reverseReceiverIndex < 0) return 0;
            var reverseReceiverCell = registerAddress +
                reverseReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, reverseReceiverCell) !==
                    RecordLayout.VALUE_TAG_REFERENCE) return 0;
            var reverseArray = valueCellReference(0, reverseReceiverCell);
            if (recordType(heapBase, reverseArray) !== RecordLayout.HEAP_TYPE_ARRAY) {
                return 0;
            }
            var reverseVector = arrayElements(heapBase, reverseArray);
            var reverseLeft = 0;
            var reverseRight = vectorLength(heapBase, reverseVector) - 1;
            while (reverseLeft < reverseRight) {
                var reverseLeftCell = vectorCellAddress(
                    heapBase, reverseVector, reverseLeft);
                var reverseRightCell = vectorCellAddress(
                    heapBase, reverseVector, reverseRight);
                copyValueCell(intrinsicTarget, reverseLeftCell);
                copyValueCell(reverseLeftCell, reverseRightCell);
                copyValueCell(reverseRightCell, intrinsicTarget);
                reverseLeft = reverseLeft + 1;
                reverseRight = reverseRight - 1;
            }
            copyValueCell(intrinsicTarget, reverseReceiverCell);
            intrinsicHandled = 1;
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_SPLICE) {
            var spliceReceiverIndex = callReceiverIndex;
            if (spliceReceiverIndex < 0) return 0;
            var spliceReceiverCell = registerAddress +
                spliceReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, spliceReceiverCell) !==
                    RecordLayout.VALUE_TAG_REFERENCE) return 0;
            var spliceArray = valueCellReference(0, spliceReceiverCell);
            if (recordType(heapBase, spliceArray) !== RecordLayout.HEAP_TYPE_ARRAY) {
                return 0;
            }
            var spliceVector = arrayElements(heapBase, spliceArray);
            var spliceLength = vectorLength(heapBase, spliceVector);
            var spliceStart = 0;
            if (intrinsicArgumentCount > 0) {
                var spliceStartCell = programArgumentCellKernel(
                    heapBase, intrinsicArgumentsVector, registerAddress, 0);
                if (spliceStartCell === 0) return 0;
                var spliceStartTag = valueCellTag(0, spliceStartCell);
                if (spliceStartTag !== VALUE_TAG_INT32) {
                    if (spliceStartTag !== VALUE_TAG_DOUBLE) return 0;
                }
                spliceStart = toInt32F64(loadNumberF64(
                    spliceStartCell + RecordLayout.VALUE_CELL_LOW, spliceStartTag));
            }
            if (spliceStart < 0) {
                spliceStart = spliceLength + spliceStart;
                if (spliceStart < 0) spliceStart = 0;
            } else if (spliceStart > spliceLength) {
                spliceStart = spliceLength;
            }
            var spliceDelete = spliceLength - spliceStart;
            if (intrinsicArgumentCount > 1) {
                var spliceDeleteCell = programArgumentCellKernel(
                    heapBase, intrinsicArgumentsVector, registerAddress, 1);
                if (spliceDeleteCell === 0) return 0;
                var spliceDeleteTag = valueCellTag(0, spliceDeleteCell);
                if (spliceDeleteTag !== VALUE_TAG_INT32) {
                    if (spliceDeleteTag !== VALUE_TAG_DOUBLE) return 0;
                }
                spliceDelete = toInt32F64(loadNumberF64(
                    spliceDeleteCell + RecordLayout.VALUE_CELL_LOW, spliceDeleteTag));
                if (spliceDelete < 0) spliceDelete = 0;
                if (spliceDelete > spliceLength - spliceStart) {
                    spliceDelete = spliceLength - spliceStart;
                }
            }
            var spliceInsert = intrinsicArgumentCount - 2;
            if (spliceInsert < 0) spliceInsert = 0;
            var spliceNewLength = spliceLength - spliceDelete + spliceInsert;
            if (spliceNewLength < 0) return 0;
            if (ensureArrayCapacityKernel(
                    heapBase, state, spliceArray, spliceNewLength) === 0) {
                return 0;
            }
            spliceVector = arrayElements(heapBase, spliceArray);
            if (allocateArrayKernel(heapBase, state, intrinsicTarget,
                    spliceDelete, arrayPrototype) === 0) return 0;
            var removedArray = valueCellReference(0, intrinsicTarget);
            var removedVector = arrayElements(heapBase, removedArray);
            var spliceIndex = 0;
            while (spliceIndex < spliceDelete) {
                copyValueCell(vectorCellAddress(
                    heapBase, removedVector, spliceIndex),
                    vectorCellAddress(heapBase, spliceVector,
                        spliceStart + spliceIndex));
                spliceIndex = spliceIndex + 1;
            }
            if (spliceInsert > spliceDelete) {
                spliceIndex = spliceLength - spliceDelete;
                while (spliceIndex > spliceStart) {
                    spliceIndex = spliceIndex - 1;
                    copyValueCell(vectorCellAddress(
                        heapBase, spliceVector,
                        spliceIndex + spliceInsert),
                        vectorCellAddress(heapBase, spliceVector,
                            spliceIndex + spliceDelete));
                }
            } else if (spliceInsert < spliceDelete) {
                spliceIndex = spliceStart;
                while (spliceIndex < spliceLength - spliceDelete) {
                    copyValueCell(vectorCellAddress(
                        heapBase, spliceVector,
                        spliceIndex + spliceInsert),
                        vectorCellAddress(heapBase, spliceVector,
                            spliceIndex + spliceDelete));
                    spliceIndex = spliceIndex + 1;
                }
            }
            spliceIndex = 0;
            while (spliceIndex < spliceInsert) {
                var spliceItem = programArgumentCellKernel(
                    heapBase, intrinsicArgumentsVector, registerAddress,
                    spliceIndex + 2);
                if (spliceItem === 0) return 0;
                copyValueCell(vectorCellAddress(
                    heapBase, spliceVector, spliceStart + spliceIndex),
                    spliceItem);
                spliceIndex = spliceIndex + 1;
            }
            spliceIndex = spliceNewLength;
            while (spliceIndex < spliceLength) {
                setValueCellUndefined(vectorCellAddress(
                    heapBase, spliceVector, spliceIndex));
                spliceIndex = spliceIndex + 1;
            }
            setVectorLength(heapBase, spliceVector, spliceNewLength);
            setArrayLength(heapBase, spliceArray, spliceNewLength);
            intrinsicHandled = 1;
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_INDEX_OF) {
            var indexOfValid = 1;
            var indexOfReceiverIndex = callReceiverIndex;
            if (indexOfReceiverIndex < 0) indexOfValid = 0;
            var indexOfReceiverCell = registerAddress +
                indexOfReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, indexOfReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) indexOfValid = 0;
            var indexOfArray = valueCellReference(
                0, indexOfReceiverCell);
            if (indexOfValid === 1) {
                if (recordType(heapBase, indexOfArray) !== RecordLayout.HEAP_TYPE_ARRAY) {
                    indexOfValid = 0;
                }
            }
            var indexOfSoughtCell = engineScratchLeftAddress(
                heapBase, state);
            setValueCellUndefined(indexOfSoughtCell);
            if (intrinsicArgumentCount > 0) {
                var indexOfSoughtDescriptor = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
                if (valueCellTag(0, indexOfSoughtDescriptor) !==
                    VALUE_TAG_INT32) indexOfValid = 0;
                var indexOfSoughtRegister = valueCellInt32(
                    0, indexOfSoughtDescriptor);
                indexOfSoughtCell = registerAddress +
                    indexOfSoughtRegister * RecordLayout.VALUE_CELL_BYTES;
            }
            var indexOfVector = 0;
            var indexOfLength = 0;
            if (indexOfValid === 1) {
                indexOfVector = arrayElements(heapBase, indexOfArray);
                indexOfLength = vectorLength(heapBase, indexOfVector);
            }
            var indexOfStart = 0;
            if (indexOfValid === 1) {
            if (intrinsicArgumentCount > 1) {
                var indexOfStartDescriptor = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    RecordLayout.VALUE_CELL_BYTES;
                if (valueCellTag(0, indexOfStartDescriptor) !==
                    VALUE_TAG_INT32) indexOfValid = 0;
                var indexOfStartRegister = valueCellInt32(
                    0, indexOfStartDescriptor);
                var indexOfStartCell = registerAddress +
                    indexOfStartRegister * RecordLayout.VALUE_CELL_BYTES;
                var indexOfStartTag = valueCellTag(0, indexOfStartCell);
                if (indexOfStartTag !== VALUE_TAG_INT32) {
                    if (indexOfStartTag !== VALUE_TAG_DOUBLE) {
                        indexOfValid = 0;
                    }
                }
                if (indexOfValid === 1) {
                    var indexOfStartNumberCell = engineScratchRightAddress(
                        heapBase, state);
                    storeF64(indexOfStartNumberCell, loadNumberF64(
                        indexOfStartCell + RecordLayout.VALUE_CELL_LOW,
                        indexOfStartTag));
                    if (equalF64(loadF64(indexOfStartNumberCell),
                                 loadF64(indexOfStartNumberCell)) === 0) {
                        indexOfStart = 0;
                    } else {
                        store32(intrinsicTarget, 0);
                        if (lessF64(loadF64(indexOfStartNumberCell),
                                    loadI32F64(intrinsicTarget)) === 1) {
                            store32(intrinsicTarget, -indexOfLength);
                            if (lessF64(loadF64(indexOfStartNumberCell),
                                        loadI32F64(intrinsicTarget)) === 1) {
                                indexOfStart = 0;
                            } else {
                                indexOfStart = toInt32F64(
                                    truncateF64(loadF64(
                                        indexOfStartNumberCell))) +
                                    indexOfLength;
                                if (indexOfStart < 0) indexOfStart = 0;
                            }
                        } else {
                            store32(intrinsicTarget, indexOfLength);
                            if (lessF64(loadF64(indexOfStartNumberCell),
                                        loadI32F64(intrinsicTarget)) === 0) {
                                indexOfStart = indexOfLength;
                            } else {
                                indexOfStart = toInt32F64(
                                    truncateF64(loadF64(
                                        indexOfStartNumberCell)));
                            }
                        }
                    }
                }
            }
            }
            if (indexOfValid === 0) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
            var indexOfResult = findStrictValueInVectorKernel(heapBase,
                indexOfVector, indexOfStart, indexOfLength, indexOfSoughtCell);
            setValueCellInt32(intrinsicTarget, indexOfResult);
            intrinsicHandled = 1;
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_CONCAT) {
            var concatReceiverIndex = callReceiverIndex;
            var concatHelperResult = arrayConcatKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                concatReceiverIndex, intrinsicArgumentsVector,
                intrinsicArgumentCount, arrayPrototype);
            if (concatHelperResult === 1) intrinsicHandled = 1;
            else if (concatHelperResult === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_SLICE) {
            var sliceReceiverIndex = callReceiverIndex;
            var sliceHelperResult = arraySliceKernel(
                heapBase, state, intrinsicTarget, registerAddress,
                sliceReceiverIndex, intrinsicArgumentsVector,
                intrinsicArgumentCount, arrayPrototype);
            if (sliceHelperResult === 1) intrinsicHandled = 1;
            else if (sliceHelperResult === 2) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_POP) {
            var popValid = 1;
            var popReceiverIndex = callReceiverIndex;
            if (popReceiverIndex < 0) popValid = 0;
            var popReceiverCell = registerAddress +
                popReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, popReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) popValid = 0;
            var popArray = valueCellReference(0, popReceiverCell);
            if (popValid === 1) {
                if (recordType(heapBase, popArray) !==
                    RecordLayout.HEAP_TYPE_ARRAY) popValid = 0;
            }
            if (popValid === 1) {
                var popVector = arrayElements(heapBase, popArray);
                var popLength = vectorLength(heapBase, popVector);
                if (popLength === 0) {
                    setValueCellUndefined(intrinsicTarget);
                } else {
                    var popLastCell = heapBase + popVector +
                        RecordLayout.VECTOR_CELLS +
                        (popLength - 1) * RecordLayout.VALUE_CELL_BYTES;
                    if (valueCellTag(0, popLastCell) === 0) {
                        store32(intrinsicTarget,
                                VALUE_TAG_UNDEFINED);
                        store32(intrinsicTarget + RecordLayout.VALUE_CELL_LOW, 0);
                        store32(intrinsicTarget + RecordLayout.VALUE_CELL_HIGH, 0);
                    } else {
                        store32(intrinsicTarget,
                                valueCellTag(0, popLastCell));
                        store32(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                            load32(popLastCell + RecordLayout.VALUE_CELL_LOW));
                        store32(intrinsicTarget + RecordLayout.VALUE_CELL_HIGH,
                            load32(popLastCell + RecordLayout.VALUE_CELL_HIGH));
                    }
                    setValueCellUndefined(popLastCell);
                    setVectorLength(heapBase, popVector,
                                    popLength - 1);
                    setArrayLength(heapBase, popArray, popLength - 1);
                }
                intrinsicHandled = 1;
            }
        }
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_POP) {
            if (intrinsicHandled === 0) {
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_SHIFT) {
            var shiftValid = 1;
            var shiftReceiverIndex = callReceiverIndex;
            if (shiftReceiverIndex < 0) shiftValid = 0;
            var shiftReceiverCell = registerAddress +
                shiftReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, shiftReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) shiftValid = 0;
            var shiftArray = valueCellReference(0, shiftReceiverCell);
            if (shiftValid === 1) {
                if (recordType(heapBase, shiftArray) !==
                    RecordLayout.HEAP_TYPE_ARRAY) shiftValid = 0;
            }
            if (shiftValid === 1) {
                var shiftVector = arrayElements(heapBase, shiftArray);
                var shiftLength = vectorLength(heapBase, shiftVector);
                if (shiftLength === 0) {
                    setValueCellUndefined(intrinsicTarget);
                } else {
                    var shiftFirstCell = heapBase + shiftVector +
                        RecordLayout.VECTOR_CELLS;
                    var shiftFirstTag = valueCellTag(0, shiftFirstCell);
                    if (shiftFirstTag === 0) {
                        setValueCellUndefined(intrinsicTarget);
                    } else {
                        copyValueCell(intrinsicTarget, shiftFirstCell);
                    }
                    var shiftIndex = 1;
                    while (shiftIndex < shiftLength) {
                        var shiftSourceCell = heapBase + shiftVector +
                            RecordLayout.VECTOR_CELLS +
                            shiftIndex * RecordLayout.VALUE_CELL_BYTES;
                        var shiftTargetCell = shiftSourceCell -
                            RecordLayout.VALUE_CELL_BYTES;
                        copyValueCell(shiftTargetCell, shiftSourceCell);
                        shiftIndex = shiftIndex + 1;
                    }
                    var shiftLastCell = heapBase + shiftVector +
                        RecordLayout.VECTOR_CELLS +
                        (shiftLength - 1) * RecordLayout.VALUE_CELL_BYTES;
                    setValueCellUndefined(shiftLastCell);
                    setVectorLength(heapBase, shiftVector,
                                    shiftLength - 1);
                    setArrayLength(heapBase, shiftArray, shiftLength - 1);
                }
                intrinsicHandled = 1;
            }
        }
        }
        if (intrinsicHandled === 0) {
        if (intrinsicId === NativeIntrinsics.ARRAY_JOIN) {
            if (callReceiverIndex >= 0 && intrinsicArgumentCount <= 1) {
                var joinReceiverCell = valueCellAddress(0, registerAddress, callReceiverIndex);
                var joinSeparator = valueCellReference(0, vectorCellAddress(
                    heapBase, stringSupport, RuntimeSupportLayout.COMMA_STRING));
                var joinArgumentValid = 1;
                var joinDefaultSeparator = 0;
                if (intrinsicArgumentCount === 0) joinDefaultSeparator = 1;
                if (intrinsicArgumentCount === 1) {
                    var joinSeparatorCell = programArgumentCellKernel(
                        heapBase, intrinsicArgumentsVector, registerAddress, 0);
                    if (valueCellTag(0, joinSeparatorCell) !== VALUE_TAG_UNDEFINED) {
                        joinSeparator = propertyStringKeyReferenceKernel(heapBase,
                            joinSeparatorCell, stringSupport);
                        if (joinSeparator === 0) joinArgumentValid = 0;
                    } else joinDefaultSeparator = 1;
                }
                if (joinArgumentValid === 1 && valueCellTag(0, joinReceiverCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                    var joinStatus = 0;
                    if (joinDefaultSeparator === 1) {
                        joinStatus = arrayBuiltinStringKernel(heapBase, state, intrinsicTarget,
                            joinReceiverCell, stringSupport);
                    } else joinStatus = arrayJoinKernel(heapBase, state, intrinsicTarget,
                        valueCellReference(0, joinReceiverCell), joinSeparator, stringSupport);
                    if (joinStatus === 1) intrinsicHandled = 1;
                    else if (joinStatus === 2) {
                        setEngineCallRejectReason(heapBase, state, CALL_REJECT_HEAP_SPACE);
                        return unsupportedDiagnosticExitKernel(heapBase, state, frame,
                            pc, opcode, instructions);
                    }
                }
            }
        }
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_PUSH) {
            var pushReceiverIndex = callReceiverIndex;
            var pushValid = 1;
            if (pushReceiverIndex < 0) pushValid = 0;
            var pushReceiverCell = registerAddress +
                pushReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (load32(pushReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
                pushValid = 0;
            }
            var pushArray = load32(pushReceiverCell + RecordLayout.VALUE_CELL_LOW);
            if (pushValid === 1) {
                if (recordType(heapBase, pushArray) !== RecordLayout.HEAP_TYPE_ARRAY) {
                    pushValid = 0;
                }
            }
            var pushVector = 0;
            var pushLength = 0;
            if (pushValid === 1) {
                pushVector = arrayElements(heapBase, pushArray);
                pushLength = vectorLength(heapBase, pushVector);
                if (pushLength > RecordLayout.MAX_VECTOR_LENGTH -
                    intrinsicArgumentCount) pushValid = 0;
                else if (ensureArrayCapacityKernel(heapBase, state,
                    pushArray, pushLength + intrinsicArgumentCount) === 0) {
                    pushValid = 0;
                } else pushVector = arrayElements(heapBase, pushArray);
            }
            var pushIndex = 0;
            while (pushIndex < intrinsicArgumentCount) {
                var pushRegisterCell = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    pushIndex * RecordLayout.VALUE_CELL_BYTES;
                if (load32(pushRegisterCell) !== VALUE_TAG_INT32) {
                    pushValid = 0;
                }
                pushIndex = pushIndex + 1;
            }
            if (pushValid === 0) {
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
            pushIndex = 0;
            while (pushIndex < intrinsicArgumentCount) {
                var pushSourceRegisterCell = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    pushIndex * RecordLayout.VALUE_CELL_BYTES;
                var pushSourceRegister = load32(
                    pushSourceRegisterCell + RecordLayout.VALUE_CELL_LOW);
                var pushSource = registerAddress +
                    pushSourceRegister * RecordLayout.VALUE_CELL_BYTES;
                var pushTarget = heapBase + pushVector + RecordLayout.VECTOR_CELLS +
                    (pushLength + pushIndex) * RecordLayout.VALUE_CELL_BYTES;
                copyValueCell(pushTarget, pushSource);
                pushIndex = pushIndex + 1;
            }
            pushLength = pushLength + intrinsicArgumentCount;
            setVectorLength(heapBase, pushVector, pushLength);
            setArrayLength(heapBase, pushArray, pushLength);
            setValueCellInt32(intrinsicTarget, pushLength);
            intrinsicHandled = 1;
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_UNSHIFT) {
            var unshiftReceiverIndex = callReceiverIndex;
            var unshiftValid = 1;
            if (unshiftReceiverIndex < 0) unshiftValid = 0;
            var unshiftReceiverCell = registerAddress +
                unshiftReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, unshiftReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) unshiftValid = 0;
            var unshiftArray = valueCellReference(
                0, unshiftReceiverCell);
            if (unshiftValid === 1) {
                if (recordType(heapBase, unshiftArray) !==
                    RecordLayout.HEAP_TYPE_ARRAY) unshiftValid = 0;
            }
            var unshiftArgumentIndex = 0;
            while (unshiftArgumentIndex < intrinsicArgumentCount) {
                var unshiftArgumentDescriptor = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    unshiftArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
                if (valueCellTag(0, unshiftArgumentDescriptor) !==
                    VALUE_TAG_INT32) unshiftValid = 0;
                unshiftArgumentIndex = unshiftArgumentIndex + 1;
            }
            var unshiftVector = 0;
            var unshiftLength = 0;
            if (unshiftValid === 1) {
                unshiftVector = arrayElements(heapBase, unshiftArray);
                unshiftLength = vectorLength(heapBase, unshiftVector);
                if (unshiftLength > RecordLayout.MAX_VECTOR_LENGTH -
                    intrinsicArgumentCount) unshiftValid = 0;
                else if (ensureArrayCapacityKernel(heapBase, state,
                    unshiftArray,
                    unshiftLength + intrinsicArgumentCount) === 0) {
                    unshiftValid = 0;
                } else unshiftVector = arrayElements(
                    heapBase, unshiftArray);
            }
            if (unshiftValid === 0) {
                setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
                setEnginePC(heapBase, state, pc);
                setEngineResult(heapBase, state, opcode);
                setEngineInstructions(heapBase, state, instructions);
                setFramePC(heapBase, frame, pc);
                return EXIT_UNSUPPORTED;
            }
            var unshiftMoveIndex = unshiftLength;
            while (unshiftMoveIndex > 0) {
                unshiftMoveIndex = unshiftMoveIndex - 1;
                var unshiftMoveSource = heapBase + unshiftVector +
                    RecordLayout.VECTOR_CELLS + unshiftMoveIndex * RecordLayout.VALUE_CELL_BYTES;
                var unshiftMoveTarget = unshiftMoveSource +
                    intrinsicArgumentCount * RecordLayout.VALUE_CELL_BYTES;
                copyValueCell(unshiftMoveTarget, unshiftMoveSource);
            }
            unshiftArgumentIndex = 0;
            while (unshiftArgumentIndex < intrinsicArgumentCount) {
                unshiftArgumentDescriptor = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    unshiftArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
                var unshiftSourceRegister = valueCellInt32(
                    0, unshiftArgumentDescriptor);
                var unshiftSource = registerAddress +
                    unshiftSourceRegister * RecordLayout.VALUE_CELL_BYTES;
                var unshiftTarget = heapBase + unshiftVector +
                    RecordLayout.VECTOR_CELLS +
                    unshiftArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
                copyValueCell(unshiftTarget, unshiftSource);
                unshiftArgumentIndex = unshiftArgumentIndex + 1;
            }
            unshiftLength = unshiftLength + intrinsicArgumentCount;
            setVectorLength(heapBase, unshiftVector, unshiftLength);
            setArrayLength(heapBase, unshiftArray, unshiftLength);
            setValueCellInt32(intrinsicTarget, unshiftLength);
            intrinsicHandled = 1;
        }
        return intrinsicHandled;
    }

    /* No allocation or guest calls occur while scanning this guarded vector.
     * Non-string references compare only by identity: classify the immutable
     * search value once, rather than dispatch generic strict equality for
     * every element. Strings still require content equality, and numbers
     * retain the shared NaN/signed-zero/mixed-representation semantics. */
    function findStrictValueInVectorKernel(heapBase, vector, start, length, sought) {
        if (valueCellTag(0, sought) === RecordLayout.VALUE_TAG_REFERENCE) {
            var reference = valueCellReference(0, sought);
            if (recordType(heapBase, reference) !== RecordLayout.HEAP_TYPE_STRING) {
                while (start < length) {
                    var referenceCell = vectorCellAddress(heapBase, vector, start);
                    if (valueCellTag(0, referenceCell) === RecordLayout.VALUE_TAG_REFERENCE &&
                            valueCellReference(0, referenceCell) === reference) return start;
                    start = start + 1;
                }
                return -1;
            }
        }
        while (start < length) {
            var cell = vectorCellAddress(heapBase, vector, start);
            if (valueCellTag(0, cell) !== 0 &&
                    strictValueCellsEqualKernel(heapBase, cell, sought) === 1) return start;
            start = start + 1;
        }
        return -1;
    }

    function relativeIndexKernel(heapBase, state, cell, length, defaultValue,
                                 platformServices, stringSupport) {
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_UNDEFINED) return defaultValue;
        var index = 0;
        if (tag === VALUE_TAG_INT32) index = valueCellInt32(0, cell);
        else {
            var number = engineScratchLeftAddress(heapBase, state);
            if (convertValueToNumberKernel(heapBase, number, cell,
                    platformServices, stringSupport) === 0) return -1;
            tag = valueCellTag(0, number);
            if (tag === VALUE_TAG_INT32) index = valueCellInt32(0, number);
            else {
                setEngineScratchRight(heapBase, state, length);
                if (greaterEqualF64(loadF64(number + RecordLayout.VALUE_CELL_LOW),
                        loadI32F64(engineScratchRightAddress(heapBase, state))) === 1) return length;
                setEngineScratchRight(heapBase, state, -length);
                if (lessEqualF64(loadF64(number + RecordLayout.VALUE_CELL_LOW),
                        loadI32F64(engineScratchRightAddress(heapBase, state))) === 1) return 0;
                index = toInt32F64(loadF64(number + RecordLayout.VALUE_CELL_LOW));
            }
        }
        if (index < 0) index = length + index;
        if (index < 0) return 0;
        if (index > length) return length;
        return index;
    }

    function typedArrayElementBytesKernel(kind) {
        if (kind === BUFFER_KIND_UINT8_CLAMPED) return 1;
        if (kind === BUFFER_KIND_UINT8) return 1;
        if (kind === BUFFER_KIND_INT8) return 1;
        if (kind === BUFFER_KIND_UINT16) return 2;
        if (kind === BUFFER_KIND_INT16) return 2;
        if (kind === BUFFER_KIND_UINT32) return 4;
        if (kind === BUFFER_KIND_INT32) return 4;
        if (kind === BUFFER_KIND_FLOAT32) return 4;
        if (kind === BUFFER_KIND_FLOAT64) return 8;
        return 0;
    }

    function bufferBackingRecordBytesKernel(heapBase, state, byteLength) {
        if (heapBase !== 0 && byteLength >= RecordLayout.LARGE_BUFFER_BYTES) {
            var services = enginePlatformServices(heapBase, state);
            if (platformCallocPointer(heapBase, services) !== 0 &&
                    platformFreePointer(heapBase, services) !== 0) return BUFFER_BACKING_DATA;
        }
        return (BUFFER_BACKING_DATA + byteLength + RecordLayout.RECORD_ALIGNMENT_MASK) &
            ~RecordLayout.RECORD_ALIGNMENT_MASK;
    }

    function reserveExternalBufferKernel(heapBase, state, byteLength) {
        var used = engineExternalBufferBytes(heapBase, state);
        var threshold = engineExternalBufferThreshold(heapBase, state);
        if (byteLength > threshold - used) {
            setEngineExternalBufferRequest(heapBase, state, byteLength);
            setEngineAllocationFailed(heapBase, state, 1);
            return 0;
        }
        return 1;
    }

    function refreshExternalBufferThresholdKernel(heapBase, state) {
        var used = engineExternalBufferBytes(heapBase, state);
        var maximum = engineNativeMaximumLimit(heapBase, state);
        var headroom = used >> 1;
        if (headroom < RecordLayout.LARGE_BUFFER_BYTES) headroom = RecordLayout.LARGE_BUFFER_BYTES;
        if (headroom < engineExternalBufferRequest(heapBase, state)) {
            headroom = engineExternalBufferRequest(heapBase, state);
        }
        var threshold = maximum;
        if (headroom < maximum - used) threshold = used + headroom;
        setEngineExternalBufferThreshold(heapBase, state, threshold);
        return threshold;
    }

    /* All fallible work precedes publication of either backing or view. */
    function initializeBufferBackingKernel(heapBase, state, backing,
                                           backingBytes, byteLength) {
        var external = 0;
        var pointer = 0;
        if (heapBase !== 0 && byteLength >= RecordLayout.LARGE_BUFFER_BYTES) {
            var services = enginePlatformServices(heapBase, state);
            var callocPointer = platformCallocPointer(heapBase, services);
            if (callocPointer !== 0 && platformFreePointer(heapBase, services) !== 0) {
                if (reserveExternalBufferKernel(heapBase, state, byteLength) === 0) return 0;
                pointer = callNativeI32(callocPointer, byteLength, 1);
                if (pointer === 0) {
                    setEngineAllocationFailed(heapBase, state, 1);
                    return 0;
                }
                external = RecordLayout.BUFFER_BACKING_EXTERNAL_FLAG;
                setEngineExternalBufferBytes(heapBase, state,
                    engineExternalBufferBytes(heapBase, state) + byteLength);
                setEngineExternalBufferRequest(heapBase, state, 0);
            }
        }
        var clearBytes = backingBytes;
        if (external !== 0) clearBytes = BUFFER_BACKING_DATA;
        var clearOffset = 0;
        while (clearOffset < clearBytes) {
            store32(heapBase + backing + clearOffset, 0);
            clearOffset = clearOffset + 4;
        }
        if (external === 0 && heapBase !== 0) {
            pointer = heapBase + backing + BUFFER_BACKING_DATA;
        }
        setRecordType(heapBase, backing, RecordLayout.HEAP_TYPE_BUFFER_BACKING);
        setRecordSize(heapBase, backing, backingBytes);
        setRecordMark(heapBase, backing, 0);
        setRecordFlags(heapBase, backing, external);
        setBufferBackingPointer(heapBase, backing, pointer);
        setBufferBackingLength(heapBase, backing, byteLength);
        setBufferBackingMetadata(heapBase, backing, 0);
        return 1;
    }

    function allocateArrayBufferKernel(heapBase, state, targetCell,
                                       byteLength, prototype) {
        if (byteLength < 0) return 0;
        if (byteLength > RecordLayout.MAXIMUM_BUFFER_BYTES) return 0;
        var backingBytes = bufferBackingRecordBytesKernel(heapBase, state, byteLength);
        if (backingBytes < BUFFER_BACKING_DATA) return 0;
        var allocationBytes = backingBytes + BUFFER_VIEW_RECORD_BYTES;
        if (allocationBytes < backingBytes) return 0;
        if (reserveNativeAllocationKernel(
                heapBase, state, allocationBytes) === 0) return 2;
        var backing = engineHeapBump(heapBase, state);
        var view = backing + backingBytes;
        if (view + BUFFER_VIEW_RECORD_BYTES >
                engineHeapLimit(heapBase, state)) return 2;
        if (initializeBufferBackingKernel(heapBase, state, backing,
                backingBytes, byteLength) === 0) return 2;
        setBufferBackingMetadata(heapBase, backing, view);
        setRecordType(heapBase, view, RecordLayout.HEAP_TYPE_BUFFER_VIEW);
        setRecordSize(heapBase, view, BUFFER_VIEW_RECORD_BYTES);
        setRecordMark(heapBase, view, 0);
        setRecordFlags(heapBase, view, 0);
        setBufferViewBacking(heapBase, view, backing);
        setBufferViewOffset(heapBase, view, 0);
        setBufferViewLength(heapBase, view, byteLength);
        setBufferViewPrototype(heapBase, view, prototype);
        setBufferViewPropertyHead(heapBase, view, 0);
        setBufferViewKind(heapBase, view, BUFFER_KIND_ARRAY_BUFFER);
        setEngineHeapBump(heapBase, state,
            view + BUFFER_VIEW_RECORD_BYTES);
        setValueCellReference(targetCell, view);
        return 1;
    }

    function allocateTypedArrayViewKernel(
            heapBase, state, targetCell, backing, byteOffset,
            elementLength, kind, prototype) {
        if (reserveNativeAllocationKernel(
                heapBase, state, BUFFER_VIEW_RECORD_BYTES) === 0) return 2;
        var view = engineHeapBump(heapBase, state);
        if (view + BUFFER_VIEW_RECORD_BYTES >
                engineHeapLimit(heapBase, state)) return 2;
        setRecordType(heapBase, view, RecordLayout.HEAP_TYPE_BUFFER_VIEW);
        setRecordSize(heapBase, view, BUFFER_VIEW_RECORD_BYTES);
        setRecordMark(heapBase, view, 0);
        setRecordFlags(heapBase, view, 0);
        setBufferViewBacking(heapBase, view, backing);
        setBufferViewOffset(heapBase, view, byteOffset);
        setBufferViewLength(heapBase, view, elementLength);
        setBufferViewPrototype(heapBase, view, prototype);
        setBufferViewPropertyHead(heapBase, view, 0);
        setBufferViewKind(heapBase, view, kind);
        setEngineHeapBump(heapBase, state,
            view + BUFFER_VIEW_RECORD_BYTES);
        setValueCellReference(targetCell, view);
        return 1;
    }

    function typedArrayLengthArgumentKernel(cell) {
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_UNDEFINED) return 0;
        if (tag !== VALUE_TAG_INT32) {
            if (tag !== VALUE_TAG_DOUBLE) return -1;
        }
        var length = toInt32F64(loadNumberF64(
            cell + RecordLayout.VALUE_CELL_LOW, tag));
        if (length < 0) return -1;
        return length;
    }

    /* ToUint8Clamp uses round-to-nearest, ties-to-even, not ToInt32. Decode
     * the bounded positive double directly; no host float service is needed. */
    function clampedByteValueKernel(cell) {
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_INT32) {
            var value = valueCellInt32(0, cell);
            if (value < 0) return 0;
            if (value > CLAMP_BYTE_MAX) return CLAMP_BYTE_MAX;
            return value;
        }
        if (tag === VALUE_TAG_TRUE) return 1;
        if (tag === VALUE_TAG_FALSE || tag === VALUE_TAG_NULL || tag === VALUE_TAG_UNDEFINED) return 0;
        if (tag !== VALUE_TAG_DOUBLE) return -1;
        var high = valueCellDoubleHigh(0, cell), low = valueCellDoubleLow(0, cell);
        if (high < 0) return 0;
        if ((high & IEEE754_EXPONENT_MASK) === IEEE754_EXPONENT_MASK) {
            if ((high & IEEE754_FRACTION_HIGH_MASK) !== 0 || low !== 0) return 0;
        }
        if (high >= CLAMP_BYTE_MAX_HIGH) return CLAMP_BYTE_MAX;
        if (high < CLAMP_HALF_HIGH) return 0;
        var exponent = (high >>> IEEE754_EXPONENT_SHIFT) - IEEE754_EXPONENT_BIAS;
        var shift = IEEE754_EXPONENT_SHIFT - exponent;
        var significand = (high & IEEE754_FRACTION_HIGH_MASK) | IEEE754_SIGNIFICAND_HIGH_BIT;
        var lower = significand >>> shift;
        var remainder = significand & ((1 << shift) - 1);
        var half = 1 << (shift - 1);
        if (remainder > half ||
                (remainder === half && (low !== 0 || (lower & 1) !== 0))) return lower + 1;
        return lower;
    }

    function writeTypedArrayElementKernel(pointer, kind, elementCell) {
        if (kind === BUFFER_KIND_UINT8_CLAMPED) {
            var clamped = clampedByteValueKernel(elementCell);
            if (clamped < 0) return 0;
            storeRaw8(pointer, clamped);
            return 1;
        }
        var tag = valueCellTag(0, elementCell);
        var integerValue = 0;
        if (tag === VALUE_TAG_INT32) {
            if (kind === BUFFER_KIND_FLOAT64) {
                storeF64(pointer, loadNumberF64(
                    elementCell + RecordLayout.VALUE_CELL_LOW, tag));
                return 1;
            }
            if (kind === BUFFER_KIND_FLOAT32) {
                storeRawF32(pointer, loadNumberF64(elementCell + RecordLayout.VALUE_CELL_LOW, tag));
                return 1;
            }
            integerValue = valueCellInt32(0, elementCell);
        } else if (tag === VALUE_TAG_DOUBLE) {
            if (kind === BUFFER_KIND_FLOAT64) {
                storeF64(pointer, loadNumberF64(
                    elementCell + RecordLayout.VALUE_CELL_LOW, tag));
                return 1;
            }
            if (kind === BUFFER_KIND_FLOAT32) {
                storeRawF32(pointer, loadNumberF64(elementCell + RecordLayout.VALUE_CELL_LOW, tag));
                return 1;
            }
            integerValue = doubleCellToInt32Kernel(elementCell);
        } else if (tag === VALUE_TAG_TRUE) {
            integerValue = 1;
        } else if (tag !== VALUE_TAG_FALSE) {
            if (tag !== VALUE_TAG_NULL) {
                if (tag !== VALUE_TAG_UNDEFINED) return 0;
            }
        }
        if (kind === BUFFER_KIND_UINT8) {
            storeRaw8(pointer, integerValue & 255);
        } else if (kind === BUFFER_KIND_INT8) {
            storeRaw8(pointer, integerValue & 255);
        } else if (kind === BUFFER_KIND_UINT16) {
            storeRaw8(pointer, integerValue & 255);
            storeRaw8(pointer + 1, (integerValue >>> 8) & 255);
        } else if (kind === BUFFER_KIND_INT16) {
            storeRaw8(pointer, integerValue & 255);
            storeRaw8(pointer + 1, (integerValue >>> 8) & 255);
        } else if (kind === BUFFER_KIND_UINT32) {
            storeRaw32(pointer, integerValue);
        } else if (kind === BUFFER_KIND_INT32) {
            storeRaw32(pointer, integerValue);
        } else return 0;
        return 1;
    }

    function typedArrayConstructorKernel(
            heapBase, state, targetCell, registerAddress, argumentsVector,
            argumentCount, intrinsicId, stringSupport) {
        var prototypeIndex = RuntimeSupportLayout.ARRAY_BUFFER_PROTOTYPE;
        if (intrinsicId === NativeIntrinsics.UINT8_CLAMPED_ARRAY_CONSTRUCTOR) {
            prototypeIndex = RuntimeSupportLayout.UINT8_CLAMPED_ARRAY_PROTOTYPE;
        } else if (intrinsicId !== NativeIntrinsics.ARRAY_BUFFER_CONSTRUCTOR) {
            prototypeIndex = RuntimeSupportLayout.TYPED_ARRAY_PROTOTYPE_BASE +
                (intrinsicId - NativeIntrinsics.TYPED_ARRAY_CONSTRUCTOR_BASE);
        }
        var prototypeCell = vectorCellAddress(
            heapBase, stringSupport, prototypeIndex);
        var viewPrototype = valueCellReference(0, prototypeCell);
        var firstArgument = 0;
        if (argumentCount > 0) {
            firstArgument = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 0);
            if (firstArgument === 0) return 0;
        }
        if (intrinsicId === NativeIntrinsics.ARRAY_BUFFER_CONSTRUCTOR) {
            var arrayBufferLength = 0;
            if (firstArgument !== 0) {
                arrayBufferLength = typedArrayLengthArgumentKernel(
                    firstArgument);
                if (arrayBufferLength < 0) return 0;
            }
            return allocateArrayBufferKernel(
                heapBase, state, targetCell, arrayBufferLength, viewPrototype);
        }

        var kind = intrinsicId - NativeIntrinsics.TYPED_ARRAY_CONSTRUCTOR_BASE;
        if (intrinsicId === NativeIntrinsics.UINT8_CLAMPED_ARRAY_CONSTRUCTOR) kind = BUFFER_KIND_UINT8_CLAMPED;
        var elementBytes = typedArrayElementBytesKernel(kind);
        if (elementBytes === 0) return 0;
        var elementLength = 0;
        var backing = 0;
        var byteOffset = 0;
        var sourceArray = 0;
        var sourceView = 0;
        if (firstArgument === 0) {
            elementLength = 0;
        } else if (valueCellTag(0, firstArgument) === VALUE_TAG_UNDEFINED) {
            elementLength = 0;
        } else if (valueCellTag(0, firstArgument) === VALUE_TAG_INT32) {
            elementLength = typedArrayLengthArgumentKernel(firstArgument);
            if (elementLength < 0) return 0;
        } else if (valueCellTag(0, firstArgument) === VALUE_TAG_DOUBLE) {
            elementLength = typedArrayLengthArgumentKernel(firstArgument);
            if (elementLength < 0) return 0;
        } else if (valueCellTag(0, firstArgument) === RecordLayout.VALUE_TAG_REFERENCE) {
            var source = valueCellReference(0, firstArgument);
            var sourceType = recordType(heapBase, source);
            if (sourceType === RecordLayout.HEAP_TYPE_ARRAY) {
                sourceArray = source;
                elementLength = vectorLength(
                    heapBase, arrayElements(heapBase, sourceArray));
            } else if (sourceType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                if (bufferViewKind(heapBase, source) !== BUFFER_KIND_ARRAY_BUFFER) {
                    var sourceKind = bufferViewKind(heapBase, source);
                    if (sourceKind === BUFFER_KIND_NATIVE) sourceKind = BUFFER_KIND_UINT8;
                    if (typedArrayElementBytesKernel(sourceKind) === 0) return 0;
                    sourceView = source;
                    elementLength = bufferViewLength(heapBase, source);
                } else {
                backing = bufferViewBacking(heapBase, source);
                if (argumentCount > 1) {
                    var offsetCell = programArgumentCellKernel(
                        heapBase, argumentsVector, registerAddress, 1);
                    if (offsetCell === 0) return 0;
                    byteOffset = typedArrayLengthArgumentKernel(offsetCell);
                    if (byteOffset < 0) return 0;
                }
                if ((byteOffset % elementBytes) !== 0) return 0;
                var availableBytes = bufferViewLength(heapBase, source) -
                    byteOffset;
                if (availableBytes < 0) return 0;
                if (argumentCount > 2) {
                    var lengthCell = programArgumentCellKernel(
                        heapBase, argumentsVector, registerAddress, 2);
                    if (lengthCell === 0) return 0;
                    elementLength = typedArrayLengthArgumentKernel(lengthCell);
                    if (elementLength < 0) return 0;
                    var availableElements = availableBytes;
                    if (elementBytes === 2) {
                        availableElements = availableBytes >>> 1;
                    } else if (elementBytes === 4) {
                        availableElements = availableBytes >>> 2;
                    } else if (elementBytes === 8) {
                        availableElements = availableBytes >>> 3;
                    }
                    if (elementLength > availableElements) return 0;
                } else {
                    if ((availableBytes % elementBytes) !== 0) return 0;
                    elementLength = availableBytes;
                    if (elementBytes === 2) {
                        elementLength = availableBytes >>> 1;
                    } else if (elementBytes === 4) {
                        elementLength = availableBytes >>> 2;
                    } else if (elementBytes === 8) {
                        elementLength = availableBytes >>> 3;
                    }
                }
                }
            } else return 0;
        } else return 0;

        var maximumElementLength = 1073741823;
        if (elementBytes === 2) maximumElementLength = 536870911;
        else if (elementBytes === 4) maximumElementLength = 268435455;
        else if (elementBytes === 8) maximumElementLength = 134217727;
        if (elementLength > maximumElementLength) return 0;
        /* The JavaScript reference backend has no process pointer for raw
         * byte writes. Preserve its established host implementation for the
         * copying constructor; shared and zero-filled views remain entirely
         * guest-heap operations on both backends. */
        if (sourceArray !== 0) {
            if (heapBase === 0) return 0;
        }
        if (sourceView !== 0 && heapBase === 0) return 0;
        if (backing === 0) {
            var arrayBufferPrototypeCell = vectorCellAddress(
                heapBase, stringSupport,
                RuntimeSupportLayout.ARRAY_BUFFER_PROTOTYPE);
            var arrayBufferPrototype = valueCellReference(
                0, arrayBufferPrototypeCell);
            var allocationResult = allocateArrayBufferKernel(
                heapBase, state, targetCell,
                elementLength * elementBytes, arrayBufferPrototype);
            if (allocationResult !== 1) return allocationResult;
            var arrayBuffer = valueCellReference(0, targetCell);
            backing = bufferViewBacking(heapBase, arrayBuffer);
        }
        var viewResult = allocateTypedArrayViewKernel(
            heapBase, state, targetCell, backing, byteOffset,
            elementLength, kind, viewPrototype);
        if (viewResult !== 1) return viewResult;
        if (sourceView !== 0) {
            var fromKind = bufferViewKind(heapBase, sourceView);
            if (fromKind === BUFFER_KIND_NATIVE) fromKind = BUFFER_KIND_UINT8;
            var fromBytes = typedArrayElementBytesKernel(fromKind);
            var fromPointer = bufferBackingPointer(heapBase,
                bufferViewBacking(heapBase, sourceView)) + bufferViewOffset(heapBase, sourceView);
            var toPointer = bufferBackingPointer(heapBase, backing) + byteOffset;
            var copyIndex = 0;
            if (fromKind === kind) {
                /* A fresh backing cannot overlap its source. Preserve floating
                 * NaN payloads and signed zero when no conversion is needed. */
                while (copyIndex < elementLength * elementBytes) {
                    storeRaw8(toPointer + copyIndex, loadRaw8(fromPointer + copyIndex));
                    copyIndex = copyIndex + 1;
                }
            } else {
                var conversionCell = engineScratchRightAddress(heapBase, state);
                while (copyIndex < elementLength) {
                    if (readTypedArrayElementKernel(fromPointer + copyIndex * fromBytes,
                            fromKind, conversionCell) === 0) return 0;
                    if (writeTypedArrayElementKernel(toPointer + copyIndex * elementBytes,
                            kind, conversionCell) === 0) return 0;
                    copyIndex = copyIndex + 1;
                }
            }
        }
        if (sourceArray !== 0) {
            var sourceVector = arrayElements(heapBase, sourceArray);
            var destination = bufferBackingPointer(heapBase, backing) +
                byteOffset;
            var sourceIndex = 0;
            while (sourceIndex < elementLength) {
                var sourceElement = vectorCellAddress(
                    heapBase, sourceVector, sourceIndex);
                if (writeTypedArrayElementKernel(
                        destination + sourceIndex * elementBytes,
                        kind, sourceElement) === 0) return 0;
                sourceIndex = sourceIndex + 1;
            }
        }
        return 1;
    }

    function readTypedArrayElementKernel(pointer, kind, target) {
        if (kind === BUFFER_KIND_FLOAT32 || kind === BUFFER_KIND_FLOAT64) {
            setValueCellDoubleBits(target, 0, 0);
            if (kind === BUFFER_KIND_FLOAT32) storeF64(target + RecordLayout.VALUE_CELL_LOW, loadRawF32(pointer));
            else storeF64(target + RecordLayout.VALUE_CELL_LOW, loadF64(pointer));
            return 1;
        }
        var bytes = typedArrayElementBytesKernel(kind), value = 0;
        if (bytes === 0) return 0;
        if (bytes === 4) value = loadRaw32(pointer);
        else {
            value = loadRaw8(pointer);
            if (bytes === 2) value = value | (loadRaw8(pointer + 1) << 8);
            if (kind === BUFFER_KIND_INT8 && value >= 128) value = value - 256;
            if (kind === BUFFER_KIND_INT16 && value >= 32768) value = value - 65536;
        }
        if (kind === BUFFER_KIND_UINT32 && value < 0) {
            var mantissa = value & IEEE754_ABSOLUTE_MASK;
            setValueCellDoubleBits(target, mantissa << UINT32_MANTISSA_LOW_SHIFT,
                POSITIVE_2147483648_HIGH | (mantissa >>> UINT32_MANTISSA_HIGH_SHIFT));
        } else setValueCellInt32(target, value);
        return 1;
    }

    function bufferAllocKernel(heapBase, state, intrinsicTarget,
                               registerAddress, intrinsicArgumentsVector,
                               intrinsicArgumentCount, stringSupport) {
        var bufferAllocValid = 1;
        /* A fill value has additional observable semantics. Keep
         * that uncommon form on the reference path until the
         * kernel fill operation is shared with Buffer.fill. */
        if (intrinsicArgumentCount !== 1) bufferAllocValid = 0;
        var bufferAllocRegisterCell = heapBase +
            intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
        if (load32(bufferAllocRegisterCell) !== VALUE_TAG_INT32) {
            bufferAllocValid = 0;
        }
        var bufferAllocRegister = load32(
            bufferAllocRegisterCell + RecordLayout.VALUE_CELL_LOW);
        var bufferAllocSizeCell = registerAddress +
            bufferAllocRegister * RecordLayout.VALUE_CELL_BYTES;
        var bufferAllocSizeTag = load32(bufferAllocSizeCell);
        if (bufferAllocSizeTag !== VALUE_TAG_INT32) {
            if (bufferAllocSizeTag !== VALUE_TAG_DOUBLE) {
                bufferAllocValid = 0;
            }
        }
        var bufferAllocSize = 0;
        if (bufferAllocValid === 1) {
            bufferAllocSize = toInt32F64(loadNumberF64(
                bufferAllocSizeCell + RecordLayout.VALUE_CELL_LOW,
                bufferAllocSizeTag));
            setEngineScratchLeft(heapBase, state, bufferAllocSize);
            if (equalF64(loadNumberF64(
                bufferAllocSizeCell + RecordLayout.VALUE_CELL_LOW,
                bufferAllocSizeTag), loadI32F64(
                engineScratchLeftAddress(heapBase, state))) === 0) {
                bufferAllocValid = 0;
            }
            if (bufferAllocSize < 0) bufferAllocValid = 0;
        }
        return allocateBufferKernel(heapBase, state, intrinsicTarget,
                                    bufferAllocSize, stringSupport);
    }

    function allocateBufferKernel(heapBase, state, intrinsicTarget,
                                  bufferAllocSize, stringSupport) {
        if (bufferAllocSize < 0 || bufferAllocSize > RecordLayout.MAXIMUM_BUFFER_BYTES) return 0;
        var bufferAllocValid = 1;
        var bufferBackingBytes = bufferBackingRecordBytesKernel(heapBase, state, bufferAllocSize);
        var bufferAllocationBytes = bufferBackingBytes +
            BUFFER_VIEW_RECORD_BYTES;
        if (bufferAllocValid === 1) {
            if (reserveNativeAllocationKernel(
                    heapBase, state, bufferAllocationBytes) === 0) {
                bufferAllocValid = 0;
            }
        }
        var allocatedBacking = engineHeapBump(heapBase, state);
        var allocatedView = allocatedBacking + bufferBackingBytes;
        if (allocatedView + BUFFER_VIEW_RECORD_BYTES >
            engineHeapLimit(heapBase, state)) bufferAllocValid = 0;
        if (bufferAllocValid === 0) {
            return 0;
        }
        if (initializeBufferBackingKernel(heapBase, state, allocatedBacking,
                bufferBackingBytes, bufferAllocSize) === 0) return 0;
        setBufferBackingLength(heapBase, allocatedBacking,
                               bufferAllocSize);
        setBufferBackingMetadata(heapBase, allocatedBacking, 0);
        setRecordType(heapBase, allocatedView,
                      RecordLayout.HEAP_TYPE_BUFFER_VIEW);
        setRecordSize(heapBase, allocatedView,
                      BUFFER_VIEW_RECORD_BYTES);
        setRecordMark(heapBase, allocatedView, 0);
        setRecordFlags(heapBase, allocatedView, 0);
        setBufferViewBacking(heapBase, allocatedView,
                             allocatedBacking);
        setBufferViewOffset(heapBase, allocatedView, 0);
        setBufferViewLength(heapBase, allocatedView,
                            bufferAllocSize);
        setBufferViewKind(heapBase, allocatedView, BUFFER_KIND_NATIVE);
        var bufferPrototypeCell = heapBase + stringSupport +
            RecordLayout.VECTOR_CELLS + RuntimeSupportLayout.BUFFER_PROTOTYPE *
            RecordLayout.VALUE_CELL_BYTES;
        setBufferViewPrototype(heapBase, allocatedView,
            load32(bufferPrototypeCell + RecordLayout.VALUE_CELL_LOW));
        setBufferViewPropertyHead(heapBase, allocatedView, 0);
        setEngineHeapBump(heapBase, state,
            allocatedView + BUFFER_VIEW_RECORD_BYTES);
        setValueCellReference(intrinsicTarget, allocatedView);
        return 1;
    }

    function bufferConstructorKernel(heapBase, state, intrinsicTarget,
                                     registerAddress, intrinsicArgumentsVector,
                                     intrinsicArgumentCount, stringSupport) {
        if (intrinsicArgumentCount < 1) return 0;
        if (intrinsicArgumentCount > 2) return 0;
        var sourceRegisterCell = heapBase + intrinsicArgumentsVector +
            RecordLayout.VECTOR_CELLS;
        if (valueCellTag(0, sourceRegisterCell) !== VALUE_TAG_INT32) return 0;
        var sourceCell = registerAddress +
            valueCellInt32(0, sourceRegisterCell) * RecordLayout.VALUE_CELL_BYTES;
        var sourceTag = valueCellTag(0, sourceCell);
        var numericSource = 0;
        if (sourceTag === VALUE_TAG_INT32) numericSource = 1;
        else if (sourceTag === VALUE_TAG_DOUBLE) numericSource = 1;
        if (numericSource === 1) {
            var numericSize = toInt32F64(loadNumberF64(
                sourceCell + RecordLayout.VALUE_CELL_LOW, sourceTag));
            setEngineScratchLeft(heapBase, state, numericSize);
            if (equalF64(loadNumberF64(sourceCell + RecordLayout.VALUE_CELL_LOW, sourceTag),
                    loadI32F64(engineScratchLeftAddress(
                        heapBase, state))) === 0) return 0;
            if (numericSize < 0) return 0;
            return allocateBufferKernel(heapBase, state, intrinsicTarget,
                                        numericSize, stringSupport);
        }
        if (sourceTag !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var sourceString = valueCellReference(0, sourceCell);
        var sourceRecordType = recordType(heapBase, sourceString);
        if (sourceRecordType === RecordLayout.HEAP_TYPE_ARRAY) {
            if (arrayReserved(heapBase, sourceString) !== 0) return 0;
            var sourceVector = arrayElements(heapBase, sourceString);
            var sourceArrayLength = vectorLength(heapBase, sourceVector);
            if (allocateBufferKernel(heapBase, state, intrinsicTarget,
                    sourceArrayLength, stringSupport) === 0) return 0;
            var arrayView = valueCellReference(0, intrinsicTarget);
            var arrayBacking = bufferViewBacking(heapBase, arrayView);
            var arrayDestination = bufferBackingPointer(heapBase, arrayBacking);
            if (heapBase === 0) arrayDestination = arrayBacking + BUFFER_BACKING_DATA;
            var arrayIndex = 0;
            while (arrayIndex < sourceArrayLength) {
                var elementCell = vectorCellAddress(
                    heapBase, sourceVector, arrayIndex);
                var elementTag = valueCellTag(0, elementCell);
                var elementValue = 0;
                if (elementTag === VALUE_TAG_INT32) {
                    elementValue = valueCellInt32(0, elementCell);
                } else if (elementTag === VALUE_TAG_DOUBLE) {
                    elementValue = toInt32F64(
                        loadF64(elementCell + RecordLayout.VALUE_CELL_LOW));
                } else if (elementTag === VALUE_TAG_TRUE) {
                    elementValue = 1;
                } else if (elementTag !== VALUE_TAG_FALSE) {
                    if (elementTag !== VALUE_TAG_NULL) {
                        if (elementTag !== VALUE_TAG_UNDEFINED) return 0;
                    }
                }
                storeRaw8(arrayDestination + arrayIndex,
                          elementValue & 255);
                arrayIndex = arrayIndex + 1;
            }
            return 1;
        }
        if (sourceRecordType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            var sourceBufferLength = bufferViewLength(
                heapBase, sourceString);
            if (allocateBufferKernel(heapBase, state, intrinsicTarget,
                    sourceBufferLength, stringSupport) === 0) return 0;
            var copiedView = valueCellReference(0, intrinsicTarget);
            var copiedBacking = bufferViewBacking(heapBase, copiedView);
            var copiedDestination = bufferBackingPointer(heapBase, copiedBacking);
            if (heapBase === 0) copiedDestination = copiedBacking + BUFFER_BACKING_DATA;
            var sourceBacking = bufferViewBacking(heapBase, sourceString);
            var sourceBufferPointer = bufferBackingPointer(
                heapBase, sourceBacking) +
                bufferViewOffset(heapBase, sourceString);
            var bufferIndex = 0;
            while (bufferIndex < sourceBufferLength) {
                storeRaw8(copiedDestination + bufferIndex,
                          loadRaw8(sourceBufferPointer + bufferIndex));
                bufferIndex = bufferIndex + 1;
            }
            return 1;
        }
        if (sourceRecordType !== RecordLayout.HEAP_TYPE_STRING) return 0;

        var asciiEncoding = 0;
        if (intrinsicArgumentCount > 1) {
            var encodingRegisterCell = sourceRegisterCell + RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, encodingRegisterCell) !==
                    VALUE_TAG_INT32) return 0;
            var encodingCell = registerAddress +
                valueCellInt32(0, encodingRegisterCell) * RecordLayout.VALUE_CELL_BYTES;
            if (valueCellTag(0, encodingCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
            var encodingString = valueCellReference(0, encodingCell);
            if (recordType(heapBase, encodingString) !== RecordLayout.HEAP_TYPE_STRING) {
                return 0;
            }
            var encodingLength = stringLength(heapBase, encodingString);
            var encodingKind = 0;
            if (encodingLength === 5) {
                if ((stringCharacterCodeUnit(heapBase, encodingString, 0) &
                     65535) === 97) {
                    if ((stringCharacterCodeUnit(heapBase, encodingString, 1) &
                         65535) === 115) {
                        if ((stringCharacterCodeUnit(
                                heapBase, encodingString, 2) & 65535) === 99) {
                            if ((stringCharacterCodeUnit(
                                    heapBase, encodingString, 3) & 65535) === 105) {
                                if ((stringCharacterCodeUnit(
                                        heapBase, encodingString, 4) & 65535) ===
                                        105) encodingKind = 1;
                            }
                        }
                    }
                }
            } else if (encodingLength === 6) {
                if ((stringCharacterCodeUnit(heapBase, encodingString, 0) &
                     65535) === 98) {
                    if ((stringCharacterCodeUnit(heapBase, encodingString, 1) &
                         65535) === 105) {
                        if ((stringCharacterCodeUnit(
                                heapBase, encodingString, 2) & 65535) === 110) {
                            if ((stringCharacterCodeUnit(
                                    heapBase, encodingString, 3) & 65535) === 97) {
                                if ((stringCharacterCodeUnit(
                                        heapBase, encodingString, 4) & 65535) ===
                                        114) {
                                    if ((stringCharacterCodeUnit(
                                            heapBase, encodingString, 5) &
                                            65535) === 121) encodingKind = 1;
                                }
                            }
                        }
                    }
                }
            } else if (encodingLength === 4) {
                if ((stringCharacterCodeUnit(heapBase, encodingString, 0) &
                     65535) === 117) {
                    if ((stringCharacterCodeUnit(heapBase, encodingString, 1) &
                         65535) === 116) {
                        if ((stringCharacterCodeUnit(
                                heapBase, encodingString, 2) & 65535) === 102) {
                            var utfLast = stringCharacterCodeUnit(
                                heapBase, encodingString, 3) & 65535;
                            if (utfLast === 56) encodingKind = 2;
                        }
                    }
                }
            }
            if (encodingKind === 0) {
                if (encodingLength === 5) {
                    if ((stringCharacterCodeUnit(heapBase, encodingString, 0) &
                         65535) === 117) {
                        if ((stringCharacterCodeUnit(heapBase, encodingString, 1) &
                             65535) === 116) {
                            if ((stringCharacterCodeUnit(
                                    heapBase, encodingString, 2) & 65535) === 102) {
                                if ((stringCharacterCodeUnit(
                                        heapBase, encodingString, 3) & 65535) === 45) {
                                    if ((stringCharacterCodeUnit(
                                            heapBase, encodingString, 4) &
                                            65535) === 56) encodingKind = 2;
                                }
                            }
                        }
                    }
                }
            }
            if (encodingKind === 0) return 0;
            if (encodingKind === 1) asciiEncoding = 1;
        }

        var sourceLength = stringLength(heapBase, sourceString);
        var byteLength = 0;
        var sourceIndex = 0;
        while (sourceIndex < sourceLength) {
            var sourceCode = stringCharacterCodeUnit(
                heapBase, sourceString, sourceIndex) & 65535;
            if (asciiEncoding === 1) byteLength = byteLength + 1;
            else if (sourceCode < 128) byteLength = byteLength + 1;
            else if (sourceCode < 2048) byteLength = byteLength + 2;
            else byteLength = byteLength + 3;
            sourceIndex = sourceIndex + 1;
        }
        if (allocateBufferKernel(heapBase, state, intrinsicTarget,
                                 byteLength, stringSupport) === 0) return 0;
        var allocatedView = valueCellReference(0, intrinsicTarget);
        var allocatedBacking = bufferViewBacking(heapBase, allocatedView);
        var destination = bufferBackingPointer(heapBase, allocatedBacking);
        if (heapBase === 0) destination = allocatedBacking + BUFFER_BACKING_DATA;
        sourceIndex = 0;
        var destinationIndex = 0;
        while (sourceIndex < sourceLength) {
            sourceCode = stringCharacterCodeUnit(
                heapBase, sourceString, sourceIndex) & 65535;
            var singleByte = asciiEncoding;
            if (sourceCode < 128) singleByte = 1;
            if (singleByte === 1) {
                storeRaw8(destination + destinationIndex,
                          sourceCode & 255);
                destinationIndex = destinationIndex + 1;
            } else if (sourceCode < 2048) {
                storeRaw8(destination + destinationIndex,
                          192 | (sourceCode >>> 6));
                storeRaw8(destination + destinationIndex + 1,
                          128 | (sourceCode & 63));
                destinationIndex = destinationIndex + 2;
            } else {
                storeRaw8(destination + destinationIndex,
                          224 | (sourceCode >>> 12));
                storeRaw8(destination + destinationIndex + 1,
                          128 | ((sourceCode >>> 6) & 63));
                storeRaw8(destination + destinationIndex + 2,
                          128 | (sourceCode & 63));
                destinationIndex = destinationIndex + 3;
            }
            sourceIndex = sourceIndex + 1;
        }
        return 1;
    }

    function bufferIntrinsicKernel(heapBase, state, intrinsicTarget,
                                   registerAddress, intrinsicArgumentsVector,
                                   intrinsicArgumentCount, stringSupport,
                                   bytecodeAddress, pc, intrinsicId,
                                   callReceiverIndex, platformServices) {
        var intrinsicHandled = 0;
        var isRawMemoryIntrinsic = 0;
        var isBufferAccessIntrinsic = 0;
        if (intrinsicId >= NativeIntrinsics.PEEK8) {
            if (intrinsicId <= NativeIntrinsics.POKE32) {
                isRawMemoryIntrinsic = 1;
            }
        }
        if (intrinsicId === NativeIntrinsics.BUFFER_READ_U32_LE) {
            isBufferAccessIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_WRITE_U32_LE) {
            isBufferAccessIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_READ_U8) {
            isBufferAccessIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_WRITE_U8) {
            isBufferAccessIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_READ_I16_LE) {
            isBufferAccessIntrinsic = 1;
        } else if (intrinsicId >= NativeIntrinsics.BUFFER_READ_U16_LE) {
            if (intrinsicId <= NativeIntrinsics.BUFFER_WRITE_I16_LE) {
                isBufferAccessIntrinsic = 1;
            }
        }
        var isBufferObjectIntrinsic = 0;
        if (intrinsicId === NativeIntrinsics.BUFFER_SLICE) {
            isBufferObjectIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.TYPED_ARRAY_SUBARRAY) {
            isBufferObjectIntrinsic = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_TO_STRING) {
            isBufferObjectIntrinsic = 1;
        }
        if (isBufferObjectIntrinsic === 0) {
            if (isRawMemoryIntrinsic === 0) {
                if (isBufferAccessIntrinsic === 0) return 0;
            }
        }
    if (intrinsicHandled === 0) {
    if (intrinsicId === NativeIntrinsics.BUFFER_SLICE || intrinsicId === NativeIntrinsics.TYPED_ARRAY_SUBARRAY) {
        var sliceReceiverIndex = callReceiverIndex;
        var sliceValid = 1;
        if (sliceReceiverIndex < 0) return 0;
        var sliceReceiverCell = registerAddress +
            sliceReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (load32(sliceReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            sliceValid = 0;
        }
        var sliceReceiver = load32(
            sliceReceiverCell + RecordLayout.VALUE_CELL_LOW);
        if (sliceValid === 1) {
            if (recordType(heapBase, sliceReceiver) !==
                RecordLayout.HEAP_TYPE_BUFFER_VIEW) sliceValid = 0;
        }
        var sliceLength = 0;
        var sliceElementBytes = 1;
        if (sliceValid === 1) {
            sliceLength = bufferViewLength(
                heapBase, sliceReceiver);
            if (intrinsicId === NativeIntrinsics.TYPED_ARRAY_SUBARRAY) {
                sliceElementBytes = typedArrayElementBytesKernel(
                    bufferViewKind(heapBase, sliceReceiver));
                if (sliceElementBytes === 0) sliceValid = 0;
            }
        }
        var sliceStart = 0;
        var sliceEnd = sliceLength;
        var sliceArgumentIndex = 0;
        while (sliceArgumentIndex < intrinsicArgumentCount && sliceArgumentIndex < 2) {
            var sliceRegisterCell = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                sliceArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
            if (load32(sliceRegisterCell) !== VALUE_TAG_INT32) {
                return 0;
            }
            var sliceRegister = load32(
                sliceRegisterCell + RecordLayout.VALUE_CELL_LOW);
            var sliceValueCell = registerAddress +
                sliceRegister * RecordLayout.VALUE_CELL_BYTES;
            var sliceDefault = 0;
            if (sliceArgumentIndex === 1) sliceDefault = sliceLength;
            var sliceValue = relativeIndexKernel(heapBase, state, sliceValueCell,
                sliceLength, sliceDefault, platformServices, stringSupport);
            if (sliceValue < 0) sliceValid = 0;
            if (sliceArgumentIndex === 0) sliceStart = sliceValue;
            else sliceEnd = sliceValue;
            sliceArgumentIndex = sliceArgumentIndex + 1;
        }
        if (sliceEnd < sliceStart) sliceEnd = sliceStart;
        if (sliceValid === 1) {
            if (reserveNativeAllocationKernel(
                    heapBase, state,
                    BUFFER_VIEW_RECORD_BYTES) === 0) sliceValid = 0;
        }
        var sliceView = engineHeapBump(heapBase, state);
        if (sliceView + BUFFER_VIEW_RECORD_BYTES >
            engineHeapLimit(heapBase, state)) sliceValid = 0;
        if (sliceValid === 0) {
            return 0;
        }
        setRecordType(heapBase, sliceView, RecordLayout.HEAP_TYPE_BUFFER_VIEW);
        setRecordSize(heapBase, sliceView, BUFFER_VIEW_RECORD_BYTES);
        setRecordMark(heapBase, sliceView, 0);
        setRecordFlags(heapBase, sliceView, 0);
        setBufferViewBacking(heapBase, sliceView,
            bufferViewBacking(heapBase, sliceReceiver));
        setBufferViewOffset(heapBase, sliceView,
            bufferViewOffset(heapBase, sliceReceiver) + sliceStart * sliceElementBytes);
        setBufferViewLength(heapBase, sliceView,
            sliceEnd - sliceStart);
        setBufferViewKind(heapBase, sliceView,
            bufferViewKind(heapBase, sliceReceiver));
        setBufferViewPrototype(heapBase, sliceView,
            bufferViewPrototype(heapBase, sliceReceiver));
        setBufferViewPropertyHead(heapBase, sliceView, 0);
        setEngineHeapBump(heapBase, state,
            sliceView + BUFFER_VIEW_RECORD_BYTES);
        setValueCellReference(intrinsicTarget, sliceView);
        return 1;
    }
    }
    if (intrinsicHandled === 0) {
    if (intrinsicId === NativeIntrinsics.BUFFER_TO_STRING) {
        var toStringReceiverIndex = callReceiverIndex;
        var toStringValid = 1;
        if (toStringReceiverIndex < 0) toStringValid = 0;
        var toStringReceiverCell = registerAddress +
            toStringReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (load32(toStringReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            toStringValid = 0;
        }
        var toStringView = load32(toStringReceiverCell + RecordLayout.VALUE_CELL_LOW);
        if (toStringValid === 1) {
            if (recordType(heapBase, toStringView) !==
                    RecordLayout.HEAP_TYPE_BUFFER_VIEW) toStringValid = 0;
        }
        if (toStringValid === 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_BUFFER_RECEIVER);
            return 0;
        }
        if (intrinsicArgumentCount > 1) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_BUFFER_ENCODING);
            return 0;
        }
        var toStringAscii = 0;
        if (intrinsicArgumentCount === 1) {
            var toStringEncodingDescriptor = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
            if (load32(toStringEncodingDescriptor) !== VALUE_TAG_INT32) {
                setEngineCallRejectReason(
                    heapBase, state,
                    CALL_REJECT_BUFFER_ARGUMENT_DESCRIPTOR);
                return 0;
            }
            var toStringEncodingRegister = load32(
                toStringEncodingDescriptor + RecordLayout.VALUE_CELL_LOW);
            var toStringEncodingCell = registerAddress +
                toStringEncodingRegister * RecordLayout.VALUE_CELL_BYTES;
            if (load32(toStringEncodingCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_BUFFER_ARGUMENT_VALUE);
                return 0;
            }
            var toStringEncoding = load32(
                toStringEncodingCell + RecordLayout.VALUE_CELL_LOW);
            if (toStringValid === 1) {
                if (recordType(heapBase, toStringEncoding) !==
                        RecordLayout.HEAP_TYPE_STRING) {
                    setEngineCallRejectReason(
                        heapBase, state,
                        CALL_REJECT_BUFFER_ARGUMENT_RECORD);
                    return 0;
                }
            }
            if (toStringValid === 1) {
                var encodingLength = stringLength(heapBase,
                                                  toStringEncoding);
                if (encodingLength === 5) {
                    var encodingMatches = 1;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 0) & 65535) !== 97) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 1) & 65535) !== 115) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 2) & 65535) !== 99) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 3) & 65535) !== 105) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 4) & 65535) !== 105) encodingMatches = 0;
                    if (encodingMatches === 1) {
                        toStringAscii = 1;
                    } else {
                        encodingMatches = 1;
                        if ((stringCharacterCodeUnit(heapBase,
                                toStringEncoding, 0) & 65535) !== 117) encodingMatches = 0;
                        if ((stringCharacterCodeUnit(heapBase,
                                toStringEncoding, 1) & 65535) !== 116) encodingMatches = 0;
                        if ((stringCharacterCodeUnit(heapBase,
                                toStringEncoding, 2) & 65535) !== 102) encodingMatches = 0;
                        if ((stringCharacterCodeUnit(heapBase,
                                toStringEncoding, 3) & 65535) !== 45) encodingMatches = 0;
                        if ((stringCharacterCodeUnit(heapBase,
                                toStringEncoding, 4) & 65535) !== 56) encodingMatches = 0;
                        if (encodingMatches === 0) toStringValid = 0;
                    }
                } else if (encodingLength === 6) {
                    encodingMatches = 1;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 0) & 65535) !== 98) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 1) & 65535) !== 105) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 2) & 65535) !== 110) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 3) & 65535) !== 97) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 4) & 65535) !== 114) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 5) & 65535) !== 121) encodingMatches = 0;
                    if (encodingMatches === 1) toStringAscii = 1;
                    else toStringValid = 0;
                } else if (encodingLength === 4) {
                    encodingMatches = 1;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 0) & 65535) !== 117) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 1) & 65535) !== 116) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 2) & 65535) !== 102) encodingMatches = 0;
                    if ((stringCharacterCodeUnit(heapBase,
                            toStringEncoding, 3) & 65535) !== 56) encodingMatches = 0;
                    if (encodingMatches === 0) toStringValid = 0;
                } else toStringValid = 0;
            }
        }
        if (toStringValid === 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_BUFFER_ENCODING_NAME);
            return 0;
        }
        var toStringBacking = bufferViewBacking(heapBase, toStringView);
        var toStringPointer = bufferBackingPointer(heapBase,
                                                   toStringBacking);
        var toStringByteLength = bufferViewLength(heapBase, toStringView);
        var toStringByteOffset = bufferViewOffset(heapBase, toStringView);
        if (toStringPointer === 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_BUFFER_DATA);
            return 0;
        }
        toStringPointer = toStringPointer + toStringByteOffset;
        var toStringUnitCount = 0;
        var toStringScan = 0;
        while (toStringScan < toStringByteLength) {
            var toStringLead = loadRaw8(toStringPointer + toStringScan);
            var toStringSingleByte = 0;
            if (toStringAscii === 1) toStringSingleByte = 1;
            else if (toStringLead < 128) toStringSingleByte = 1;
            if (toStringSingleByte === 1) {
                toStringScan = toStringScan + 1;
                toStringUnitCount = toStringUnitCount + 1;
            } else if ((toStringLead & 224) === 192) {
                if (toStringScan + 1 >= toStringByteLength) {
                    setEngineCallRejectReason(
                        heapBase, state, CALL_REJECT_BUFFER_DATA);
                    return 0;
                }
                else {
                    toStringScan = toStringScan + 2;
                    toStringUnitCount = toStringUnitCount + 1;
                }
            } else if ((toStringLead & 240) === 224) {
                if (toStringScan + 2 >= toStringByteLength) {
                    setEngineCallRejectReason(
                        heapBase, state, CALL_REJECT_BUFFER_DATA);
                    return 0;
                }
                else {
                    toStringScan = toStringScan + 3;
                    toStringUnitCount = toStringUnitCount + 1;
                }
            } else if ((toStringLead & 248) === 240) {
                if (toStringScan + 3 >= toStringByteLength) {
                    setEngineCallRejectReason(
                        heapBase, state, CALL_REJECT_BUFFER_DATA);
                    return 0;
                }
                else {
                    toStringScan = toStringScan + 4;
                    toStringUnitCount = toStringUnitCount + 2;
                }
            } else {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_BUFFER_DATA);
                return 0;
            }
        }
        var toStringRecordBytes =
            (STRING_CHARS + toStringUnitCount * 2 + 7) & -8;
        if (reserveNativeAllocationKernel(heapBase, state,
                toStringRecordBytes) === 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_HEAP_SPACE);
            return 0;
        }
        var toStringResult = engineHeapBump(heapBase, state);
        if (toStringResult + toStringRecordBytes >
                engineHeapLimit(heapBase, state)) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_HEAP_SPACE);
            return 0;
        }
        setRecordType(heapBase, toStringResult, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, toStringResult, toStringRecordBytes);
        setRecordMark(heapBase, toStringResult, 0);
        setRecordFlags(heapBase, toStringResult, 0);
        setStringLength(heapBase, toStringResult, toStringUnitCount);
        var toStringInput = 0;
        var toStringOutput = 0;
        while (toStringInput < toStringByteLength) {
            var toStringFirst = loadRaw8(toStringPointer + toStringInput);
            var toStringCode = toStringFirst;
            var toStringDecodeSequence = 0;
            if (toStringAscii === 0) {
                if (toStringFirst >= 128) toStringDecodeSequence = 1;
            }
            if (toStringDecodeSequence === 1) {
                if ((toStringFirst & 224) === 192) {
                    toStringCode = ((toStringFirst & 31) << 6) |
                        (loadRaw8(toStringPointer + toStringInput + 1) & 63);
                    toStringInput = toStringInput + 1;
                } else if ((toStringFirst & 240) === 224) {
                    toStringCode = ((toStringFirst & 15) << 12) |
                        ((loadRaw8(toStringPointer + toStringInput + 1) & 63) << 6) |
                        (loadRaw8(toStringPointer + toStringInput + 2) & 63);
                    toStringInput = toStringInput + 2;
                } else {
                    toStringCode = ((toStringFirst & 7) << 18) |
                        ((loadRaw8(toStringPointer + toStringInput + 1) & 63) << 12) |
                        ((loadRaw8(toStringPointer + toStringInput + 2) & 63) << 6) |
                        (loadRaw8(toStringPointer + toStringInput + 3) & 63);
                    toStringInput = toStringInput + 3;
                }
            }
            if (toStringCode >= 65536) {
                toStringCode = toStringCode - 65536;
                var toStringHighSurrogate = 55296 +
                                             (toStringCode >>> 10);
                setStringCharacterByte(heapBase, toStringResult,
                    toStringOutput * 2, toStringHighSurrogate & 255);
                setStringCharacterByte(heapBase, toStringResult,
                    toStringOutput * 2 + 1,
                    (toStringHighSurrogate >>> 8) & 255);
                toStringOutput = toStringOutput + 1;
                toStringCode = 56320 + (toStringCode & 1023);
            }
            setStringCharacterByte(heapBase, toStringResult,
                toStringOutput * 2, toStringCode & 255);
            setStringCharacterByte(heapBase, toStringResult,
                toStringOutput * 2 + 1, (toStringCode >>> 8) & 255);
            toStringOutput = toStringOutput + 1;
            toStringInput = toStringInput + 1;
        }
        initializeUnhashedStringKernel(heapBase, toStringResult);
        setEngineHeapBump(heapBase, state,
                          toStringResult + toStringRecordBytes);
        setValueCellReference(intrinsicTarget, toStringResult);
        return 1;
    }
    }
    if (intrinsicHandled === 0) {
    if (isBufferAccessIntrinsic === 1) {
        var bufferReceiverIndex = callReceiverIndex;
        var bufferReceiverValid = 1;
        if (bufferReceiverIndex < 0) bufferReceiverValid = 0;
        var bufferReceiverCell = registerAddress +
            bufferReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (load32(bufferReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            bufferReceiverValid = 0;
        }
        var bufferView = load32(
            bufferReceiverCell + RecordLayout.VALUE_CELL_LOW);
        if (bufferReceiverValid === 1) {
            if (recordType(heapBase, bufferView) !==
                RecordLayout.HEAP_TYPE_BUFFER_VIEW) bufferReceiverValid = 0;
        }
        var bufferOffsetRegisterCell = heapBase +
            intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
        var bufferWriteAccess = 0;
        if (intrinsicId === NativeIntrinsics.BUFFER_WRITE_U32_LE) {
            bufferWriteAccess = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_WRITE_U8) {
            bufferWriteAccess = 1;
        } else if ((intrinsicId === NativeIntrinsics.BUFFER_WRITE_U16_LE) |
                   (intrinsicId === NativeIntrinsics.BUFFER_WRITE_I16_LE)) {
            bufferWriteAccess = 1;
        }
        if (bufferWriteAccess === 1) {
            bufferOffsetRegisterCell = bufferOffsetRegisterCell +
                                       RecordLayout.VALUE_CELL_BYTES;
        }
        if (load32(bufferOffsetRegisterCell) !== VALUE_TAG_INT32) {
            bufferReceiverValid = 0;
        }
        var bufferOffsetRegister = load32(
            bufferOffsetRegisterCell + RecordLayout.VALUE_CELL_LOW);
        var bufferOffsetCell = registerAddress +
            bufferOffsetRegister * RecordLayout.VALUE_CELL_BYTES;
        var bufferOffsetTag = load32(bufferOffsetCell);
        if (bufferOffsetTag !== VALUE_TAG_INT32) {
            if (bufferOffsetTag !== VALUE_TAG_DOUBLE) {
                bufferReceiverValid = 0;
            }
        }
        var bufferOffset = toInt32F64(loadNumberF64(
            bufferOffsetCell + RecordLayout.VALUE_CELL_LOW, bufferOffsetTag));
        var bufferLength = bufferViewLength(heapBase, bufferView);
        var bufferAccessBytes = WORD_BYTES;
        if (intrinsicId === NativeIntrinsics.BUFFER_READ_U8) {
            bufferAccessBytes = 1;
        } else if (intrinsicId === NativeIntrinsics.BUFFER_WRITE_U8) {
            bufferAccessBytes = 1;
        } else if (intrinsicId >= NativeIntrinsics.BUFFER_READ_U16_LE) {
            bufferAccessBytes = 2;
        }
        if (bufferOffset < 0) bufferReceiverValid = 0;
        else if (bufferOffset + bufferAccessBytes > bufferLength) {
            bufferReceiverValid = 0;
        }
        var bufferBacking = bufferViewBacking(heapBase, bufferView);
        var bufferPointer = bufferBackingPointer(
            heapBase, bufferBacking);
        if (bufferPointer === 0) bufferReceiverValid = 0;
        if (bufferReceiverValid === 0) {
            return 0;
        }
        var bufferAddress = bufferPointer + bufferViewOffset(
            heapBase, bufferView) + bufferOffset;
        if (intrinsicId === NativeIntrinsics.BUFFER_READ_U32_LE) {
            var bufferReadValue = loadRaw32(bufferAddress);
            if (bufferReadValue < 0) {
                var bufferReadMantissa = bufferReadValue &
                                         IEEE754_ABSOLUTE_MASK;
                setValueCellDoubleBits(intrinsicTarget, bufferReadMantissa <<
                    UINT32_MANTISSA_LOW_SHIFT,
                    POSITIVE_2147483648_HIGH |
                    (bufferReadMantissa >>>
                     UINT32_MANTISSA_HIGH_SHIFT));
            } else {
                setValueCellInt32(intrinsicTarget, bufferReadValue);
            }
        } else if ((intrinsicId === NativeIntrinsics.BUFFER_READ_U16_LE) |
                   (intrinsicId === NativeIntrinsics.BUFFER_READ_I16_LE)) {
            var shortValue = loadRaw8(bufferAddress) |
                (loadRaw8(bufferAddress + 1) << 8);
            if (intrinsicId === NativeIntrinsics.BUFFER_READ_I16_LE) {
                shortValue = (shortValue << 16) >> 16;
            }
            setValueCellInt32(intrinsicTarget, shortValue);
        } else if (intrinsicId ===
                   NativeIntrinsics.BUFFER_READ_U16_BE) {
            setValueCellInt32(intrinsicTarget, (loadRaw8(bufferAddress) << 8) |
                loadRaw8(bufferAddress + 1));
        } else if (intrinsicId === NativeIntrinsics.BUFFER_READ_U8) {
            setValueCellInt32(intrinsicTarget, loadRaw8(bufferAddress));
        } else {
            var bufferValueRegisterCell = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
            if (load32(bufferValueRegisterCell) !== VALUE_TAG_INT32) {
                return 0;
            }
            var bufferValueRegister = load32(
                bufferValueRegisterCell + RecordLayout.VALUE_CELL_LOW);
            var bufferValueCell = registerAddress +
                bufferValueRegister * RecordLayout.VALUE_CELL_BYTES;
            var bufferValueTag = load32(bufferValueCell);
            if (bufferValueTag !== VALUE_TAG_INT32) {
                if (bufferValueTag !== VALUE_TAG_DOUBLE) {
                    return 0;
                }
            }
            var bufferWriteValue = toInt32F64(loadNumberF64(
                bufferValueCell + RecordLayout.VALUE_CELL_LOW, bufferValueTag));
            if (intrinsicId ===
                NativeIntrinsics.BUFFER_WRITE_U32_LE) {
                storeRaw32(bufferAddress, bufferWriteValue);
            } else if (intrinsicId === NativeIntrinsics.BUFFER_WRITE_U8) {
                storeRaw8(bufferAddress, bufferWriteValue);
            } else {
                storeRaw8(bufferAddress, bufferWriteValue);
                storeRaw8(bufferAddress + 1,
                          bufferWriteValue >> 8);
            }
            setValueCellInt32(intrinsicTarget, bufferOffset + bufferAccessBytes);
        }
        return 1;
    }
    }
    if (isRawMemoryIntrinsic === 1) {
    var intrinsicPointerRegisterCell = heapBase +
        intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
    if (load32(intrinsicPointerRegisterCell) !== VALUE_TAG_INT32) {
        return 0;
    }
    var intrinsicPointerRegister = load32(
        intrinsicPointerRegisterCell + RecordLayout.VALUE_CELL_LOW);
    var intrinsicPointerCell = registerAddress +
        intrinsicPointerRegister * RecordLayout.VALUE_CELL_BYTES;
    var intrinsicPointerTag = load32(intrinsicPointerCell);
    if (intrinsicPointerTag !== VALUE_TAG_INT32) {
        if (intrinsicPointerTag !== VALUE_TAG_DOUBLE) {
            return 0;
        }
    }
    var intrinsicPointer = toInt32F64(loadNumberF64(
        intrinsicPointerCell + RecordLayout.VALUE_CELL_LOW,
        intrinsicPointerTag));
    if (intrinsicId === NativeIntrinsics.PEEK8) {
        setValueCellInt32(intrinsicTarget, loadRaw8(intrinsicPointer));
    } else if (intrinsicId === NativeIntrinsics.PEEK32) {
        setValueCellInt32(intrinsicTarget, loadRaw32(intrinsicPointer));
    } else {
        var intrinsicValueRegisterCell =
            intrinsicPointerRegisterCell + RecordLayout.VALUE_CELL_BYTES;
        if (load32(intrinsicValueRegisterCell) !== VALUE_TAG_INT32) {
            return 0;
        }
        var intrinsicValueRegister = load32(
            intrinsicValueRegisterCell + RecordLayout.VALUE_CELL_LOW);
        var intrinsicValueCell = registerAddress +
            intrinsicValueRegister * RecordLayout.VALUE_CELL_BYTES;
        var intrinsicValueTag = load32(intrinsicValueCell);
        if (intrinsicValueTag !== VALUE_TAG_INT32) {
            if (intrinsicValueTag !== VALUE_TAG_DOUBLE) {
                return 0;
            }
        }
        var intrinsicValue = toNativeI32F64(loadNumberF64(
            intrinsicValueCell + RecordLayout.VALUE_CELL_LOW,
            intrinsicValueTag));
        if (intrinsicId === NativeIntrinsics.POKE8) {
            storeRaw8(intrinsicPointer, intrinsicValue);
        } else storeRaw32(intrinsicPointer, intrinsicValue);
        setValueCellUndefined(intrinsicTarget);
    }
    intrinsicHandled = 1;
    }
        return intrinsicHandled;
    }

    function bufferCopyKernel(heapBase, intrinsicTarget, copyReceiverCell,
                              registerAddress, intrinsicArgumentsVector,
                              intrinsicArgumentCount) {
        var copyValid = 1;
        if (copyReceiverCell === 0) copyValid = 0;
        if (copyValid === 1) {
            if (valueCellTag(0, copyReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
                copyValid = 0;
            }
        }
        var copyReceiver = 0;
        if (copyValid === 1) {
            copyReceiver = valueCellReference(0, copyReceiverCell);
            if (recordType(heapBase, copyReceiver) !==
                RecordLayout.HEAP_TYPE_BUFFER_VIEW) copyValid = 0;
        }
        var copyTargetRegisterCell = heapBase +
            intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
        if (load32(copyTargetRegisterCell) !== VALUE_TAG_INT32) {
            copyValid = 0;
        }
        var copyTargetRegister = load32(
            copyTargetRegisterCell + RecordLayout.VALUE_CELL_LOW);
        var copyTargetCell = registerAddress +
            copyTargetRegister * RecordLayout.VALUE_CELL_BYTES;
        if (load32(copyTargetCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            copyValid = 0;
        }
        var copyTarget = load32(copyTargetCell + RecordLayout.VALUE_CELL_LOW);
        if (copyValid === 1) {
            if (recordType(heapBase, copyTarget) !==
                RecordLayout.HEAP_TYPE_BUFFER_VIEW) copyValid = 0;
        }
        var copyReceiverLength = 0;
        var copyTargetLength = 0;
        if (copyValid === 1) {
            copyReceiverLength = bufferViewLength(
                heapBase, copyReceiver);
            copyTargetLength = bufferViewLength(
                heapBase, copyTarget);
        }
        var copyTargetStart = 0;
        var copySourceStart = 0;
        var copySourceEnd = copyReceiverLength;
        var copyArgumentIndex = 1;
        while (copyArgumentIndex < intrinsicArgumentCount) {
            if (copyArgumentIndex < 4) {
                var copyValueRegisterCell = heapBase +
                    intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                    copyArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
                if (load32(copyValueRegisterCell) !==
                    VALUE_TAG_INT32) copyValid = 0;
                var copyValueRegister = load32(
                    copyValueRegisterCell + RecordLayout.VALUE_CELL_LOW);
                var copyValueCell = registerAddress +
                    copyValueRegister * RecordLayout.VALUE_CELL_BYTES;
                var copyValueTag = load32(copyValueCell);
                if (copyValueTag !== VALUE_TAG_INT32) {
                    if (copyValueTag !== VALUE_TAG_DOUBLE) {
                        copyValid = 0;
                    }
                }
                var copyValue = 0;
                if (copyValid === 1) {
                    copyValue = toInt32F64(loadNumberF64(
                        copyValueCell + RecordLayout.VALUE_CELL_LOW,
                        copyValueTag));
                }
                if (copyArgumentIndex === 1) {
                    copyTargetStart = copyValue;
                } else if (copyArgumentIndex === 2) {
                    copySourceStart = copyValue;
                } else copySourceEnd = copyValue;
            }
            copyArgumentIndex = copyArgumentIndex + 1;
        }
        if (copyTargetStart < 0) copyValid = 0;
        if (copySourceStart < 0) copyValid = 0;
        if (copySourceEnd < copySourceStart) copyValid = 0;
        if (copySourceEnd > copyReceiverLength) copyValid = 0;
        if (copyTargetStart > copyTargetLength) copyValid = 0;
        var copyCount = copySourceEnd - copySourceStart;
        if (copyCount > copyTargetLength - copyTargetStart) {
            copyCount = copyTargetLength - copyTargetStart;
        }
        var copyReceiverBacking = 0;
        var copyTargetBacking = 0;
        var copyReceiverPointer = 0;
        var copyTargetPointer = 0;
        if (copyValid === 1) {
            copyReceiverBacking = bufferViewBacking(
                heapBase, copyReceiver);
            copyTargetBacking = bufferViewBacking(
                heapBase, copyTarget);
            copyReceiverPointer = bufferBackingPointer(
                heapBase, copyReceiverBacking);
            copyTargetPointer = bufferBackingPointer(
                heapBase, copyTargetBacking);
            if (copyReceiverPointer === 0) copyValid = 0;
            if (copyTargetPointer === 0) copyValid = 0;
        }
        if (copyValid === 0) {
            return 0;
        }
        var copySourceAddress = copyReceiverPointer +
            bufferViewOffset(heapBase, copyReceiver) +
            copySourceStart;
        var copyTargetAddress = copyTargetPointer +
            bufferViewOffset(heapBase, copyTarget) + copyTargetStart;
        var copyBackwards = 0;
        if (copyTargetAddress > copySourceAddress) {
            if (copyTargetAddress < copySourceAddress + copyCount) {
                copyBackwards = 1;
            }
        }
        var copyIndex = 0;
        if (copyBackwards === 1) copyIndex = copyCount - 1;
        while (copyIndex >= 0) {
            if (copyIndex >= copyCount) copyIndex = -1;
            else {
                storeRaw8(copyTargetAddress + copyIndex,
                    loadRaw8(copySourceAddress + copyIndex));
                if (copyBackwards === 1) copyIndex = copyIndex - 1;
                else copyIndex = copyIndex + 1;
            }
        }
        setValueCellInt32(intrinsicTarget, copyCount);
        return 1;
    }

    /* Values outside the small-integer rounding path must stay binary64.
     * ToInt32 is a modulo conversion, not a valid overflow test. */
    function roundLargeNumberKernel(heapBase, state, target, source,
                                    intrinsicId) {
        var absoluteHigh = valueCellDoubleHigh(0, source) & IEEE754_ABSOLUTE_MASK;
        if (absoluteHigh < IEEE754_TWO_TO_30_HIGH) return 0;
        if (absoluteHigh >= IEEE754_TWO_TO_52_HIGH) {
            copyValueCell(target, source);
        } else if (intrinsicId === NativeIntrinsics.MATH_FLOOR) {
            storeF64(target + RecordLayout.VALUE_CELL_LOW,
                floorF64(loadF64(source + RecordLayout.VALUE_CELL_LOW)));
        } else if (intrinsicId === NativeIntrinsics.MATH_CEIL) {
            storeF64(target + RecordLayout.VALUE_CELL_LOW,
                ceilF64(loadF64(source + RecordLayout.VALUE_CELL_LOW)));
        } else {
            setEngineScratchLeft(heapBase, state, 1);
            setEngineScratchRight(heapBase, state, 2);
            if (greaterEqualF64(subtractF64(loadF64(source + RecordLayout.VALUE_CELL_LOW),
                    floorF64(loadF64(source + RecordLayout.VALUE_CELL_LOW))),
                    divideF64(loadI32F64(engineScratchLeftAddress(heapBase, state)),
                        loadI32F64(engineScratchRightAddress(heapBase, state)))) === 1) {
                storeF64(target + RecordLayout.VALUE_CELL_LOW, addF64(
                    floorF64(loadF64(source + RecordLayout.VALUE_CELL_LOW)),
                    loadI32F64(engineScratchLeftAddress(heapBase, state))));
            } else {
                storeF64(target + RecordLayout.VALUE_CELL_LOW,
                    floorF64(loadF64(source + RecordLayout.VALUE_CELL_LOW)));
            }
        }
        store32(target, VALUE_TAG_DOUBLE);
        return 1;
    }

    /* The x87 logarithm/exponential primitive is suitable for positive,
     * finite bases and finite exponents. ES signed-zero, negative-base and
     * nonfinite rules belong to the guest power algorithm. */
    function mathPowerNumericInputsKernel(base, exponent) {
        if (valueCellTag(0, base) === VALUE_TAG_INT32) {
            if (valueCellInt32(0, base) < 0) return 0;
        } else {
            var high = valueCellDoubleHigh(0, base);
            if (high < 0 || (high & IEEE754_ABSOLUTE_MASK) >= IEEE754_EXPONENT_MASK) return 0;
        }
        if (valueCellTag(0, exponent) === VALUE_TAG_DOUBLE &&
            (valueCellDoubleHigh(0, exponent) & IEEE754_ABSOLUTE_MASK) >= IEEE754_EXPONENT_MASK) return 0;
        return 1;
    }

    function mathIntrinsicKernel(heapBase, state, intrinsicTarget,
                                 registerAddress, intrinsicArgumentsVector,
                                 intrinsicArgumentCount, intrinsicId) {
        var mathArgumentsValid = 1;
        var mathArgumentIndex = 0;
        var minimumCell = 0;
        var unaryMathCell = 0;
        var powerExponentCell = 0;
        var selectExtreme = 0;
        if (intrinsicId === NativeIntrinsics.MATH_MIN) selectExtreme = 1;
        else if (intrinsicId === NativeIntrinsics.MATH_MAX) {
            selectExtreme = 1;
        }
        while (mathArgumentIndex < intrinsicArgumentCount) {
            var mathRegisterCell = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS +
                mathArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
            if (load32(mathRegisterCell) !== VALUE_TAG_INT32) {
                mathArgumentsValid = 0;
            }
            var mathRegister = load32(
                mathRegisterCell + RecordLayout.VALUE_CELL_LOW);
            var mathValueCell = registerAddress +
                mathRegister * RecordLayout.VALUE_CELL_BYTES;
            var mathValueTag = load32(mathValueCell);
            if (mathArgumentIndex === 0) unaryMathCell = mathValueCell;
            else if (mathArgumentIndex === 1) {
                powerExponentCell = mathValueCell;
            }
            if (mathValueTag !== VALUE_TAG_INT32) {
                if (mathValueTag !== VALUE_TAG_DOUBLE) {
                    mathArgumentsValid = 0;
                }
            }
            if (selectExtreme === 1) {
                if (mathArgumentIndex === 0) {
                    minimumCell = mathValueCell;
                } else {
                    var minimumTag = load32(minimumCell);
                    if (equalF64(loadNumberF64(
                            mathValueCell + RecordLayout.VALUE_CELL_LOW,
                            mathValueTag), loadNumberF64(
                            mathValueCell + RecordLayout.VALUE_CELL_LOW,
                            mathValueTag)) === 0) {
                        minimumCell = mathValueCell;
                    } else if (equalF64(loadNumberF64(
                            mathValueCell + RecordLayout.VALUE_CELL_LOW,
                            mathValueTag), loadNumberF64(
                            minimumCell + RecordLayout.VALUE_CELL_LOW,
                            minimumTag)) === 1) {
                        /* x87 comparisons intentionally regard both signed
                         * zeros as equal. ES5 Math.min/Math.max distinguishes
                         * them: min prefers -0 and max prefers +0. Select the
                         * required existing value cell without manufacturing
                         * or canonicalizing either representation. */
                        var currentNegativeZero = 0;
                        var minimumNegativeZero = 0;
                        if (mathValueTag === VALUE_TAG_DOUBLE) {
                            if (load32(mathValueCell + RecordLayout.VALUE_CELL_LOW) === 0) {
                                if ((load32(mathValueCell + RecordLayout.VALUE_CELL_HIGH) &
                                    IEEE754_ABSOLUTE_MASK) === 0) {
                                    if (load32(mathValueCell +
                                        RecordLayout.VALUE_CELL_HIGH) < 0) {
                                        currentNegativeZero = 1;
                                    }
                                }
                            }
                        }
                        if (minimumTag === VALUE_TAG_DOUBLE) {
                            if (load32(minimumCell + RecordLayout.VALUE_CELL_LOW) === 0) {
                                if ((load32(minimumCell + RecordLayout.VALUE_CELL_HIGH) &
                                    IEEE754_ABSOLUTE_MASK) === 0) {
                                    if (load32(minimumCell +
                                        RecordLayout.VALUE_CELL_HIGH) < 0) {
                                        minimumNegativeZero = 1;
                                    }
                                }
                            }
                        }
                        if (intrinsicId === NativeIntrinsics.MATH_MIN) {
                            if (currentNegativeZero === 1) {
                                if (minimumNegativeZero === 0) {
                                    minimumCell = mathValueCell;
                                }
                            }
                        } else if (currentNegativeZero === 0) {
                            if (minimumNegativeZero === 1) {
                                minimumCell = mathValueCell;
                            }
                        }
                    } else if (intrinsicId === NativeIntrinsics.MATH_MIN) {
                        if (lessF64(loadNumberF64(
                                mathValueCell + RecordLayout.VALUE_CELL_LOW,
                                mathValueTag), loadNumberF64(
                                minimumCell + RecordLayout.VALUE_CELL_LOW,
                                minimumTag)) === 1) {
                            minimumCell = mathValueCell;
                        }
                    } else {
                        if (greaterF64(loadNumberF64(
                                mathValueCell + RecordLayout.VALUE_CELL_LOW,
                                mathValueTag), loadNumberF64(
                                minimumCell + RecordLayout.VALUE_CELL_LOW,
                                minimumTag)) === 1) {
                            minimumCell = mathValueCell;
                        }
                    }
                }
            }
            mathArgumentIndex = mathArgumentIndex + 1;
        }
        if (mathArgumentsValid === 0) {
            return 0;
        }
        if (intrinsicId === NativeIntrinsics.MATH_POW &&
            mathPowerNumericInputsKernel(unaryMathCell, powerExponentCell) === 0) return 0;
        if (intrinsicId === NativeIntrinsics.MATH_ATAN) {
            var atanTag = load32(unaryMathCell);
            /* loadI32F64 consumes an address, not an immediate. Materialize
             * the atan2 denominator in a named scratch cell before loading
             * it into the binary64 stack. */
            setEngineScratchLeft(heapBase, state, 1);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                atan2F64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, atanTag),
                    loadI32F64(engineScratchLeftAddress(heapBase, state))));
        } else if (intrinsicId === NativeIntrinsics.MATH_ATAN2) {
            if (intrinsicArgumentCount !== 2) {
                mathArgumentsValid = 0;
            }
            if (mathArgumentsValid === 0) {
                return 0;
            }
            var atan2YTag = load32(unaryMathCell);
            var atan2XTag = load32(powerExponentCell);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                atan2F64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, atan2YTag),
                    loadNumberF64(powerExponentCell +
                        RecordLayout.VALUE_CELL_LOW, atan2XTag)));
        } else if (intrinsicId === NativeIntrinsics.MATH_POW) {
            if (intrinsicArgumentCount !== 2) {
                mathArgumentsValid = 0;
            }
            var powerBaseTag = load32(unaryMathCell);
            var powerExponentTag = load32(powerExponentCell);
            setEngineScratchLeft(heapBase, state, 0);
            setEngineScratchRight(heapBase, state, 1);
            if (lessF64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, powerBaseTag),
                    loadI32F64(engineScratchLeftAddress(
                        heapBase, state))) === 1) {
                mathArgumentsValid = 0;
            }
            if (equalF64(loadNumberF64(
                    powerExponentCell + RecordLayout.VALUE_CELL_LOW,
                    powerExponentTag), loadNumberF64(
                    powerExponentCell + RecordLayout.VALUE_CELL_LOW,
                    powerExponentTag)) === 0) {
                mathArgumentsValid = 0;
            }
            if (mathArgumentsValid === 0) {
                return 0;
            }
            var powerExponentIsZero = equalF64(loadNumberF64(
                    powerExponentCell + RecordLayout.VALUE_CELL_LOW,
                    powerExponentTag), loadI32F64(
                    engineScratchLeftAddress(heapBase, state)));
            if (powerExponentIsZero === 1) {
                setValueCellInt32(intrinsicTarget, 1);
            } else {
                if (equalF64(loadNumberF64(
                        unaryMathCell + RecordLayout.VALUE_CELL_LOW, powerBaseTag),
                        loadNumberF64(unaryMathCell + RecordLayout.VALUE_CELL_LOW,
                                      powerBaseTag)) === 0) {
                    return 0;
                }
                var powerBaseIsZero = equalF64(loadNumberF64(
                        unaryMathCell + RecordLayout.VALUE_CELL_LOW, powerBaseTag),
                        loadI32F64(engineScratchLeftAddress(
                            heapBase, state)));
                store32(intrinsicTarget, VALUE_TAG_DOUBLE);
                if (powerBaseIsZero === 1) {
                    var powerNegativeResult = 0;
                    if (powerBaseTag === VALUE_TAG_DOUBLE) {
                        if (load32(unaryMathCell + RecordLayout.VALUE_CELL_LOW) === 0) {
                            if ((load32(unaryMathCell + RecordLayout.VALUE_CELL_HIGH) &
                                 IEEE754_ABSOLUTE_MASK) === 0) {
                                if (load32(unaryMathCell +
                                           RecordLayout.VALUE_CELL_HIGH) < 0) {
                                    var powerIntegerExponent =
                                        toNativeI32F64(loadNumberF64(
                                            powerExponentCell +
                                                RecordLayout.VALUE_CELL_LOW,
                                            powerExponentTag));
                                    setEngineScratchLeft(heapBase, state,
                                                         powerIntegerExponent);
                                    if (equalF64(loadNumberF64(
                                            powerExponentCell +
                                                RecordLayout.VALUE_CELL_LOW,
                                            powerExponentTag),
                                            loadI32F64(
                                                engineScratchLeftAddress(
                                                    heapBase, state))) === 1) {
                                        if ((powerIntegerExponent & 1) !== 0) {
                                            powerNegativeResult = 1;
                                        }
                                    }
                                    setEngineScratchLeft(heapBase, state, 0);
                                }
                            }
                        }
                    }
                    if (greaterF64(loadNumberF64(
                            powerExponentCell + RecordLayout.VALUE_CELL_LOW,
                            powerExponentTag), loadI32F64(
                            engineScratchLeftAddress(
                                heapBase, state))) === 1) {
                        storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                            loadI32F64(engineScratchLeftAddress(
                                heapBase, state)));
                    } else {
                        storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                            divideF64(loadI32F64(
                                engineScratchRightAddress(heapBase, state)),
                                loadI32F64(engineScratchLeftAddress(
                                    heapBase, state))));
                    }
                    if (powerNegativeResult === 1) {
                        store32(intrinsicTarget + RecordLayout.VALUE_CELL_HIGH,
                            load32(intrinsicTarget + RecordLayout.VALUE_CELL_HIGH) ^
                            IEEE754_SIGN_BIT);
                    }
                } else {
                    storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                        powF64(loadNumberF64(
                            unaryMathCell + RecordLayout.VALUE_CELL_LOW, powerBaseTag),
                            loadNumberF64(
                                powerExponentCell + RecordLayout.VALUE_CELL_LOW,
                                powerExponentTag)));
                }
            }
        } else if (intrinsicId === NativeIntrinsics.MATH_LOG) {
            var logTag = load32(unaryMathCell);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                logF64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, logTag)));
        } else if (intrinsicId >= NativeIntrinsics.MATH_SIN) {
            var trigTag = load32(unaryMathCell);
            var trigSupported = 1;
            if (trigTag === VALUE_TAG_DOUBLE) {
                if ((load32(unaryMathCell + RecordLayout.VALUE_CELL_HIGH) &
                     IEEE754_ABSOLUTE_MASK) >= 1138753536) {
                    trigSupported = 0;
                }
            }
            if (trigSupported === 0) {
                return 0;
            }
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            if (intrinsicId === NativeIntrinsics.MATH_TAN) {
                storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                    divideF64(sinF64(loadNumberF64(
                        unaryMathCell + RecordLayout.VALUE_CELL_LOW, trigTag)),
                        cosF64(loadNumberF64(unaryMathCell + RecordLayout.VALUE_CELL_LOW, trigTag))));
            } else if (intrinsicId === NativeIntrinsics.MATH_SIN) {
                storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                    sinF64(loadNumberF64(
                        unaryMathCell + RecordLayout.VALUE_CELL_LOW, trigTag)));
            } else {
                storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                    cosF64(loadNumberF64(
                        unaryMathCell + RecordLayout.VALUE_CELL_LOW, trigTag)));
            }
        } else if (intrinsicId === NativeIntrinsics.MATH_SQRT) {
            var sqrtRegisterCell = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
            var sqrtRegister = load32(
                sqrtRegisterCell + RecordLayout.VALUE_CELL_LOW);
            var sqrtValueCell = registerAddress +
                sqrtRegister * RecordLayout.VALUE_CELL_BYTES;
            var sqrtValueTag = load32(sqrtValueCell);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                sqrtF64(loadNumberF64(
                    sqrtValueCell + RecordLayout.VALUE_CELL_LOW, sqrtValueTag)));
        } else if (intrinsicId === NativeIntrinsics.MATH_ABS) {
            var absRegisterCell = heapBase +
                intrinsicArgumentsVector + RecordLayout.VECTOR_CELLS;
            var absRegister = load32(
                absRegisterCell + RecordLayout.VALUE_CELL_LOW);
            var absValueCell = registerAddress +
                absRegister * RecordLayout.VALUE_CELL_BYTES;
            var absValueTag = load32(absValueCell);
            store32(intrinsicTarget, VALUE_TAG_DOUBLE);
            storeF64(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                absF64(loadNumberF64(
                    absValueCell + RecordLayout.VALUE_CELL_LOW, absValueTag)));
        } else if (intrinsicId === NativeIntrinsics.MATH_ROUND) {
            /* Doubling makes the half-way boundary integral, so
             * common-range Math.round needs no host callback or
             * embedded floating-point constant. Arithmetic right
             * shift supplies floor division for a negative,
             * non-tie odd value. Exact negative odd values are the
             * ES tie case and round toward positive infinity. */
            var roundTag = load32(unaryMathCell);
            if (roundTag === VALUE_TAG_INT32) {
                copyValueCell(intrinsicTarget, unaryMathCell);
                return 1;
            }
            if (roundTag === VALUE_TAG_DOUBLE) {
                if (roundLargeNumberKernel(heapBase, state, intrinsicTarget,
                        unaryMathCell, intrinsicId) === 1) return 1;
            }
            var roundTwiceInteger = toInt32F64(addF64(
                loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag),
                loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag)));
            setEngineScratchLeft(heapBase, state, roundTwiceInteger);
            var roundTwiceExact = equalF64(addF64(
                loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag),
                loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag)),
                loadI32F64(engineScratchLeftAddress(heapBase, state)));
            var roundSafe = 1;
            if (roundTwiceInteger === MINIMUM_INT32) {
                if (roundTwiceExact === 0) roundSafe = 0;
            }
            if (equalF64(loadNumberF64(
                unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag),
                loadNumberF64(
                unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag)) === 0) {
                roundSafe = 0;
            }
            if (roundSafe === 0) {
                return 0;
            }
            var roundResult = roundTwiceInteger >> 1;
            if (roundTwiceInteger >= 0) {
                roundResult = roundResult +
                              (roundTwiceInteger & 1);
            } else if ((roundTwiceInteger & 1) !== 0) {
                if (roundTwiceExact === 1) {
                    roundResult = roundResult + 1;
                }
            }
            var roundNegativeZero = 0;
            if (roundResult === 0) {
                setEngineScratchRight(heapBase, state, 0);
                if (lessF64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundTag),
                    loadI32F64(engineScratchRightAddress(
                        heapBase, state))) === 1) {
                    roundNegativeZero = 1;
                } else if (roundTag === VALUE_TAG_DOUBLE) {
                    if (load32(unaryMathCell + RecordLayout.VALUE_CELL_LOW) === 0) {
                        if ((load32(unaryMathCell + RecordLayout.VALUE_CELL_HIGH) &
                             IEEE754_ABSOLUTE_MASK) === 0) {
                            if (load32(unaryMathCell +
                                       RecordLayout.VALUE_CELL_HIGH) < 0) {
                                roundNegativeZero = 1;
                            }
                        }
                    }
                }
            }
            if (roundNegativeZero === 1) {
                setValueCellDoubleBits(intrinsicTarget, 0,
                    MINIMUM_INT32);
            } else {
                setValueCellInt32(intrinsicTarget, roundResult);
            }
        } else if (intrinsicId >= NativeIntrinsics.MATH_FLOOR) {
            var roundingTag = load32(unaryMathCell);
            if (roundingTag === VALUE_TAG_DOUBLE) {
                if ((valueCellDoubleHigh(0, unaryMathCell) & IEEE754_ABSOLUTE_MASK) === 0 &&
                    valueCellDoubleLow(0, unaryMathCell) === 0) {
                    copyValueCell(intrinsicTarget, unaryMathCell);
                    return 1;
                }
                if (roundLargeNumberKernel(heapBase, state, intrinsicTarget,
                        unaryMathCell, intrinsicId) === 1) return 1;
            }
            var roundingValue = toInt32F64(loadNumberF64(
                unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundingTag));
            setEngineScratchLeft(heapBase, state, roundingValue);
            setEngineScratchRight(heapBase, state, 0);
            var roundingExact = equalF64(loadNumberF64(
                unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundingTag),
                loadI32F64(engineScratchLeftAddress(heapBase, state)));
            var roundingSafe = 1;
            if (roundingTag === VALUE_TAG_DOUBLE) {
                if (load32(unaryMathCell + RecordLayout.VALUE_CELL_LOW) === 0) {
                    if ((load32(unaryMathCell + RecordLayout.VALUE_CELL_HIGH) &
                         IEEE754_ABSOLUTE_MASK) === 0) {
                        if (load32(unaryMathCell +
                                   RecordLayout.VALUE_CELL_HIGH) < 0) {
                            roundingSafe = 0;
                        }
                    }
                }
            }
            if (roundingExact === 0) {
                if (roundingValue === MINIMUM_INT32) {
                    roundingSafe = 0;
                } else if (equalF64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundingTag),
                    loadNumberF64(unaryMathCell + RecordLayout.VALUE_CELL_LOW,
                                  roundingTag)) === 0) {
                    roundingSafe = 0;
                } else if (greaterF64(loadNumberF64(
                    unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundingTag),
                    loadI32F64(engineScratchRightAddress(
                        heapBase, state))) === 1) {
                    if (roundingValue < 0) roundingSafe = 0;
                    else if (intrinsicId === NativeIntrinsics.MATH_CEIL) {
                        if (roundingValue === 2147483647) {
                            roundingSafe = 0;
                        } else roundingValue = roundingValue + 1;
                    }
                } else {
                    if (roundingValue > 0) roundingSafe = 0;
                    else if (intrinsicId === NativeIntrinsics.MATH_FLOOR) {
                        roundingValue = roundingValue - 1;
                    }
                }
            }
            if (roundingSafe === 0) {
                return 0;
            }
            if (intrinsicId === NativeIntrinsics.MATH_CEIL && roundingValue === 0 &&
                lessF64(loadNumberF64(unaryMathCell + RecordLayout.VALUE_CELL_LOW, roundingTag),
                    loadI32F64(engineScratchRightAddress(heapBase, state))) === 1) {
                setValueCellDoubleBits(intrinsicTarget, 0, IEEE754_SIGN_BIT);
                return 1;
            }
            setValueCellInt32(intrinsicTarget, roundingValue);
        } else if (selectExtreme === 1 && minimumCell !== 0) {
            store32(intrinsicTarget, load32(minimumCell));
            store32(intrinsicTarget + RecordLayout.VALUE_CELL_LOW,
                    load32(minimumCell + RecordLayout.VALUE_CELL_LOW));
            store32(intrinsicTarget + RecordLayout.VALUE_CELL_HIGH,
                    load32(minimumCell + RecordLayout.VALUE_CELL_HIGH));
        } else return 0;
        return 1;
    }

    function numberCellToStringKernel(
            heapBase, state, intrinsicTarget, numberCell, numberTag,
            platformServices) {
        if (numberTag === VALUE_TAG_INT32) {
            return integerRadixStringKernel(heapBase, state, intrinsicTarget,
                valueCellInt32(0, numberCell), DECIMAL_RADIX);
        }
        var stringBytes = (STRING_CHARS + NUMBER_FORMAT_SCRATCH_BYTES +
            RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & -RecordLayout.HEAP_RECORD_ALIGNMENT;
        if (reserveNativeAllocationKernel(
                heapBase, state, stringBytes) === 0) return 2;
        var resultString = engineHeapBump(heapBase, state);
        if (resultString + stringBytes > engineHeapLimit(heapBase, state)) {
            return 2;
        }
        var nativeBuffer = heapBase + resultString + STRING_CHARS;
        var resultLength = shortestDoubleAsciiKernel(
            heapBase, platformServices, numberCell, nativeBuffer);
        if (resultLength < 0) return 0;
        if (resultLength >= NUMBER_FORMAT_ASCII_CAPACITY) return 0;
        setRecordType(heapBase, resultString, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, resultString, stringBytes);
        setRecordMark(heapBase, resultString, 0);
        setRecordFlags(heapBase, resultString, 0);
        setStringLength(heapBase, resultString, resultLength);
        var index = resultLength;
        while (index > 0) {
            index = index - 1;
            var code = loadRaw8(nativeBuffer + index);
            setStringCharacterByte(
                heapBase, resultString, index * 2, code);
            setStringCharacterByte(
                heapBase, resultString, index * 2 + 1, 0);
        }
        initializeUnhashedStringKernel(heapBase, resultString);
        setEngineHeapBump(heapBase, state, resultString + stringBytes);
        setValueCellReference(intrinsicTarget, resultString);
        return 1;
    }

    /* Divide a full unsigned word using signed division of its high 31 bits.
     * The residual is less than twice the radix, so all arithmetic stays exact. */
    function unsignedRadixQuotientKernel(number, radix) {
        var half = number >>> 1;
        var quotient = divideI32(half, radix);
        var residual = (half % radix) * 2 + (number & 1);
        return quotient * 2 + divideI32(residual, radix);
    }

    function integerRadixStringKernel(heapBase, state, target, number, radix) {
        var magnitude = number;
        if (number < 0) magnitude = -number;
        return unsignedRadixStringKernel(heapBase, state, target,
            magnitude, radix, number < 0);
    }

    /* magnitude contains unsigned bits, including values above INT32_MAX. */
    function unsignedRadixStringKernel(heapBase, state, target, magnitude,
                                       radix, negative) {
        var remaining = magnitude;
        var length = 1;
        /* A negative signed word denotes an unsigned magnitude >= 2^31. */
        while ((remaining < 0) | (remaining >= radix)) {
            remaining = unsignedRadixQuotientKernel(remaining, radix);
            length = length + 1;
        }
        if (negative) length = length + 1;
        var bytes = (STRING_CHARS + length * 2 + 7) & -8;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) {
            return 2;
        }
        var result = engineHeapBump(heapBase, state);
        /* Allocation can reuse a rope record. Initialize the flat-string
         * header before any layout-aware reader (including hashing) sees
         * it; stale flags would otherwise interpret digits as child links.
         * The record is still private until the bump/target are published. */
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, bytes);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, 0);
        setStringLength(heapBase, result, length);
        var index = length;
        remaining = magnitude;
        while (index > 0) {
            index = index - 1;
            var code = 45;
            if ((index !== 0) | !negative) {
                var quotient = unsignedRadixQuotientKernel(remaining, radix);
                var digit = (remaining - quotient * radix) >>> 0;
                code = 48 + digit;
                if (digit >= 10) code = 97 + digit - 10;
                remaining = quotient;
            }
            setStringCharacterByte(heapBase, result, index * 2, code);
            setStringCharacterByte(heapBase, result, index * 2 + 1, 0);
        }
        initializeUnhashedStringKernel(heapBase, result);
        setEngineHeapBump(heapBase, state, result + bytes);
        setValueCellReference(target, result);
        return 1;
    }

    function numberToStringKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, intrinsicArgumentCount,
            bytecodeAddress, pc, stringSupport, platformServices,
            callReceiverIndex) {
        var radix = 10;
        if (intrinsicArgumentCount >= 1) {
            var radixCell = programArgumentCellKernel(
                heapBase, intrinsicArgumentsVector, registerAddress, 0);
            if (radixCell === 0) return 0;
            var radixTag = valueCellTag(0, radixCell);
            if (radixTag !== VALUE_TAG_UNDEFINED) {
                if (radixTag === VALUE_TAG_INT32) {
                    radix = valueCellInt32(0, radixCell);
                } else if (radixTag === VALUE_TAG_DOUBLE) {
                    /* Check before truncation: ToInt32 alone would wrap a
                     * large invalid radix into the accepted range. NaN and
                     * infinities must also take the semantic fallback. */
                    setEngineScratchLeft(heapBase, state, MINIMUM_NUMBER_RADIX);
                    setEngineScratchRight(heapBase, state,
                        MAXIMUM_NUMBER_RADIX + 1);
                    if (greaterEqualF64(loadF64(radixCell + RecordLayout.VALUE_CELL_LOW),
                            loadI32F64(engineScratchLeftAddress(
                                heapBase, state))) === 0) return 0;
                    if (lessF64(loadF64(radixCell + RecordLayout.VALUE_CELL_LOW),
                            loadI32F64(engineScratchRightAddress(
                                heapBase, state))) === 0) return 0;
                    radix = toInt32F64(loadF64(radixCell + RecordLayout.VALUE_CELL_LOW));
                } else return 0;
                if (radix < MINIMUM_NUMBER_RADIX) return 0;
                if (radix > MAXIMUM_NUMBER_RADIX) return 0;
            }
        }
        var receiverIndex = callReceiverIndex;
        if (receiverIndex < 0) return 0;
        var receiverCell = registerAddress +
            receiverIndex * RecordLayout.VALUE_CELL_BYTES;
        var receiverTag = valueCellTag(0, receiverCell);
        if (receiverTag === RecordLayout.VALUE_TAG_REFERENCE) {
            var wrapper = valueCellReference(0, receiverCell);
            receiverCell = primitiveWrapperValueCellKernel(
                heapBase, wrapper, stringSupport);
            if (receiverCell === 0) return 0;
            receiverTag = valueCellTag(0, receiverCell);
        }
        if (receiverTag !== VALUE_TAG_INT32) {
            if (receiverTag !== VALUE_TAG_DOUBLE) return 0;
        }
        if (radix !== 10) {
            var integer = valueCellInt32(0, receiverCell);
            if (receiverTag === VALUE_TAG_DOUBLE) {
                integer = toInt32F64(loadF64(receiverCell + RecordLayout.VALUE_CELL_LOW));
                setEngineScratchLeft(heapBase, state, integer);
                if (equalF64(loadF64(receiverCell + RecordLayout.VALUE_CELL_LOW),
                        loadI32F64(engineScratchLeftAddress(
                            heapBase, state))) === 0) {
                    /* ToInt32 wraps exact unsigned words. Reconstruct the
                     * unsigned double and compare before accepting it; do not
                     * silently truncate fractional or wider numeric values. */
                    if (integer >= 0) return 0;
                    var unsignedCell = engineScratchLeftAddress(heapBase, state);
                    var mantissa = integer & IEEE754_ABSOLUTE_MASK;
                    setValueCellDoubleBits(unsignedCell,
                        mantissa << UINT32_MANTISSA_LOW_SHIFT,
                        POSITIVE_2147483648_HIGH |
                            (mantissa >>> UINT32_MANTISSA_HIGH_SHIFT));
                    if (equalF64(loadF64(receiverCell + RecordLayout.VALUE_CELL_LOW),
                            loadF64(unsignedCell + RecordLayout.VALUE_CELL_LOW)) === 0) return 0;
                    return unsignedRadixStringKernel(heapBase, state,
                        intrinsicTarget, integer, radix, 0);
                }
            }
            return integerRadixStringKernel(heapBase, state,
                intrinsicTarget, integer, radix);
        }
        var numberStringResult = numberCellToStringKernel(
            heapBase, state, intrinsicTarget, receiverCell, receiverTag,
            platformServices);
        return numberStringResult;
    }

    function numberFormatKernel(
            heapBase, state, intrinsicTarget, registerAddress,
            intrinsicArgumentsVector, intrinsicArgumentCount,
            bytecodeAddress, pc, intrinsicId, platformServices,
            callReceiverIndex) {
        if (intrinsicId !== NativeIntrinsics.NUMBER_TO_PRECISION) {
            if (intrinsicId !== NativeIntrinsics.NUMBER_TO_FIXED) return 0;
        }
        if (intrinsicId === NativeIntrinsics.NUMBER_TO_PRECISION) {
        if (intrinsicArgumentCount !== 1) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
            return 0;
        }
        }
        if (intrinsicArgumentCount > 1) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
            return 0;
        }
        var receiverIndex = callReceiverIndex;
        if (receiverIndex < 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_RECEIVER);
            return 0;
        }
        var receiverCell = registerAddress +
            receiverIndex * RecordLayout.VALUE_CELL_BYTES;
        var receiverTag = valueCellTag(0, receiverCell);
        if (receiverTag !== VALUE_TAG_INT32) {
            if (receiverTag !== VALUE_TAG_DOUBLE) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_INTRINSIC_RECEIVER);
                return 0;
            }
        }
        var precision = 0;
        if (intrinsicArgumentCount === 1) {
            var precisionDescriptor = heapBase + intrinsicArgumentsVector +
                RecordLayout.VECTOR_CELLS;
            if (valueCellTag(0, precisionDescriptor) !== VALUE_TAG_INT32) {
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
                return 0;
            }
            var precisionRegister = valueCellInt32(0, precisionDescriptor);
            var precisionCell = registerAddress +
                precisionRegister * RecordLayout.VALUE_CELL_BYTES;
            var precisionTag = valueCellTag(0, precisionCell);
            if (precisionTag === VALUE_TAG_UNDEFINED) {
                if (intrinsicId === NativeIntrinsics.NUMBER_TO_PRECISION) return 0;
            } else {
                if (precisionTag !== VALUE_TAG_INT32) {
                    if (precisionTag !== VALUE_TAG_DOUBLE) {
                        setEngineCallRejectReason(
                            heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
                        return 0;
                    }
                }
                precision = toInt32F64(loadNumberF64(
                    precisionCell + RecordLayout.VALUE_CELL_LOW, precisionTag));
                setEngineScratchLeft(heapBase, state, precision);
                if (equalF64(loadNumberF64(
                        precisionCell + RecordLayout.VALUE_CELL_LOW, precisionTag),
                        loadI32F64(engineScratchLeftAddress(
                            heapBase, state))) === 0) {
                    setEngineCallRejectReason(
                        heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
                    return 0;
                }
            }
        }
        var minimumPrecision = 0;
        if (intrinsicId === NativeIntrinsics.NUMBER_TO_PRECISION) {
            minimumPrecision = 1;
        }
        if (precision < minimumPrecision) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
            return 0;
        }
        if (precision > 21) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_ARGUMENT);
            return 0;
        }
        var precisionServices = platformServices;
        if (precisionServices < 64) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_PLATFORM_RECORD);
            return 0;
        }
        if (platformSnprintfPointer(heapBase,
                precisionServices) === 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_SNPRINTF_SERVICE);
            return 0;
        }
        /* snprintf may write directly into a temporary suffix of the new
         * guest string record. Copy the ASCII result backwards into UTF-16
         * before publishing the record, avoiding a host-managed allocation. */
        var stringBytes = (STRING_CHARS + 112 + 7) & -8;
        if (reserveNativeAllocationKernel(
                heapBase, state, stringBytes) === 0) return 2;
        var resultString = engineHeapBump(heapBase, state);
        if (resultString + stringBytes > engineHeapLimit(heapBase, state)) {
            return 2;
        }
        var nativeBuffer = heapBase + resultString + STRING_CHARS;
        var format = nativeBuffer + 96;
        storeRaw8(format, 37);
        storeRaw8(format + 1, 46);
        var formatIndex = 2;
        if (precision >= 10) {
            storeRaw8(format + formatIndex,
                48 + divideI32(precision, 10));
            formatIndex = formatIndex + 1;
        }
        storeRaw8(format + formatIndex, 48 + precision % 10);
        formatIndex = formatIndex + 1;
        if (intrinsicId === NativeIntrinsics.NUMBER_TO_PRECISION) {
            storeRaw8(format + formatIndex, 103);
        } else storeRaw8(format + formatIndex, 102);
        storeRaw8(format + formatIndex + 1, 0);
        var numberBits = receiverCell + RecordLayout.VALUE_CELL_LOW;
        if (receiverTag === VALUE_TAG_INT32) {
            numberBits = engineScratchLeftAddress(heapBase, state);
            storeF64(numberBits, loadI32F64(
                receiverCell + RecordLayout.VALUE_CELL_LOW));
        }
        var resultLength = callNativeI32(
            platformSnprintfPointer(heapBase, precisionServices),
            nativeBuffer, 48, format,
            load32(numberBits), load32(numberBits + 4));
        if (resultLength < 0) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_RESULT);
            return 0;
        }
        if (resultLength >= 48) {
            setEngineCallRejectReason(
                heapBase, state, CALL_REJECT_INTRINSIC_RESULT);
            return 0;
        }
        setRecordType(heapBase, resultString, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, resultString, stringBytes);
        setRecordMark(heapBase, resultString, 0);
        setRecordFlags(heapBase, resultString, 0);
        setStringLength(heapBase, resultString, resultLength);
        var index = resultLength;
        while (index > 0) {
            index = index - 1;
            var code = loadRaw8(nativeBuffer + index);
            setStringCharacterByte(
                heapBase, resultString, index * 2, code);
            setStringCharacterByte(
                heapBase, resultString, index * 2 + 1, 0);
        }
        initializeUnhashedStringKernel(heapBase, resultString);
        setEngineHeapBump(heapBase, state, resultString + stringBytes);
        setValueCellReference(intrinsicTarget, resultString);
        return 1;
    }

    var functions = {
        intrinsicCallKernel: intrinsicCallKernel,
        argumentRegisterTailKernel: argumentRegisterTailKernel,
        functionToStringKernel: functionToStringKernel,
        ffiCallKernel: ffiCallKernel,
        arrayLengthArgumentKernel: arrayLengthArgumentKernel,
        arrayConstructorKernel: arrayConstructorKernel,
        stringConstructorKernel: stringConstructorKernel,
        objectHasOwnPropertyKernel: objectHasOwnPropertyKernel,
        ensureArrayCapacityKernel: ensureArrayCapacityKernel,
        growArrayCapacityKernel: growArrayCapacityKernel,
        setArrayLengthKernel: setArrayLengthKernel,
        typedArraySetKernel: typedArraySetKernel,
        arrayIntrinsicKernel: arrayIntrinsicKernel,
        findStrictValueInVectorKernel: findStrictValueInVectorKernel,
        relativeIndexKernel: relativeIndexKernel,
        typedArrayElementBytesKernel: typedArrayElementBytesKernel,
        bufferBackingRecordBytesKernel: bufferBackingRecordBytesKernel,
        reserveExternalBufferKernel: reserveExternalBufferKernel,
        refreshExternalBufferThresholdKernel: refreshExternalBufferThresholdKernel,
        initializeBufferBackingKernel: initializeBufferBackingKernel,
        allocateArrayBufferKernel: allocateArrayBufferKernel,
        allocateTypedArrayViewKernel: allocateTypedArrayViewKernel,
        typedArrayLengthArgumentKernel: typedArrayLengthArgumentKernel,
        clampedByteValueKernel: clampedByteValueKernel,
        writeTypedArrayElementKernel: writeTypedArrayElementKernel,
        typedArrayConstructorKernel: typedArrayConstructorKernel,
        readTypedArrayElementKernel: readTypedArrayElementKernel,
        bufferAllocKernel: bufferAllocKernel,
        allocateBufferKernel: allocateBufferKernel,
        bufferConstructorKernel: bufferConstructorKernel,
        bufferIntrinsicKernel: bufferIntrinsicKernel,
        bufferCopyKernel: bufferCopyKernel,
        roundLargeNumberKernel: roundLargeNumberKernel,
        mathPowerNumericInputsKernel: mathPowerNumericInputsKernel,
        mathIntrinsicKernel: mathIntrinsicKernel,
        numberCellToStringKernel: numberCellToStringKernel,
        unsignedRadixQuotientKernel: unsignedRadixQuotientKernel,
        integerRadixStringKernel: integerRadixStringKernel,
        unsignedRadixStringKernel: unsignedRadixStringKernel,
        numberToStringKernel: numberToStringKernel,
        numberFormatKernel: numberFormatKernel
    };
    var kernels = {functions: functions};
    root.GuestVMIntrinsicKernel = kernels;
    if (typeof module !== "undefined" && module.exports) module.exports = kernels;
}(this));
