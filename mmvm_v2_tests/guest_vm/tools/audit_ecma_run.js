/* Read-only audit of a complete verbose ECMA run, including default skips.
 * Node is only the log reader, never the engine executing guest tests.
 * Usage: node guest_vm/tools/audit_ecma_run.js ALL_LIST RUNNABLE_LIST RUN_LOG
 * Generate ALL_LIST with all three --include-* flags and --list. Generate
 * RUNNABLE_LIST with the flags used for RUN_LOG, plus --list. A suite may
 * have known failures: exit zero means its exact coverage/accounting matches.
 */
(function () {
    var fs = require("fs"), args = process.argv.slice(2);
    if (args.length !== 3) throw new Error("expected ALL_LIST RUNNABLE_LIST RUN_LOG");
    function check(condition, message) { if (!condition) throw new Error(message); }
    function manifest(filename) {
        var lines = fs.readFileSync(filename, "utf8").split(/\r?\n/);
        var names = [], seen = {}, summary = null;
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i];
            if (!line) continue;
            if (/^ecma(?:_2|_3|_5)?\/\S+\.js$/.test(line)) {
                check(!seen["$" + line], "duplicate manifest file: " + line);
                seen["$" + line] = true; names.push(line);
            } else {
                var match = /^ECMA: (\d+) runnable test file\(s\); selected: (\d+); skipped: (\d+)$/.exec(line);
                check(match && !summary, "invalid manifest line: " + line);
                summary = {runnable: Number(match[1]), selected: Number(match[2]), skipped: Number(match[3])};
            }
        }
        check(summary && summary.runnable === names.length &&
            summary.runnable + summary.skipped === summary.selected, "invalid manifest totals");
        return {names: names, seen: seen, summary: summary};
    }
    var all = manifest(args[0]), expected = manifest(args[1]);
    check(all.summary.skipped === 0 && all.summary.selected === expected.summary.selected,
        "all-files manifest must include every selected test");
    var lines = fs.readFileSync(args[2], "utf8").split(/\r?\n/);
    var runs = [], results = {}, skips = {}, passed = 0, failed = 0, skipped = 0;
    var failures = [], summary = null;
    for (var i = 0; i < lines.length; i++) {
        var match = /^(RUN|PASS|FAIL|SKIP) (ecma(?:_2|_3|_5)?\/[^\s;:]+\.js)(?:[\s;:]|$)/.exec(lines[i]);
        if (match) {
            var kind = match[1], name = match[2], key = "$" + name;
            check(all.seen[key], "unexpected file in log: " + name);
            if (kind === "RUN") {
                check(expected.seen[key], "excluded file executed: " + name);
                runs.push(name);
            } else if (kind === "SKIP") {
                check(!expected.seen[key] && !skips[key], "unexpected/duplicate skip: " + name);
                skips[key] = true; skipped++;
            } else {
                check(expected.seen[key] && !results[key], "unexpected/duplicate result: " + name);
                results[key] = kind;
                if (kind === "PASS") passed++;
                else { failed++; failures.push(name); }
            }
        }
        var total = /^  test files: (\d+); executed: (\d+); passed: (\d+); failed: (\d+); timed out: (\d+); skipped: (\d+); not run: (\d+)$/.exec(lines[i]);
        if (total) { check(!summary, "multiple summaries"); summary = total; }
    }
    check(runs.length === expected.names.length, "missing/extra RUN records");
    for (i = 0; i < expected.names.length; i++) {
        check(runs[i] === expected.names[i], "RUN order/set mismatch at " + i);
        check(results["$" + expected.names[i]], "missing result: " + expected.names[i]);
    }
    for (i = 0; i < all.names.length; i++) {
        var name = all.names[i];
        check(expected.seen["$" + name] || skips["$" + name], "missing skip: " + name);
    }
    check(summary && Number(summary[1]) === all.names.length &&
        Number(summary[2]) === runs.length && Number(summary[3]) === passed &&
        Number(summary[4]) === failed && Number(summary[5]) <= failed &&
        Number(summary[6]) === skipped && Number(summary[7]) === 0,
        "missing/inconsistent complete summary");
    console.log(JSON.stringify({coverageVerified: true, selected: all.names.length,
        executed: runs.length, passed: passed, failed: failed,
        timedOut: Number(summary[5]), skipped: skipped, notRun: 0,
        missing: 0, unexpected: 0, duplicateResults: 0, failures: failures}, null, 2));
}());
