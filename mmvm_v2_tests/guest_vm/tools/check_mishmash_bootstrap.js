/* Optional Node supervisor for the unmodified mishmashvm bootstrap.
 * Usage: node check_mishmash_bootstrap.js ROOT RECEIPT_DIR COMMAND [ARGS...]
 * Run one job at a time. ROOT is the existing checkout, not a copied tree.
 * The caller selects the shell using PATH (Linux) or the batch file's normal
 * js.exe pathname (Windows), and must restore any substituted shell.
 * Preserve only the eight generated outputs; never remove compiler inputs.
 * Optional leading --windows-shell EXE SHELL_DIR temporarily substitutes
 * SHELL_DIR/js.exe, retaining a persistent backup and restoring bytes/mode/time.
 */
(function () {
    var fs = require("fs"), path = require("path");
    var cp = require("child_process"), crypto = require("crypto");
    var args = process.argv.slice(2), replacementPath = null, shellDirectory = null;
    if (args[0] === "--windows-shell") {
        args.shift(); replacementPath = args.shift(); shellDirectory = args.shift();
        if (!replacementPath || !shellDirectory) throw new Error("--windows-shell needs EXE SHELL_DIR");
    }
    var root = args.shift(), receipt = args.shift();
    var command = args.shift();
    if (!root || !receipt || !command) {
        throw new Error("expected ROOT RECEIPT_DIR COMMAND [ARGS...]");
    }
    root = path.resolve(root); receipt = path.resolve(receipt);
    var base = path.join(root, "libc_portable_proto");
    var expected = {
        "my_libc.o": "0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964",
        "stubs.o": "0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403",
        "tcc_bin/libtcc1.o": "59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3",
        "tcc_bin/tcc_boot3.o": "b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365"
    };
    function makeDirectory(directory) {
        if (fs.existsSync(directory)) return;
        makeDirectory(path.dirname(directory));
        fs.mkdirSync(directory);
    }
    function digest(data) {
        return crypto.createHash("sha256").update(data).digest("hex");
    }
    if (fs.existsSync(receipt)) throw new Error("receipt directory already exists");
    makeDirectory(receipt);
    var shell = null, originalShell = null, originalStat = null, restored = false;
    var originalShellHash = null, replacementShellHash = null, shellState = null;
    function restoreShell() {
        if (!shell || restored) return;
        fs.writeFileSync(shell, originalShell); fs.chmodSync(shell, originalStat.mode);
        if (!fs.readFileSync(shell).equals(originalShell)) throw new Error("shell restoration failed");
        fs.utimesSync(shell, originalStat.atime, originalStat.mtime);
        restored = true;
        shellState.restored = true;
        fs.writeFileSync(path.join(receipt, "shell-state.json"), JSON.stringify(shellState, null, 2) + "\n");
    }
    if (replacementPath) {
        shell = path.join(path.resolve(shellDirectory), "js.exe");
        replacementPath = path.resolve(replacementPath);
        if (shell === replacementPath) throw new Error("replacement must not be the target shell");
        originalStat = fs.statSync(shell); originalShell = fs.readFileSync(shell);
        var replacement = fs.readFileSync(replacementPath);
        if (replacement[0] !== 77 || replacement[1] !== 90) throw new Error("replacement is not a Windows executable");
        originalShellHash = digest(originalShell); replacementShellHash = digest(replacement);
        fs.writeFileSync(path.join(receipt, "original-js.exe"), originalShell, {flag: "wx"});
        shellState = {targetRelativeToReceipt: path.relative(receipt, shell),
            originalSHA256: originalShellHash, replacementSHA256: replacementShellHash,
            mode: originalStat.mode, atimeMs: Number(originalStat.atime),
            mtimeMs: Number(originalStat.mtime), restored: false};
        fs.writeFileSync(path.join(receipt, "shell-state.json"), JSON.stringify(shellState, null, 2) + "\n", {flag: "wx"});
        process.on("exit", restoreShell);
        fs.writeFileSync(shell, replacement);
    }
    var files = [], name, index;
    for (name in expected) if (Object.prototype.hasOwnProperty.call(expected, name)) {
        files.push(name, name + ".new");
    }
    for (index = 0; index < files.length; index++) {
        name = files[index];
        var source = path.join(base, name);
        var backup = path.join(receipt, "before", name);
        if (fs.existsSync(source)) {
            makeDirectory(path.dirname(backup));
            fs.renameSync(source, backup);
        }
    }
    var log = fs.openSync(path.join(receipt, "bootstrap.log"), "wx");
    var started = Date.now();
    var child = cp.spawn(command, args, {cwd: root, detached: !!shell, stdio: ["ignore", log, log]});
    fs.closeSync(log);
    function interrupt(signal) {
        try { if (shell) process.kill(-child.pid, signal); else child.kill(signal); }
        catch (error) {}
    }
    process.on("SIGINT", function () { interrupt("SIGINT"); });
    process.on("SIGTERM", function () { interrupt("SIGTERM"); });
    child.on("error", function (error) { console.error(error); process.exitCode = 1; });
    child.on("close", function (code, signal) {
        var result = {command: command, arguments: args, elapsedMs: Date.now() - started,
            exitCode: code, signal: signal, objects: [], passed: code === 0};
        restoreShell();
        result.shellRestored = shell ? restored : null;
        result.originalShellSHA256 = originalShellHash;
        result.replacementShellSHA256 = replacementShellHash;
        for (index = 0; index < files.length; index++) {
            name = files[index];
            var row = {path: name, expected: expected[name.replace(/\.new$/, "")]};
            try {
                var data = fs.readFileSync(path.join(base, name));
                row.bytes = data.length; row.sha256 = digest(data);
                row.passed = row.sha256 === row.expected;
                var copy = path.join(receipt, "after", name);
                makeDirectory(path.dirname(copy));
                fs.writeFileSync(copy, data, {flag: "wx"});
            } catch (error) { row.passed = false; row.error = String(error); }
            if (!row.passed) result.passed = false;
            result.objects.push(row);
            console.log((row.passed ? "PASS " : "FAIL ") + name + " " + row.sha256);
        }
        fs.writeFileSync(path.join(receipt, "result.json"), JSON.stringify(result, null, 2) + "\n");
        console.log("bootstrap " + (result.passed ? "PASS" : "FAIL") +
            " in " + (result.elapsedMs / 1000) + " seconds");
        if (!result.passed) process.exitCode = 1;
    });
}());
