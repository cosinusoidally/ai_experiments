/* Linux read-only memory supervisor for Wine-hosted build/test processes.
 * Node built-ins only, ES3 syntax; not a dependency of any VM build host.
 * Usage: node .../measure_process_memory.js PREFIX COMM MATCH COMMAND [ARGS...]
 * COMM and MATCH identify the real process, not a short-lived Wine launcher.
 * Keep other builds serial. Stop on selected-process swap or <192 MiB free.
 */
(function () {
    var fs = require("fs"), cp = require("child_process");
    var args = process.argv.slice(2), prefix = args.shift();
    var comm = args.shift(), match = args.shift(), command = args.shift();
    var INTERVAL_MS = 1000, MIN_AVAILABLE_KIB = 192 * 1024;
    if (!prefix || !comm || !match || !command) {
        throw new Error("expected PREFIX COMM MATCH COMMAND [ARGS...]");
    }
    var log = fs.openSync(prefix + ".log", "wx");
    var samples = fs.openSync(prefix + ".memory.jsonl", "wx");
    var started = Date.now(), closed = false, exitCode = null, exitSignal = null;
    var commandElapsed = null, stopped = null, processCount = 0, records = {};
    var minimumAvailable = Infinity, maximumResidentAndSwap = 0;
    var child = cp.spawn(command, args, {detached: true, stdio: ["ignore", log, log]});
    fs.closeSync(log);
    function fields(text) {
        var result = {}, lines = text.split("\n"), index, found;
        for (index = 0; index < lines.length; index++) {
            found = /^([A-Za-z_]+):\s+(\d+)\s+kB/.exec(lines[index]);
            if (found) result[found[1]] = Number(found[2]);
        }
        return result;
    }
    function selected(pid) {
        /* A Node target can share both comm and argument substring with this
         * supervisor. Never count or terminate the observer as its own child. */
        if (Number(pid) === process.pid) return false;
        try {
            return fs.readFileSync("/proc/" + pid + "/comm", "utf8").trim() === comm &&
                fs.readFileSync("/proc/" + pid + "/cmdline", "utf8").indexOf(match) >= 0;
        } catch (error) { return false; }
    }
    function stop(reason) {
        if (stopped) return;
        stopped = reason;
        console.error("memory guard: " + reason);
        for (var pid in records) {
            if (Object.prototype.hasOwnProperty.call(records, pid) && selected(pid)) {
                try { process.kill(Number(pid), "SIGTERM"); } catch (error) {}
            }
        }
        try { process.kill(-child.pid, "SIGTERM"); } catch (groupError) {}
    }
    function sample() {
        var memory = fields(fs.readFileSync("/proc/meminfo", "utf8"));
        if (memory.MemAvailable < minimumAvailable) minimumAvailable = memory.MemAvailable;
        if (memory.MemAvailable < MIN_AVAILABLE_KIB) stop("host available memory below reserve");
        var entries = fs.readdirSync("/proc"), active = 0, totalRSS = 0, totalSwap = 0;
        for (var index = 0; index < entries.length; index++) {
            var pid = entries[index];
            if (!/^\d+$/.test(pid) || !selected(pid)) continue;
            var status, rollup;
            try {
                status = fields(fs.readFileSync("/proc/" + pid + "/status", "utf8"));
                rollup = fields(fs.readFileSync("/proc/" + pid + "/smaps_rollup", "utf8"));
            } catch (error) { continue; }
            var row = {elapsedMs: Date.now() - started, pid: Number(pid),
                rssKiB: status.VmRSS || 0, highWaterKiB: status.VmHWM || 0,
                vmSwapKiB: status.VmSwap || 0, mappedSwapKiB: rollup.Swap || 0,
                privateResidentKiB: (rollup.Private_Clean || 0) + (rollup.Private_Dirty || 0),
                pssKiB: rollup.Pss || 0, availableKiB: memory.MemAvailable};
            var item = records[pid];
            if (!item) {
                item = records[pid] = {pid: Number(pid), samples: 0, highWaterKiB: 0,
                    maximumRSSKiB: 0, maximumVmSwapKiB: 0, maximumMappedSwapKiB: 0,
                    maximumPrivateResidentKiB: 0, maximumResidentAndSwapKiB: 0};
                processCount++;
                console.log("measuring actual " + comm + " PID " + pid);
                /* A short-lived process can exit between its status read
                 * and this optional mapping receipt. Keep the valid sample. */
                try {
                    fs.writeFileSync(prefix + ".process-" + pid + ".maps",
                        fs.readFileSync("/proc/" + pid + "/maps"));
                } catch (mappingError) {}
            }
            item.samples++;
            item.highWaterKiB = Math.max(item.highWaterKiB, row.highWaterKiB);
            item.maximumRSSKiB = Math.max(item.maximumRSSKiB, row.rssKiB);
            item.maximumVmSwapKiB = Math.max(item.maximumVmSwapKiB, row.vmSwapKiB);
            item.maximumMappedSwapKiB = Math.max(item.maximumMappedSwapKiB, row.mappedSwapKiB);
            item.maximumPrivateResidentKiB = Math.max(item.maximumPrivateResidentKiB, row.privateResidentKiB);
            item.maximumResidentAndSwapKiB = Math.max(item.maximumResidentAndSwapKiB,
                row.rssKiB + Math.max(row.vmSwapKiB, row.mappedSwapKiB));
            fs.writeSync(samples, JSON.stringify(row) + "\n");
            active++;
            totalRSS += row.rssKiB;
            totalSwap += Math.max(row.vmSwapKiB, row.mappedSwapKiB);
            if (row.vmSwapKiB || row.mappedSwapKiB) stop("selected process is swapping");
        }
        maximumResidentAndSwap = Math.max(maximumResidentAndSwap, totalRSS + totalSwap);
        if (closed && !active) finish();
    }
    var timer = setInterval(sample, INTERVAL_MS), finished = false;
    function finish() {
        if (finished) return;
        finished = true;
        clearInterval(timer);
        fs.closeSync(samples);
        var result = {command: command, arguments: args, processName: comm, match: match,
            commandElapsedMs: commandElapsed, monitorElapsedMs: Date.now() - started,
            exitCode: exitCode, exitSignal: exitSignal, guardFailure: stopped,
            selectedProcesses: processCount, intervalMs: INTERVAL_MS,
            minimumAvailableKiB: minimumAvailable,
            maximumAggregateResidentAndSwapKiB: maximumResidentAndSwap, processes: records};
        fs.writeFileSync(prefix + ".result.json", JSON.stringify(result, null, 2) + "\n");
        console.log(JSON.stringify(result));
        if (stopped || exitCode !== 0 || !processCount) process.exitCode = 1;
    }
    child.on("error", function (error) { stopped = String(error); closed = true; sample(); });
    child.on("close", function (code, signal) {
        exitCode = code; exitSignal = signal;
        commandElapsed = Date.now() - started; closed = true; sample();
    });
    process.on("SIGINT", function () { stop("interrupted"); });
    process.on("SIGTERM", function () { stop("terminated"); });
    sample();
}());
