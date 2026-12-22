/* Shared JS-Interpreter harness. Run through guest_runner.js or a standalone
 * guest executable; direct Node uses js_interpreter_runner_node.js.
 * External sources are never rewritten; --interpreter selects a local file. */
(function (root, runnerArguments) {
    var directory = "../../js_tests/JS-Interpreter";
    var interpreterPath = null;
    var selectors = [], repeat = 1, failFast = false, summaryOnly = false;
    var list = false, help = false, benchmarks = false, batchSize = null, index = 0;
    function fail(message) { throw new Error("JS-Interpreter runner: " + message); }
    function clock() { return Date.now ? Date.now() : +new Date(); }
    function output(message) { print(message); }
    function milliseconds(value) { return value.toFixed(3) + " ms"; }
    while (index < runnerArguments.length) {
        var option = String(runnerArguments[index++]);
        if (option === "--directory") {
            if (index === runnerArguments.length) fail("--directory needs a path");
            directory = String(runnerArguments[index++]);
        } else if (option === "--interpreter") {
            if (index === runnerArguments.length) fail("--interpreter needs a file path");
            interpreterPath = String(runnerArguments[index++]);
            if (!interpreterPath) fail("--interpreter needs a nonempty file path");
        } else if (option === "--batch-size") {
            if (index === runnerArguments.length) fail("--batch-size needs a positive integer");
            batchSize = Number(runnerArguments[index++]);
            if (!(batchSize > 0 && batchSize <= 1000000 && batchSize === Math.floor(batchSize))) {
                fail("--batch-size must be 1..1000000");
            }
        } else if (option === "--repeat") {
            if (index === runnerArguments.length) fail("--repeat needs an integer");
            repeat = Number(runnerArguments[index++]);
            if (!(repeat >= 1 && repeat <= 1000 && repeat === Math.floor(repeat))) {
                fail("--repeat must be an integer from 1 to 1000");
            }
        } else if (option === "--fail-fast") failFast = true;
        else if (option === "--benchmarks") benchmarks = true;
        else if (option === "--summary-only") summaryOnly = true;
        else if (option === "--list") list = true;
        else if (option === "--help" || option === "-h") help = true;
        else if (option.substring(0, 2) === "--") fail("unknown option " + option);
        else selectors.push(option);
    }
    if (help) {
        output("JS-Interpreter: [--directory PATH] [--interpreter FILE] [--repeat N] [--fail-fast] " +
            "[--benchmarks] [--batch-size N] [--summary-only] [--list] [all|CASE ...]");
        return;
    }
    if (benchmarks) load("js_interpreter_benchmarks.js");
    else load("js_interpreter_cases.js");
    var cases = benchmarks ? root.JSInterpreterBenchmarkCases(directory) : root.JSInterpreterCases;
    var selected = [];
    for (index = 0; index < selectors.length; index++) {
        var found = selectors[index] === "all";
        for (var candidate = 0; candidate < cases.length; candidate++) {
            if (cases[candidate].name === selectors[index]) found = true;
        }
        if (!found) fail("unknown case " + selectors[index]);
    }
    for (index = 0; index < cases.length; index++) {
        var choose = !selectors.length;
        for (var selector = 0; selector < selectors.length; selector++) {
            if (selectors[selector] === "all" || selectors[selector] === cases[index].name) choose = true;
        }
        if (choose) selected.push(cases[index]);
    }
    if (list) {
        for (index = 0; index < selected.length; index++) {
            output(selected[index].name + ": " + selected[index].description);
        }
        output("Selected: " + selected.length + " case(s)");
        return;
    }
    var started = clock(), loadStarted = started;
    if (!summaryOnly) output("LOAD " + directory + "/acorn.js");
    load("js_interpreter_polyfills.js");
    load(directory + "/acorn.js");
    if (interpreterPath === null) interpreterPath = directory + "/interpreter.js";
    if (!summaryOnly) output("LOAD " + interpreterPath);
    /* A reused embedding must not silently retain an earlier implementation
     * if the selected script forgets to export its constructor. */
    root.Interpreter = undefined;
    load(interpreterPath);
    if (!root.acorn || typeof root.acorn.parse !== "function" ||
            typeof root.Interpreter !== "function") fail("source scripts did not export acorn/Interpreter");
    /* Documented synchronous RegExp mode, identical on both outer engines.
     * These are trusted bounded cases, not a sandbox for untrusted patterns.
     * No Worker, threads or Node vm service implements inner RegExp calls. */
    root.Interpreter.prototype.REGEXP_MODE = 1;
    var loadTime = clock() - loadStarted;
    if (!summaryOnly) output("Loaded JS-Interpreter; synchronous RegExp mode; " + milliseconds(loadTime));
    var passed = 0, failed = 0, total = selected.length * repeat, executed = 0;
    while (executed < total && !(failFast && failed)) {
        var entry = selected[executed % selected.length];
        var iteration = Math.floor(executed / selected.length) + 1;
        var label = entry.name + (repeat > 1 ? " #" + iteration : "");
        var caseStarted = clock(), setupTime = 0, runTime = 0, steps = 0;
        var phase = "construction", captured = [], interpreter = null, checkedReentrancy = false;
        if (!summaryOnly) output("RUN " + label);
        try {
            interpreter = new root.Interpreter(entry.source, function (instance, globalObject) {
                instance.setProperty(globalObject, "print", instance.createNativeFunction(function (text) {
                    if (entry.checkReentrancy && !checkedReentrancy) {
                        // Exercise the real native bridge with another active
                        // interpreter, including an uncaught nested exception.
                        var active = root.Interpreter.currentInterpreter_;
                        var nested = new root.Interpreter("6 * 7;");
                        var originalStep = nested.step, hookCalls = 0;
                        nested.step = function () {
                            hookCalls++;
                            this.step = originalStep;
                            return originalStep.call(this);
                        };
                        if (nested.run() || nested.value !== 42) fail("nested host callback result");
                        if (hookCalls !== 1) fail("run ignored a dynamic public step hook");
                        if (root.Interpreter.currentInterpreter_ !== active) fail("nested interpreter leaked context");
                        var throwing = new root.Interpreter('throw "nested bridge failure";');
                        var caughtNested = false;
                        try { throwing.run(); }
                        catch (error) {
                            if (String(error) !== "nested bridge failure") throw error;
                            caughtNested = true;
                        }
                        if (!caughtNested || root.Interpreter.currentInterpreter_ !== active) {
                            fail("nested interpreter exception/context restoration");
                        }
                        if (typeof nested.runSteps === "function") {
                            // A bounded driver must yield for real async work,
                            // then resume the same activation without losing it.
                            var resume;
                            var suspended = new root.Interpreter("suspend() + 2;", function (inner, globals) {
                                inner.setProperty(globals, "suspend", inner.createAsyncFunction(function (callback) {
                                    resume = callback;
                                }));
                            });
                            var blocked = suspended.runSteps(1000);
                            if (!blocked.waiting || !blocked.paused || blocked.done || typeof resume !== "function") {
                                fail("batch did not yield at asynchronous bridge");
                            }
                            resume(40);
                            var resumed = suspended.runSteps(1000);
                            if (!resumed.done || resumed.waiting || suspended.value !== 42 ||
                                    root.Interpreter.currentInterpreter_ !== active) {
                                fail("asynchronous batch resumption/context restoration");
                            }
                        }
                        checkedReentrancy = true;
                    }
                    captured.push(String(text));
                    if (!summaryOnly) output("OUTPUT " + label + ": " + text);
                }));
            });
            setupTime = clock() - caseStarted;
            phase = "run";
            var runStarted = clock();
            if (batchSize === null) {
                if (interpreter.run()) fail("unexpected pending asynchronous work in " + label);
            } else {
                if (typeof interpreter.runSteps !== "function") fail("selected interpreter has no runSteps API");
                var batch;
                do {
                    batch = interpreter.runSteps(batchSize);
                    if (batch.steps < 0 || batch.steps > batchSize || batch.steps !== Math.floor(batch.steps)) {
                        fail("invalid execution batch count");
                    }
                    if (batch.waiting || batch.paused) fail("unexpected asynchronous batch");
                    if (!batch.done && !batch.steps) fail("execution batch made no progress");
                } while (!batch.done);
            }
            runTime = clock() - runStarted;
            phase = "completion value";
            if (interpreter.value !== entry.expected) {
                fail(label + " expected " + entry.expected + ", got " + interpreter.value);
            }
            if (entry.checkReentrancy && !checkedReentrancy) fail("missing native-bridge reentrancy check");
            var expectedOutput = entry.output || [];
            if (captured.length !== expectedOutput.length) fail(label + " print count mismatch");
            for (index = 0; index < expectedOutput.length; index++) {
                if (captured[index] !== expectedOutput[index]) fail(label + " print value mismatch");
            }
            if (entry.appendSource !== undefined) {
                phase = "append/step";
                runStarted = clock();
                interpreter.appendCode(entry.appendSource);
                while (interpreter.step()) steps++;
                runTime += clock() - runStarted;
                if (!steps || interpreter.value !== entry.appendExpected) fail(label + " appended result mismatch");
            }
            passed++;
            if (!summaryOnly) output("PASS " + label + "; setup: " + milliseconds(setupTime) +
                "; run: " + milliseconds(runTime) + "; total: " + milliseconds(clock() - caseStarted) +
                (steps ? "; steps: " + steps : ""));
        } catch (error) {
            failed++;
            output("FAIL " + label + " [" + phase + "]: " + String(error) +
                "; elapsed: " + milliseconds(clock() - caseStarted));
            if (error && error.stack) output(String(error.stack));
        }
        interpreter = null;
        executed++;
    }
    output("JS-Interpreter summary");
    output("  selected cases: " + selected.length + "; repeats: " + repeat);
    output("  passed: " + passed + "; failed: " + failed + "; not run: " + (total - executed));
    output("  load: " + milliseconds(loadTime) + "; elapsed: " + milliseconds(clock() - started));
    if (failed) fail("one or more cases failed");
}(this, typeof arguments === "undefined" ? [] : arguments));
