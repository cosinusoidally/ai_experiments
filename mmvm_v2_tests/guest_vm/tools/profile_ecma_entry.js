/* Profile one unchanged corpus file in the ordinary ECMA guest embedding,
 * without the normal fork watchdog hiding its kernel from the sampler.
 * Linux diagnostic only; it supplies no test semantics or host JS built-ins.
 *
 * node guest_vm/tools/profile_native_vm.js --direct-entry --executable \
 *   --symbols artifacts/ecma-profile.symbols.json --after-seconds 5 \
 *   artifacts/guest.exe 10 guest_vm/tools/profile_ecma_entry.js \
 *   ecma_5/Object/TEST.js
 *
 * The entry can also execute under js_min via guest_runner.js --vm-native.
 * Sampling terminates the process; no PASS is inferred from an incomplete test.
 * --run skips sampling/progress instrumentation. --fork uses the runner's
 * worker backend with a 20-second diagnostic watchdog. Sampling --fork needs
 * profile_native_vm.js --follow-worker; profiling starts inside the worker.
 * --suite-list FILE
 * preloads the same support set as a complete run (FILE is runner --list
 * output), without executing all preceding tests. Diagnostic timings never
 * replace ordinary default-watchdog acceptance results.
 * --cpu-time additionally reports process CPU versus wall time inside the
 * measured worker (Linux/glibc clock ticks are microseconds).
 * --counts reports execution/allocator timings periodically without adopting
 * guest frame metadata. It is diagnostic, not the runner's watchdog acceptance.
 */
(function () {
    var fs = require("fs"), FFI = require("../host_ffi.js");
    var args = process.argv.slice(2), countsOnly = false, sourceLines = false;
    var runOnly = false, forkWorker = false, suiteList = null, cpuTime = false;
    while (args.length && args[0].substring(0, 2) === "--") {
        var option = args.shift();
        if (option === "--counts") countsOnly = true;
        else if (option === "--lines") sourceLines = true;
        else if (option === "--run") runOnly = true;
        else if (option === "--fork") forkWorker = true;
        else if (option === "--cpu-time") cpuTime = true;
        else if (option === "--suite-list") {
            suiteList = args.shift();
            if (!suiteList) throw new Error("--suite-list requires a filename");
        } else throw new Error("unknown ECMA profile option: " + option);
    }
    if (runOnly && (countsOnly || sourceLines)) throw new Error("--run cannot sample/count");
    if (forkWorker && countsOnly) throw new Error("--fork does not support --counts");
    var selected = args[0];
    if (!selected || args.length !== 1) {
        throw new Error("expected one corpus-relative filename");
    }
    if (!/^ecma(?:_2|_3|_5)?\//.test(selected) ||
            /(^|\/)\.\.(\/|$)|\\/.test(selected)) {
        throw new Error("expected an ECMA corpus-relative filename");
    }
    var root = "../../js_tests/tests", path = root + "/" + selected;
    var source = fs.readFileSync(path, "utf8");
    function harnessesFor(relative) {
        var parts = relative.split("/"), directory = root, files = [];
        for (var index = 0; index < parts.length - 1; index++) {
            directory += "/" + parts[index];
            var shell = directory + "/shell.js";
            try { fs.statSync(shell); files.push(shell); }
            catch (error) { if (error.code !== "ENOENT") throw error; }
        }
        files.push("ecma_tests_capture.js");
        return files;
    }
    var harnesses = harnessesFor(selected), preload = harnesses;
    if (suiteList) {
        var paths = fs.readFileSync(suiteList, "utf8").split("\n");
        var seen = {"$ecma_tests_verify.js": true}, listed = 0;
        preload = ["ecma_tests_verify.js"];
        for (var listedIndex = 0; listedIndex < paths.length; listedIndex++) {
            var relative = paths[listedIndex].replace(/\r$/, "");
            if (!/^ecma(?:_2|_3|_5)?\/.+\.js$/.test(relative)) continue;
            if (/(^|\/)\.\.(\/|$)|\\/.test(relative)) throw new Error("unsafe suite path");
            listed++;
            var files = harnessesFor(relative);
            for (var support = 0; support < files.length; support++) {
                var filename = files[support];
                if (!seen["$" + filename]) {
                    seen["$" + filename] = true;
                    preload.push(filename);
                }
            }
        }
        if (!listed) throw new Error("suite list contains no ECMA files");
        console.log("ECMA profile: " + listed + " suite files, " + preload.length + " shared harnesses");
    }
    console.log("ECMA profile: creating guest embedding");
    var backend = require("../../ecma_tests_guest.js").create(fs, {
        profileNative: countsOnly,
        reportNativeProgress: countsOnly,
        kernelSourceReader: sourceLines ? function (filename) {
            return fs.readFileSync(filename, "utf8");
        } : null});
    if (cpuTime) {
        var clockFFI = new FFI(), clockPointer = clockFFI.resolve("clock");
        var measuredRun = backend.runTest;
        backend.runTest = function (filename, text, files, negative, limit) {
            var cpuBefore = clockFFI.call(clockPointer, []);
            var wallBefore = new Date().getTime();
            try { return measuredRun(filename, text, files, negative, limit); }
            finally {
                var wallMs = new Date().getTime() - wallBefore;
                var cpuAfter = clockFFI.call(clockPointer, []);
                console.log("ECMA_CPU_TIME " + JSON.stringify({wallMs: wallMs,
                    cpuMs: cpuBefore === -1 || cpuAfter === -1 ? null :
                        ((cpuAfter - cpuBefore) >>> 0) / 1000}));
            }
        };
    }
    if (runOnly) {
        console.log("ECMA profile: preparing " + preload.length + " harnesses");
        var prepared = backend.prepareHarnesses(preload);
        console.log("ECMA profile: prepared " + prepared + " harnesses");
        var runner = forkWorker ? require("../../ecma_tests_process.js").create(backend, 20000) : backend;
        console.log("ECMA profile: executing " + selected + (forkWorker ? " in worker" : " in process"));
        var runStarted = new Date().getTime();
        var runResult = runner.runTest(path, source, harnesses,
            /-n\.js$/.test(selected) || /\|reftest\|[^\n]*\berror:/.test(source), Infinity);
        var runElapsed = new Date().getTime() - runStarted;
        console.log("ECMA profile: returned " + runResult.status + " in " + runElapsed + " ms");
        console.log("ECMA_PROFILE_RESULT " + JSON.stringify({elapsedMs: runElapsed,
            execution: forkWorker ? "worker" : "in-process",
            diagnosticWatchdogMs: forkWorker ? 20000 : null, result: runResult}));
        return;
    }
    var ffi = new FFI(), buffer = 0;
    var free = ffi.resolve("free"), profil = ffi.resolve("profil");
    try {
        console.log("ECMA profile: preparing harnesses");
        backend.prepareHarnesses(preload);
        console.log("ECMA profile: describing native kernel");
        var target = backend.nativeProfileTarget();
        var negative = /-n\.js$/.test(selected) || /\|reftest\|[^\n]*\berror:/.test(source);
        if (countsOnly) {
            var before = new Date().getTime();
            var outcome = backend.runTest(path, source, harnesses, negative, Infinity);
            var elapsed = new Date().getTime() - before;
            var after = backend.nativeProfileTarget();
            console.log("ECMA_NATIVE_COUNTS " + JSON.stringify({elapsedMs: elapsed,
                nativeMs: after.nativeMs - target.nativeMs,
                instructions: after.instructions - target.instructions,
                runs: after.runs - target.runs, exits: after.exits - target.exits}));
            backend.reportNativeProfile();
            console.log("ECMA_PROFILE_RESULT " + JSON.stringify(outcome));
            return;
        }
        if (!target.pointer || !target.length || !target.symbols) {
            throw new Error("embedding has no native kernel to profile");
        }
        var bytes = target.length + 2;
        buffer = ffi.call(ffi.resolve("calloc"), [bytes, 1]);
        if (!buffer) throw new Error("profil buffer allocation failed");
        /* The sidecar comes from this very kernel, not a presumed identical
         * launch image. Zero is a session marker, not a source fingerprint. */
        var symbols = {};
        for (var name in target.symbols) {
            if (name.indexOf("kernel_function_") === 0 || name.indexOf("kernel_dispatch_case_") === 0) {
                symbols[name] = target.symbols[name];
            }
        }
        var lines = [];
        if (target.debug) {
            for (var fn = 0; fn < target.debug.functions.length; fn++) {
                var locations = target.debug.functions[fn].lines;
                for (var row = 0; row < locations.length; row++) lines.push(locations[row]);
            }
            lines.sort(function (a, b) { return a.offset - b.offset; });
        }
        console.log("NATIVE_PROFILE_SYMBOLS " + JSON.stringify({sourceHash: 0,
            codeLength: target.length, symbols: symbols, lines: lines}));
        function sampledRun(filename, text, files, isNegative, limit) {
            /* Fork does not inherit an active profiling timer. Enable it in
             * the worker and publish its PID before the buffer handshake. */
            if (ffi.call(profil, [buffer, bytes, target.pointer, 65536]) !== 0) {
                throw new Error("profil failed");
            }
            console.log("NATIVE_PROFILE_PID " + ffi.call(ffi.resolve("getpid"), []));
            console.log("NATIVE_PROFILE " + (buffer >>> 0) + " " + bytes + " 0");
            try { return backend.runTest(filename, text, files, isNegative, limit); }
            finally { ffi.call(profil, [0, 0, 0, 0]); }
        }
        var sampledBackend = {runTest: sampledRun, destroy: function () {}};
        var sampledRunner = forkWorker ?
            require("../../ecma_tests_process.js").create(sampledBackend, 20000) : sampledBackend;
        var result;
        try { result = sampledRunner.runTest(path, source, harnesses, negative, Infinity); }
        finally { sampledRunner.destroy(); }
        console.log("ECMA_PROFILE_RESULT " + JSON.stringify(result));
    } finally {
        if (buffer) {
            ffi.call(profil, [0, 0, 0, 0]);
            ffi.call(free, [buffer]);
        }
        backend.destroy();
    }
}());
