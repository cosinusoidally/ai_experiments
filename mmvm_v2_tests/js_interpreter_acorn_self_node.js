/* Optional, relatively slow Node/guest-shell self-parsing benchmark.
 * Run separately with direct or interpreted; no external files are modified.
 * Both modes parse the complete unmodified Acorn source with the same options.
 */
(function (root, shellArguments) {
    var shell = typeof print === "function" && typeof load === "function";
    var fs, vm, path, directory, source;
    var args = shell ? shellArguments : process.argv.slice(2);
    var mode = args[0];
    var plainGlobal = false, interpreterPath = null, batch = false;
    for (var option = 1; option < args.length; option++) {
        if (args[option] === "--plain-global" && !shell) plainGlobal = true;
        else if (args[option] === "--batch") batch = true;
        else if (args[option] === "--interpreter" && option + 1 < args.length) interpreterPath = String(args[++option]);
        else throw new Error("unknown/incomplete self-parse option: " + args[option]);
    }
    if ((mode !== "direct" && mode !== "interpreted") || mode === "direct" && interpreterPath !== null) {
        throw new Error("usage: js_interpreter_acorn_self_node.js direct|interpreted [--plain-global (Node only)] [--interpreter FILE] [--batch]");
    }
    if (shell) {
        directory = "../../js_tests/JS-Interpreter";
        source = read(directory + "/acorn.js");
    } else {
        fs = require("fs"); vm = require("vm"); path = require("path");
        directory = path.resolve(__dirname, "../../js_tests/JS-Interpreter");
        source = fs.readFileSync(path.join(directory, "acorn.js"), "utf8");
    }
    if (plainGlobal && (!vm.constants || !vm.constants.DONT_CONTEXTIFY)) {
        throw new Error("this Node version lacks vm.constants.DONT_CONTEXTIFY");
    }
    var context = shell ? root : vm.createContext(plainGlobal ? vm.constants.DONT_CONTEXTIFY : {});
    var options = {ecmaVersion: 5, locations: true, ranges: true};
    function clock() {
        if (shell) return +new Date();
        var t = process.hrtime();
        return t[0] * 1000 + t[1] / 1000000;
    }
    function log(s) {
        if (shell) print(s);
        else fs.writeSync(1, s + "\n");
    }
    var start = clock(), json, parseStart;
    if (shell) {
        load("js_interpreter_polyfills.js");
        load(directory + "/acorn.js");
    } else {
        new vm.Script(fs.readFileSync(path.join(__dirname, "js_interpreter_polyfills.js"), "utf8"),
            {filename: "js_interpreter_polyfills.js"}).runInContext(context);
        new vm.Script(source, {filename: "acorn.js"}).runInContext(context);
    }
    if (mode === "direct") {
        parseStart = clock();
        json = JSON.stringify(context.acorn.parse(source, options));
        log("parse/serialize ms: " + (clock() - parseStart).toFixed(3));
    } else {
        var selectedInterpreter = interpreterPath === null ? directory + "/interpreter.js" : interpreterPath;
        if (shell) load(selectedInterpreter);
        else new vm.Script(fs.readFileSync(path.resolve(__dirname, selectedInterpreter), "utf8"),
                {filename: selectedInterpreter}).runInContext(context);
        context.Interpreter.prototype.REGEXP_MODE = 1;
        var interpreter = new context.Interpreter(source);
        var realParse = context.acorn.parse, steps = 0, lastProgress = clock();
        function refuseParse() {
            throw new Error("outer parser called during interpreted execution");
        }
        function execute() {
            context.acorn.parse = refuseParse;
            try {
                if (batch && typeof interpreter.runSteps === "function") {
                    var result;
                    do {
                        result = interpreter.runSteps(50000);
                        steps += result.steps;
                        if (result.waiting) throw new Error("unexpected async wait in self parse");
                        if (clock() - lastProgress >= 5000) {
                            log("progress: " + steps + " AST transitions; elapsed ms: " +
                                (clock() - start).toFixed(3));
                            lastProgress = clock();
                        }
                    } while (!result.done);
                } else {
                    while (interpreter.step()) {
                        steps++;
                        if (steps % 50000 === 0 && clock() - lastProgress >= 5000) {
                            log("progress: " + steps + " steps; elapsed ms: " +
                                (clock() - start).toFixed(3));
                            lastProgress = clock();
                        }
                    }
                }
            } finally { context.acorn.parse = realParse; }
        }
        execute();
        interpreter.appendCode("JSON.stringify(acorn.parse(" + JSON.stringify(source) +
            "," + JSON.stringify(options) + "));\n");
        log("setup ms: " + (clock() - start).toFixed(3));
        parseStart = clock();
        execute();
        json = interpreter.value;
        if (typeof json !== "string") throw new Error("missing serialized AST");
        log("parse/serialize ms: " + (clock() - parseStart).toFixed(3));
        log("steps including library initialization: " + steps);
    }
    if (shell) {
        /* Shell output is captured by the caller; keep Node reference files
         * intact and avoid requiring a Node filesystem shim in the guest. */
        log("AST JSON: " + json);
    } else {
        var outputDirectory = path.join(__dirname, "artifacts");
        if (!fs.existsSync(outputDirectory)) fs.mkdirSync(outputDirectory);
        var suffix = interpreterPath === null ? "" : "-" + path.basename(interpreterPath);
        var output = path.join(outputDirectory, "acorn-self-" + mode + suffix + ".ast.json");
        fs.writeFileSync(output, json + "\n");
        log("AST: artifacts/acorn-self-" + mode + suffix + ".ast.json");
    }
    log("source code units: " + source.length + "; AST JSON code units: " + json.length);
    log("total harness ms: " + (clock() - start).toFixed(3));
}(this, typeof arguments === "undefined" ? [] : arguments));
