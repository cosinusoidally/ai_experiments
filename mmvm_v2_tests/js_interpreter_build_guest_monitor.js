/* Node is only a supervisor; the child guest executable runs all computation.
 * node js_interpreter_build_guest_monitor.js EXE artifacts/NEW.snap SECONDS
 * Add --source-loading-only to require the completed source-loading report.
 */
(function () {
    var fs = require("fs"), childProcess = require("child_process"), path = require("path");
    var args = process.argv.slice(2), seconds = Number(args[2]);
    var sourceOnly = false;
    for (var option = 3; option < args.length; option++) {
        if (args[option] === "--source-loading-only") sourceOnly = true;
        else if (args[option] === "--interpreter" && option + 1 < args.length) option++;
        else throw new Error("expected trial options --source-loading-only, --interpreter FILE");
    }
    if (args.length < 3 || !(seconds >= 1 && seconds <= 600) ||
            !/^artifacts\/[A-Za-z0-9_.-]+$/.test(args[1])) throw new Error("expected EXE artifacts/NEW.snap SECONDS (1..600)");
    var output = args[1], prefix = output + ".guest-experiment";
    if (fs.existsSync(output)) throw new Error("output must not exist");
    var log = fs.openSync(prefix + ".log", "wx"), samples = fs.openSync(prefix + ".memory.jsonl", "wx");
    function memory(filename) {
        var info = {}, lines = fs.readFileSync(filename, "utf8").split("\n");
        for (var i = 0; i < lines.length; i++) {
            var match = /^([A-Za-z_]+):\s+(\d+)/.exec(lines[i]);
            if (match) info[match[1]] = Number(match[2]);
        }
        return info;
    }
    var rssLimit = 768 * 1024, availableFloor = 512 * 1024;
    if (memory("/proc/meminfo").MemAvailable < rssLimit + availableFloor) throw new Error("insufficient available memory");
    var began = Date.now(), peak = 0, stopReason = null, minimumAvailable = Infinity, cpuTicks = null;
    var childArguments = ["js_interpreter_build_guest.js", output, String(seconds)];
    childArguments = childArguments.concat(args.slice(3));
    var child = childProcess.spawn(path.resolve(args[0]), childArguments,
        {cwd: __dirname, stdio: ["ignore", "pipe", "pipe"]});
    child.stdout.on("data", function (chunk) { fs.writeSync(log, chunk); process.stdout.write(chunk); });
    child.stderr.on("data", function (chunk) { fs.writeSync(log, chunk); process.stderr.write(chunk); });
    function stop(reason) {
        if (stopReason) return;
        stopReason = reason; console.log("SUPERVISOR STOP: " + reason); child.kill("SIGKILL");
    }
    var timer = setInterval(function () {
        try {
            var status = memory("/proc/" + child.pid + "/status"), system = memory("/proc/meminfo");
            peak = Math.max(peak, status.VmRSS || 0, status.VmHWM || 0);
            minimumAvailable = Math.min(minimumAvailable, system.MemAvailable);
            /* Linux stat fields 14/15 are user/system CPU ticks. */
            var stat = fs.readFileSync("/proc/" + child.pid + "/stat", "utf8");
            var fields = stat.slice(stat.lastIndexOf(")") + 2).trim().split(/\s+/);
            cpuTicks = {user: Number(fields[11]), system: Number(fields[12])};
            fs.writeSync(samples, JSON.stringify({elapsedSeconds: (Date.now() - began) / 1000,
                rssKiB: status.VmRSS, highWaterKiB: status.VmHWM, swapKiB: status.VmSwap,
                availableKiB: system.MemAvailable, userTicks: cpuTicks.user, systemTicks: cpuTicks.system}) + "\n");
            if (status.VmRSS > rssLimit) stop("RSS ceiling");
            else if (system.MemAvailable < availableFloor) stop("available-memory floor");
            else if (status.VmSwap > 0) stop("child swap");
            else if (Date.now() - began > (seconds + 30) * 1000) stop("independent wall-clock limit");
        } catch (error) { if (error.code !== "ENOENT" && error.code !== "ESRCH") stop("monitor error: " + error); }
    }, 250);
    child.on("error", function (error) { stopReason = String(error); });
    child.on("close", function (code, signal) {
        clearInterval(timer); fs.closeSync(log); fs.closeSync(samples);
        var text = fs.readFileSync(prefix + ".log", "utf8"), checkpoints = text.split("\n").filter(function (line) {
            return line.indexOf("PROGRESS ") === 0;
        });
        var loadingReports = text.split("\n").filter(function (line) {
            return line.indexOf("SOURCE LOADING TIMING ") === 0;
        });
        var result = {exitCode: code, signal: signal, stopReason: stopReason,
            wallSeconds: (Date.now() - began) / 1000, observedPeakRssKiB: peak,
            minimumAvailableKiB: minimumAvailable, outputExists: fs.existsSync(output),
            lastSampleCpuTicks: cpuTicks,
            sourceLoadingTiming: loadingReports.length ? JSON.parse(loadingReports[loadingReports.length - 1].slice("SOURCE LOADING TIMING ".length)) : null,
            progress: checkpoints.length ? JSON.parse(checkpoints[checkpoints.length - 1].slice(9)) : null,
            boundedTrialCompleted: text.indexOf("TRIAL COMPLETE") >= 0,
            limits: {seconds: seconds, hardSeconds: seconds + 30, rssKiB: rssLimit, availableKiB: availableFloor}};
        fs.writeFileSync(prefix + ".result.json", JSON.stringify(result, null, 2) + "\n");
        console.log("RESULT " + JSON.stringify(result));
        process.exitCode = code === 0 && !stopReason && result.boundedTrialCompleted &&
            (!sourceOnly || result.sourceLoadingTiming !== null) ? 0 : 1;
    });
}());
