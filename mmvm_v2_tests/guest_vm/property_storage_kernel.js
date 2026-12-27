/* Named properties in the compiled interpreter. Ordinary objects own packed,
 * insertion-ordered entries; other record kinds retain their legacy named
 * lists. Entry IDs are owner-relative slots, never persistent cell addresses.
 * Every function is ordinary kernel-dialect JS compiled by the shared pipeline. */
(function (root) {
    /* Private RegExp recompilation publishes a fresh validated factory
     * result into the existing receiver. Both records use linked descriptors.
     * Preflight all immutable public mirrors before changing anything; copy
     * only those mirrors, never the property chain, prototype or lastIndex.
     * No allocation, callback or collection can occur inside this operation. */
    function replaceRegExpContentsKernel(heapBase, target, replacement) {
        if (recordType(heapBase, target) !== HEAP_TYPE_REGEXP ||
                recordType(heapBase, replacement) !== HEAP_TYPE_REGEXP) return 0;
        var sourceEntry = lastOwnPropertyEntryKernel(heapBase, replacement);
        var targetEntry = 0;
        while (sourceEntry !== 0) {
            if (ownPropertyEntryAttributesKernel(heapBase, replacement, sourceEntry) === 0) {
                targetEntry = findLinkedPropertyEntryKernel(heapBase, target,
                    ownPropertyEntryKeyKernel(heapBase, replacement, sourceEntry));
                if (targetEntry === 0 ||
                        ownPropertyEntryAttributesKernel(heapBase, target, targetEntry) !== 0) return 0;
            }
            sourceEntry = previousOwnPropertyEntryKernel(heapBase, replacement, sourceEntry);
        }
        sourceEntry = lastOwnPropertyEntryKernel(heapBase, replacement);
        while (sourceEntry !== 0) {
            if (ownPropertyEntryAttributesKernel(heapBase, replacement, sourceEntry) === 0) {
                targetEntry = findLinkedPropertyEntryKernel(heapBase, target,
                    ownPropertyEntryKeyKernel(heapBase, replacement, sourceEntry));
                copyValueCell(ownPropertyEntryValueCellKernel(heapBase, target, targetEntry),
                    ownPropertyEntryValueCellKernel(heapBase, replacement, sourceEntry));
            }
            sourceEntry = previousOwnPropertyEntryKernel(heapBase, replacement, sourceEntry);
        }
        setRegexpPattern(heapBase, target, regexpPattern(heapBase, replacement));
        setRegexpFlags(heapBase, target, regexpFlags(heapBase, replacement));
        return 1;
    }

    /* Entry representations differ: ordinary objects use packed owner-local
     * slots and their optional index/cache; functions and other kinds retain
     * linked descriptors. Never feed a linked descriptor address to a packed
     * storage cache hint, even when a previous lookup happened to work. */
    function findOwnPropertyEntryKernel(heapBase, state, owner, key) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            return findCachedOwnObjectPropertyKernel(heapBase, state, owner, key,
                PROPERTY_INDEX_MINIMUM_PROPERTIES);
        }
        return findLinkedPropertyEntryKernel(heapBase, owner, key);
    }

    function findPrototypeOwnPropertyEntryKernel(heapBase, state, owner, key) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            return findCachedOwnObjectPropertyKernel(heapBase, state, owner, key,
                PROPERTY_INDEX_MINIMUM_PROTOTYPE_PROPERTIES);
        }
        return findLinkedPropertyEntryKernel(heapBase, owner, key);
    }

    function findLinkedPropertyEntryKernel(heapBase, owner, key) {
        var entry = lastOwnPropertyEntryKernel(heapBase, owner);
        while (entry !== 0) {
            if (stringKeysEqualKernel(heapBase,
                    ownPropertyEntryKeyKernel(heapBase, owner, entry), key) === 1) return entry;
            entry = previousOwnPropertyEntryKernel(heapBase, owner, entry);
        }
        return 0;
    }

    function ownPropertyEpochKernel(heapBase, owner) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            var storage = objectPropertyHead(heapBase, owner);
            if (storage === 0) return 0;
            return recordFlags(heapBase, storage);
        }
        return recordFlags(heapBase, owner);
    }

    function ownPropertyEntryDescriptorKernel(heapBase, owner, entry) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            return propertyStorageDescriptorAt(heapBase,
                objectPropertyHead(heapBase, owner), entry - 1);
        }
        return legacyPropertyDescriptorAddress(heapBase, entry);
    }

    function ownPropertyEntryAttributesKernel(heapBase, owner, entry) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        return propertyDescriptorAttributes(0, descriptor);
    }

    function ownPropertyEntryValueCellKernel(heapBase, owner, entry) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        return propertyDescriptorValueCell(0, descriptor);
    }

    function ownPropertyEntryKeyKernel(heapBase, owner, entry) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        return propertyDescriptorKey(0, descriptor);
    }

    function ownPropertyEntrySetterKernel(heapBase, owner, entry) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        return propertyDescriptorSetter(0, descriptor);
    }

    function setOwnPropertyEntryKeyKernel(heapBase, owner, entry, key) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        setPropertyDescriptorKey(0, descriptor, key);
        return 0;
    }

    function setOwnPropertyEntryAttributesKernel(heapBase, owner, entry, attributes) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        setPropertyDescriptorAttributes(0, descriptor, attributes);
        return 0;
    }

    function setOwnPropertyEntrySetterKernel(heapBase, owner, entry, setter) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        setPropertyDescriptorSetter(0, descriptor, setter);
        return 0;
    }

    function previousOwnPropertyEntryKernel(heapBase, owner, entry) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            var storage = objectPropertyHead(heapBase, owner);
            entry = entry - 1;
            while (entry > 0) {
                if (propertyStorageKeyAt(heapBase, storage, entry - 1) !== 0) return entry;
                entry = entry - 1;
            }
            return 0;
        }
        return propertyNext(heapBase, entry);
    }

    function lastOwnPropertyEntryKernel(heapBase, owner) {
        var type = recordType(heapBase, owner);
        if (type === HEAP_TYPE_OBJECT) {
            var storage = objectPropertyHead(heapBase, owner);
            if (storage === 0) return 0;
            return previousOwnPropertyEntryKernel(heapBase, owner,
                propertyStorageLength(heapBase, storage) + 1);
        }
        if (type === HEAP_TYPE_REGEXP) return regexpPropertyHead(heapBase, owner);
        if (type === HEAP_TYPE_BUFFER_VIEW) return bufferViewPropertyHead(heapBase, owner);
        return objectPropertyHead(heapBase, owner);
    }

    function setOwnPropertyStorageKernel(heapBase, owner, storage) {
        var type = recordType(heapBase, owner);
        if (type === HEAP_TYPE_REGEXP) setRegexpPropertyHead(heapBase, owner, storage);
        else if (type === HEAP_TYPE_BUFFER_VIEW) setBufferViewPropertyHead(heapBase, owner, storage);
        else setObjectPropertyHead(heapBase, owner, storage);
        return 0;
    }

    function initializePropertyStorageKernel(heapBase, storage, capacity, length) {
        setRecordType(heapBase, storage, HEAP_TYPE_PROPERTY_STORAGE);
        setRecordSize(heapBase, storage,
            PROPERTY_STORAGE_RECORD_BYTES + capacity * PROPERTY_STORAGE_ENTRY_BYTES);
        setRecordMark(heapBase, storage, 0);
        setRecordFlags(heapBase, storage, 0);
        setPropertyStorageLength(heapBase, storage, length);
        setPropertyStorageCapacity(heapBase, storage, capacity);
        setPropertyStorageLiveCount(heapBase, storage, length);
        setPropertyStorageHashIndex(heapBase, storage, 0);
        var index = 0;
        while (index < capacity) {
            setPropertyStorageKeyAt(heapBase, storage, index, 0);
            setPropertyStorageAttributesAt(heapBase, storage, index, 0);
            setPropertyStorageSetterAt(heapBase, storage, index, 0);
            setPropertyStoragePaddingAt(heapBase, storage, index, 0);
            setValueCellUndefined(propertyStorageValueCellAt(heapBase, storage, index));
            index = index + 1;
        }
        return storage;
    }

    /* Bulk constructors reserve the object and its entries together. Publish
     * a fully initialized backing before their owner-aware descriptor writes.
     * They use exact capacity, not individually allocated property records. */
    function initializeOwnPropertyStorageKernel(heapBase, owner, storage, count) {
        initializePropertyStorageKernel(heapBase, storage, count, count);
        setObjectPropertyHead(heapBase, owner, storage);
        return 1;
    }

    function initializeOwnDataEntryKernel(heapBase, owner, entry, keyCell,
                                          attributes, valueReference) {
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, owner, entry);
        setPropertyDescriptorKey(0, descriptor, valueCellReference(0, keyCell));
        setPropertyDescriptorAttributes(0, descriptor, attributes);
        setPropertyDescriptorSetter(0, descriptor, 0);
        setValueCellReference(propertyDescriptorValueCell(0, descriptor), valueReference);
        return 1;
    }

    /* Replaced private backings can be retired unless a saved context still
     * owns their record boundaries. Clear unpinned payloads first: copied
     * FFI values must not survive as stale
     * process addresses in a ready-to-run heap image. They become ordinary
     * free records, reclaimed by the normal allocator/collector rebuild. */
    function retirePropertyRecordKernel(heapBase, state, record) {
        if ((recordFlags(heapBase, record) & PROPERTY_RECORD_SNAPSHOT_PIN) !== 0) return 0;
        var bytes = recordSize(heapBase, record) - HEAP_HEADER_BYTES;
        var memsetPointer = platformMemsetPointer(heapBase,
            enginePlatformServices(heapBase, state));
        if (memsetPointer !== 0) {
            callNativeI32(memsetPointer, recordPayloadAddress(heapBase, record), 0, bytes);
        } else {
            var word = 0;
            while (word * HEAP_WORD_BYTES < bytes) {
                setRecordPayloadWord(heapBase, record, word, 0);
                word = word + 1;
            }
        }
        setRecordType(heapBase, record, HEAP_TYPE_FREE);
        setRecordFlags(heapBase, record, 0);
        /* FREE headers reuse the mark word as their allocator link. Publish
         * retirement in the ownership domain, not just in the record graph. */
        setFreeRecordNext(heapBase, record, engineNativeRetiredRegion(heapBase, state));
        setEngineNativeRetiredRegion(heapBase, state, record);
        return 0;
    }

    function discardPropertyStorageIndexKernel(heapBase, state, storage) {
        var index = propertyStorageHashIndex(heapBase, storage);
        if (index !== 0) {
            setPropertyStorageHashIndex(heapBase, storage, 0);
            retirePropertyRecordKernel(heapBase, state, index);
        }
        return 0;
    }

    function nextPropertyStorageEpochKernel(heapBase, storage) {
        var flags = recordFlags(heapBase, storage);
        return (flags & PROPERTY_RECORD_SNAPSHOT_PIN) |
            ((flags + 1) & PROPERTY_STORAGE_EPOCH_MASK);
    }

    function propertyIndexFindKernel(heapBase, index, key, hash) {
        var storage = propertyIndexHead(heapBase, index);
        var capacity = propertyIndexCapacity(heapBase, index);
        var bucket = hash & (capacity - 1);
        var probes = 0;
        while (probes < capacity) {
            var entry = propertyIndexSlot(heapBase, index, bucket);
            if (entry === 0) return 0;
            if (stringKeysEqualKernel(heapBase,
                    propertyStorageKeyAt(heapBase, storage, entry - 1), key) === 1) return entry;
            bucket = (bucket + 1) & (capacity - 1);
            probes = probes + 1;
        }
        return PROPERTY_INDEX_UNAVAILABLE;
    }

    function propertyIndexInsertKernel(heapBase, index, entry) {
        var storage = propertyIndexHead(heapBase, index);
        var capacity = propertyIndexCapacity(heapBase, index);
        var key = propertyStorageKeyAt(heapBase, storage, entry - 1);
        var bucket = stringKeyHashKernel(heapBase, key) & (capacity - 1);
        var probes = 0;
        while (probes < capacity) {
            if (propertyIndexSlot(heapBase, index, bucket) === 0) {
                setPropertyIndexSlot(heapBase, index, bucket, entry);
                return 1;
            }
            bucket = (bucket + 1) & (capacity - 1);
            probes = probes + 1;
        }
        return 0;
    }

    /* Remove a bucket without tombstones or allocation. Reinsert only the
     * following occupied cluster so each surviving key remains reachable
     * from its original hash bucket. Entry IDs and enumeration order stay
     * unchanged. A malformed/stale accelerator may always be discarded. */
    function propertyIndexRemoveKernel(heapBase, storage, index, entry) {
        if (propertyIndexHead(heapBase, index) !== storage ||
                propertyIndexVersion(heapBase, index) !== recordFlags(heapBase, storage)) return 0;
        var capacity = propertyIndexCapacity(heapBase, index);
        var mask = capacity - 1;
        var key = propertyStorageKeyAt(heapBase, storage, entry - 1);
        var bucket = stringKeyHashKernel(heapBase, key) & mask;
        var probes = 0;
        while (probes < capacity) {
            var candidate = propertyIndexSlot(heapBase, index, bucket);
            if (candidate === 0) return 0;
            if (candidate === entry) break;
            bucket = (bucket + 1) & mask;
            probes = probes + 1;
        }
        if (probes === capacity) return 0;
        setPropertyIndexSlot(heapBase, index, bucket, 0);
        bucket = (bucket + 1) & mask;
        probes = 0;
        while (probes < capacity) {
            var displaced = propertyIndexSlot(heapBase, index, bucket);
            if (displaced === 0) {
                setPropertyIndexCount(heapBase, index, propertyIndexCount(heapBase, index) - 1);
                return 1;
            }
            setPropertyIndexSlot(heapBase, index, bucket, 0);
            if (propertyIndexInsertKernel(heapBase, index, displaced) === 0) return 0;
            bucket = (bucket + 1) & mask;
            probes = probes + 1;
        }
        return 0;
    }

    /* Allocation-free lookup after the caller has prepared an optional index.
     * Index construction belongs to the active allocator, not to this read.
     * Keys may be noninterned equal strings, slices, ropes or mixed encodings.
     * A hash match is never sufficient to establish equality. */
    function findPropertyStorageEntryKernel(heapBase, storage, key, index, hash) {
        if (index !== 0) {
            return propertyIndexFindKernel(heapBase, index, key, hash);
        }
        var slot = propertyStorageLength(heapBase, storage);
        var keyLength = stringLength(heapBase, key);
        while (slot > 0) {
            var candidate = propertyStorageKeyAt(heapBase, storage, slot - 1);
            if (candidate === key) return slot;
            if (candidate !== 0 && stringLength(heapBase, candidate) === keyLength &&
                    stringKeyHashKernel(heapBase, candidate) === hash &&
                    stringKeysEqualKernel(heapBase, candidate, key) === 1) return slot;
            slot = slot - 1;
        }
        return 0;
    }

    function prepareObjectPropertyIndexKernel(heapBase, state, object) {
        return prepareObjectPropertyIndexWithMinimumKernel(heapBase, state, object,
            PROPERTY_INDEX_MINIMUM_PROPERTIES);
    }

    function prepareObjectPropertyIndexWithMinimumKernel(heapBase, state, object, minimumProperties) {
        var storage = objectPropertyHead(heapBase, object);
        if (storage === 0) return 0;
        var index = propertyStorageHashIndex(heapBase, storage);
        if (index !== 0) {
            if (propertyIndexVersion(heapBase, index) === recordFlags(heapBase, storage)) return index;
            discardPropertyStorageIndexKernel(heapBase, state, storage);
        }
        var count = propertyStorageLiveCount(heapBase, storage);
        if (count < minimumProperties) return 0;
        var capacity = minimumProperties * 2;
        while (capacity < count * 2) capacity = capacity * 2;
        var bytes = PROPERTY_INDEX_RECORD_BYTES + capacity * HEAP_WORD_BYTES;
        /* Reuse another available arena when this one is too small. An
         * optional accelerator still never forces collection or changes the
         * instruction's allocation-failure status. Limiting it to the current
         * arena silently disabled indexing on large dictionaries. */
        var previousFailure = engineAllocationFailed(heapBase, state);
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) {
            setEngineAllocationFailed(heapBase, state, previousFailure);
            return 0;
        }
        index = engineHeapBump(heapBase, state);
        setRecordType(heapBase, index, HEAP_TYPE_PROPERTY_INDEX);
        setRecordSize(heapBase, index, bytes);
        setRecordMark(heapBase, index, 0);
        setRecordFlags(heapBase, index, 0);
        setPropertyIndexHead(heapBase, index, storage);
        setPropertyIndexVersion(heapBase, index, recordFlags(heapBase, storage));
        setPropertyIndexCount(heapBase, index, count);
        setPropertyIndexCapacity(heapBase, index, capacity);
        var memsetPointer = platformMemsetPointer(heapBase,
            enginePlatformServices(heapBase, state));
        if (memsetPointer !== 0) {
            callNativeI32(memsetPointer, propertyIndexSlotsAddress(heapBase, index),
                0, capacity * HEAP_WORD_BYTES);
        } else {
            var bucket = 0;
            while (bucket < capacity) {
                setPropertyIndexSlot(heapBase, index, bucket, 0);
                bucket = bucket + 1;
            }
        }
        setEngineHeapBump(heapBase, state, index + bytes);
        var entry = 1;
        var length = propertyStorageLength(heapBase, storage);
        while (entry <= length) {
            if (propertyStorageKeyAt(heapBase, storage, entry - 1) !== 0) {
                if (propertyIndexInsertKernel(heapBase, index, entry) === 0) return 0;
            }
            entry = entry + 1;
        }
        setPropertyStorageHashIndex(heapBase, storage, index);
        return index;
    }

    function indexedOwnObjectPropertyKernel(heapBase, state, object, key, hash, minimumProperties) {
        if (recordType(heapBase, object) === HEAP_TYPE_OBJECT) {
            var storage = objectPropertyHead(heapBase, object);
            if (storage === 0) return 0;
            var index = prepareObjectPropertyIndexWithMinimumKernel(heapBase, state, object, minimumProperties);
            var found = findPropertyStorageEntryKernel(heapBase, storage, key, index, hash);
            if (found !== PROPERTY_INDEX_UNAVAILABLE) return found;
            setPropertyStorageHashIndex(heapBase, storage, 0);
            return findPropertyStorageEntryKernel(heapBase, storage, key, 0, hash);
        }
        return findLinkedPropertyEntryKernel(heapBase, object, key);
    }

    function growOwnPropertyStorageKernel(heapBase, state, owner) {
        var old = objectPropertyHead(heapBase, owner);
        var capacity = PROPERTY_STORAGE_INITIAL_CAPACITY;
        var length = 0;
        var live = 0;
        if (old !== 0) {
            capacity = propertyStorageCapacity(heapBase, old);
            length = propertyStorageLength(heapBase, old);
            live = propertyStorageLiveCount(heapBase, old);
            if (length < capacity) return old;
            if (capacity === 0) capacity = PROPERTY_STORAGE_INITIAL_CAPACITY;
            if (live * 2 > length) {
                var growth = capacity >> 1;
                if (growth < 1) growth = 1;
                capacity = capacity + growth;
            }
        }
        var bytes = PROPERTY_STORAGE_RECORD_BYTES + capacity * PROPERTY_STORAGE_ENTRY_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var storage = engineHeapBump(heapBase, state);
        initializePropertyStorageKernel(heapBase, storage, capacity, live);
        var destination = 0;
        var source = 0;
        while (source < length) {
            var key = propertyStorageKeyAt(heapBase, old, source);
            if (key !== 0) {
                setPropertyStorageKeyAt(heapBase, storage, destination, key);
                setPropertyStorageAttributesAt(heapBase, storage, destination,
                    propertyStorageAttributesAt(heapBase, old, source));
                setPropertyStorageSetterAt(heapBase, storage, destination,
                    propertyStorageSetterAt(heapBase, old, source));
                copyValueCell(propertyStorageValueCellAt(heapBase, storage, destination),
                    propertyStorageValueCellAt(heapBase, old, source));
                destination = destination + 1;
            }
            source = source + 1;
        }
        if (old !== 0) setRecordFlags(heapBase, storage,
            nextPropertyStorageEpochKernel(heapBase, old) & PROPERTY_STORAGE_EPOCH_MASK);
        setEngineHeapBump(heapBase, state, storage + bytes);
        setObjectPropertyHead(heapBase, owner, storage);
        if (old !== 0) {
            discardPropertyStorageIndexKernel(heapBase, state, old);
            retirePropertyRecordKernel(heapBase, state, old);
        }
        return storage;
    }

    /* Caller has reserved capacity and validated references. Publish one
     * insertion-ordered entry and advance the structure epoch. Index upkeep
     * and backing allocation remain with the owning allocator. */
    function appendPropertyStorageEntryKernel(heapBase, storage, key, attributes, setter) {
        var entry = propertyStorageLength(heapBase, storage) + 1;
        setPropertyStorageKeyAt(heapBase, storage, entry - 1, key);
        setPropertyStorageAttributesAt(heapBase, storage, entry - 1, attributes);
        setPropertyStorageSetterAt(heapBase, storage, entry - 1, setter);
        setPropertyStoragePaddingAt(heapBase, storage, entry - 1, 0);
        setValueCellUndefined(propertyStorageValueCellAt(heapBase, storage, entry - 1));
        setPropertyStorageLength(heapBase, storage, entry);
        setPropertyStorageLiveCount(heapBase, storage,
            propertyStorageLiveCount(heapBase, storage) + 1);
        setRecordFlags(heapBase, storage, nextPropertyStorageEpochKernel(heapBase, storage));
        return entry;
    }

    function appendOwnPropertyEntryKernel(heapBase, state, owner, key, attributes) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            var storage = growOwnPropertyStorageKernel(heapBase, state, owner);
            if (storage === 0) return 0;
            var epoch = recordFlags(heapBase, storage);
            var entry = appendPropertyStorageEntryKernel(heapBase, storage, key, attributes, 0);
            var live = propertyStorageLiveCount(heapBase, storage);
            var index = propertyStorageHashIndex(heapBase, storage);
            if (index !== 0) {
                if (propertyIndexVersion(heapBase, index) === epoch &&
                        live * 2 <= propertyIndexCapacity(heapBase, index) &&
                        propertyIndexInsertKernel(heapBase, index, entry) === 1) {
                    setPropertyIndexCount(heapBase, index, live);
                    setPropertyIndexVersion(heapBase, index, recordFlags(heapBase, storage));
                } else discardPropertyStorageIndexKernel(heapBase, state, storage);
            }
            return entry;
        }
        if (reserveNativeAllocationKernel(heapBase, state, PROPERTY_RECORD_BYTES) === 0) return 0;
        var property = engineHeapBump(heapBase, state);
        setRecordType(heapBase, property, HEAP_TYPE_PROPERTY);
        setRecordSize(heapBase, property, PROPERTY_RECORD_BYTES);
        setRecordMark(heapBase, property, 0);
        setRecordFlags(heapBase, property, 0);
        setPropertyNext(heapBase, property, lastOwnPropertyEntryKernel(heapBase, owner));
        setPropertyKey(heapBase, property, key);
        setPropertyAttributes(heapBase, property, attributes);
        setPropertyReserved(heapBase, property, 0);
        setValueCellUndefined(propertyValueCellAddress(heapBase, property));
        setOwnPropertyStorageKernel(heapBase, owner, property);
        if (recordType(heapBase, owner) === HEAP_TYPE_ARRAY &&
                arrayIndexWordKernel(heapBase, key) !== -1) {
            setArrayHasIndexedDescriptors(heapBase, owner, 1);
        }
        setEngineHeapBump(heapBase, state, property + PROPERTY_RECORD_BYTES);
        return property;
    }

    /* Clear every field, including unused padding and value payloads. Return
     * whether the optional index was preserved. The caller retires an index
     * only on repair failure; this operation never allocates or frees. */
    function clearPropertyStorageEntryKernel(heapBase, storage, entry) {
        var index = propertyStorageHashIndex(heapBase, storage);
        var preserved = 0;
        if (index !== 0) preserved = propertyIndexRemoveKernel(heapBase, storage, index, entry);
        setPropertyStorageKeyAt(heapBase, storage, entry - 1, 0);
        setPropertyStorageAttributesAt(heapBase, storage, entry - 1, 0);
        setPropertyStorageSetterAt(heapBase, storage, entry - 1, 0);
        setPropertyStoragePaddingAt(heapBase, storage, entry - 1, 0);
        setValueCellUndefined(propertyStorageValueCellAt(heapBase, storage, entry - 1));
        setPropertyStorageLiveCount(heapBase, storage,
            propertyStorageLiveCount(heapBase, storage) - 1);
        setRecordFlags(heapBase, storage, nextPropertyStorageEpochKernel(heapBase, storage));
        if (preserved !== 0 && propertyStorageLiveCount(heapBase, storage) !== 0) {
            setPropertyIndexVersion(heapBase, index, recordFlags(heapBase, storage));
        } else preserved = 0;
        return preserved;
    }

    function removeOwnPropertyEntryKernel(heapBase, state, owner, entry, previous) {
        if (recordType(heapBase, owner) === HEAP_TYPE_OBJECT) {
            var storage = objectPropertyHead(heapBase, owner);
            if (clearPropertyStorageEntryKernel(heapBase, storage, entry) === 0) {
                discardPropertyStorageIndexKernel(heapBase, state, storage);
            }
        } else {
            var next = propertyNext(heapBase, entry);
            if (previous !== 0) setPropertyNext(heapBase, previous, next);
            else setOwnPropertyStorageKernel(heapBase, owner, next);
            setRecordFlags(heapBase, owner, recordFlags(heapBase, owner) + 1);
        }
        return 1;
    }

    var kernels = {
        nextPropertyStorageEpochKernel: nextPropertyStorageEpochKernel,
        ownPropertyEntryDescriptorKernel: ownPropertyEntryDescriptorKernel,
        ownPropertyEpochKernel: ownPropertyEpochKernel,
        replaceRegExpContentsKernel: replaceRegExpContentsKernel,
        findOwnPropertyEntryKernel: findOwnPropertyEntryKernel,
        findPrototypeOwnPropertyEntryKernel: findPrototypeOwnPropertyEntryKernel,
        findLinkedPropertyEntryKernel: findLinkedPropertyEntryKernel,
        ownPropertyEntryAttributesKernel: ownPropertyEntryAttributesKernel,
        ownPropertyEntryValueCellKernel: ownPropertyEntryValueCellKernel,
        ownPropertyEntryKeyKernel: ownPropertyEntryKeyKernel,
        ownPropertyEntrySetterKernel: ownPropertyEntrySetterKernel,
        setOwnPropertyEntryKeyKernel: setOwnPropertyEntryKeyKernel,
        setOwnPropertyEntryAttributesKernel: setOwnPropertyEntryAttributesKernel,
        setOwnPropertyEntrySetterKernel: setOwnPropertyEntrySetterKernel,
        lastOwnPropertyEntryKernel: lastOwnPropertyEntryKernel,
        previousOwnPropertyEntryKernel: previousOwnPropertyEntryKernel,
        setOwnPropertyStorageKernel: setOwnPropertyStorageKernel,
        initializePropertyStorageKernel: initializePropertyStorageKernel,
        initializeOwnPropertyStorageKernel: initializeOwnPropertyStorageKernel,
        initializeOwnDataEntryKernel: initializeOwnDataEntryKernel,
        retirePropertyRecordKernel: retirePropertyRecordKernel,
        discardPropertyStorageIndexKernel: discardPropertyStorageIndexKernel,
        propertyIndexFindKernel: propertyIndexFindKernel,
        findPropertyStorageEntryKernel: findPropertyStorageEntryKernel,
        clearPropertyStorageEntryKernel: clearPropertyStorageEntryKernel,
        propertyIndexInsertKernel: propertyIndexInsertKernel,
        propertyIndexRemoveKernel: propertyIndexRemoveKernel,
        prepareObjectPropertyIndexKernel: prepareObjectPropertyIndexKernel,
        prepareObjectPropertyIndexWithMinimumKernel: prepareObjectPropertyIndexWithMinimumKernel,
        indexedOwnObjectPropertyKernel: indexedOwnObjectPropertyKernel,
        growOwnPropertyStorageKernel: growOwnPropertyStorageKernel,
        appendOwnPropertyEntryKernel: appendOwnPropertyEntryKernel,
        appendPropertyStorageEntryKernel: appendPropertyStorageEntryKernel,
        removeOwnPropertyEntryKernel: removeOwnPropertyEntryKernel
    };
    root.GuestVMPropertyStorageKernel = kernels;
    if (typeof module !== "undefined" && module.exports) module.exports = kernels;
}(this));
