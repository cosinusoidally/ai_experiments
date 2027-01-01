/* Bounded external reader for libc profil counters. This Node diagnostic is
 * the parent of the one measured process, so /proc memory access needs no
 * debugger, C helper, extra guest VM, or system configuration change.
 * Usage: node .../profile_native_vm.js [--after-seconds N]
 *        [--executable] IMAGE SECONDS PROGRAM [ARGS...]
 * --direct-entry --symbols FILE runs a profiling-aware guest entry directly.
 * --guest-frames SNAPSHOT reads the outer VM's published guest stack at each
 * sampling stop. Use an in-process entry, not a worker/fork supervisor.
 * --follow-worker reads the explicitly published direct child's profiling
 * buffer. It verifies parentage before signaling or inspecting that worker.
 * It emits NATIVE_PROFILE_SYMBOLS JSON for the actual measured kernel; the
 * parent writes FILE, then consumes the usual profiling-buffer marker.
 * The optional warmup is excluded by subtracting two counter reads. */
var fs = require("fs");
var spawn = require("child_process").spawn;
var Bytecode = require("../bytecode.js");
var args = process.argv.slice(2), afterSeconds = 0;
var executable = false, directEntry = false, symbolsFile = null, guestFramesSnapshot = null;
var followWorker = false;
while (args.length && args[0].substring(0, 2) === "--") {
    var option = args.shift();
    if (option === "--after-seconds") {
        afterSeconds = Number(args.shift());
        if (!(afterSeconds >= 0 && afterSeconds <= 120)) {
            throw new Error("--after-seconds must be 0..120");
        }
    } else if (option === "--executable") executable = true;
    else if (option === "--follow-worker") followWorker = true;
    else if (option === "--direct-entry") directEntry = true;
    else if (option === "--guest-frames") guestFramesSnapshot = args.shift();
    else if (option === "--symbols") symbolsFile = args.shift();
    else throw new Error("unknown profiler option: " + option);
}
if (directEntry && !symbolsFile) throw new Error("--direct-entry requires --symbols FILE");
var image = args.shift();
var seconds = Number(args.shift());
if (!(seconds > 0 && seconds <= 120)) throw new Error("seconds must be 1..120");
if (afterSeconds + seconds > 120) throw new Error("total profiling window exceeds 120 seconds");
if (!image || !args.length) throw new Error("expected IMAGE SECONDS PROGRAM [ARGS...]");
var metadata = directEntry ? null : JSON.parse(fs.readFileSync(symbolsFile || image + ".symbols.json", "utf8"));
var child = spawn(executable ? image : "./artifacts/js_runner.exe",
    (executable ? [] : [image]).concat(directEntry ? [] : [
    "guest_vm/tools/native_profile_entry.js"]).concat(args),
    {stdio: ["ignore", "pipe", "inherit"], detached: true});
var pending = "", started = false, baseline = null, completed = false;
var sampleTimer = null;
var targetPid = child.pid;
/* A forked profiling worker belongs to this dedicated process group too.
 * Killing just the driver leaves that worker running after a sampled stop. */
function stopProfile(signal) {
    if (!(child.pid > 0)) return;
    try {
        process.kill(-child.pid, "SIGCONT");
        process.kill(-child.pid, signal);
    } catch (error) { if (error.code !== "ESRCH") throw error; }
}
function signalTarget(signal) {
    try { process.kill(targetPid, signal); }
    catch (error) { if (error.code !== "ESRCH") throw error; }
}
child.stdout.on("data", function (data) {
    process.stdout.write(data);
    pending += String(data);
    var match = /NATIVE_PROFILE (\d+) (\d+) (\d+)/.exec(pending);
    if (!match || started) return;
    if (followWorker) {
        var worker = /NATIVE_PROFILE_PID (\d+)/.exec(pending);
        if (!worker) return;
        var workerPid = Number(worker[1]);
        var workerStatus = fs.readFileSync("/proc/" + workerPid + "/status", "utf8");
        var parent = /^PPid:\s+(\d+)/m.exec(workerStatus);
        if (!parent || Number(parent[1]) !== child.pid) {
            stopProfile("SIGTERM"); throw new Error("profiling worker is not the launched process's direct child");
        }
        targetPid = workerPid;
    }
    if (!metadata) {
        var symbolLine = /NATIVE_PROFILE_SYMBOLS ([^\n]+)\n/.exec(pending);
        if (!symbolLine) return;
        try {
            metadata = JSON.parse(symbolLine[1]);
            fs.writeFileSync(symbolsFile, JSON.stringify(metadata), {flag: "wx"});
        }
        catch (error) { stopProfile("SIGTERM"); throw error; }
    }
    started = true;
    if (Number(match[3]) !== metadata.sourceHash ||
            Number(match[2]) !== metadata.codeLength + 2) {
        stopProfile("SIGTERM"); throw new Error("symbol sidecar does not match image");
    }
    sampleTimer = setTimeout(function () {
        signalTarget("SIGSTOP");
        readStopped(Number(match[1]), Number(match[2]), 0, afterSeconds > 0);
    }, (afterSeconds || seconds) * 1000);
});
function readStopped(address, length, attempt, warmup) {
    if (child.exitCode !== null) return;
    var status = fs.readFileSync("/proc/" + targetPid + "/status", "utf8");
    if (!/State:\s+T/.test(status)) {
        if (attempt > 100) { stopProfile("SIGKILL"); return; }
        setTimeout(function () { readStopped(address, length, attempt + 1, warmup); }, 10);
        return;
    }
    try {
        var memory = fs.openSync("/proc/" + targetPid + "/mem", "r");
        var counters = Buffer.alloc(length);
        try {
            fs.readSync(memory, counters, 0, length, address);
            if (guestFramesSnapshot) {
                var frames = require("./remote_guest_frames.js").read(memory, targetPid, guestFramesSnapshot);
                console.log("Stopped guest frames (heap-published call sites, not live CPU PCs):");
                frames.forEach(function (frame) { console.log(JSON.stringify(frame)); });
            }
        }
        finally { fs.closeSync(memory); }
        if (warmup) baseline = counters;
        else {
            if (baseline) {
                for (var offset = 0; offset + 1 < counters.length; offset += 2) {
                    counters.writeUInt16LE((counters.readUInt16LE(offset) -
                        baseline.readUInt16LE(offset)) & 65535, offset);
                }
            }
            console.log("Native CPU sampling window: after " + afterSeconds +
                " seconds, duration " + seconds + " seconds");
            report(counters);
            completed = true;
        }
    } catch (error) {
        /* Never orphan the measured process if a warmup read fails. */
        stopProfile("SIGTERM");
        throw error;
    } finally {
        signalTarget("SIGCONT");
        if (!warmup) stopProfile("SIGTERM");
    }
    if (warmup) {
        sampleTimer = setTimeout(function () {
            signalTarget("SIGSTOP");
            readStopped(address, length, 0, false);
        }, seconds * 1000);
    }
}
function report(counters) {
    var functions = [], cases = [], name, index = 0, total = 0, offset;
    var lines = metadata.lines || [], lineIndex = 0, lineSamples = {};
    for (name in metadata.symbols) {
        if (name.indexOf("kernel_function_") === 0 && !/_return$/.test(name)) {
            functions.push({name: name, offset: metadata.symbols[name], samples: 0});
        }
        if (name.indexOf("kernel_dispatch_case_") === 0) {
            cases.push({name: name, offset: metadata.symbols[name], samples: 0});
        }
    }
    functions.sort(function (a, b) { return a.offset - b.offset; });
    cases.sort(function (a, b) { return a.offset - b.offset; });
    var caseIndex = 0;
    for (offset = 0; offset + 1 < counters.length; offset += 2) {
        while (index + 1 < functions.length && functions[index + 1].offset <= offset) index++;
        var count = counters.readUInt16LE(offset);
        if (lines.length && offset >= lines[0].offset) {
            while (lineIndex + 1 < lines.length && lines[lineIndex + 1].offset <= offset) lineIndex++;
            var at = lines[lineIndex], lineKey = "$" + at.filename + ":" + at.line;
            if (!lineSamples[lineKey]) lineSamples[lineKey] = {
                location: at.filename + ":" + at.line, samples: 0};
            lineSamples[lineKey].samples += count;
        }
        if (functions.length) functions[index].samples += count;
        while (caseIndex + 1 < cases.length && cases[caseIndex + 1].offset <= offset) caseIndex++;
        if (functions.length && functions[index].name === "kernel_function_interpreterKernel" &&
                cases.length && cases[caseIndex].offset <= offset) cases[caseIndex].samples += count;
        total += count;
    }
    functions.sort(function (a, b) { return b.samples - a.samples; });
    console.log("Native samples: " + total);
    functions.slice(0, 25).forEach(function (item) {
        console.log((100 * item.samples / (total || 1)).toFixed(1) + "% " + item.name);
    });
    cases.sort(function (a, b) { return b.samples - a.samples; });
    console.log("Interpreter case regions (dispatch/loop overhead can fall between regions):");
    cases.slice(0, 15).forEach(function (item) {
        var opcode = Number(item.name.substring(item.name.lastIndexOf("_") + 1));
        console.log((100 * item.samples / (total || 1)).toFixed(1) + "% " +
            (Bytecode.NAMES[opcode] || "unknown opcode") + " " + item.name);
    });
    var hotLines = [];
    for (name in lineSamples) {
        if (Object.prototype.hasOwnProperty.call(lineSamples, name)) hotLines.push(lineSamples[name]);
    }
    if (hotLines.length) {
        hotLines.sort(function (a, b) { return b.samples - a.samples; });
        console.log("Kernel source-line regions (sampling, not exact statement accounting):");
        hotLines.slice(0, 25).forEach(function (item) {
            console.log((100 * item.samples / (total || 1)).toFixed(1) + "% " + item.location);
        });
    }
}
/* Also bound failure to reach the profiling entry (e.g. a loader regression). */
var deadline = setTimeout(function () { stopProfile("SIGKILL"); },
    (afterSeconds + seconds + 90) * 1000);
child.on("exit", function () {
    stopProfile("SIGTERM");
    clearTimeout(deadline);
    clearTimeout(sampleTimer);
    if (!completed) {
        console.error("Native CPU sampling incomplete: program exited before the window completed");
        process.exitCode = 1;
    }
});
