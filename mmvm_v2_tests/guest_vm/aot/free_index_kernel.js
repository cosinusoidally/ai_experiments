/* Collector-workspace protocol shared by both free-index producers. Raw
 * workspace addressing is confined to these named layout accessors. */
(function (root) {
    var Heap = root.GuestVMHeap;
    if (typeof module !== "undefined" && module.exports) Heap = require("../heap.js");
    var layout = {COUNT_WORD: 0, BUMP_WORD: 1, FREE_BYTES_WORD: 2,
        LARGEST_BYTES_WORD: 3, FIRST_ADDRESS_WORD: 4};
    var handoffLayout = {LARGE_HEAD_WORD: 0, SMALL_HEAD_WORD: 1,
        FIRST_ADDRESS_WORD: layout.FIRST_ADDRESS_WORD};
    function handoffRegionAtKernel(heapBase, output, index) {
        return load32(heapBase + output +
            (HANDOFF_FIRST_ADDRESS_WORD + index) * WORD_BYTES);
    }
    function setHandoffRegionAtKernel(heapBase, output, index, address) {
        store32(heapBase + output +
            (HANDOFF_FIRST_ADDRESS_WORD + index) * WORD_BYTES, address);
        return address;
    }
    function regionSortsAfterKernel(heapBase, left, right) {
        var leftBytes = recordSize(heapBase, left);
        var rightBytes = recordSize(heapBase, right);
        if (leftBytes > rightBytes) return 1;
        if (leftBytes === rightBytes && left > right) return 1;
        return 0;
    }
    /* An index entry is an ordinary free record, never a cached frame or a
     * protected region. Both publication and acquisition validate that same
     * domain before consuming its header. Negative means malformed input. */
    function ordinaryFreeRegionBytesKernel(heapBase, heapBump, address) {
        if (address < HEAP_FIRST_RECORD || address > heapBump - RECORD_HEADER_BYTES ||
                (address & RECORD_ALIGNMENT_MASK) !== 0) return -1;
        if (recordType(heapBase, address) !== HEAP_TYPE_FREE ||
                recordFlags(heapBase, address) !== 0) return -1;
        var bytes = recordSize(heapBase, address);
        if (bytes < RECORD_HEADER_BYTES || (bytes & RECORD_ALIGNMENT_MASK) !== 0 ||
                bytes > heapBump - address) return -1;
        return bytes;
    }
    function siftHandoffRegionsKernel(heapBase, output, rootIndex, length) {
        var root = rootIndex;
        var value = handoffRegionAtKernel(heapBase, output, root);
        var child = root * 2 + 1;
        while (child < length) {
            var next = handoffRegionAtKernel(heapBase, output, child);
            if (child + 1 < length) {
                var right = handoffRegionAtKernel(heapBase, output, child + 1);
                if (regionSortsAfterKernel(heapBase, right, next) !== 0) {
                    child = child + 1;
                    next = right;
                }
            }
            if (regionSortsAfterKernel(heapBase, next, value) === 0) break;
            setHandoffRegionAtKernel(heapBase, output, root, next);
            root = child;
            child = root * 2 + 1;
        }
        setHandoffRegionAtKernel(heapBase, output, root, value);
        return 0;
    }
    /* The embedding supplies exactly its free-index entries, not a heap scan:
     * frame caches and other reserved records must not join the free domain.
     * Sort in collector scratch storage, without guest allocations or host
     * comparator callbacks. Descending size/address links match the previous
     * explicit ascending sort followed by head insertion on every host. */
    function acquireFreeRegionsKernel(heapBase, heapBump, output, count, minimumBytes) {
        var index = 0;
        var largeCount = 0;
        var smallHead = 0;
        while (index < count) {
            var address = handoffRegionAtKernel(heapBase, output, index);
            var bytes = ordinaryFreeRegionBytesKernel(heapBase, heapBump, address);
            if (bytes < 0) return -1;
            if (bytes >= minimumBytes) {
                setHandoffRegionAtKernel(heapBase, output, largeCount, address);
                largeCount = largeCount + 1;
            } else {
                setRecordMark(heapBase, address, smallHead);
                smallHead = address;
            }
            index = index + 1;
        }
        var root = largeCount >> 1;
        while (root > 0) {
            root = root - 1;
            siftHandoffRegionsKernel(heapBase, output, root, largeCount);
        }
        var end = largeCount;
        while (end > 1) {
            end = end - 1;
            var first = handoffRegionAtKernel(heapBase, output, 0);
            var last = handoffRegionAtKernel(heapBase, output, end);
            setHandoffRegionAtKernel(heapBase, output, 0, last);
            setHandoffRegionAtKernel(heapBase, output, end, first);
            siftHandoffRegionsKernel(heapBase, output, 0, end);
        }
        var largeHead = 0;
        index = 0;
        while (index < largeCount) {
            address = handoffRegionAtKernel(heapBase, output, index);
            setRecordMark(heapBase, address, largeHead);
            largeHead = address;
            index = index + 1;
        }
        store32(heapBase + output + HANDOFF_LARGE_HEAD_WORD * WORD_BYTES, largeHead);
        store32(heapBase + output + HANDOFF_SMALL_HEAD_WORD * WORD_BYTES, smallHead);
        return largeCount;
    }
    function setFreeIndexCountKernel(heapBase, output, count) {
        store32(heapBase + output + OUTPUT_COUNT_WORD * WORD_BYTES, count);
        return count;
    }
    function setFreeIndexBumpKernel(heapBase, output, bump) {
        store32(heapBase + output + OUTPUT_BUMP_WORD * WORD_BYTES, bump);
        return bump;
    }
    function setFreeIndexBytesKernel(heapBase, output, bytes) {
        store32(heapBase + output + OUTPUT_FREE_BYTES_WORD * WORD_BYTES, bytes);
        return bytes;
    }
    function setFreeIndexLargestBytesKernel(heapBase, output, bytes) {
        store32(heapBase + output + OUTPUT_LARGEST_BYTES_WORD * WORD_BYTES, bytes);
        return bytes;
    }
    function setFreeIndexEntryKernel(heapBase, output, index, address) {
        store32(heapBase + output + (OUTPUT_FIRST_ADDRESS_WORD + index) * WORD_BYTES, address);
        return address;
    }
    function freeIndexEntryKernel(heapBase, output, index) {
        return load32(heapBase + output + (OUTPUT_FIRST_ADDRESS_WORD + index) * WORD_BYTES);
    }
    /* The caller stages its exact index, in its existing order. Derive only
     * the summary; do not sort, link, allocate or change a heap record here. */
    function summarizeFreeIndexKernel(heapBase, heapBump, output, outputLimit, count) {
        if (count < 0 || output < 0 ||
                output + (OUTPUT_FIRST_ADDRESS_WORD + count) * WORD_BYTES > outputLimit) return -1;
        var bytes = 0, largest = 0, index = 0;
        while (index < count) {
            var size = ordinaryFreeRegionBytesKernel(heapBase, heapBump,
                freeIndexEntryKernel(heapBase, output, index));
            if (size < 0) return -1;
            bytes = bytes + size;
            if (size > largest) largest = size;
            index = index + 1;
        }
        setFreeIndexCountKernel(heapBase, output, count);
        setFreeIndexBumpKernel(heapBase, output, heapBump);
        setFreeIndexBytesKernel(heapBase, output, bytes);
        setFreeIndexLargestBytesKernel(heapBase, output, largest);
        return count;
    }
    function recoverTrackedFreeBlocksKernel(heapBase, heapBump, output, outputLimit,
                                            freeHead, retiredHead, remainder, count) {
        var freeBytes = 0;
        var largestBytes = 0;
        var initial = 0;
        while (initial < count) {
            var initialBytes = recordSize(heapBase, freeIndexEntryKernel(heapBase, output, initial));
            freeBytes = freeBytes + initialBytes;
            if (initialBytes > largestBytes) largestBytes = initialBytes;
            initial = initial + 1;
        }
        var pass = 0;
        var overflow = 0;
        while (pass < 3) {
            var region = freeHead;
            if (pass === 1) region = retiredHead;
            if (pass === 2) region = remainder;
            while (region !== 0) {
                if (region < HEAP_FIRST_RECORD || region > heapBump - RECORD_HEADER_BYTES ||
                        (region & RECORD_ALIGNMENT_MASK) !== 0) return -2;
                if (recordType(heapBase, region) !== HEAP_TYPE_FREE || recordFlags(heapBase, region) !== 0) return -2;
                var size = recordSize(heapBase, region);
                if (size < RECORD_HEADER_BYTES || (size & RECORD_ALIGNMENT_MASK) !== 0 ||
                        size > heapBump - region) return -2;
                var next = recordMark(heapBase, region);
                setRecordMark(heapBase, region, 0);
                freeBytes = freeBytes + size;
                if (size > largestBytes) largestBytes = size;
                if (output + (OUTPUT_FIRST_ADDRESS_WORD + count + 1) * WORD_BYTES > outputLimit) {
                    overflow = 1;
                } else {
                    setFreeIndexEntryKernel(heapBase, output, count, region);
                    count = count + 1;
                }
                if (pass === 2) next = 0;
                region = next;
            }
            pass = pass + 1;
        }
        /* All links were cleared even on workspace exhaustion, so the caller
         * can safely fall back to the complete record walk. Coalescing and
         * tail trimming remain the collector's responsibility. */
        if (overflow !== 0) return -1;
        setFreeIndexCountKernel(heapBase, output, count);
        setFreeIndexBumpKernel(heapBase, output, heapBump);
        setFreeIndexBytesKernel(heapBase, output, freeBytes);
        setFreeIndexLargestBytesKernel(heapBase, output, largestBytes);
        return count;
    }
    var exported = {layout: layout, handoffLayout: handoffLayout, constants: {
        WORD_BYTES: Heap.WORD_BYTES,
        OUTPUT_COUNT_WORD: layout.COUNT_WORD,
        OUTPUT_BUMP_WORD: layout.BUMP_WORD,
        OUTPUT_FREE_BYTES_WORD: layout.FREE_BYTES_WORD,
        OUTPUT_LARGEST_BYTES_WORD: layout.LARGEST_BYTES_WORD,
        OUTPUT_FIRST_ADDRESS_WORD: layout.FIRST_ADDRESS_WORD,
        HANDOFF_FIRST_ADDRESS_WORD: handoffLayout.FIRST_ADDRESS_WORD,
        HANDOFF_LARGE_HEAD_WORD: handoffLayout.LARGE_HEAD_WORD,
        HANDOFF_SMALL_HEAD_WORD: handoffLayout.SMALL_HEAD_WORD
    }, functions: {
        setFreeIndexCountKernel: setFreeIndexCountKernel,
        setFreeIndexBumpKernel: setFreeIndexBumpKernel,
        setFreeIndexBytesKernel: setFreeIndexBytesKernel,
        setFreeIndexLargestBytesKernel: setFreeIndexLargestBytesKernel,
        setFreeIndexEntryKernel: setFreeIndexEntryKernel,
        freeIndexEntryKernel: freeIndexEntryKernel,
        ordinaryFreeRegionBytesKernel: ordinaryFreeRegionBytesKernel,
        summarizeFreeIndexKernel: summarizeFreeIndexKernel,
        recoverTrackedFreeBlocksKernel: recoverTrackedFreeBlocksKernel,
        handoffRegionAtKernel: handoffRegionAtKernel,
        setHandoffRegionAtKernel: setHandoffRegionAtKernel,
        regionSortsAfterKernel: regionSortsAfterKernel,
        siftHandoffRegionsKernel: siftHandoffRegionsKernel,
        acquireFreeRegionsKernel: acquireFreeRegionsKernel
    }};
    root.GuestVMFreeIndexKernel = exported;
    if (typeof module !== "undefined" && module.exports) module.exports = exported;
}(this));
