/* Lexical environment lookup, execution-context this and catch scope.
 * Scope data owns a catch/self-name string or a with/eval binding object;
 * flags distinguish those uses. Detached arguments have a separate traced
 * bitmap edge, so modifying arguments cannot overwrite eval bindings. */
(function (root) {
    /* `this` belongs to the nearest function activation, not to a with or
     * catch binding object. Eval shares that activation's already-normalized
     * cell, including strict undefined and a sloppy primitive's one wrapper.
     * Zero means global code with no enclosing function this binding. */
    function environmentThisCellKernel(heapBase, environment) {
        while (environment !== 0) {
            var program = environmentProgram(heapBase, environment);
            if (program !== 0) {
                var slot = programThisSlot(heapBase, program);
                if (slot >= 0) return environmentCellAddress(heapBase, environment, slot);
            }
            environment = environmentParent(heapBase, environment);
        }
        return 0;
    }
    /* Return a binding's value-cell address, zero for an unresolved name, or
     * LEXICAL_LOOKUP_UNSUPPORTED if an object environment requires ordinary
     * HasProperty/Get processing. Never silently skip an unknown scope. */
    function resolveNamedBindingCellKernel(heapBase, state, environment, name) {
        while (environment !== 0) {
            var catchName = environmentBindingNameKernel(heapBase, environment);
            if (catchName !== 0) {
                if (stringKeysEqualKernel(heapBase, catchName, name) === 1) {
                    return environmentCellAddress(heapBase, environment, 0);
                }
            } else {
                var bindingObject = environmentObjectKernel(heapBase, environment);
                while (bindingObject !== 0) {
                    /* Ordinary data-only object environments cover eval's
                     * added variables and common with scopes. Accessors and
                     * exotic virtual properties require the full operation. */
                    if (recordType(heapBase, bindingObject) !== HEAP_TYPE_OBJECT) return LEXICAL_LOOKUP_UNSUPPORTED;
                    var entry = findOwnPropertyEntryKernel(heapBase, state, bindingObject, name);
                    if (entry !== 0) {
                        if ((ownPropertyEntryAttributesKernel(heapBase, bindingObject, entry) & PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return LEXICAL_LOOKUP_UNSUPPORTED;
                        return ownPropertyEntryValueCellKernel(heapBase, bindingObject, entry);
                    }
                    bindingObject = objectPrototypeReferenceKernel(heapBase, bindingObject);
                }
                var localCell = environmentNamedSlotCellKernel(heapBase, environment, name);
                if (localCell !== 0) return localCell;
            }
            environment = environmentParent(heapBase, environment);
        }
        return 0;
    }

    function environmentBindingNameKernel(heapBase, environment) {
        if ((recordFlags(heapBase, environment) & ENVIRONMENT_SINGLE_BINDING_FLAG) !== 0) {
            return environmentScopeData(heapBase, environment);
        }
        return 0;
    }

    /* Declarative activation slots have one layout owner. Object-environment
     * membership is deliberately separate: it uses HasProperty, not this map. */
    function prepareProgramBindingIndexKernel(heapBase, state, program) {
        /* Register-only activations have no declarative slot cells for this
         * lookup. Do not build an index that can never be consumed. */
        if (programBindingRegisters(heapBase, program) !== 0) return 1;
        if (programBindingIndex(heapBase, program) !== 0) return 1;
        var count = programBindingCount(heapBase, program);
        if (count < RecordLayout.PROGRAM_BINDING_INDEX_MINIMUM_NAMES) return 1;
        var names = programBindingNames(heapBase, program);
        if (names === 0 || vectorLength(heapBase, names) !== count) return 1;
        /* An embedding can supply an incomplete table while adopting a
         * program. Leave it on the validating linear path until complete. */
        var slot = 0;
        while (slot < count) {
            var cell = vectorCellAddress(heapBase, names, slot);
            if (valueCellTag(0, cell) !== VALUE_TAG_REFERENCE) return 1;
            if (recordType(heapBase, valueCellReference(0, cell)) !== HEAP_TYPE_STRING) return 1;
            slot++;
        }
        var capacity = 1;
        while (capacity < count * 2) capacity = capacity * 2;
        var bytes = integerVectorRecordBytesKernel(capacity);
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var table = engineHeapBump(heapBase, state);
        var initialized = initializeIntegerVectorKernel(heapBase, table, capacity, 0);
        var mask = capacity - 1;
        slot = 0;
        while (slot < count) {
            var name = valueCellReference(0, vectorCellAddress(heapBase, names, slot));
            var bucket = stringKeyHashKernel(heapBase, name) & mask;
            var entry = integerVectorValue(heapBase, table, bucket);
            while (entry !== 0) {
                var previousName = valueCellReference(0,
                    vectorCellAddress(heapBase, names, entry - 1));
                if (stringKeysEqualKernel(heapBase, previousName, name) === 1) break;
                bucket = (bucket + 1) & mask;
                entry = integerVectorValue(heapBase, table, bucket);
            }
            /* Duplicate names retain the first slot, like the linear scan. */
            if (entry === 0) setIntegerVectorValue(heapBase, table, bucket, slot + 1);
            slot++;
        }
        setEngineHeapBump(heapBase, state, table + initialized);
        setProgramBindingIndex(heapBase, program, table);
        return 1;
    }

    function environmentNamedSlotCellKernel(heapBase, environment, name) {
        var count = environmentCount(heapBase, environment);
        if (count === 0) return 0;
        var program = environmentProgram(heapBase, environment);
        if (program === 0) return LEXICAL_LOOKUP_UNSUPPORTED;
        var names = programBindingNames(heapBase, program);
        if (names === 0 || vectorLength(heapBase, names) !== count) return LEXICAL_LOOKUP_UNSUPPORTED;
        var table = programBindingIndex(heapBase, program);
        if (table !== 0) {
            var mask = integerVectorLength(heapBase, table) - 1;
            var bucket = stringKeyHashKernel(heapBase, name) & mask;
            var entry = integerVectorValue(heapBase, table, bucket);
            while (entry !== 0) {
                var indexedName = valueCellReference(0,
                    vectorCellAddress(heapBase, names, entry - 1));
                if (stringKeysEqualKernel(heapBase, indexedName, name) === 1) {
                    return environmentCellAddress(heapBase, environment, entry - 1);
                }
                bucket = (bucket + 1) & mask;
                entry = integerVectorValue(heapBase, table, bucket);
            }
            return 0;
        }
        var index = 0;
        while (index < count) {
            var key = vectorCellAddress(heapBase, names, index);
            if (valueCellTag(0, key) !== VALUE_TAG_REFERENCE) return LEXICAL_LOOKUP_UNSUPPORTED;
            if (stringKeysEqualKernel(heapBase, valueCellReference(0, key), name) === 1) {
                return environmentCellAddress(heapBase, environment, index);
            }
            index++;
        }
        return 0;
    }

    /* ImplicitThisValue belongs to the object environment, not whichever
     * prototype owns the property. HasProperty does not invoke getters.
     * Stop at declarative bindings too: they shadow outer with objects. */
    function namedBindingObjectKernel(heapBase, state, environment, nameCell, stringSupport, receiverOnly) {
        var name = valueCellReference(0, nameCell);
        var objectCell = engineScratchLeftAddress(heapBase, state);
        var foundCell = engineScratchRightAddress(heapBase, state);
        var lengthKey = valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
            RUNTIME_SUPPORT_ARGUMENTS_LENGTH_KEY));
        while (environment !== 0) {
            var object = environmentObjectKernel(heapBase, environment);
            if (object !== 0) {
                setValueCellReference(objectCell, object);
                if (hasPropertyKernel(heapBase, state, foundCell, nameCell, objectCell,
                        lengthKey, stringSupport) === 0) return LEXICAL_LOOKUP_UNSUPPORTED;
                if (valueCellTag(0, foundCell) === VALUE_TAG_TRUE) {
                    if (receiverOnly === 0 ||
                            (recordFlags(heapBase, environment) & ENVIRONMENT_PROVIDE_THIS_FLAG) !== 0) return object;
                    return 0;
                }
            }
            var catchName = environmentBindingNameKernel(heapBase, environment);
            if (catchName !== 0) {
                if (stringKeysEqualKernel(heapBase, catchName, name) === 1) return 0;
            } else {
                var localCell = environmentNamedSlotCellKernel(heapBase, environment, name);
                if (localCell === LEXICAL_LOOKUP_UNSUPPORTED) return LEXICAL_LOOKUP_UNSUPPORTED;
                if (localCell !== 0) return 0;
            }
            environment = environmentParent(heapBase, environment);
        }
        return 0;
    }

    function environmentObjectKernel(heapBase, environment) {
        if ((recordFlags(heapBase, environment) & ENVIRONMENT_SINGLE_BINDING_FLAG) !== 0) {
            return 0;
        }
        return environmentScopeData(heapBase, environment);
    }

    function allocateObjectEnvironmentKernel(heapBase, state, parent, object) {
        if (reserveNativeAllocationKernel(heapBase, state, ENVIRONMENT_FIXED_BYTES) === 0) return 0;
        var environment = engineHeapBump(heapBase, state);
        setRecordType(heapBase, environment, HEAP_TYPE_ENVIRONMENT);
        setRecordSize(heapBase, environment, ENVIRONMENT_FIXED_BYTES);
        setRecordMark(heapBase, environment, 0);
        setRecordFlags(heapBase, environment, ENVIRONMENT_PROVIDE_THIS_FLAG);
        setEnvironmentParent(heapBase, environment, parent);
        setEnvironmentCount(heapBase, environment, 0);
        setEnvironmentProgram(heapBase, environment, 0);
        setEnvironmentScopeData(heapBase, environment, object);
        setEnvironmentArgumentMap(heapBase, environment, 0);
        setEnvironmentPadding(heapBase, environment, 0);
        setEngineHeapBump(heapBase, state, environment + ENVIRONMENT_FIXED_BYTES);
        return environment;
    }

    /* The caller keeps name/initialValue reachable until publication. No
     * collection happens during construction: an allocation failure returns
     * before any handler or active-environment state has been changed. */
    function allocateCatchEnvironmentKernel(heapBase, state, parent, name, initialValue) {
        var bytes = ENVIRONMENT_FIXED_BYTES + VALUE_CELL_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        return initializeCatchEnvironmentKernel(heapBase, state, parent, name, initialValue);
    }

    /* Commit into already reserved space. Raised errors reserve their object
     * and lexical catch binding together; neither initializer may switch the
     * arena after that compound reservation. No collection or callback here. */
    function initializeCatchEnvironmentKernel(heapBase, state, parent, name, initialValue) {
        var bytes = ENVIRONMENT_FIXED_BYTES + VALUE_CELL_BYTES;
        var environment = engineHeapBump(heapBase, state);
        setRecordType(heapBase, environment, HEAP_TYPE_ENVIRONMENT);
        setRecordSize(heapBase, environment, bytes);
        setRecordMark(heapBase, environment, 0);
        setRecordFlags(heapBase, environment, ENVIRONMENT_SINGLE_BINDING_FLAG);
        setEnvironmentParent(heapBase, environment, parent);
        setEnvironmentCount(heapBase, environment, 1);
        setEnvironmentProgram(heapBase, environment, 0);
        setEnvironmentScopeData(heapBase, environment, name);
        setEnvironmentArgumentMap(heapBase, environment, 0);
        setEnvironmentPadding(heapBase, environment, 0);
        copyValueCell(environmentCellAddress(heapBase, environment, 0), initialValue);
        setEngineHeapBump(heapBase, state, environment + bytes);
        return environment;
    }

    function argumentMappingDetachedKernel(heapBase, environment, index) {
        if ((recordFlags(heapBase, environment) & ENVIRONMENT_DETACHED_ARGUMENTS_FLAG) === 0) return 0;
        var map = environmentArgumentMap(heapBase, environment);
        var word = divideI32(index, ARGUMENT_MAPPING_WORD_BITS);
        if (word >= integerVectorLength(heapBase, map)) return 0;
        var bit = index % ARGUMENT_MAPPING_WORD_BITS;
        if ((integerVectorValue(heapBase, map, word) & (1 << bit)) !== 0) return 1;
        return 0;
    }

    /* Lazily create the detached-index set. Ordinary calls and unmodified
     * arguments objects pay no allocation or per-parameter map cost. */
    function detachArgumentMappingKernel(heapBase, state, array, index) {
        var environment = arrayReserved(heapBase, array);
        if (environment === 0 || environment === ARGUMENTS_UNMAPPED_ENVIRONMENT) return 1;
        if (index < 0) return 1;
        var program = environmentProgram(heapBase, environment);
        if (program === 0) return 1;
        var count = integerVectorLength(heapBase, programParameterSlots(heapBase, program));
        if (index >= count) return 1;
        var flags = recordFlags(heapBase, environment);
        var map = environmentArgumentMap(heapBase, environment);
        if ((flags & ENVIRONMENT_DETACHED_ARGUMENTS_FLAG) === 0) {
            var words = divideI32(count + ARGUMENT_MAPPING_WORD_BITS - 1, ARGUMENT_MAPPING_WORD_BITS);
            var bytes = integerVectorRecordBytesKernel(words);
            if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
            map = engineHeapBump(heapBase, state);
            var initializedBytes = initializeIntegerVectorKernel(heapBase, map, words, 0);
            setEngineHeapBump(heapBase, state, map + initializedBytes);
            setEnvironmentArgumentMap(heapBase, environment, map);
            setRecordFlags(heapBase, environment, flags | ENVIRONMENT_DETACHED_ARGUMENTS_FLAG);
        }
        var word = divideI32(index, ARGUMENT_MAPPING_WORD_BITS);
        var bit = index % ARGUMENT_MAPPING_WORD_BITS;
        setIntegerVectorValue(heapBase, map, word,
            integerVectorValue(heapBase, map, word) | (1 << bit));
        return 1;
    }

    var exports = {functions: {
        environmentThisCellKernel: environmentThisCellKernel,
        namedBindingObjectKernel: namedBindingObjectKernel,
        environmentNamedSlotCellKernel: environmentNamedSlotCellKernel,
        prepareProgramBindingIndexKernel: prepareProgramBindingIndexKernel,
        allocateObjectEnvironmentKernel: allocateObjectEnvironmentKernel,
        resolveNamedBindingCellKernel: resolveNamedBindingCellKernel,
        argumentMappingDetachedKernel: argumentMappingDetachedKernel,
        detachArgumentMappingKernel: detachArgumentMappingKernel,
        environmentBindingNameKernel: environmentBindingNameKernel,
        environmentObjectKernel: environmentObjectKernel,
        allocateCatchEnvironmentKernel: allocateCatchEnvironmentKernel,
        initializeCatchEnvironmentKernel: initializeCatchEnvironmentKernel
    }};
    root.GuestVMLexicalEnvironmentKernel = exports;
    if (typeof module !== "undefined" && module.exports) module.exports = exports;
}(this));
