/* Nonmoving native free-space index. The region chain remains authoritative
 * for ownership handoff; size bins are a disposable index into that chain.
 * No allocation, host callback or machine-code literal is used here. */
(function (root) {
    function lowestFreeBitKernel(bits) {
        var index = 0;
        if ((bits & 65535) === 0) { bits = bits >>> 16; index = index + 16; }
        if ((bits & 255) === 0) { bits = bits >>> 8; index = index + 8; }
        if ((bits & 15) === 0) { bits = bits >>> 4; index = index + 4; }
        if ((bits & 3) === 0) { bits = bits >>> 2; index = index + 2; }
        if ((bits & 1) === 0) index = index + 1;
        return index;
    }

    function nativeFreeBinKernel(bytes) {
        if (bytes <= MIN_NATIVE_REGION_BYTES) return 0;
        if (bytes <= NATIVE_FREE_SMALL_MAX) {
            return divideI32(bytes - MIN_NATIVE_REGION_BYTES, HEAP_RECORD_ALIGNMENT);
        }
        var level = NATIVE_FREE_LARGE_MIN_SHIFT;
        var remaining = bytes >>> NATIVE_FREE_LARGE_MIN_SHIFT;
        while (remaining > 1) { remaining = remaining >>> 1; level = level + 1; }
        var subclass = (bytes >>> (level - NATIVE_FREE_SUBCLASS_BITS)) &
            (NATIVE_FREE_SUBCLASS_COUNT - 1);
        return NATIVE_FREE_SMALL_COUNT +
            (level - NATIVE_FREE_LARGE_MIN_SHIFT) * NATIVE_FREE_SUBCLASS_COUNT + subclass;
    }

    function nativeFreeBinLowerBoundKernel(bin) {
        if (bin < NATIVE_FREE_SMALL_COUNT) {
            return MIN_NATIVE_REGION_BYTES + bin * HEAP_RECORD_ALIGNMENT;
        }
        var largeBin = bin - NATIVE_FREE_SMALL_COUNT;
        var level = (largeBin >>> NATIVE_FREE_SUBCLASS_BITS) + NATIVE_FREE_LARGE_MIN_SHIFT;
        var subclass = largeBin & (NATIVE_FREE_SUBCLASS_COUNT - 1);
        return (1 << level) + (subclass << (level - NATIVE_FREE_SUBCLASS_BITS));
    }

    function clearNativeFreeIndexKernel(heapBase, state) {
        var index = 0;
        while (index < RecordLayout.NATIVE_FREE_DOMAIN_COUNT * RecordLayout.NATIVE_FREE_DOMAIN_BIN_STRIDE) {
            setEngineFreeBinHead(heapBase, state, index, 0);
            index = index + 1;
        }
        index = 0;
        while (index < RecordLayout.NATIVE_FREE_DOMAIN_COUNT * NATIVE_FREE_BITMAP_WORDS) {
            setEngineFreeBinBitmap(heapBase, state, index, 0);
            index = index + 1;
        }
        setEngineFreeBinSummary(heapBase, state, 0);
        setEngineReserveFreeBinSummary(heapBase, state, 0);
        setEngineFreeIndexValid(heapBase, state, 1);
        return 0;
    }

    function nativeFreeRegionDomainKernel(heapBase, state, region) {
        var maximum = engineNativeMaximumLimit(heapBase, state);
        if (maximum !== 0 && region >= maximum - (maximum >> NATIVE_LARGE_SPAN_RESERVE_SHIFT)) {
            return RecordLayout.NATIVE_FREE_RESERVED_DOMAIN;
        }
        return RecordLayout.NATIVE_FREE_ORDINARY_DOMAIN;
    }

    function linkNativeFreeBinKernel(heapBase, state, region) {
        var domain = nativeFreeRegionDomainKernel(heapBase, state, region);
        var sizeClass = nativeFreeBinKernel(recordSize(heapBase, region));
        var bin = sizeClass + domain * RecordLayout.NATIVE_FREE_DOMAIN_BIN_STRIDE;
        var head = engineFreeBinHead(heapBase, state, bin);
        setFreeBinPrevious(heapBase, region, 0);
        setFreeBinNext(heapBase, region, head);
        if (head !== 0) setFreeBinPrevious(heapBase, head, region);
        setEngineFreeBinHead(heapBase, state, bin, region);
        var word = bin >>> 5;
        setEngineFreeBinBitmap(heapBase, state, word,
            engineFreeBinBitmap(heapBase, state, word) | (1 << (bin & 31)));
        var classWord = sizeClass >>> 5;
        if (domain === RecordLayout.NATIVE_FREE_RESERVED_DOMAIN) {
            setEngineReserveFreeBinSummary(heapBase, state,
                engineReserveFreeBinSummary(heapBase, state) | (1 << classWord));
        } else {
            setEngineFreeBinSummary(heapBase, state,
                engineFreeBinSummary(heapBase, state) | (1 << classWord));
        }
        return 0;
    }

    function ensureNativeFreeIndexKernel(heapBase, state) {
        if (engineFreeIndexValid(heapBase, state) !== 0) return 0;
        var cleared = clearNativeFreeIndexKernel(heapBase, state);
        var region = engineNativeFreeRegion(heapBase, state);
        var previous = 0;
        while (region !== 0) {
            setFreeRegionPrevious(heapBase, region, previous);
            var linked = linkNativeFreeBinKernel(heapBase, state, region);
            previous = region;
            region = recordMark(heapBase, region);
        }
        return 0;
    }

    function insertNativeFreeRegionKernel(heapBase, state, region) {
        var ensured = ensureNativeFreeIndexKernel(heapBase, state);
        var head = engineNativeFreeRegion(heapBase, state);
        setFreeRegionPrevious(heapBase, region, 0);
        setRecordMark(heapBase, region, head);
        if (head !== 0) setFreeRegionPrevious(heapBase, head, region);
        setEngineNativeFreeRegion(heapBase, state, region);
        return linkNativeFreeBinKernel(heapBase, state, region);
    }

    function nextNativeFreeBinKernel(heapBase, state, first, domain) {
        if (first >= NATIVE_FREE_BIN_COUNT) return -1;
        var word = first >>> 5;
        var bitmapOffset = domain * NATIVE_FREE_BITMAP_WORDS;
        var bits = engineFreeBinBitmap(heapBase, state, bitmapOffset + word) & (-1 << (first & 31));
        if (bits === 0) {
            var summary = engineFreeBinSummary(heapBase, state);
            if (domain === RecordLayout.NATIVE_FREE_RESERVED_DOMAIN) summary = engineReserveFreeBinSummary(heapBase, state);
            summary = summary & (-1 << (word + 1));
            if (summary === 0) return -1;
            word = lowestFreeBitKernel(summary);
            bits = engineFreeBinBitmap(heapBase, state, bitmapOffset + word);
        }
        return word * 32 + lowestFreeBitKernel(bits);
    }

    /* The same placement preference must survive a collection. Protecting
     * only the never-used tail allowed the free-space index to hand reclaimed
     * reserve spans straight back to small interleaved records. */
    function nativeAllocationRegionLimitKernel(heapBase, state, bytes, limit, allowReserve) {
        if (bytes >= PREFERRED_NATIVE_REGION_BYTES) return limit;
        if (allowReserve !== 0) return limit;
        /* Protect contiguous capacity in the current working heap, not only
         * at the far end of its much larger address-space reservation. The
         * free-bin domains remain tied to the stable maximum; eligibility
         * observes the current limit without relabeling indexed regions. */
        var allocationLimit = engineNativeTailLimit(heapBase, state);
        if (allocationLimit === 0) return limit;
        /* Live-based limits need not be MiB multiples. An arena boundary
         * becomes a free-record header when split, so it must be aligned
         * even when the fractional reserve itself is not. */
        var smallLimit = (allocationLimit -
            (allocationLimit >> NATIVE_LARGE_SPAN_RESERVE_SHIFT)) &
            (0 - HEAP_RECORD_ALIGNMENT);
        if (limit > smallLimit) return smallLimit;
        return limit;
    }

    function eligibleNativeFreeRegionKernel(heapBase, state, region, bytes, required, allowReserve) {
        while (region !== 0) {
            var limit = nativeReusableRegionLimitKernel(heapBase, state, region, bytes, allowReserve);
            if (required <= limit - region) return region;
            region = freeBinNext(heapBase, region);
        }
        return 0;
    }

    /* Reusing an already arena-sized hole cannot fragment a large span.
     * Admit its whole size class, so bin heads never require a linear scan
     * to distinguish neighboring sizes in that same rounded class. */
    function nativeReusableRegionLimitKernel(heapBase, state, region, bytes, allowReserve) {
        var size = recordSize(heapBase, region);
        var end = region + size;
        if (nativeFreeBinKernel(size) <= nativeFreeBinKernel(PREFERRED_NATIVE_REGION_BYTES)) return end;
        return nativeAllocationRegionLimitKernel(heapBase, state, bytes, end, allowReserve);
    }

    function findNativeFreeRegionKernel(heapBase, state, bytes, domain, maximumClass, allowReserve) {
        var required = bytes + FREE_RECORD_HEADER_BYTES;
        if (required < bytes) return 0;
        var containing = nativeFreeBinKernel(required);
        if (containing > maximumClass) return 0;
        var preferred = containing;
        if (nativeFreeBinLowerBoundKernel(containing) < required) preferred = preferred + 1;
        var bin = nextNativeFreeBinKernel(heapBase, state, preferred, domain);
        var binOffset = domain * RecordLayout.NATIVE_FREE_DOMAIN_BIN_STRIDE;
        var region = 0;
        while (bin >= 0 && bin <= maximumClass && region === 0) {
            region = eligibleNativeFreeRegionKernel(heapBase, state,
                engineFreeBinHead(heapBase, state, binOffset + bin), bytes, required, allowReserve);
            if (region === 0) bin = nextNativeFreeBinKernel(heapBase, state, bin + 1, domain);
        }
        if (region === 0) {
            /* Rounded-up classes avoid searching undersized fragments. If
             * they are empty, search the one partial class: usable capacity
             * must not be rejected merely because it falls inside a bucket. */
            bin = containing;
            region = eligibleNativeFreeRegionKernel(heapBase, state,
                engineFreeBinHead(heapBase, state, binOffset + bin), bytes, required, allowReserve);
        }
        return region;
    }

    function takeNativeFreeRegionKernel(heapBase, state, bytes, allowReserve) {
        var ensured = ensureNativeFreeIndexKernel(heapBase, state);
        var region = findNativeFreeRegionKernel(heapBase, state, bytes,
            RecordLayout.NATIVE_FREE_ORDINARY_DOMAIN, NATIVE_FREE_BIN_COUNT - 1, allowReserve);
        if (region === 0) {
            var maximumClass = nativeFreeBinKernel(PREFERRED_NATIVE_REGION_BYTES);
            if (bytes >= PREFERRED_NATIVE_REGION_BYTES ||
                    allowReserve !== 0) maximumClass = NATIVE_FREE_BIN_COUNT - 1;
            region = findNativeFreeRegionKernel(heapBase, state, bytes,
                RecordLayout.NATIVE_FREE_RESERVED_DOMAIN, maximumClass, allowReserve);
        }
        if (region === 0) return 0;
        var domain = nativeFreeRegionDomainKernel(heapBase, state, region);
        var sizeClass = nativeFreeBinKernel(recordSize(heapBase, region));
        var bin = sizeClass + domain * RecordLayout.NATIVE_FREE_DOMAIN_BIN_STRIDE;
        var previous = freeRegionPrevious(heapBase, region);
        var next = recordMark(heapBase, region);
        if (previous === 0) setEngineNativeFreeRegion(heapBase, state, next);
        else setRecordMark(heapBase, previous, next);
        if (next !== 0) setFreeRegionPrevious(heapBase, next, previous);
        var binPrevious = freeBinPrevious(heapBase, region);
        var binNext = freeBinNext(heapBase, region);
        if (binPrevious === 0) setEngineFreeBinHead(heapBase, state, bin, binNext);
        else setFreeBinNext(heapBase, binPrevious, binNext);
        if (binNext !== 0) setFreeBinPrevious(heapBase, binNext, binPrevious);
        if (engineFreeBinHead(heapBase, state, bin) === 0) {
            var word = bin >>> 5;
            var bits = engineFreeBinBitmap(heapBase, state, word) & ~(1 << (bin & 31));
            setEngineFreeBinBitmap(heapBase, state, word, bits);
            if (bits === 0) {
                var classWord = sizeClass >>> 5;
                if (domain === RecordLayout.NATIVE_FREE_RESERVED_DOMAIN) {
                    setEngineReserveFreeBinSummary(heapBase, state,
                        engineReserveFreeBinSummary(heapBase, state) & ~(1 << classWord));
                } else {
                    setEngineFreeBinSummary(heapBase, state,
                        engineFreeBinSummary(heapBase, state) & ~(1 << classWord));
                }
            }
        }
        return region;
    }

    function activateNativeFreeRegionKernel(heapBase, state, bytes, allowReserve) {
        var region = takeNativeFreeRegionKernel(heapBase, state, bytes, allowReserve);
        if (region === 0) return 0;
        var regionSize = recordSize(heapBase, region);
        var arenaBytes = bytes + FREE_RECORD_HEADER_BYTES;
        if (arenaBytes < PREFERRED_NATIVE_REGION_BYTES) arenaBytes = PREFERRED_NATIVE_REGION_BYTES;
        var end = region + regionSize;
        var allocationLimit = nativeReusableRegionLimitKernel(heapBase, state, region, bytes, allowReserve);
        if (arenaBytes > allocationLimit - region) arenaBytes = allocationLimit - region;
        if (regionSize - arenaBytes >= MIN_NATIVE_REGION_BYTES) {
            var suffix = region + arenaBytes;
            setRecordType(heapBase, suffix, HEAP_TYPE_FREE);
            setRecordSize(heapBase, suffix, regionSize - arenaBytes);
            setRecordMark(heapBase, suffix, 0);
            setRecordFlags(heapBase, suffix, 0);
            var inserted = insertNativeFreeRegionKernel(heapBase, state, suffix);
            end = suffix;
        }
        setEngineNativeRegionEnd(heapBase, state, end);
        setEngineNativeRegionActive(heapBase, state, 1);
        setEngineHeapBump(heapBase, state, region);
        setEngineHeapLimit(heapBase, state, end - FREE_RECORD_HEADER_BYTES);
        return 1;
    }

    var exported = {
        lowestFreeBitKernel: lowestFreeBitKernel,
        nativeFreeBinKernel: nativeFreeBinKernel,
        nativeFreeBinLowerBoundKernel: nativeFreeBinLowerBoundKernel,
        clearNativeFreeIndexKernel: clearNativeFreeIndexKernel,
        linkNativeFreeBinKernel: linkNativeFreeBinKernel,
        ensureNativeFreeIndexKernel: ensureNativeFreeIndexKernel,
        insertNativeFreeRegionKernel: insertNativeFreeRegionKernel,
        nextNativeFreeBinKernel: nextNativeFreeBinKernel,
        takeNativeFreeRegionKernel: takeNativeFreeRegionKernel,
        findNativeFreeRegionKernel: findNativeFreeRegionKernel,
        nativeFreeRegionDomainKernel: nativeFreeRegionDomainKernel,
        nativeAllocationRegionLimitKernel: nativeAllocationRegionLimitKernel,
        eligibleNativeFreeRegionKernel: eligibleNativeFreeRegionKernel,
        nativeReusableRegionLimitKernel: nativeReusableRegionLimitKernel,
        activateNativeFreeRegionKernel: activateNativeFreeRegionKernel
    };
    root.GuestVMNativeFreeIndexKernel = exported;
    if (typeof module !== "undefined" && module.exports) module.exports = exported;
}(this));
