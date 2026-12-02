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
 * --counts reports execution/allocator timings periodically without adopting
 * guest frame metadata. It is diagnostic, not the runner's watchdog acceptance.
 */
(function () {
    var fs = require("fs"), FFI = require("../host_ffi.js");
    var args = process.argv.slice(2), countsOnly = false, sourceLines = false;
    while (args[0] === "--counts" || args[0] === "--lines") {
        if (args.shift() === "--counts") countsOnly = true;
        else sourceLines = true;
    }
    var selected = args[0];
    if (!selected || args.length !== 1) {
        throw new Error("expected one corpus-relative filename");
    }
    if (!/^ecma(?:_2|_3|_5)?\//.test(selected) ||
            /(^|\/)\.\.(\/|$)|\\/.test(selected)) {
        throw new Error("expected an ECMA corpus-relative filename");
    }
    var root = "../../js_tests/tests", path = root + "/" + selected;
    var source = fs.readFileSync(path, "utf8"), parts = selected.split("/");
    var directory = root, harnesses = [];
    for (var index = 0; index < parts.length - 1; index++) {
        directory += "/" + parts[index];
        var shell = directory + "/shell.js";
        try { fs.statSync(shell); harnesses.push(shell); }
        catch (error) { if (error.code !== "ENOENT") throw error; }
    }
    harnesses.push("ecma_tests_capture.js");
    console.log("ECMA profile: creating guest embedding");
    var backend = require("../../ecma_tests_guest.js").create(fs, {
        profileNative: countsOnly,
        reportNativeProgress: countsOnly,
        kernelSourceReader: sourceLines ? function (filename) {
            return fs.readFileSync(filename, "utf8");
        } : null});
    var ffi = new FFI(), buffer = 0;
    var free = ffi.resolve("free"), profil = ffi.resolve("profil");
    try {
        console.log("ECMA profile: preparing harnesses");
        backend.prepareHarnesses(harnesses);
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
        if (ffi.call(profil, [buffer, bytes, target.pointer, 65536]) !== 0) {
            throw new Error("profil failed");
        }
        console.log("NATIVE_PROFILE " + (buffer >>> 0) + " " + bytes + " 0");
        var result = backend.runTest(path, source, harnesses, negative, Infinity);
        console.log("ECMA_PROFILE_RESULT " + JSON.stringify(result));
    } finally {
        if (buffer) {
            ffi.call(profil, [0, 0, 0, 0]);
            ffi.call(free, [buffer]);
        }
        backend.destroy();
    }
}());
