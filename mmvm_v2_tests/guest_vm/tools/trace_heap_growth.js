/* Opt-in Linux/i386 allocation diagnostics using the existing kernel debugger.
 * Requires an optimized -g snapshot packaged with --debug-info. No VM policy,
 * record layout, allocation or normal-execution instrumentation is changed.
 * js_min.exe guest_vm/tools/trace_heap_growth.js IMAGE PROGRAM [ARGS...]
 * Optional leading --growth-only avoids the frequent allocation/collection
 * stops. This reduces perturbation when reproducing timing-sensitive growth.
 * JSON lines are prefixed HEAP_TRACE; inferior output remains unmodified.
 */
(function (root, args) {
    args = Array.prototype.slice.call(args);
    var growthOnly = args[0] === "--growth-only";
    if (growthOnly) args.shift();
    var modules = ["host_ffi", "byte_search_kernel", "host_memory", "binary64",
        "linear_memory", "heap", "value_cell", "bytecode", "program_debug_layout",
        "string_hash", "heap_records", "json", "aot/debug_binary", "aot/kernel_dwarf",
        "debugger/format", "debugger/linux_i386", "debugger/image",
        "debugger/dwarf", "debugger/engine"];
    var index;
    for (index = 0; index < modules.length; index++) load("guest_vm/" + modules[index] + ".js");
    if (args.length < 2) throw new Error("expected DEBUG_EXECUTABLE PROGRAM [ARGS...]");
    var io = new root.KernelDebuggerLinux(), image, descriptor = -1;
    var Heap = root.GuestVMHeap, Records = root.GuestVMHeapRecords;
    var events = 0, MAX_EVENTS = 512, MAX_FREE_RECORDS = 2000000, MAX_STACK_FRAMES = 8;
    var CACHE_BYTES = 65536, cache = io.allocate(CACHE_BYTES);
    var cacheStart = -1, cacheLength = 0, heapBase = 0;
    var pread = io.ffi.resolve("pread64");
    var json = new root.GuestVMJSONSupport();
    /* This tool serializes its own plain diagnostic objects on an ES3 host;
     * no guest descriptor semantics or global polyfills are involved. */
    json.values.defineProperty = function (object, key, value) { object[key] = value; };
    json.values.kind = function (value) {
        if (typeof value === "function") return "function";
        return Object.prototype.toString.call(value) === "[object Array]" ? "array" : "object";
    };
    function emit(row) { io.output("HEAP_TRACE " + json.stringify(row) + "\n"); }
    function readWord(offset) {
        if (offset < cacheStart || offset + Heap.WORD_BYTES > cacheStart + cacheLength) {
            cacheStart = Math.floor(offset / CACHE_BYTES) * CACHE_BYTES;
            var address = heapBase + cacheStart;
            cacheLength = io.ffi.call(pread, [descriptor, cache, CACHE_BYTES, address | 0, 0]);
            if (cacheLength < Heap.WORD_BYTES || offset + Heap.WORD_BYTES > cacheStart + cacheLength) {
                throw new Error("short remote heap read at " + offset);
            }
        }
        return io.ffi.peek32(cache + offset - cacheStart) >>> 0;
    }
    function RemoteHeap() {}
    RemoteHeap.prototype = Heap.prototype;
    var heap = new RemoteHeap();
    heap.bump = Heap.SizePolicy.MAXIMUM_MIB * Heap.SizePolicy.MIB;
    heap.memory = {readU32Trusted: readWord, readU32: readWord,
        readU8Trusted: function (offset) {
            return (readWord(offset - offset % Heap.WORD_BYTES) >>> ((offset % Heap.WORD_BYTES) * 8)) & 255;
        }};
    heap.memory.readU8 = heap.memory.readU8Trusted;
    heap.memory.readU16 = function (offset) {
        return heap.memory.readU8(offset) | (heap.memory.readU8(offset + 1) << 8);
    };
    var records = new Records(heap, new root.GuestVMValueCells(heap));
    function sourcePrefix(frame) {
        var program = records.frameProgram(frame), source = records.programSource(program);
        var text = "", count = source ? Math.min(records.stringLength(source), 180) : 0;
        for (var i = 0; i < count; i++) text += String.fromCharCode(records.stringCharacterCodeUnit(source, i));
        return {program: program, source: text};
    }
    function freeSpans(state) {
        var region = records.engineNativeFreeRegion(state), count = 0, total = 0, largest = 0;
        while (region) {
            if (++count > MAX_FREE_RECORDS) throw new Error("free-list traversal bound exceeded");
            var header;
            try { header = heap.inspectRecordHeader(region); }
            catch (error) {
                throw new Error("free span " + region + " after " + count +
                    " entries; type=" + heap.recordType(region) + "; " + error);
            }
            if (header.type !== Heap.Types.FREE) throw new Error("free list contains nonfree record");
            total += header.size;
            if (header.size > largest) largest = header.size;
            region = header.mark;
        }
        return {indexedFreeBytes: total, largestIndexedSpan: largest, indexedFreeSpans: count};
    }
    function binding(engine, name) { return engine.value(engine.variable(name)) >>> 0; }
    function snapshot(engine, kind) {
        cacheStart = -1;
        cacheLength = 0;
        heapBase = binding(engine, "heapBase");
        /* Kernel state parameters point to the payload; record accessors
         * take the owning record header, just as snapshot heap walkers do. */
        var state = binding(engine, "state") - Heap.HEADER_SIZE;
        heap.requireRecord(state, Heap.Types.ENGINE_STATE);
        var frame = records.engineCurrentFrame(state);
        var location = engine.frame().line;
        var row = {event: kind, sequence: ++events, kernelLocation: location,
            requestBytes: records.engineAllocationRequestBytes(state),
            collections: records.engineGCCollections(state),
            lastPostGCOccupiedBytes: records.engineGCLiveBytes(state),
            tail: records.engineNativeTailBump(state), limit: records.engineNativeTailLimit(state),
            maximum: records.engineNativeMaximumLimit(state),
            pc: records.enginePC(state), frame: frame};
        row.free = freeSpans(state);
        row.nativeStack = [];
        var nativeFrames = engine.frames();
        for (var nativeIndex = 0; nativeIndex < nativeFrames.length && nativeIndex < MAX_STACK_FRAMES; nativeIndex++) {
            var nativeFrame = nativeFrames[nativeIndex];
            row.nativeStack.push({name: nativeFrame.fn ? engine.debug.name(nativeFrame.fn) : "?",
                location: nativeFrame.line});
        }
        /* reserveAllocation has not yet published the dispatcher's failing
         * guest PC/frame. Report native call sites there, not a stale guest
         * opcode. Collection/growth boundaries have published guest state. */
        if (frame && kind !== "allocation-miss") {
            row.guest = sourcePrefix(frame);
            var bytecode = records.programBytecode(row.guest.program);
            if (row.pc < records.bytecodeLength(bytecode)) row.opcode = records.bytecodeWord(bytecode, row.pc);
            row.stack = [];
            while (frame && row.stack.length < MAX_STACK_FRAMES) {
                var entry = sourcePrefix(frame);
                entry.pc = records.framePC(frame);
                row.stack.push(entry);
                frame = records.frameCaller(frame);
            }
        }
        emit(row);
        if (events >= MAX_EVENTS) throw new Error("heap diagnostic event bound exceeded");
    }
    /* Find checked source anchors, not manually duplicated source line numbers.
     * Ambiguity or missing debug locations is an error, never a guessed PC. */
    function sourceSite(source, begin, end, needle, last) {
        var lines = source.split("\n"), inside = false, found = [];
        for (var i = 0; i < lines.length; i++) {
            if (lines[i].indexOf(begin) >= 0) inside = true;
            else if (inside && lines[i].indexOf(end) >= 0) break;
            if (inside && lines[i].indexOf(needle) >= 0) found.push(i + 1);
        }
        if (!found.length || !last && found.length !== 1) throw new Error("ambiguous source anchor " + needle);
        return "guest_vm/aot/native_interpreter.js:" + found[last ? found.length - 1 : 0];
    }
    try {
        image = new root.KernelDebuggerImage(io, String(args[0]));
        var debug = new root.KernelDebuggerDWARF(image);
        var engine = new root.KernelDebuggerEngine(io, image, debug, {timeout: 180000, stepLimit: 100000});
        engine.args = Array.prototype.slice.call(args, 1);
        var source = io.textFile("guest_vm/aot/native_interpreter.js");
        var sites = {};
        function add(kind, spec) { sites["$" + engine.addBreakpoint(spec, false).id] = kind; }
        add("grow-limit", "growNativeHeapLimitKernel");
        if (!growthOnly) {
            add("allocation-miss", sourceSite(source, "function reserveNativeAllocationKernel(",
                "function typeofValueKernel(", "setEngineAllocationFailed(heapBase, state, 1)", true));
            add("post-collection", sourceSite(source, "function nativeExecutionKernel(",
                "function nativeTailAllocationLimitKernel(", "setEngineGCCollections(heapBase, state,", false));
        }
        add("retry-growth-complete", sourceSite(source, "function nativeExecutionKernel(",
            "if (shouldCollect === 1)", "setEngineAllocationFailed(heapBase, state, 0)", false));
        /* launch must stop before inspection: the first breakpoint owns the
         * target while /proc memory is opened. No inferior helper is called. */
        var event = engine.start();
        if (event.kind === "stopped") descriptor = io.checked("open", ["/proc/" + io.pid + "/mem", 0, 0]);
        while (event.kind === "stopped") {
            if (event.timeout || !sites["$" + event.breakpoint]) throw new Error("unexpected inferior stop " + json.stringify(event));
            snapshot(engine, sites["$" + event.breakpoint]);
            event = engine.resume(false);
        }
        emit({event: "exit", code: event.code, signal: event.signal, samples: events});
        if (event.kind !== "exited" || event.code !== 0) throw new Error("inferior failed " + json.stringify(event));
    } catch (error) {
        io.output("HEAP_TRACE_ERROR " + String(error) + "\n" + (error.stack || "") + "\n");
        throw error;
    } finally {
        try {
            if (descriptor >= 0) io.call("close", [descriptor]);
            if (image) image.destroy();
        } finally { io.destroy(); }
    }
}(this, arguments));
