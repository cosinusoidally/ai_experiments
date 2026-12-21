/* Optional Node/guest-shell Acorn self-interpretation JSON comparison.
 * No minimized bundle, compiler or external source modification.
 * Run from mmvm_v2_tests: node js_interpreter_acorn_node.js [PROGRAM.js]
 * Without PROGRAM.js use js_interpreter_samples/syntax.js. Outputs go to artifacts/. */
(function (root, shellArguments) {
    var shell = typeof print === "function" && typeof load === "function";
    var fs, path, vm, base, args;
    if (shell) {
        base = ".";
        args = shellArguments;
        path = {
            resolve: function (a, b) { return b === undefined ? a : a + "/" + b; },
            join: function (a, b) { return a + "/" + b; },
            dirname: function (name) { return name.substring(0, name.lastIndexOf("/")); }
        };
        fs = {readFileSync: function (name) { return read(name); }};
    } else {
        fs = require("fs"); path = require("path"); vm = require("vm");
        base = __dirname; args = process.argv.slice(2);
    }
    var PROGRESS_INTERVAL_STEPS = 50000;
    var EXECUTION_LIMIT_MS = 120000;
    if (args.length > 1) throw new Error("expected at most one input program filename");
    var directory = path.resolve(base, "../../js_tests/JS-Interpreter");
    var input = args.length ? path.resolve(args[0]) :
        path.join(base, "js_interpreter_samples/syntax.js");
    var program = fs.readFileSync(input, "utf8");
    var options = {ecmaVersion: 5, locations: true, ranges: true};
    var prefix = path.join(base, "artifacts/js-interpreter-acorn");
    var context = shell ? root : vm.createContext({});
    var acornSource = fs.readFileSync(path.join(directory, "acorn.js"), "utf8");
    var interpreterSource = fs.readFileSync(path.join(directory, "interpreter.js"), "utf8");
    function clock() {
        if (shell) return +new Date();
        var time = process.hrtime();
        return time[0] * 1000 + time[1] / 1000000;
    }
    function log(message) {
        if (shell) print(String(message));
        else fs.writeSync(1, String(message) + "\n");
    }
    function astInventory(value, inventory) {
        if (!value || typeof value !== "object") return;
        if (typeof value.type === "string") {
            inventory.nodes++;
            inventory.types[value.type] = true;
        }
        var keys = Object.keys(value);
        for (var i = 0; i < keys.length; i++) astInventory(value[keys[i]], inventory);
    }
    log("Loading unmodified acorn.js then interpreter.js into " + (shell ? "guest shell" : "Node"));
    if (shell) {
        load("js_interpreter_polyfills.js");
        load(path.join(directory, "acorn.js"));
        load(path.join(directory, "interpreter.js"));
    } else {
        new vm.Script(fs.readFileSync(path.join(base, "js_interpreter_polyfills.js"), "utf8"),
            {filename: "js_interpreter_polyfills.js"}).runInContext(context);
        new vm.Script(acornSource, {filename: "acorn.js"}).runInContext(context);
        new vm.Script(interpreterSource, {filename: "interpreter.js"}).runInContext(context);
    }
    context.Interpreter.prototype.REGEXP_MODE = 1;
    var started = clock();
    var direct = context.acorn.parse(program, options);
    var directJSON = JSON.stringify(direct);
    var directTime = clock() - started;
    log("Direct Acorn parse/serialize: " + directTime.toFixed(3) + " ms");
    /* The complete original Acorn source is interpreted unchanged. The
     * subsequent invocation is compiled separately via public appendCode,
     * so interpreted library initialization and parsing have separate times. */
    var invocation = "var __acornComparisonAST = acorn.parse(" +
        JSON.stringify(program) + ", " + JSON.stringify(options) +
        "); JSON.stringify(__acornComparisonAST);";
    started = clock();
    var interpreter = new context.Interpreter(acornSource);
    var setupTime = clock() - started;
    log("Constructed JS-Interpreter in " + setupTime.toFixed(3) + " ms; running Acorn source");
    var realParse = context.acorn.parse, nativeParseCalls = 0;
    /* Construction necessarily uses outer Acorn to parse the source being
     * interpreted. After construction, refuse any such delegation. This
     * guard changes no file and is restored even when execution throws. */
    function refuseNativeParse() {
        nativeParseCalls++;
        throw new Error("outer Acorn.parse called during interpreted execution");
    }
    context.acorn.parse = refuseNativeParse;
    var steps = 0;
    function execute() {
        var runStarted = clock(), startingSteps = steps;
        while (interpreter.step()) {
            steps++;
            if (steps % PROGRESS_INTERVAL_STEPS === 0) {
                var elapsed = clock() - runStarted;
                log("Progress: " + steps + " steps; " + elapsed.toFixed(3) + " ms");
                if (elapsed > EXECUTION_LIMIT_MS) throw new Error("interpreted execution exceeds diagnostic time limit");
            }
        }
        return {milliseconds: clock() - runStarted, steps: steps - startingSteps};
    }
    var libraryRun, parseRun, appendTime;
    try {
        libraryRun = execute();
        log("Interpreted Acorn initialized in " + libraryRun.milliseconds.toFixed(3) + " ms");
        /* appendCode needs the outer parser for its invocation AST. It parses
         * the call and a STRING containing program, not program's contents. */
        context.acorn.parse = realParse;
        started = clock();
        interpreter.appendCode(invocation);
        appendTime = clock() - started;
        context.acorn.parse = refuseNativeParse;
        parseRun = execute();
    } finally { context.acorn.parse = realParse; }
    var interpretedJSON = interpreter.value;
    if (typeof interpretedJSON !== "string") throw new Error("interpreted parser did not return AST JSON");
    /* Emit before validation so failed comparisons remain inspectable. */
    log("DIRECT AST: " + directJSON);
    log("INTERPRETED AST: " + interpretedJSON);
    var interpreted = JSON.parse(interpretedJSON);
    if (directJSON !== interpretedJSON) throw new Error("serialized AST JSON differs");
    var inventory = {nodes: 0, types: {}};
    astInventory(interpreted, inventory);
    var types = Object.keys(inventory.types).sort();
    if (!shell) {
        if (!fs.existsSync(path.dirname(prefix))) fs.mkdirSync(path.dirname(prefix));
        fs.writeFileSync(prefix + "-direct.ast.json", JSON.stringify(JSON.parse(directJSON), null, 2) + "\n");
        fs.writeFileSync(prefix + "-interpreted.ast.json", JSON.stringify(interpreted, null, 2) + "\n");
    }
    log("PASS: serialized AST JSON is identical (including raw literals, locations and ranges)");
    log("Input: " + program.length + " code units; AST: " + inventory.nodes +
        " nodes; " + types.length + " distinct node types: " + types.join(", "));
    log("JS-Interpreter: setup " + setupTime.toFixed(3) + " ms; library initialization " +
        libraryRun.milliseconds.toFixed(3) + " ms (" + libraryRun.steps + " steps); invocation setup " +
        appendTime.toFixed(3) + " ms; parse/serialize " + parseRun.milliseconds.toFixed(3) +
        " ms (" + parseRun.steps + " steps); outer Acorn.parse calls during execution " + nativeParseCalls);
    if (!shell) log("AST files: artifacts/js-interpreter-acorn-{direct,interpreted}.ast.json");
}(this, typeof arguments === "undefined" ? [] : arguments));
