/* Node built-in sampling profiler, optionally one live heap snapshot.
 * GUEST_VM_NODE_HEAP_DIR=artifacts/NEW_DIRECTORY node --require \
 *   ./guest_vm/tools/profile_node_build_heap.js guest_runner.js \
 *   --vm-native --snapshot artifacts/NEW.snap
 * GUEST_VM_NODE_HEAP_SNAPSHOT=1 adds a prepared-runtime .heapsnapshot.
 * In-process inspector session only: no listening port, workers or addons.
 * Sampling includes collected objects, so sizes measure allocation volume,
 * not retained/live bytes. Heap snapshot generation itself forces GC and
 * perturbs memory/time; these are not ordinary-build peak measurements.
 */
(function () {
    var fs = require("fs"), path = require("path"), inspector = require("inspector");
    var v8 = require("v8"), directory = process.env.GUEST_VM_NODE_HEAP_DIR;
    if (!directory) throw new Error("GUEST_VM_NODE_HEAP_DIR must name a fresh directory");
    directory = path.resolve(directory);
    if (directory.indexOf(path.resolve("artifacts") + path.sep) !== 0) {
        throw new Error("heap profiles must stay below artifacts/");
    }
    fs.mkdirSync(directory);
    var session = new inspector.Session(), originalLog = console.log;
    var started = Date.now(), phases = [], dumping = false;
    session.connect();
    function request(method, parameters) {
        var complete = false, result, failure;
        session.post(method, parameters || {}, function (error, response) {
            failure = error; result = response; complete = true;
        });
        if (!complete) throw new Error("expected synchronous local inspector response: " + method);
        if (failure) throw failure;
        return result;
    }
    request("HeapProfiler.startSampling", {samplingInterval: 32768,
        includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true});
    function capture(name) {
        var result = request("HeapProfiler.getSamplingProfile");
        fs.writeFileSync(path.join(directory, name + ".heapprofile"), JSON.stringify(result.profile), {flag: "wx"});
        phases.push({name: name, elapsedMs: Date.now() - started,
            memory: process.memoryUsage(), maxRSSKiB: process.resourceUsage().maxRSS});
        fs.writeFileSync(path.join(directory, "phases.json"), JSON.stringify(phases, null, 2) + "\n");
    }
    function checkSnapshotHeadroom() {
        var available = /^MemAvailable:\s+(\d+) kB/m.exec(fs.readFileSync("/proc/meminfo", "utf8"));
        if (!available || Number(available[1]) < 1024 * 1024) {
            throw new Error("live heap snapshot requires at least 1 GiB host MemAvailable");
        }
    }
    console.log = function () {
        var result = originalLog.apply(console, arguments), text = String(arguments[0]);
        if (text.indexOf("assembled native interpreter kernel in ") === 0) capture("after-assembly");
        else if (text === "preparing standalone runtime") capture("before-prepare");
        else if (text.indexOf("prepared standalone runtime in ") === 0) {
            capture("after-prepare");
            if (process.env.GUEST_VM_NODE_HEAP_SNAPSHOT === "1" && !dumping) {
                dumping = true;
                checkSnapshotHeadroom();
                v8.writeHeapSnapshot(path.join(directory, "prepared.heapsnapshot"));
                phases.push({name: "live-snapshot-written", elapsedMs: Date.now() - started,
                    memory: process.memoryUsage(), maxRSSKiB: process.resourceUsage().maxRSS});
            }
        } else if (text.indexOf("wrote standalone snapshot:") === 0) capture("after-write");
        return result;
    };
    process.once("beforeExit", function () {
        console.log = originalLog;
        var result = request("HeapProfiler.stopSampling");
        fs.writeFileSync(path.join(directory, "complete.heapprofile"), JSON.stringify(result.profile), {flag: "wx"});
        session.disconnect();
    });
}());
