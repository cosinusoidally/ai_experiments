/* Read-only GC inspection of one directly executing Acorn benchmark child.
 * node THIS.js PREFIX EXE SNAPSHOT INPUT REPEATS
 * The child stops itself outside timed parsing. No heap writes or forced GC.
 */
(function () {
    var fs = require("fs"), cp = require("child_process");
    var inspect = require("./guest_vm/tools/remote_guest_frames.js");
    var args = process.argv.slice(2);
    var discard = args[5] === "--discard-results";
    if (args.length !== (discard ? 6 : 5)) throw new Error("expected PREFIX EXE SNAPSHOT INPUT REPEATS, optionally --discard-results");
    var log = fs.openSync(args[0] + ".log", "wx"), rows = [];
    var childArgs = ["js_interpreter_acorn_perf.js", args[3], args[4], "--inspect-gc"];
    if (discard) childArgs.push("--discard-results");
    var child = cp.spawn(args[1], childArgs,
        {stdio: ["ignore", "pipe", "pipe"]});
    var began = Date.now(), pending = "", peak = 0, minimum = Infinity, stopped = null;
    function stop(reason) { if (!stopped) { stopped = reason; child.kill("SIGKILL"); } }
    function memory(filename) {
        var result = {}, lines = fs.readFileSync(filename, "utf8").split("\n");
        for (var i = 0; i < lines.length; i++) {
            var match = /^(\w+):\s+(\d+)/.exec(lines[i]);
            if (match) result[match[1]] = Number(match[2]);
        }
        return result;
    }
    function capture(label, attempt) {
        try {
            if (!/State:\s+T/.test(fs.readFileSync("/proc/" + child.pid + "/status", "utf8"))) {
                if (attempt >= 500) throw new Error("child did not reach checkpoint stop");
                setTimeout(function () { capture(label, attempt + 1); }, 10); return;
            }
            var fd = fs.openSync("/proc/" + child.pid + "/mem", "r"), row;
            try { row = inspect.readGC(fd, child.pid, args[2]); }
            finally { fs.closeSync(fd); }
            row.checkpoint = label; rows.push(row);
            var text = "ACORN GC " + JSON.stringify(row) + "\n";
            fs.writeSync(log, text); process.stdout.write(text);
            child.kill("SIGCONT");
        } catch (error) { stop("inspection failed: " + error); }
    }
    child.stdout.on("data", function (chunk) {
        fs.writeSync(log, chunk); process.stdout.write(chunk); pending += String(chunk);
        var end;
        while ((end = pending.indexOf("\n")) >= 0) {
            var line = pending.slice(0, end); pending = pending.slice(end + 1);
            if (line.indexOf("ACORN CHECKPOINT ") === 0) capture(line.slice("ACORN CHECKPOINT ".length), 0);
        }
    });
    child.stderr.on("data", function (chunk) { fs.writeSync(log, chunk); process.stderr.write(chunk); });
    child.on("error", function (error) { stopped = String(error); });
    var timer = setInterval(function () {
        try {
            var status = memory("/proc/" + child.pid + "/status"), system = memory("/proc/meminfo");
            peak = Math.max(peak, status.VmHWM || 0); minimum = Math.min(minimum, system.MemAvailable);
            if (status.VmRSS > 768 * 1024 || system.MemAvailable < 512 * 1024 || status.VmSwap > 0) stop("memory safety limit");
            if (Date.now() - began > 120000) stop("two-minute diagnostic limit");
        } catch (error) { if (error.code !== "ENOENT" && error.code !== "ESRCH") stop(String(error)); }
    }, 250);
    child.on("close", function (code, signal) {
        clearInterval(timer); fs.closeSync(log);
        var result = {code: code, signal: signal, stopped: stopped, observedPeakRssKiB: peak,
            minimumAvailableKiB: minimum, wallSeconds: (Date.now() - began) / 1000, checkpoints: rows};
        fs.writeFileSync(args[0] + ".json", JSON.stringify(result, null, 2) + "\n", {flag: "wx"});
        process.exitCode = code === 0 && !stopped && rows.length === Number(args[4]) + 1 ? 0 : 1;
    });
}());
