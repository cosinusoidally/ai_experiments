/* Optional bounded Node probe: run the existing portable guest VM inside
 * JS-Interpreter (external by default; optionally a selected local version).
 * No forwarding of guest VM execution to Node. */
(function () {
    var fs = require("fs"), path = require("path"), vm = require("vm");
    var base = __dirname, directory = path.resolve(base, "../../js_tests/JS-Interpreter");
    var args = process.argv.slice(2), core = false, direct = false;
    var interpreterPath = path.join(directory, "interpreter.js");
    for (var arg = 0; arg < args.length; arg++) {
        if (args[arg] === "--core" && !core) core = true;
        else if (args[arg] === "--direct" && !direct) direct = true;
        else if (args[arg] === "--interpreter" && arg + 1 < args.length) interpreterPath = path.resolve(base, args[++arg]);
        else throw new Error("usage: js_interpreter_guestvm_node.js [--core] [--direct] [--interpreter FILE]");
    }
    var fixtures = core ? ["language/arithmetic.js", "language/for_loop.js",
        "language/functions_objects.js", "language/object_control.js",
        "language/closure_fallback.js", "buffer/buffer_guest.js"] : [];
    var cases = [];
    for (var fixture = 0; fixture < fixtures.length; fixture++) {
        cases.push({name: fixtures[fixture], source: fs.readFileSync(
            path.join(base, "guest_vm/tests", fixtures[fixture]), "utf8")});
    }
    var context = vm.createContext(vm.constants.DONT_CONTEXTIFY);
    var EXECUTION_LIMIT_MS = core ? 120000 : 60000;
    var PROGRESS_INTERVAL_STEPS = 50000, PROGRESS_INTERVAL_MS = 5000;
    function clock() { var t = process.hrtime(); return t[0] * 1000 + t[1] / 1000000; }
    function log(s) { fs.writeSync(1, s + "\n"); }
    var phases = [], activePhase = null, executionBatched = false;
    var backend = direct ? (process.execArgv.indexOf("--jitless") >= 0 ? "direct-jitless" : "direct") : "nested";
    function phaseBegin(name) {
        if (activePhase) {
            phases.push({name: activePhase.name, milliseconds: clock() - activePhase.started,
                incomplete: true});
        }
        activePhase = {name: String(name), started: clock()};
    }
    function phaseEnd(name) {
        if (!activePhase || activePhase.name !== String(name)) throw new Error("mismatched timing phase " + name);
        var duration = clock() - activePhase.started;
        phases.push({name: activePhase.name, milliseconds: duration});
        activePhase = null;
        log("PHASE " + name + ": " + duration.toFixed(3) + " ms");
    }
    function savePhases(passed) {
        if (activePhase) {
            if (passed) throw new Error("unfinished timing phase " + activePhase.name);
            phases.push({name: activePhase.name, milliseconds: clock() - activePhase.started,
                incomplete: true});
            activePhase = null;
        }
        var totals = {};
        for (var index = 0; index < phases.length; index++) {
            if (passed && phases[index].incomplete) throw new Error("incomplete timing phase in successful run");
            var kind = phases[index].name.split("|")[0];
            if (!phases[index].incomplete) totals[kind] = (totals[kind] || 0) + phases[index].milliseconds;
        }
        var result = {backend: backend, passed: passed, fixtureCount: cases.length,
            interpreter: direct ? null : path.relative(base, interpreterPath),
            stepUnits: direct ? null : executionBatched ? "AST transitions" : "public step calls",
            phases: phases, totalsMilliseconds: totals};
        var suffix = !direct && interpreterPath !== path.join(directory, "interpreter.js") ?
            "-" + path.basename(interpreterPath) : "";
        fs.writeFileSync(path.join(base, "artifacts/js-interpreter-guestvm-phased-" + backend + suffix + ".json"),
            JSON.stringify(result, null, 2) + "\n");
        log("PHASE TOTALS " + JSON.stringify(totals));
    }
    var workload = fs.readFileSync(path.join(base, "js_interpreter_guestvm_workload.js"), "utf8");
    if (direct) {
        phaseBegin("module-load");
        var DirectVM = require("./guest_vm/vm.js");
        phaseEnd("module-load");
        try {
            Function("GuestVM", "experimentCases", "phaseBegin", "phaseEnd", "report", workload)(
                DirectVM, cases, phaseBegin, phaseEnd, log);
            savePhases(true);
        } catch (error) { savePhases(false); throw error; }
        return;
    }
    function loadExternal(name) {
        new vm.Script(fs.readFileSync(path.join(directory, name), "utf8"),
            {filename: name}).runInContext(context);
    }
    phaseBegin("host-library-load");
    loadExternal("acorn.js");
    new vm.Script(fs.readFileSync(interpreterPath, "utf8"), {filename: path.relative(base, interpreterPath)}).runInContext(context);
    phaseEnd("host-library-load");
    context.Interpreter.prototype.REGEXP_MODE = 1;
    /* Experiment-local source bridge. Record original spans before the library
     * strips/rewrites locations for polyfills and eval. Neither the source
     * registry nor this prototype replacement is installed in other harnesses. */
    var functionSources = new WeakMap(), sourceRequests = 0;
    var originalParse = context.acorn.parse;
    context.acorn.parse = function (text, options) {
        var ast = originalParse(text, options), pending = [ast];
        while (pending.length) {
            var node = pending.pop();
            if (!node || typeof node !== "object") continue;
            if (node.type === "FunctionDeclaration" || node.type === "FunctionExpression") {
                functionSources.set(node, {text: text, start: node.start, end: node.end});
            }
            var keys = Object.keys(node);
            for (var index = 0; index < keys.length; index++) {
                var child = node[keys[index]];
                if (child && typeof child === "object") pending.push(child);
            }
        }
        return ast;
    };
    /* Use the official classic-script dependency order. These are the exact
     * original module texts, concatenated for this host without a load API. */
    var bootstrap = fs.readFileSync(path.join(base, "guest_vm/guest_vm.js"), "utf8");
    var loads = /load\("([^"]+)"\);/g, match, sources = [], bytes = 0, files = 0;
    var started = clock();
    phaseBegin("source-read-and-parse-check");
    while ((match = loads.exec(bootstrap))) {
        var source = fs.readFileSync(path.join(base, match[1]), "utf8");
        try { context.acorn.parse(source, {ecmaVersion: 5}); }
        catch (error) { throw new Error("Acorn cannot parse " + match[1] + ": " + error); }
        sources.push(source); bytes += Buffer.byteLength(source); files++;
    }
    phaseEnd("source-read-and-parse-check");
    log("PARSE PASS: " + files + " original modules, " + bytes + " bytes; ms: " +
        (clock() - started).toFixed(3));
    sources.unshift('phaseBegin("module-execution");\n');
    sources.push('phaseEnd("module-execution");\n' +
        'var experimentCases = ' + JSON.stringify(cases) + ';\n', workload);
    phaseBegin("interpreter-construction");
    var interpreter = new context.Interpreter(sources.join("\n"), function (instance, global) {
        instance.setProperty(global, "phaseBegin", instance.createNativeFunction(phaseBegin));
        instance.setProperty(global, "phaseEnd", instance.createNativeFunction(phaseEnd));
        instance.setProperty(instance.FUNCTION_PROTO, "toString",
            instance.createNativeFunction(function () {
                if (!instance.isa(this, instance.FUNCTION)) {
                    instance.throwException(instance.TYPE_ERROR, "Function.toString requires a function");
                }
                if (this.node) {
                    var span = functionSources.get(this.node);
                    if (!span) throw new Error("missing experiment function-source metadata");
                    sourceRequests++;
                    return span.text.slice(span.start, span.end);
                }
                return "function () { [native code] }";
            }, false), context.Interpreter.NONENUMERABLE_DESCRIPTOR);
        instance.setProperty(global, "report", instance.createNativeFunction(function (text) {
            log("OUTPUT: " + text + "; ms: " + (clock() - started).toFixed(3));
        }));
    });
    phaseEnd("interpreter-construction");
    log("Constructed JS-Interpreter; ms: " + (clock() - started).toFixed(3));
    var steps = 0, runStarted = clock(), lastProgress = runStarted;
    try {
        executionBatched = typeof interpreter.runSteps === "function";
        while (true) {
            if (executionBatched) {
                var batch = interpreter.runSteps(PROGRESS_INTERVAL_STEPS);
                steps += batch.steps;
                if (batch.waiting) throw new Error("unexpected async wait in nested VM probe");
                if (batch.done) break;
            } else {
                if (!interpreter.step()) break;
                steps++;
            }
            if (executionBatched || steps % PROGRESS_INTERVAL_STEPS === 0) {
                var elapsed = clock() - runStarted;
                if (clock() - lastProgress >= PROGRESS_INTERVAL_MS) {
                    log("progress: " + steps + " steps; run ms: " + elapsed.toFixed(3));
                    lastProgress = clock();
                }
                if (elapsed > EXECUTION_LIMIT_MS) throw new Error("cooperative diagnostic time limit exceeded");
            }
        }
    } catch (error) {
        log("Experiment-local function-source requests: " + sourceRequests);
        log("EXECUTION FAIL after " + steps + " steps: " + error);
        if (error && error.stack) log(String(error.stack));
        savePhases(false);
        process.exitCode = 1;
        return;
    }
    savePhases(true);
    log("Experiment-local function-source requests: " + sourceRequests);
    log("EXECUTION PASS: portable guest VM computed 42 and passed " + cases.length +
        " fixtures; steps: " + steps);
}());
