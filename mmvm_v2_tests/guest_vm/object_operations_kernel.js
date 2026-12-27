/* Shared native object operations. Representation-specific prototype fields
 * are selected here; consumers do not duplicate record offsets. */
(function (root) {
    var DESCRIPTOR_KIND_FIELDS = 2;
    var DESCRIPTOR_RESULT_FIELDS = 4;
    var STRING_PROPERTY_KEY_UNSUPPORTED = -1;
    var descriptorFieldNames = ["value", "writable", "enumerable", "configurable", "get", "set"];
    var descriptorFieldIndices = {};
    for (var descriptorIndex = 0; descriptorIndex < descriptorFieldNames.length; descriptorIndex++) {
        descriptorFieldIndices[descriptorFieldNames[descriptorIndex].toUpperCase()] = descriptorIndex;
    }
    var DESCRIPTOR_FIELD_NEEDS_CALLBACK = -1;
    var Semantics = root.GuestVMPropertySemanticsKernel;
    if (typeof module !== "undefined" && module.exports) Semantics = require("./property_semantics_kernel.js");
    var EnumerationMode = Semantics.enumerationModes;
    var PropertyDeleteResult = {UNSUPPORTED: 0, HANDLED: 1, REJECTED: -1};

    function descriptorRequestedAttributesCellsKernel(heapBase, writable, enumerable, configurable) {
        var writableValue = 0, enumerableValue = 0, configurableValue = 0;
        if (writable !== 0) writableValue = valueCellTruthyKernel(heapBase, writable);
        if (enumerable !== 0) enumerableValue = valueCellTruthyKernel(heapBase, enumerable);
        if (configurable !== 0) configurableValue = valueCellTruthyKernel(heapBase, configurable);
        return descriptorRequestedAttributesKernel(writableValue, enumerableValue, configurableValue);
    }

    function enumerationOwnEntryIncludedKernel(heapBase, owner, entry, mode,
            privateKey, indexedLength, virtualIndices, lengthKey, virtualLength) {
        var key = ownPropertyEntryKeyKernel(heapBase, owner, entry);
        var privateEntry = 0, virtualEntry = 0;
        if (privateKey !== 0 && stringKeysEqualKernel(heapBase, key, privateKey) === 1) privateEntry = 1;
        if (virtualLength !== 0 && stringKeysEqualKernel(heapBase, key, lengthKey) === 1) virtualEntry = 1;
        if (virtualIndices !== 0) {
            var index = propertyKeyIndexKernel(heapBase, key);
            if (index >= 0 && index < indexedLength) virtualEntry = 1;
        }
        return enumerationIncludeEntryKernel(mode, ownPropertyEntryAttributesKernel(heapBase, owner, entry),
            privateEntry, virtualEntry);
    }

    function enumerationArrayIndexIncludedKernel(heapBase, state, array, index, mode) {
        if (arrayPropertyHead(heapBase, array) !== 0) {
            var descriptor = indexedOwnPropertyDescriptorKernel(heapBase, state, array, index);
            if (descriptor !== 0) {
                if (mode === EnumerationMode.OWN_NAMES ||
                        (propertyDescriptorAttributes(0, descriptor) & PROPERTY_ATTRIBUTE_ENUMERABLE) !== 0) return 1;
                return 0;
            }
        }
        if (valueCellTag(0, vectorCellAddress(heapBase, arrayElements(heapBase, array), index)) !== 0) return 1;
        return 0;
    }

    /* Dense holes and materialized descriptors are two representations of
     * the same own-index space. This probe never reads a getter or allocates. */
    function arrayHasOwnElementKernel(heapBase, array, index) {
        if (index < 0) return 0;
        var elements = arrayElements(heapBase, array);
        if (index < vectorLength(heapBase, elements) &&
                valueCellTag(0, vectorCellAddress(heapBase, elements, index)) !== 0) return 1;
        var entry = lastOwnPropertyEntryKernel(heapBase, array);
        while (entry !== 0) {
            if (propertyKeyIndexKernel(heapBase, ownPropertyEntryKeyKernel(heapBase, array, entry)) === index) return 1;
            entry = previousOwnPropertyEntryKernel(heapBase, array, entry);
        }
        return 0;
    }

    function stringVirtualPropertyKindKernel(heapBase, owner, key, stringSupport) {
        if (recordType(heapBase, owner) !== HEAP_TYPE_OBJECT) return 0;
        var wrapped = primitiveWrapperValueCellKernel(heapBase, owner, stringSupport);
        if (wrapped === 0 || valueCellTag(0, wrapped) !== VALUE_TAG_REFERENCE) return 0;
        var string = valueCellReference(0, wrapped);
        if (recordType(heapBase, string) !== HEAP_TYPE_STRING) return 0;
        var lengthKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY));
        if (stringKeysEqualKernel(heapBase, key, lengthKey) === 1) return VirtualPropertyKind.STRING_LENGTH;
        var index = propertyKeyIndexKernel(heapBase, key);
        if (index >= 0 && index < stringLength(heapBase, string)) return VirtualPropertyKind.STRING_INDEX;
        return 0;
    }

    function stringWrapperOwnPropertyKeyKernel(heapBase, owner, keyCell, lengthKey, stringSupport) {
        if (recordType(heapBase, owner) !== HEAP_TYPE_OBJECT) return 0;
        var wrapped = primitiveWrapperValueCellKernel(heapBase, owner, stringSupport);
        if (wrapped === 0 || valueCellTag(0, wrapped) !== VALUE_TAG_REFERENCE) return 0;
        var string = valueCellReference(0, wrapped);
        if (recordType(heapBase, string) !== HEAP_TYPE_STRING) return 0;
        if (stringOwnPropertyKeyKernel(heapBase, string, keyCell, lengthKey) === 1) return 1;
        return 0;
    }

    /* Return an independent one-code-unit string, never a view retaining a
     * potentially large parent. ASCII values reuse the runtime's table. */
    function stringVirtualPropertyValueKernel(heapBase, state, target, owner, key,
            stringSupport, kind) {
        var wrapped = primitiveWrapperValueCellKernel(heapBase, owner, stringSupport);
        var string = valueCellReference(0, wrapped);
        if (kind === VirtualPropertyKind.STRING_LENGTH) {
            setValueCellInt32(target, stringLength(heapBase, string));
            return 1;
        }
        return stringIndexedValueKernel(heapBase, state, target, string,
            propertyKeyIndexKernel(heapBase, key), stringSupport);
    }

    function stringIndexedValueKernel(heapBase, state, target, string, index, stringSupport) {
        var code = stringCharacterCodeUnit(heapBase, string, index) & 65535;
        if (code < RuntimeSupportLayout.BUFFER_PROTOTYPE - RuntimeSupportLayout.ASCII_STRING_BASE) {
            copyValueCell(target, vectorCellAddress(heapBase, stringSupport, STRING_SUPPORT_ASCII_BASE + code));
            return 1;
        }
        var bytes = (STRING_CHARS + RecordLayout.STRING_CODE_UNIT_BYTES + RecordLayout.HEAP_RECORD_ALIGNMENT - 1) &
            (0 - RecordLayout.HEAP_RECORD_ALIGNMENT);
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var result = engineHeapBump(heapBase, state);
        setRecordType(heapBase, result, HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, bytes);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, 0);
        setStringLength(heapBase, result, 1);
        initializeUnhashedStringKernel(heapBase, result);
        setStringCharacterByte(heapBase, result, 0, code & 255);
        setStringCharacterByte(heapBase, result, 1, code >>> 8);
        setEngineHeapBump(heapBase, state, result + bytes);
        setValueCellReference(target, result);
        return 1;
    }

    function readBufferViewElementKernel(heapBase, target, view, index) {
        var kind = bufferViewKind(heapBase, view);
        if (kind === BUFFER_KIND_ARRAY_BUFFER || index < 0 || index >= bufferViewLength(heapBase, view)) return 0;
        var pointer = bufferBackingPointer(heapBase, bufferViewBacking(heapBase, view));
        if (pointer === 0) return 0;
        pointer = pointer + bufferViewOffset(heapBase, view);
        if (kind === BUFFER_KIND_NATIVE) {
            setValueCellInt32(target, loadRaw8(pointer + index));
            return 1;
        }
        return readTypedArrayElementKernel(pointer + index * typedArrayElementBytesKernel(kind), kind, target);
    }

    /* Resolve the nearest definition. An ancestor accessor shadowed by a
     * nearer data field must neither be invoked nor force a semantic exit.
     * Zero means absent; the named sentinel means a guest call is required.
     * A returned cell is temporary: no callback/GC may precede its use. */
    function descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, fieldIndex) {
        var key = valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
            RUNTIME_SUPPORT_DESCRIPTOR_KEYS_BASE + fieldIndex));
        var owner = namedPropertyOwnerKernel(heapBase, state, descriptor, key);
        if (owner === 0) return 0;
        var entry = findOwnPropertyEntryKernel(heapBase, state, owner, key);
        if ((ownPropertyEntryAttributesKernel(heapBase, owner, entry) & PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
            return DESCRIPTOR_FIELD_NEEDS_CALLBACK;
        }
        return ownPropertyEntryValueCellKernel(heapBase, owner, entry);
    }

    /* String primitives expose immutable virtual own properties without
     * allocating a boxed object or one descriptor per character. */
    function stringOwnPropertyKeyKernel(heapBase, string, keyCell, lengthKey) {
        var tag = valueCellTag(0, keyCell), index = -1;
        if (tag === VALUE_TAG_INT32) index = valueCellInt32(0, keyCell);
        else if (tag === VALUE_TAG_REFERENCE) {
            var key = valueCellReference(0, keyCell);
            if (recordType(heapBase, key) !== HEAP_TYPE_STRING) return STRING_PROPERTY_KEY_UNSUPPORTED;
            if (stringKeysEqualKernel(heapBase, key, lengthKey) === 1) return 1;
            index = propertyKeyIndexKernel(heapBase, key);
        } else return STRING_PROPERTY_KEY_UNSUPPORTED;
        if (index >= 0 && index < stringLength(heapBase, string)) return 1;
        return 0;
    }

    function objectIsExtensibleKernel(heapBase, object) {
        if (recordType(heapBase, object) === HEAP_TYPE_OBJECT) return objectExtensible(heapBase, object);
        if ((recordFlags(heapBase, object) & EXOTIC_OBJECT_NON_EXTENSIBLE) !== 0) return 0;
        return 1;
    }

    function objectExtensibilityKernel(heapBase, target, source, prevent) {
        if (source === 0 || valueCellTag(0, source) !== VALUE_TAG_REFERENCE) return 0;
        var object = valueCellReference(0, source);
        if (objectReferenceIsObjectKernel(heapBase, object) === 0) return 0;
        if (prevent !== 0) {
            if (recordType(heapBase, object) === HEAP_TYPE_OBJECT) setObjectExtensible(heapBase, object, 0);
            else setRecordFlags(heapBase, object, recordFlags(heapBase, object) | EXOTIC_OBJECT_NON_EXTENSIBLE);
            copyValueCell(target, source);
        } else if (objectIsExtensibleKernel(heapBase, object) !== 0) setValueCellTrue(target);
        else setValueCellFalse(target);
        return 1;
    }

    /* Build an ordinary descriptor object directly on the guest heap. Dense
     * indexed/exotic properties remain with their specialized semantic path;
     * ordinary objects and function named properties share this operation. */
    function objectOwnPropertyDescriptorKernel(heapBase, state, target,
            registers, argumentsVector, argumentCount, stringSupport, keysBase) {
        if (argumentCount < 2) return 0;
        var ownerCell = programArgumentCellKernel(heapBase, argumentsVector, registers, 0);
        var keyCell = programArgumentCellKernel(heapBase, argumentsVector, registers, 1);
        if (ownerCell === 0 || keyCell === 0) return 0;
        if (valueCellTag(0, ownerCell) !== VALUE_TAG_REFERENCE) return 0;
        var owner = valueCellReference(0, ownerCell), type = recordType(heapBase, owner);
        if (objectReferenceIsObjectKernel(heapBase, owner) === 0) return 0;
        var key = propertyStringKeyReferenceKernel(heapBase, keyCell, stringSupport);
        if (key === 0) return 0;
        var entry = findOwnPropertyEntryKernel(heapBase, state, owner, key);
        var value = 0, setter = 0, attributes = 0;
        var index = propertyKeyIndexKernel(heapBase, key);
        var lengthKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY));
        var stringKind = stringVirtualPropertyKindKernel(heapBase, owner, key, stringSupport);
        if (stringKind !== 0) {
            value = engineScratchRightAddress(heapBase, state);
            if (stringVirtualPropertyValueKernel(heapBase, state, value, owner, key, stringSupport, stringKind) === 0) return 0;
            attributes = virtualPropertyAttributesKernel(stringKind, 0);
        } else if (type === HEAP_TYPE_ARRAY && arrayReserved(heapBase, owner) === 0 &&
                stringKeysEqualKernel(heapBase, key, lengthKey) === 1) {
            var writable = 1;
            if (entry !== 0 && (ownPropertyEntryAttributesKernel(heapBase, owner, entry) &
                    PROPERTY_ATTRIBUTE_WRITABLE) === 0) writable = 0;
            attributes = virtualPropertyAttributesKernel(VirtualPropertyKind.ARRAY_LENGTH, writable);
            value = engineScratchRightAddress(heapBase, state);
            unsignedWordCellKernel(value, arrayLength(heapBase, owner));
        } else if (entry !== 0) {
            attributes = ownPropertyEntryAttributesKernel(heapBase, owner, entry);
            value = ownPropertyEntryValueCellKernel(heapBase, owner, entry);
            setter = ownPropertyEntrySetterKernel(heapBase, owner, entry);
            if (isLegacyArgumentsDescriptorKernel(heapBase,
                    ownPropertyEntryDescriptorKernel(heapBase, owner, entry), stringSupport) !== 0) {
                value = engineScratchRightAddress(heapBase, state);
                if (legacyFunctionArgumentsKernel(heapBase, state, owner, value, stringSupport) === 0) return 0;
            } else if (isLegacyCallerDescriptorKernel(heapBase,
                    ownPropertyEntryDescriptorKernel(heapBase, owner, entry), stringSupport) !== 0) {
                value = engineScratchRightAddress(heapBase, state);
                legacyFunctionCallerKernel(heapBase, state, owner, value);
            }
            if (type === HEAP_TYPE_ARRAY && index >= 0) {
                var mapped = argumentsMappedCellKernel(heapBase, owner, index);
                if (mapped !== 0) value = mapped;
            }
        } else if (type === HEAP_TYPE_ARRAY && index >= 0 &&
                index < vectorLength(heapBase, arrayElements(heapBase, owner))) {
            value = vectorCellAddress(heapBase, arrayElements(heapBase, owner), index);
            if (valueCellTag(0, value) === 0) value = 0;
            else {
                var mapped = argumentsMappedCellKernel(heapBase, owner, index);
                if (mapped !== 0) value = mapped;
                attributes = virtualPropertyAttributesKernel(VirtualPropertyKind.INDEXED_ELEMENT, 0);
            }
        } else if (type === HEAP_TYPE_BUFFER_VIEW && index >= 0 &&
                bufferViewKind(heapBase, owner) !== BUFFER_KIND_ARRAY_BUFFER && index < bufferViewLength(heapBase, owner)) {
            value = engineScratchRightAddress(heapBase, state);
            if (readBufferViewElementKernel(heapBase, value, owner, index) === 0) return 0;
            attributes = virtualPropertyAttributesKernel(VirtualPropertyKind.INDEXED_ELEMENT, 0);
        }
        if (value === 0) {
            setValueCellUndefined(target);
            return 1;
        }
        var bytes = OBJECT_RECORD_BYTES + PROPERTY_STORAGE_RECORD_BYTES +
            DESCRIPTOR_RESULT_FIELDS * PROPERTY_STORAGE_ENTRY_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var object = engineHeapBump(heapBase, state), storage = object + OBJECT_RECORD_BYTES;
        setRecordType(heapBase, object, HEAP_TYPE_OBJECT);
        setRecordSize(heapBase, object, OBJECT_RECORD_BYTES);
        setRecordMark(heapBase, object, 0);
        setRecordFlags(heapBase, object, 0);
        setObjectPrototype(heapBase, object, valueCellReference(0,
            vectorCellAddress(heapBase, stringSupport, RUNTIME_SUPPORT_OBJECT_PROTOTYPE)));
        setObjectExtensible(heapBase, object, 1);
        setObjectReserved(heapBase, object, 0);
        initializeOwnPropertyStorageKernel(heapBase, object, storage, DESCRIPTOR_RESULT_FIELDS);
        var accessor = attributes & PROPERTY_ATTRIBUTE_ACCESSOR;
        var index = 0;
        while (index < DESCRIPTOR_RESULT_FIELDS) {
            var keyIndex = index;
            if (accessor !== 0 && index < DESCRIPTOR_KIND_FIELDS) keyIndex = index + DESCRIPTOR_RESULT_FIELDS;
            var resultEntry = ownPropertyEntryDescriptorKernel(heapBase, object, index + 1);
            setPropertyDescriptorKey(0, resultEntry, valueCellReference(0,
                vectorCellAddress(heapBase, stringSupport, keysBase + keyIndex)));
            setPropertyDescriptorAttributes(0, resultEntry, DEFAULT_PROPERTY_ATTRIBUTES);
            setPropertyDescriptorSetter(0, resultEntry, 0);
            var resultCell = propertyDescriptorValueCell(0, resultEntry);
            if (index === 0) copyValueCell(resultCell, value);
            else if (accessor !== 0 && index === 1) {
                if (setter === 0) setValueCellUndefined(resultCell);
                else setValueCellReference(resultCell, setter);
            } else {
                var flag = PROPERTY_ATTRIBUTE_WRITABLE;
                if (index === DESCRIPTOR_KIND_FIELDS) flag = PROPERTY_ATTRIBUTE_ENUMERABLE;
                else if (index > DESCRIPTOR_KIND_FIELDS) flag = PROPERTY_ATTRIBUTE_CONFIGURABLE;
                if ((attributes & flag) !== 0) setValueCellTrue(resultCell);
                else setValueCellFalse(resultCell);
            }
            index = index + 1;
        }
        setEngineHeapBump(heapBase, state, object + bytes);
        setValueCellReference(target, object);
        return 1;
    }
    /* ES5.1 [[Class]] is not inferred from an object's public prototype or
     * constructor. Builtin singleton and Date/Error identity lives in object
     * record flags; wrappers and Arguments have dedicated internal storage. */
    function objectClassIndexKernel(heapBase, receiver, stringSupport) {
        var tag = valueCellTag(0, receiver);
        if (tag === VALUE_TAG_UNDEFINED) return OBJECT_CLASS_UNDEFINED;
        if (tag === VALUE_TAG_NULL) return OBJECT_CLASS_NULL;
        if (tag === VALUE_TAG_TRUE || tag === VALUE_TAG_FALSE) return OBJECT_CLASS_BOOLEAN;
        if (tag === VALUE_TAG_INT32 || tag === VALUE_TAG_DOUBLE) return OBJECT_CLASS_NUMBER;
        if (tag !== VALUE_TAG_REFERENCE) return OBJECT_CLASS_OBJECT;
        var object = valueCellReference(0, receiver), type = recordType(heapBase, object);
        if (type === HEAP_TYPE_STRING) return OBJECT_CLASS_STRING;
        if (type === HEAP_TYPE_ARRAY) {
            if (arrayReserved(heapBase, object) !== 0) return OBJECT_CLASS_ARGUMENTS;
            return OBJECT_CLASS_ARRAY;
        }
        if (type === HEAP_TYPE_NATIVE_FUNCTION || type === HEAP_TYPE_BYTECODE_FUNCTION) return OBJECT_CLASS_FUNCTION;
        if (type === HEAP_TYPE_REGEXP) return OBJECT_CLASS_REGEXP;
        if (type === HEAP_TYPE_OBJECT) {
            var classFlags = recordFlags(heapBase, object);
            if ((classFlags & OBJECT_CLASS_DATE_FLAG) !== 0) return OBJECT_CLASS_DATE;
            if ((classFlags & OBJECT_CLASS_ERROR_FLAG) !== 0) return OBJECT_CLASS_ERROR;
            if ((classFlags & OBJECT_CLASS_MATH_FLAG) !== 0) return OBJECT_CLASS_MATH;
            if ((classFlags & OBJECT_CLASS_JSON_FLAG) !== 0) return OBJECT_CLASS_JSON;
            var wrapped = primitiveWrapperValueCellKernel(heapBase, object, stringSupport);
            if (wrapped !== 0) {
                var wrappedTag = valueCellTag(0, wrapped);
                if (wrappedTag === VALUE_TAG_INT32 || wrappedTag === VALUE_TAG_DOUBLE) return OBJECT_CLASS_NUMBER;
                if (wrappedTag === VALUE_TAG_TRUE || wrappedTag === VALUE_TAG_FALSE) return OBJECT_CLASS_BOOLEAN;
                if (wrappedTag === VALUE_TAG_REFERENCE &&
                    recordType(heapBase, valueCellReference(0, wrapped)) === HEAP_TYPE_STRING) return OBJECT_CLASS_STRING;
            }
        }
        return OBJECT_CLASS_OBJECT;
    }

    function objectToStringKernel(heapBase, target, receiver, stringSupport) {
        var classIndex = objectClassIndexKernel(heapBase, receiver, stringSupport);
        copyValueCell(target, vectorCellAddress(heapBase, stringSupport,
            RUNTIME_SUPPORT_OBJECT_TAG_BASE + classIndex));
        return 1;
    }

    /* Object-literal data initialization is [[DefineOwnProperty]], not Put.
     * Inherited setters/read-only properties must not affect the new own
     * definition. Duplicate literals may replace a configurable accessor. */
    function defineLiteralDataKernel(heapBase, state, objectCell, keyCell, source) {
        if (valueCellTag(0, objectCell) !== VALUE_TAG_REFERENCE ||
            valueCellTag(0, keyCell) !== VALUE_TAG_REFERENCE) return 0;
        var object = valueCellReference(0, objectCell), key = valueCellReference(0, keyCell);
        if (recordType(heapBase, object) !== HEAP_TYPE_OBJECT ||
            recordType(heapBase, key) !== HEAP_TYPE_STRING) return 0;
        var entry = findCachedOwnObjectPropertyKernel(heapBase, state, object, key,
            RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
        if (entry === 0) entry = appendOwnPropertyEntryKernel(heapBase, state,
            object, key, DEFAULT_PROPERTY_ATTRIBUTES);
        if (entry === 0) return 0;
        setOwnPropertyEntryAttributesKernel(heapBase, object, entry, DEFAULT_PROPERTY_ATTRIBUTES);
        setOwnPropertyEntrySetterKernel(heapBase, object, entry, 0);
        copyValueCell(ownPropertyEntryValueCellKernel(heapBase, object, entry), source);
        return 1;
    }

    function dataMethodIntrinsicKernel(heapBase, object, key) {
        while (object !== 0) {
            var entry = lastOwnPropertyEntryKernel(heapBase, object);
            while (entry !== 0) {
                if (stringKeysEqualKernel(heapBase,
                    ownPropertyEntryKeyKernel(heapBase, object, entry), key) === 1) {
                    if ((ownPropertyEntryAttributesKernel(heapBase, object, entry) &
                         PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return -1;
                    var cell = ownPropertyEntryValueCellKernel(heapBase, object, entry);
                    if (valueCellTag(0, cell) !== VALUE_TAG_REFERENCE) return -1;
                    var method = valueCellReference(0, cell);
                    if (recordType(heapBase, method) !== HEAP_TYPE_NATIVE_FUNCTION) return -1;
                    return nativeFunctionMetadata(heapBase, method);
                }
                entry = previousOwnPropertyEntryKernel(heapBase, object, entry);
            }
            object = objectPrototypeReferenceKernel(heapBase, object);
        }
        return -1;
    }

    function arrayBuiltinStringKernel(heapBase, state, target, source, stringSupport) {
        if (valueCellTag(0, source) !== VALUE_TAG_REFERENCE) return 0;
        var array = valueCellReference(0, source);
        if (recordType(heapBase, array) !== HEAP_TYPE_ARRAY) return 0;
        /* Explicit indexed descriptors and holes may invoke guest getters.
         * Decline those rather than reading an unobservable dense shortcut. */
        if (arrayReserved(heapBase, array) !== 0 || arrayPropertyHead(heapBase, array) !== 0) return 0;
        var elements = arrayElements(heapBase, array), index = 0;
        while (index < vectorLength(heapBase, elements)) {
            if (valueCellTag(0, vectorCellAddress(heapBase, elements, index)) === 0) return 0;
            index++;
        }
        var joinKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_JOIN_KEY));
        if (dataMethodIntrinsicKernel(heapBase, array, joinKey) !== INTRINSIC_ARRAY_JOIN) return 0;
        var separator = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_COMMA_STRING));
        return arrayJoinKernel(heapBase, state, target, array, separator, stringSupport);
    }

    function arrayDefaultPrimitiveKernel(heapBase, state, target, source, stringSupport) {
        if (valueCellTag(0, source) !== VALUE_TAG_REFERENCE) return 0;
        var array = valueCellReference(0, source);
        if (recordType(heapBase, array) !== HEAP_TYPE_ARRAY) return 0;
        var valueOfKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_VALUE_OF_KEY));
        var toStringKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_TO_STRING_KEY));
        if (dataMethodIntrinsicKernel(heapBase, array, valueOfKey) !== INTRINSIC_OBJECT_VALUE_OF) return 0;
        if (dataMethodIntrinsicKernel(heapBase, array, toStringKey) !== INTRINSIC_ARRAY_TO_STRING) return 0;
        return arrayBuiltinStringKernel(heapBase, state, target, source, stringSupport);
    }

    /* Guarded default-hint conversion for addition. Do not call or skip user
     * conversion methods/getters here: those require the semantic call path.
     * Use the actual built-in class string, including for buffer/view records. */
    function defaultAdditionPrimitiveKernel(heapBase, state, target, source, stringSupport) {
        if (valueCellTag(0, source) !== VALUE_TAG_REFERENCE) return 0;
        var object = valueCellReference(0, source);
        var type = recordType(heapBase, object);
        if (type === HEAP_TYPE_ARRAY) {
            return arrayDefaultPrimitiveKernel(heapBase, state, target, source, stringSupport);
        }
        if (type !== HEAP_TYPE_OBJECT && type !== HEAP_TYPE_BUFFER_VIEW &&
                type !== HEAP_TYPE_BYTECODE_FUNCTION) return 0;
        var valueOfKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_VALUE_OF_KEY));
        var toStringKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_TO_STRING_KEY));
        if (dataMethodIntrinsicKernel(heapBase, object, valueOfKey) !== INTRINSIC_OBJECT_VALUE_OF) return 0;
        if (type === HEAP_TYPE_BYTECODE_FUNCTION) {
            if (dataMethodIntrinsicKernel(heapBase, object, toStringKey) !== INTRINSIC_FUNCTION_TO_STRING) return 0;
            return functionToStringKernel(heapBase, target, source);
        }
        if (dataMethodIntrinsicKernel(heapBase, object, toStringKey) !== INTRINSIC_OBJECT_TO_STRING) return 0;
        return objectToStringKernel(heapBase, target, source, stringSupport);
    }

    /* Guarded string-hint conversion for String primitives/wrappers. Do not
     * unwrap an object with a custom/getter toString: its call is observable.
     * A zero result declines conversion without changing the key operand. */
    function propertyStringKeyReferenceKernel(heapBase, keyCell, stringSupport) {
        if (valueCellTag(0, keyCell) !== VALUE_TAG_REFERENCE) return 0;
        var key = valueCellReference(0, keyCell);
        if (recordType(heapBase, key) === HEAP_TYPE_STRING) return key;
        var wrapped = primitiveWrapperValueCellKernel(heapBase, key, stringSupport);
        if (wrapped === 0 || valueCellTag(0, wrapped) !== VALUE_TAG_REFERENCE) return 0;
        var string = valueCellReference(0, wrapped);
        if (recordType(heapBase, string) !== HEAP_TYPE_STRING) return 0;
        var methodKey = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RUNTIME_SUPPORT_TO_STRING_KEY));
        while (key !== 0) {
            var entry = lastOwnPropertyEntryKernel(heapBase, key);
            while (entry !== 0) {
                if (stringKeysEqualKernel(heapBase,
                    ownPropertyEntryKeyKernel(heapBase, key, entry), methodKey) === 1) {
                    if ((ownPropertyEntryAttributesKernel(heapBase, key, entry) &
                         PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return 0;
                    var methodCell = ownPropertyEntryValueCellKernel(heapBase, key, entry);
                    if (valueCellTag(0, methodCell) !== VALUE_TAG_REFERENCE) return 0;
                    var method = valueCellReference(0, methodCell);
                    if (recordType(heapBase, method) !== HEAP_TYPE_NATIVE_FUNCTION) return 0;
                    if (nativeFunctionMetadata(heapBase, method) !== INTRINSIC_STRING_VALUE_OF) return 0;
                    return string;
                }
                entry = previousOwnPropertyEntryKernel(heapBase, key, entry);
            }
            key = objectPrototypeReferenceKernel(heapBase, key);
        }
        return 0;
    }
    /* Numeric syntax must honor an explicit own descriptor before a dense
     * array cell. Resolve its insertion-order entry without allocating a
     * temporary decimal key string. The returned address is transient. */
    function indexedOwnPropertyDescriptorKernel(heapBase, state, owner, index) {
        if (recordType(heapBase, owner) === HEAP_TYPE_ARRAY &&
                arrayHasIndexedDescriptors(heapBase, owner) === 0) return 0;
        var digits = integerDecimalLengthKernel(index);
        var hash = integerPropertyKeyHashKernel(index, digits);
        var entry = numericOwnPropertyEntryKernel(heapBase, state, owner, index, digits, hash);
        if (entry === 0) return 0;
        return ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
    }

    function objectPrototypeReferenceKernel(heapBase, object) {
        var type = recordType(heapBase, object);
        if (type >= HEAP_TYPE_OBJECT && type <= HEAP_TYPE_BYTECODE_FUNCTION) {
            return objectPrototype(heapBase, object);
        }
        if (type === HEAP_TYPE_REGEXP) return regexpPrototype(heapBase, object);
        if (type === HEAP_TYPE_BUFFER_VIEW) return bufferViewPrototype(heapBase, object);
        return 0;
    }

    function objectReferenceIsObjectKernel(heapBase, object) {
        var type = recordType(heapBase, object);
        if (type >= HEAP_TYPE_OBJECT && type <= HEAP_TYPE_BYTECODE_FUNCTION) return 1;
        if (type === HEAP_TYPE_REGEXP || type === HEAP_TYPE_BUFFER_VIEW) return 1;
        return 0;
    }

    function objectIsPrototypeOfKernel(heapBase, target, receiver, argument) {
        /* ES5.1 15.2.4.6 tests the argument before ToObject(this). */
        if (argument === 0) {
            setValueCellFalse(target);
            return 1;
        }
        if (valueCellTag(0, argument) !== VALUE_TAG_REFERENCE) {
            setValueCellFalse(target);
            return 1;
        }
        var value = valueCellReference(0, argument);
        if (objectReferenceIsObjectKernel(heapBase, value) === 0) {
            setValueCellFalse(target);
            return 1;
        }
        if (receiver === 0) return 0;
        var receiverTag = valueCellTag(0, receiver);
        if (receiverTag === VALUE_TAG_NULL || receiverTag === VALUE_TAG_UNDEFINED) return 0;
        if (receiverTag !== VALUE_TAG_REFERENCE) {
            /* ToObject creates a fresh primitive wrapper. No existing object
             * can have that newly allocated identity in its prototype chain. */
            setValueCellFalse(target);
            return 1;
        }
        var expected = valueCellReference(0, receiver);
        if (objectReferenceIsObjectKernel(heapBase, expected) === 0) {
            setValueCellFalse(target);
            return 1;
        }
        value = objectPrototypeReferenceKernel(heapBase, value);
        while (value !== 0) {
            if (value === expected) {
                setValueCellTrue(target);
                return 1;
            }
            value = objectPrototypeReferenceKernel(heapBase, value);
        }
        setValueCellFalse(target);
        return 1;
    }

    function enumerationKeyVisibleKernel(heapBase, state, root, owner, key, lengthKey, stringSupport) {
        var nearer = root;
        while (nearer !== owner && nearer !== 0) {
            var type = recordType(heapBase, nearer);
            if (stringVirtualPropertyKindKernel(heapBase, nearer, key, stringSupport) !== 0) return 0;
            if (type === HEAP_TYPE_BUFFER_VIEW && bufferViewKind(heapBase, nearer) !== BUFFER_KIND_ARRAY_BUFFER) {
                var viewIndex = propertyKeyIndexKernel(heapBase, key);
                if (viewIndex >= 0 && viewIndex < bufferViewLength(heapBase, nearer)) return 0;
            }
            if (type === HEAP_TYPE_ARRAY) {
                if (arrayReserved(heapBase, nearer) === 0 &&
                    stringKeysEqualKernel(heapBase, key, lengthKey) === 1) return 0;
                var index = propertyKeyIndexKernel(heapBase, key);
                if (index >= 0) {
                    var elements = arrayElements(heapBase, nearer);
                    if (index < vectorLength(heapBase, elements) &&
                        valueCellTag(0, vectorCellAddress(heapBase, elements, index)) !== 0) return 0;
                }
            }
            if (type === HEAP_TYPE_OBJECT) {
                if (findCachedOwnObjectPropertyKernel(heapBase, state, nearer, key,
                        RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES) !== 0) return 0;
            } else {
                var property = lastOwnPropertyEntryKernel(heapBase, nearer);
                while (property !== 0) {
                    if (stringKeysEqualKernel(heapBase, key,
                            ownPropertyEntryKeyKernel(heapBase, nearer, property)) === 1) return 0;
                    property = previousOwnPropertyEntryKernel(heapBase, nearer, property);
                }
            }
            nearer = objectPrototypeReferenceKernel(heapBase, nearer);
        }
        return 1;
    }

    function enumerationOwnCountKernel(heapBase, state, root, owner, lengthKey, stringSupport) {
        var count = 0;
        var property = lastOwnPropertyEntryKernel(heapBase, owner);
        while (property !== 0) {
            if ((ownPropertyEntryAttributesKernel(heapBase, owner, property) &
                    PROPERTY_ATTRIBUTE_ENUMERABLE) !== 0) {
                if (owner === root || enumerationKeyVisibleKernel(heapBase, state,
                        root, owner, ownPropertyEntryKeyKernel(heapBase, owner, property), lengthKey, stringSupport) === 1) {
                    count = count + 1;
                }
            }
            property = previousOwnPropertyEntryKernel(heapBase, owner, property);
        }
        return count;
    }

    /* Negative numbers are names, not dense storage offsets. Preserve -0's
     * canonical index zero. Classification never invokes user code. */
    function nonnegativeNumericPropertyKeyKernel(cell) {
        var tag = valueCellTag(0, cell);
        if (tag !== VALUE_TAG_INT32 && tag !== VALUE_TAG_DOUBLE) return 0;
        if (negativeNumericPropertyKeyKernel(cell) === 1) return 0;
        return 1;
    }

    function nonnegativeStringIndexPropertyKeyKernel(heapBase, cell) {
        if (valueCellTag(0, cell) !== VALUE_TAG_REFERENCE) return 0;
        var key = valueCellReference(0, cell);
        if (recordType(heapBase, key) !== HEAP_TYPE_STRING) return 0;
        return propertyKeyIndexKernel(heapBase, key) >= 0;
    }

    function negativeNumericPropertyKeyKernel(cell) {
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_INT32) return valueCellInt32(0, cell) < 0;
        if (tag !== VALUE_TAG_DOUBLE) return 0;
        var high = valueCellDoubleHigh(0, cell);
        if (high >= 0) return 0;
        if ((high & IEEE754_ABSOLUTE_MASK) === 0 && valueCellDoubleLow(0, cell) === 0) return 0;
        return 1;
    }

    function propertyNameReferenceKernel(heapBase, state, keyCell, stringSupport, platformServices) {
        var tag = valueCellTag(0, keyCell);
        /* ES5 ToString for nonnumeric primitives uses the runtime's rooted
         * canonical strings. No allocation or user callback is required. */
        var primitiveName = -1;
        if (tag === VALUE_TAG_UNDEFINED) primitiveName = RuntimeSupportLayout.TYPE_UNDEFINED;
        else if (tag === VALUE_TAG_NULL) primitiveName = RuntimeSupportLayout.NULL_STRING;
        else if (tag === VALUE_TAG_TRUE) primitiveName = RuntimeSupportLayout.TRUE_STRING;
        else if (tag === VALUE_TAG_FALSE) primitiveName = RuntimeSupportLayout.FALSE_STRING;
        if (primitiveName >= 0) return valueCellReference(0,
            vectorCellAddress(heapBase, stringSupport, primitiveName));
        if (tag === VALUE_TAG_INT32 || tag === VALUE_TAG_DOUBLE) {
            var temporary = engineScratchLeftAddress(heapBase, state);
            if (numberCellToStringKernel(heapBase, state, temporary,
                    keyCell, tag, platformServices) !== 1) return 0;
            return valueCellReference(0, temporary);
        }
        return propertyStringKeyReferenceKernel(heapBase, keyCell, stringSupport);
    }

    function propertyKeyMatchesIndexKernel(heapBase, key, index) {
        if (index < 0) return 0;
        if (propertyKeyIndexKernel(heapBase, key) === index) return 1;
        return 0;
    }

    function propertyKeyIndexKernel(heapBase, key) {
        var word = arrayIndexWordKernel(heapBase, key);
        if (word < 0) return -1;
        return word;
    }

    /* Canonical ES5 array indices include the complete uint32 range except
     * UINT32_MAX. -1 is therefore an unambiguous invalid-index sentinel. */
    function arrayIndexWordKernel(heapBase, key) {
        var length = stringLength(heapBase, key);
        if (length === 0) return -1;
        if (length > 1) {
            if ((stringCharacterCodeUnit(heapBase, key, 0) & 65535) === ASCII_ZERO) {
                return -1;
            }
        }
        var parsed = 0;
        var characterIndex = 0;
        while (characterIndex < length) {
            var character = stringCharacterCodeUnit(
                heapBase, key, characterIndex) & 65535;
            if (character < ASCII_ZERO) return -1;
            if (character > ASCII_DIGIT_NINE) return -1;
            if (parsed < 0 || parsed > RecordLayout.MAX_ARRAY_INDEX_DECIMAL_QUOTIENT) return -1;
            if (parsed === RecordLayout.MAX_ARRAY_INDEX_DECIMAL_QUOTIENT &&
                    character - ASCII_ZERO > RecordLayout.MAX_ARRAY_INDEX_DECIMAL_REMAINDER) return -1;
            parsed = (parsed * DECIMAL_RADIX + character - ASCII_ZERO) | 0;
            characterIndex = characterIndex + 1;
        }
        return parsed;
    }

    /* Membership includes inherited names and virtual indexed/length
     * properties. One publishes a boolean, zero declines a conversion or
     * exception case. This leaf never invokes a getter. */
    /* Enumeration snapshots candidate names, not their continued existence.
     * Recheck without reading a value or invoking an accessor. Unlike the
     * public `in` operator, for-in admits primitive sources via ToObject;
     * their virtual indices/prototype can be checked without allocating a
     * wrapper. The candidate key is already a string from GET_KEYS. */
    function hasEnumerationKeyKernel(heapBase, state, target, key, source,
            lengthKey, stringSupport) {
        var tag = valueCellTag(0, source);
        var prototypeIndex = RuntimeSupportLayout.NUMBER_PROTOTYPE;
        if (tag === VALUE_TAG_NULL || tag === VALUE_TAG_UNDEFINED) {
            setValueCellFalse(target);
            return 1;
        }
        if (tag === VALUE_TAG_REFERENCE) {
            var object = valueCellReference(0, source);
            if (recordType(heapBase, object) !== HEAP_TYPE_STRING) {
                return hasPropertyKernel(heapBase, state, target, key, source,
                    lengthKey, stringSupport);
            }
            if (stringOwnPropertyKeyKernel(heapBase, object, key, lengthKey) === 1) {
                setValueCellTrue(target);
                return 1;
            }
            prototypeIndex = RuntimeSupportLayout.STRING_PROTOTYPE;
        } else if (tag === VALUE_TAG_TRUE || tag === VALUE_TAG_FALSE) {
            prototypeIndex = RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
        }
        var prototypeCell = vectorCellAddress(heapBase, stringSupport, prototypeIndex);
        return hasPropertyKernel(heapBase, state, target, key, prototypeCell,
            lengthKey, stringSupport);
    }

    function hasPropertyKernel(heapBase, state, targetCell, keyCell, objectCell,
                               arrayLengthKey, stringSupport) {
        var objectTag = valueCellTag(0, objectCell);
        if (objectTag !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var keyTag = valueCellTag(0, keyCell);
        var keyPayload = valueCellReference(0, keyCell);
        var key = 0;
        var keyIndex = 0;
        var numericKey = 0;
        if (keyTag === VALUE_TAG_INT32) {
            keyIndex = keyPayload;
            if (keyIndex >= 0) numericKey = 1;
        } else if (keyTag === VALUE_TAG_DOUBLE) {
            keyIndex = toInt32F64(loadF64(keyCell + RecordLayout.VALUE_CELL_LOW));
            if (keyIndex >= 0) {
                setEngineScratchLeft(heapBase, state, keyIndex);
                if (equalF64(loadF64(keyCell + RecordLayout.VALUE_CELL_LOW),
                             loadI32F64(engineScratchLeftAddress(
                                 heapBase, state))) === 1) {
                    numericKey = 1;
                }
            }
        } else if (keyTag === RecordLayout.VALUE_TAG_REFERENCE) {
            key = keyPayload;
            var keyType = recordType(heapBase, key);
            if (keyType !== RecordLayout.HEAP_TYPE_STRING) return 0;
            keyIndex = propertyKeyIndexKernel(heapBase, key);
            if (keyIndex >= 0) numericKey = 1;
        } else {
            key = propertyNameReferenceKernel(heapBase, state, keyCell,
                stringSupport, enginePlatformServices(heapBase, state));
            if (key === 0) return 0;
        }

        /* Negative/fractional/nonfinite numeric keys require ToString; an
         * unsuccessful integer-index probe is not a missing-property result. */
        if (key === 0 && numericKey === 0) return 0;
        var current = valueCellReference(0, objectCell);
        var receiver = current;
        while (current !== 0) {
            var currentType = recordType(heapBase, current);
            if (stringWrapperOwnPropertyKeyKernel(heapBase, current, keyCell,
                    arrayLengthKey, stringSupport) === 1) {
                setValueCellTrue(targetCell);
                return 1;
            }
            var property = 0;
            var propertyAncestor = 0;
            if (currentType === RecordLayout.HEAP_TYPE_ARRAY) {
                if (numericKey === 1) {
                    var elements = arrayElements(heapBase, current);
                    var elementCount = vectorLength(heapBase, elements);
                    if (keyIndex < elementCount) {
                        var elementCell = vectorCellAddress(
                            heapBase, elements, keyIndex);
                        var elementTag = valueCellTag(0, elementCell);
                        if (elementTag !== 0) {
                            setValueCellTrue(targetCell);
                            return 1;
                        }
                    }
                } else if (key === arrayLengthKey) {
                    setValueCellTrue(targetCell);
                    return 1;
                }
                var currentArrayProperties = lastOwnPropertyEntryKernel(heapBase, current);
                var currentArrayPrototype = arrayPrototype(
                    heapBase, current);
                property = currentArrayProperties;
                propertyAncestor = currentArrayPrototype;
            } else if (currentType >= RecordLayout.HEAP_TYPE_OBJECT) {
                if (currentType <= RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                    var currentObjectProperties = lastOwnPropertyEntryKernel(heapBase, current);
                    var currentObjectPrototype = objectPrototype(
                        heapBase, current);
                    property = currentObjectProperties;
                    propertyAncestor = currentObjectPrototype;
                } else if (currentType === RecordLayout.HEAP_TYPE_REGEXP) {
                    var currentRegexpProperties = lastOwnPropertyEntryKernel(heapBase, current);
                    var currentRegexpPrototype = regexpPrototype(
                        heapBase, current);
                    property = currentRegexpProperties;
                    propertyAncestor = currentRegexpPrototype;
                } else if (currentType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                    if (numericKey === 1) {
                        var viewLength = bufferViewLength(heapBase, current);
                        if (keyIndex < viewLength) {
                            setValueCellTrue(targetCell);
                            return 1;
                        }
                    } else if (key === arrayLengthKey) {
                        setValueCellTrue(targetCell);
                        return 1;
                    }
                    var currentViewProperties = lastOwnPropertyEntryKernel(heapBase, current);
                    var currentViewPrototype = bufferViewPrototype(
                        heapBase, current);
                    property = currentViewProperties;
                    propertyAncestor = currentViewPrototype;
                } else return 0;
            } else return 0;

            if (numericKey === 0 || key !== 0) {
                /* Named membership uses the same guarded packed/linked
                 * lookup as reads and descriptors. Do not bypass optional
                 * indexes by maintaining a second prototype-list scan.
                 * A canonical numeric spelling already held as a string
                 * also has an exact lookup key; only raw numeric operands
                 * need the allocation-free decimal-index comparison below. */
                var namedEntry = 0;
                if (current === receiver) namedEntry = findOwnPropertyEntryKernel(heapBase, state, current, key);
                else namedEntry = findPrototypeOwnPropertyEntryKernel(heapBase, state, current, key);
                if (namedEntry !== 0) {
                    setValueCellTrue(targetCell);
                    return 1;
                }
            } else {
                while (property !== 0) {
                    var candidateKey = ownPropertyEntryKeyKernel(heapBase, current, property);
                    var numericMatches = propertyKeyMatchesIndexKernel(
                        heapBase, candidateKey, keyIndex);
                    if (numericMatches === 1) {
                        setValueCellTrue(targetCell);
                        return 1;
                    }
                    property = previousOwnPropertyEntryKernel(heapBase, current, property);
                }
            }
            current = propertyAncestor;
        }
        setValueCellFalse(targetCell);
        return 1;
    }

    var exports = {descriptorFieldNames: descriptorFieldNames,
      EnumerationMode: EnumerationMode,
      PropertyDeleteResult: PropertyDeleteResult,
      descriptorFieldIndices: descriptorFieldIndices,
      constants: {STRING_PROPERTY_KEY_UNSUPPORTED: STRING_PROPERTY_KEY_UNSUPPORTED,
                  DESCRIPTOR_FIELD_NEEDS_CALLBACK: DESCRIPTOR_FIELD_NEEDS_CALLBACK,
                  DESCRIPTOR_KIND_FIELDS: DESCRIPTOR_KIND_FIELDS,
                  DESCRIPTOR_RESULT_FIELDS: DESCRIPTOR_RESULT_FIELDS}, functions: {
        nonnegativeNumericPropertyKeyKernel: nonnegativeNumericPropertyKeyKernel,
        nonnegativeStringIndexPropertyKeyKernel: nonnegativeStringIndexPropertyKeyKernel,
        negativeNumericPropertyKeyKernel: negativeNumericPropertyKeyKernel,
        propertyNameReferenceKernel: propertyNameReferenceKernel,
        propertyKeyMatchesIndexKernel: propertyKeyMatchesIndexKernel,
        propertyKeyIndexKernel: propertyKeyIndexKernel,
        arrayIndexWordKernel: arrayIndexWordKernel,
        hasPropertyKernel: hasPropertyKernel,
        hasEnumerationKeyKernel: hasEnumerationKeyKernel,
        arrayHasOwnElementKernel: arrayHasOwnElementKernel,
        descriptorRequestedAttributesCellsKernel: descriptorRequestedAttributesCellsKernel,
        enumerationOwnEntryIncludedKernel: enumerationOwnEntryIncludedKernel,
        enumerationArrayIndexIncludedKernel: enumerationArrayIndexIncludedKernel,
        stringVirtualPropertyKindKernel: stringVirtualPropertyKindKernel,
        stringWrapperOwnPropertyKeyKernel: stringWrapperOwnPropertyKeyKernel,
        stringVirtualPropertyValueKernel: stringVirtualPropertyValueKernel,
        stringIndexedValueKernel: stringIndexedValueKernel,
        readBufferViewElementKernel: readBufferViewElementKernel,
        objectIsExtensibleKernel: objectIsExtensibleKernel,
        descriptorDataFieldCellKernel: descriptorDataFieldCellKernel,
        stringOwnPropertyKeyKernel: stringOwnPropertyKeyKernel,
        objectExtensibilityKernel: objectExtensibilityKernel,
        objectOwnPropertyDescriptorKernel: objectOwnPropertyDescriptorKernel,
        objectClassIndexKernel: objectClassIndexKernel,
        objectToStringKernel: objectToStringKernel,
        defineLiteralDataKernel: defineLiteralDataKernel,
        dataMethodIntrinsicKernel: dataMethodIntrinsicKernel,
        arrayBuiltinStringKernel: arrayBuiltinStringKernel,
        arrayDefaultPrimitiveKernel: arrayDefaultPrimitiveKernel,
        defaultAdditionPrimitiveKernel: defaultAdditionPrimitiveKernel,
        propertyStringKeyReferenceKernel: propertyStringKeyReferenceKernel,
        indexedOwnPropertyDescriptorKernel: indexedOwnPropertyDescriptorKernel,
        enumerationKeyVisibleKernel: enumerationKeyVisibleKernel,
        enumerationOwnCountKernel: enumerationOwnCountKernel,
        objectPrototypeReferenceKernel: objectPrototypeReferenceKernel,
        objectReferenceIsObjectKernel: objectReferenceIsObjectKernel,
        objectIsPrototypeOfKernel: objectIsPrototypeOfKernel
    }};
    root.GuestVMObjectOperationsKernel = exports;
    if (typeof module !== "undefined" && module.exports) module.exports = exports;
}(this));
