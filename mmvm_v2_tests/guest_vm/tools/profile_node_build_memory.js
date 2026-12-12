/* Optional Node-only build observer. No production VM/allocation policy change.
 * From the source directory being measured:
 * GUEST_VM_NODE_MEMORY_LOG=artifacts/NEW.jsonl node --require \
 *   ./guest_vm/tools/profile_node_build_memory.js guest_runner.js \
 *   --vm-native --snapshot artifacts/NEW.snap
 * An absolute --require path allows the same observer to measure archived
 * revisions. Use --expose-gc only for an AFTER-build collectibility probe;
 * no collection is forced during construction/compilation/serialization.
 * Primary RSS comparisons should also use ordinary, uninstrumented builds.
 */
(function () {
    var fs = require("fs"), v8 = require("v8");
    var output = process.env.GUEST_VM_NODE_MEMORY_LOG;
    if (!output) throw new Error("GUEST_VM_NODE_MEMORY_LOG must name a fresh report");
    var fd = fs.openSync(output, "wx"), started = Date.now();
    var originalLog = console.log, sequence = 0;
    function sample(phase, guestHeap) {
        var memory = process.memoryUsage(), heap = v8.getHeapStatistics();
        var code = v8.getHeapCodeStatistics ? v8.getHeapCodeStatistics() : {};
        var spaces = v8.getHeapSpaceStatistics(), named = {};
        for (var i = 0; i < spaces.length; i++) {
            var space = spaces[i];
            named[space.space_name] = {used: space.space_used_size,
                committed: space.space_size, physical: space.physical_space_size};
        }
        fs.writeSync(fd, JSON.stringify({sequence: ++sequence,
            phase: phase, elapsedMs: Date.now() - started,
            node: process.version, arch: process.arch,
            rssBytes: memory.rss, maxRSSKiB: process.resourceUsage().maxRSS,
            heapUsedBytes: memory.heapUsed, heapTotalBytes: memory.heapTotal,
            externalBytes: memory.external, arrayBufferBytes: memory.arrayBuffers,
            v8PhysicalBytes: heap.total_physical_size,
            v8MallocedBytes: heap.malloced_memory,
            v8PeakMallocedBytes: heap.peak_malloced_memory,
            codeBytes: code.code_and_metadata_size,
            bytecodeBytes: code.bytecode_and_metadata_size,
            externalScriptSourceBytes: code.external_script_source_size,
            spaces: named, guestHeap: guestHeap || null}) + "\n");
    }
    sample("preload");
    console.log = function () {
        sample("log: " + String(arguments[0]));
        return originalLog.apply(console, arguments);
    };
    /* Observe destruction only, at the natural import point. Do not retain
     * VM/heap objects or wrap any hot allocation/field-access operation.
     * This reports actual target-heap pages before the ordinary cleanup. */
    var Module = require("module"), originalLoad = Module._load, installed = false;
    Module._load = function () {
        var exported = originalLoad.apply(this, arguments);
        if (!installed && exported && exported.prototype &&
                typeof exported.prototype.ensureLinearHeap === "function" &&
                typeof exported.prototype.destroy === "function") {
            installed = true;
            var destroy = exported.prototype.destroy;
            exported.prototype.destroy = function () {
                var heap = this.linearHeap, summary = null;
                if (heap && !heap.destroyed) {
                    var allocation = heap.memory.allocation, pageCount = 0, pageBytes = 0;
                    for (var page in allocation.pages) {
                        if (Object.prototype.hasOwnProperty.call(allocation.pages, page)) {
                            pageCount++; pageBytes += allocation.pages[page].length;
                        }
                    }
                    summary = {pageCount: pageCount, pageBytes: pageBytes,
                        bump: heap.bump, logicalLimit: heap.allocationLimit,
                        maximum: heap.maximumAllocationLimit};
                }
                sample("runtime before ordinary destruction", summary);
                return destroy.apply(this, arguments);
            };
        }
        return exported;
    };
    process.once("beforeExit", function () {
        console.log = originalLog;
        Module._load = originalLoad;
        sample("build returned");
        if (typeof global.gc === "function") {
            global.gc();
            sample("after explicit post-build GC");
        }
        fs.closeSync(fd);
    });
}());
