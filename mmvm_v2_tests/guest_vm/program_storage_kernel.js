/* Program data stays owned by traced guest records. Large payloads use the
 * existing budgeted BufferBacking storage, not a second host-object heap.
 * Returned offsets are execution-local; never persist an absolute pointer. */
(function (root) {
    function bufferBackingDataOffsetKernel(heapBase, backing) {
        var pointer = bufferBackingPointer(heapBase, backing);
        if (pointer !== 0) return pointer - heapBase;
        return backing + BUFFER_BACKING_DATA;
    }
    function programBytecodeDataOffsetKernel(heapBase, bytecode) {
        if ((recordFlags(heapBase, bytecode) & BYTECODE_STORAGE_FLAG_MASK) === BYTECODE_BACKED_FLAG) {
            return bufferBackingDataOffsetKernel(heapBase,
                bytecodeBacking(heapBase, bytecode)) + BYTECODE_WORDS;
        }
        return bytecode + BYTECODE_WORDS;
    }
    function programVectorDataOffsetKernel(heapBase, vector) {
        if ((recordFlags(heapBase, vector) & VECTOR_BACKED_FLAG) !== 0) {
            return bufferBackingDataOffsetKernel(heapBase,
                vectorBacking(heapBase, vector)) + VECTOR_CELLS;
        }
        return vector + VECTOR_CELLS;
    }
    var api = {bufferBackingDataOffsetKernel: bufferBackingDataOffsetKernel,
        programBytecodeDataOffsetKernel: programBytecodeDataOffsetKernel,
        programVectorDataOffsetKernel: programVectorDataOffsetKernel};
    root.GuestVMProgramStorageKernel = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}(this));
