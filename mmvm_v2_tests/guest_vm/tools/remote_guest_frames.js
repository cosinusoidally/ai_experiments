/* Read-only Linux profiler support. The supervisor has already stopped its
 * own child and opened /proc/PID/mem. Reuse the real record accessors rather
 * than duplicating frame/program/string layouts in a diagnostic decoder.
 * No guest execution, heap copying, debugger dependency or target mutation. */
var fs = require("fs");
var Heap = require("../heap.js"), Records = require("../heap_records.js");
var Format = require("../aot/standalone_format.js");
var LINUX_I386_PAGE_BYTES = 4096;
var WORD_BYTES = require("../host_memory.js").WORD_BYTES;
var MAX_FRAMES = 12, MAX_SOURCE_UNITS = 160;

function openGuestHeap(descriptor, pid, snapshotPath) {
    var image = fs.readFileSync(snapshotPath), fields = Format.fields;
    if (image.readUInt32LE(fields.magic) !== Format.magic ||
            image.readUInt32LE(fields.version) !== Format.version) {
        throw new Error("guest-frame inspection requires a current standalone snapshot");
    }
    var heapOffset = image.readUInt32LE(fields.heapOffset);
    var heapLength = image.readUInt32LE(fields.heapLength);
    var capacity = image.readUInt32LE(fields.heapCapacity);
    if (heapOffset > image.length || heapLength > image.length - heapOffset ||
            heapLength < Heap.FIRST_RECORD || heapLength > capacity) {
        throw new Error("invalid snapshot heap extent");
    }
    var engines = [], address = Heap.FIRST_RECORD;
    while (address < heapLength) {
        var record = heapOffset + address;
        var size = image.readUInt32LE(record + Heap.HeaderFields.SIZE);
        if (size < Heap.HEADER_SIZE || size % Heap.RECORD_ALIGNMENT ||
                size > heapLength - address) throw new Error("invalid snapshot record boundary");
        if (image.readUInt32LE(record + Heap.HeaderFields.TYPE) === Heap.Types.ENGINE_STATE) {
            engines.push({address: address, size: size});
        }
        address += size;
    }
    var word = Buffer.alloc(WORD_BYTES), byte = Buffer.alloc(1);
    function readWord(pointer) {
        if (fs.readSync(descriptor, word, 0, word.length, pointer >>> 0) !== word.length) {
            throw new Error("short remote word read");
        }
        return word.readUInt32LE(0);
    }
    var maps = fs.readFileSync("/proc/" + pid + "/maps", "utf8").split("\n");
    var matches = [];
    for (var index = 0; index < maps.length; index++) {
        var mapping = /^([0-9a-f]+)-([0-9a-f]+)\s+rw/.exec(maps[index]);
        if (!mapping) continue;
        var first = parseInt(mapping[1], 16), end = parseInt(mapping[2], 16);
        if (end - first < capacity) continue;
        /* Linux can merge several neighboring anonymous reservations, so
         * neither mapping boundary necessarily identifies the heap. Check
         * page-aligned candidates against the actual saved engine record.
         * Read one header word per candidate, not a copy of the reservation. */
        for (var base = first; base <= end - capacity; base += LINUX_I386_PAGE_BYTES) {
            for (var engineIndex = 0; engineIndex < engines.length; engineIndex++) {
                var engine = engines[engineIndex];
                if (readWord(base + engine.address + Heap.HeaderFields.TYPE) === Heap.Types.ENGINE_STATE &&
                        readWord(base + engine.address + Heap.HeaderFields.SIZE) === engine.size) {
                    matches.push({base: base, engine: engine.address});
                }
            }
        }
    }
    if (matches.length !== 1) throw new Error("guest heap mapping is ambiguous: " + matches.length +
        " candidates; capacity=" + capacity + "; engines=" + JSON.stringify(engines));
    var selected = matches[0], heap = Object.create(Heap.prototype);
    heap.bump = capacity;
    heap.memory = {byteLength: capacity,
        readU32Trusted: function (offset) { return readWord(selected.base + offset); },
        readU8Trusted: function (offset) {
            if (fs.readSync(descriptor, byte, 0, 1, (selected.base + offset) >>> 0) !== 1) {
                throw new Error("short remote byte read");
            }
            return byte[0];
        }};
    var records = new Records(heap, {heap: heap});
    return {heap: heap, records: records, state: selected.engine};
}

exports.readGC = function (descriptor, pid, snapshotPath) {
    var view = openGuestHeap(descriptor, pid, snapshotPath);
    var records = view.records, state = view.state;
    var diagnostics = records.engineGCDiagnostics(state);
    return {collections: records.engineGCCollections(state),
        lastMarkMicroseconds: diagnostics.mark,
        lastSweepMicroseconds: diagnostics.sweep,
        lastIndexMicroseconds: diagnostics.index,
        totalGCMicroseconds: diagnostics.total,
        maximumPauseMicroseconds: diagnostics.maximum,
        lastLiveBytes: diagnostics.live,
        tailBump: records.engineNativeTailBump(state),
        tailLimit: records.engineNativeTailLimit(state),
        maximumLimit: records.engineNativeMaximumLimit(state),
        stressInterval: records.engineGCStressInterval(state)};
};

exports.read = function (descriptor, pid, snapshotPath) {
    var view = openGuestHeap(descriptor, pid, snapshotPath);
    var heap = view.heap, records = view.records;
    var frame = records.engineCurrentFrame(view.state), seen = {}, result = [];
    while (frame && result.length < MAX_FRAMES) {
        if (seen["$" + frame]) throw new Error("cyclic remote frame chain");
        seen["$" + frame] = true;
        heap.requireRecord(frame, Heap.Types.FRAME);
        var program = records.frameProgram(frame);
        heap.requireRecord(program, Heap.Types.PROGRAM);
        var source = records.programSource(program);
        var text = "", length = source ? Math.min(records.stringLength(source), MAX_SOURCE_UNITS) : 0;
        for (var character = 0; character < length; character++) {
            text += String.fromCharCode(records.stringCharacterCodeUnit(source, character));
        }
        result.push({frame: frame, program: program, pc: records.framePC(frame),
            source: text.replace(/[\r\n]+/g, " ")});
        frame = records.frameCaller(frame);
    }
    return result;
};
