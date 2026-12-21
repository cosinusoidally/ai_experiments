/* Optional bounded Node probe: run the existing portable guest VM inside
 * unmodified JS-Interpreter. No forwarding of guest VM execution to Node. */
(function () {
    var fs = require("fs"), path = require("path"), vm = require("vm");
    var base = __dirname, directory = path.resolve(base, "../../js_tests/JS-Interpreter");
    var args = process.argv.slice(2), core = false, direct = false;
    for (var arg = 0; arg < args.length; arg++) {
        if (args[arg] === "--core" && !core) core = true;
        else if (args[arg] === "--direct" && !direct) direct = true;
        else throw new Error("usage: js_interpreter_guestvm_node.js [--core] [--direct]");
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
    if (direct) {
        var directStarted = clock();
        var DirectVM = require("./guest_vm/vm.js");
        var directVM = new DirectVM({heapBytes: 2 * 1024 * 1024, maxHeapBytes: 16 * 1024 * 1024});
        log("DIRECT constructed ms: " + (clock() - directStarted).toFixed(3));
        var directFixturesStarted = clock();
        try {
            for (var test = 0; test < cases.length; test++) {
                var directCaseStarted = clock();
                var directContext = directVM.jsRuntime.createContext();
                var before = directVM.runtime.assertions;
                try { directContext.run(cases[test].source, cases[test].name); }
                finally { directContext.destroy(); }
                log("PASS " + cases[test].name + "; assertions: " + (directVM.runtime.assertions - before) +
                    "; ms: " + (clock() - directCaseStarted).toFixed(3));
            }
            log("DIRECT fixtures ms: " + (clock() - directFixturesStarted).toFixed(3));
            directVM.run("var answer = 6 * 7;", "nested-guest.js");
            if (directVM.runtime.getGlobal(directVM.context, "answer") !== 42) {
                throw new Error("incorrect direct result");
            }
            log("DIRECT PASS: " + cases.length + " fixtures; assertions: " + directVM.runtime.assertions);
        } finally { directVM.destroy(); }
        return;
    }
    function loadExternal(name) {
        new vm.Script(fs.readFileSync(path.join(directory, name), "utf8"),
            {filename: name}).runInContext(context);
    }
    loadExternal("acorn.js"); loadExternal("interpreter.js");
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
    while ((match = loads.exec(bootstrap))) {
        var source = fs.readFileSync(path.join(base, match[1]), "utf8");
        try { context.acorn.parse(source, {ecmaVersion: 5}); }
        catch (error) { throw new Error("Acorn cannot parse " + match[1] + ": " + error); }
        sources.push(source); bytes += Buffer.byteLength(source); files++;
    }
    log("PARSE PASS: " + files + " original modules, " + bytes + " bytes; ms: " +
        (clock() - started).toFixed(3));
    sources.push('report("guest VM modules loaded");\n' +
        'report("GuestVM.toString prefix: " + GuestVM.toString().slice(0, 80));\n' +
        'var innerVM = new GuestVM({heapBytes: 2 * 1024 * 1024, maxHeapBytes: 16 * 1024 * 1024});\n' +
        'report("guest VM constructed");\n' +
        'innerVM.run("var answer = 6 * 7;", "nested-guest.js");\n' +
        'var value = innerVM.runtime.getGlobal(innerVM.context, "answer");\n' +
        'if (value !== 42) throw new Error("incorrect guest result");\n' +
        'report("guest result: " + value);\n' +
        'var cases = ' + JSON.stringify(cases) + ';\n' +
        'for (var test = 0; test < cases.length; test++) {\n' +
        '  report("RUN " + cases[test].name);\n' +
        '  var testContext = innerVM.jsRuntime.createContext();\n' +
        '  var assertionsBefore = innerVM.runtime.assertions;\n' +
        '  try { testContext.run(cases[test].source, cases[test].name); }\n' +
        '  finally { testContext.destroy(); }\n' +
        '  report("PASS " + cases[test].name + "; assertions: " +\n' +
        '    (innerVM.runtime.assertions - assertionsBefore));\n' +
        '}\n' +
        'report("fixtures completed: " + cases.length + "; assertions: " + innerVM.runtime.assertions);\n' +
        'innerVM.destroy();\n');
    var interpreter = new context.Interpreter(sources.join("\n"), function (instance, global) {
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
    log("Constructed JS-Interpreter; ms: " + (clock() - started).toFixed(3));
    var steps = 0, runStarted = clock(), lastProgress = runStarted;
    try {
        while (interpreter.step()) {
            steps++;
            if (steps % PROGRESS_INTERVAL_STEPS === 0) {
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
        process.exitCode = 1;
        return;
    }
    log("Experiment-local function-source requests: " + sourceRequests);
    log("EXECUTION PASS: portable guest VM computed 42 and passed " + cases.length +
        " fixtures; steps: " + steps);
}());
