/* Optional Linux/Node supervisor for bounded Wine SDL acceptance/diagnostics.
 * No application edits, npm, VM support code or parallel heavy workloads.
 * Activate the supplied 32-bit Wine prefix before invoking:
 * node check_mishmash_windows_sdl.js EXE MISHMASH_DIR SHELL_DIR RECEIPTS
 *      [ROUNDS] [--trace | --trace-daemon] [--rapid-transition]
 * SHELL_DIR contains the application's existing js.exe and required DLLs.
 * No other process may be executing that js.exe during substitution.
 * --trace uses installed strace and Wine +seh solely for diagnostics, not as
 * a build/execution dependency. --trace-daemon keeps the application the
 * supervisor's direct child: waiting for the tracer/server must not silently
 * delay the next application launch. Each round tests 2 then 16, including i.
 */
(function () {
    var fs = require("fs"), path = require("path"), cp = require("child_process");
    var args = process.argv.slice(2), executable = args.shift(), root = args.shift();
    var shellDirectory = args.shift(), receipt = args.shift();
    var tracing = false, daemonTrace = false, rapidTransition = false, rounds = 1;
    while (args.length) {
        var option = args.shift();
        if (option === "--trace") tracing = true;
        else if (option === "--trace-daemon") { tracing = true; daemonTrace = true; }
        else if (option === "--rapid-transition") rapidTransition = true;
        else rounds = Number(option);
    }
    if (!executable || !root || !shellDirectory || !receipt ||
            !(rounds >= 1 && rounds <= 5 && rounds === Math.floor(rounds))) {
        throw new Error("expected EXE MISHMASH_DIR SHELL_DIR RECEIPTS [ROUNDS:1..5] [--trace | --trace-daemon] [--rapid-transition]");
    }
    executable = path.resolve(executable); root = path.resolve(root);
    shellDirectory = path.resolve(shellDirectory); receipt = path.resolve(receipt);
    var shell = path.join(shellDirectory, "js.exe");
    var driver = path.resolve(__dirname, "windows_send_keys.js");
    var STARTUP_MS = 90000, OBSERVE_MS = 12000, POLL_MS = 250;
    var MIN_AVAILABLE_KIB = 192 * 1024;
    var oldStat = fs.statSync(shell);
    var oldShell = fs.readFileSync(shell), newShell = fs.readFileSync(executable);
    var restored = false, active = null;
    var timer = null, killTimer = null, stopping = false, results = [], round = 0, test = 2;
    fs.mkdirSync(receipt); // Require a fresh directory and an existing parent.
    fs.writeFileSync(path.join(receipt, "original-js.exe"), oldShell, {flag: "wx"});
    function windowsPath(file) { return "Z:" + file.split(path.sep).join("/"); }
    function restore() {
        if (restored) return;
        fs.writeFileSync(shell, oldShell); fs.chmodSync(shell, oldStat.mode);
        if (!fs.readFileSync(shell).equals(oldShell)) throw new Error("shell restoration failed");
        fs.utimesSync(shell, oldStat.atime, oldStat.mtime);
        restored = true;
    }
    function finish(error) {
        if (timer) { clearInterval(timer); timer = null; }
        if (killTimer) { clearTimeout(killTimer); killTimer = null; }
        restore();
        fs.writeFileSync(path.join(receipt, "result.json"),
            JSON.stringify({passed: !error, error: error || null, rounds: rounds,
                tracing: tracing, tracerAsGrandchild: daemonTrace,
                rapidTransition: rapidTransition,
                runs: results, shellRestored: restored}, null, 2) + "\n");
        console.log(error ? "FAIL: " + error : "PASS: all bounded SDL checks");
        if (error) process.exitCode = 1;
    }
    function signalGroup(child, signal) {
        if (!child) return;
        try { process.kill(-child.pid, signal); } catch (error) {}
    }
    function terminate(reason) {
        if (stopping) return;
        stopping = true;
        if (!active) return finish(reason);
        var run = active;
        if (!run.failure) run.failure = reason;
        signalGroup(run.child, "SIGTERM"); signalGroup(run.helper, "SIGTERM");
        /* Wine may leave another thread alive after its main thread exits.
         * Bound failure cleanup to this supervisor-owned process group. */
        killTimer = setTimeout(function () {
            signalGroup(run.child, "SIGKILL"); signalGroup(run.helper, "SIGKILL");
        }, 3000);
    }
    process.on("SIGINT", function () { terminate("supervisor interrupted"); });
    process.on("SIGTERM", function () { terminate("supervisor terminated"); });
    process.on("exit", restore);
    function send(keys, callback) {
        var run = active;
        var log = fs.openSync(run.prefix + ".input.log", "a");
        var helper = cp.spawn("wine", [shell, windowsPath(driver)].concat(keys),
            {cwd: root, detached: true, stdio: ["ignore", log, log]});
        run.helper = helper;
        fs.closeSync(log);
        helper.on("error", function (error) { terminate("input launch: " + error); });
        helper.on("close", function (code, signal) {
            run.helper = null;
            if (code !== 0) {
                signalGroup(helper, "SIGKILL");
                terminate("input failed: " + code + " / " + signal);
            }
            else callback();
            run.complete();
        });
    }
    function start() {
        var prefix = path.join(receipt, "round" + (round + 1) + "-test" + test);
        var log = fs.openSync(prefix + ".log", "wx"), env = {}, key;
        for (key in process.env) if (Object.prototype.hasOwnProperty.call(process.env, key)) {
            env[key] = process.env[key];
        }
        if (tracing) env.WINEDEBUG = "+seh";
        var command = "wine", commandArgs = [shell, "-e", 'load("mishmashvm.js");test(' + test + ')'];
        if (tracing) {
            commandArgs = ["-ff", "-tt", "-o", prefix + ".signals",
                "-e", "trace=kill,tgkill,tkill,exit,exit_group", command].concat(commandArgs);
            if (daemonTrace) commandArgs.unshift("-D");
            command = "strace";
        }
        var child = cp.spawn(command, commandArgs,
            {cwd: root, env: env, detached: true, stdio: ["ignore", log, log]});
        fs.closeSync(log);
        var run = active = {test: test, round: round + 1, prefix: prefix,
            child: child, helper: null, exit: null,
            started: Date.now(), phase: "startup", failure: null};
        console.log("start round " + run.round + " test " + test + "; PID " + child.pid);
        child.on("error", function (error) { run.failure = "launch: " + error; });
        run.complete = function () {
            /* WM_CLOSE can end the demo before its input helper exits. Do
             * not advance or restore a file that helper still executes. */
            if (!run.exit || run.helper) return;
            var code = run.exit.code, signal = run.exit.signal;
            clearInterval(timer); timer = null;
            if (killTimer) { clearTimeout(killTimer); killTimer = null; }
            var text = fs.readFileSync(prefix + ".log", "utf8");
            var error = run.failure;
            if (!error && (code !== 0 || signal || run.phase !== "closing")) {
                error = "unexpected application exit in " + run.phase + ": " + code + " / " + signal;
            }
            if (!error && /stack overflow|unsupported opcode|TypeError:|ReferenceError:/.test(text)) {
                error = "application error in log";
            }
            results.push({round: run.round, test: run.test, elapsedMs: Date.now() - run.started,
                exitCode: code, signal: signal, passed: !error, error: error});
            active = null;
            if (error) {
                signalGroup(child, "SIGKILL");
                return finish(error);
            }
            console.log("pass round " + run.round + " test " + run.test);
            if (test === 2) test = 16;
            else { test = 2; round++; }
            if (round === rounds) return finish(null);
            start();
        };
        child.on("close", function (code, signal) {
            run.exit = {code: code, signal: signal};
            if (code !== 0 || signal || run.phase !== "closing") {
                if (!run.failure) run.failure = "unexpected application exit in " +
                    run.phase + ": " + code + " / " + signal;
                terminate(run.failure);
            }
            run.complete();
        });
        timer = setInterval(function () {
            if (stopping) return;
            var memory = /^MemAvailable:\s+(\d+)/m.exec(fs.readFileSync("/proc/meminfo", "utf8"));
            if (memory && Number(memory[1]) < MIN_AVAILABLE_KIB) return terminate("host memory reserve");
            var text = fs.readFileSync(prefix + ".log", "utf8"), now = Date.now();
            if (/stack overflow|unsupported opcode|TypeError:|ReferenceError:/.test(text)) {
                return terminate("application error in log");
            }
            if (now - run.started > STARTUP_MS + OBSERVE_MS + 30000) return terminate("run watchdog");
            if (run.phase === "startup") {
                var ready = test === 2 ? text.indexOf('"SDL_Event"') >= 0 : text.indexOf("fps:") >= 0;
                if (!ready && now - run.started > STARTUP_MS) return terminate("startup watchdog");
                if (ready) {
                    run.phase = "input";
                    send(test === 2 ? ["a", "b", "c"] : ["right", "up", "z", "r", "i"], function () {
                        run.phase = "observing"; run.observeUntil = Date.now() + OBSERVE_MS;
                        run.closeAfterAcknowledgment = test === 2 && rapidTransition;
                    });
                }
            } else if (run.phase === "observing" &&
                    (run.closeAfterAcknowledgment || now >= run.observeUntil)) {
                var marker = test === 2 ? "key : c" : "keyup : i";
                var at = text.indexOf(marker);
                if (run.closeAfterAcknowledgment && (at < 0 ||
                        text.indexOf("SDL_KEYUP", at) < 0) && now < run.observeUntil) return;
                if (at < 0 || (test === 16 && text.indexOf("fps:", at) < 0)) {
                    return terminate("missing input or post-input rendering receipt");
                }
                run.phase = "closing"; send(["--close"], function () {});
            }
        }, POLL_MS);
    }
    fs.writeFileSync(shell, newShell);
    start();
}());
