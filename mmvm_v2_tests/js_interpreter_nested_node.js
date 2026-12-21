/* Optional Node-only, bounded self-interpretation probe. External sources
 * are loaded unchanged; no guest VM or target-parser forwarding is used. */
(function () {
    var fs = require("fs"), path = require("path"), vm = require("vm");
    var directory = path.resolve(__dirname, "../../js_tests/JS-Interpreter");
    var acorn = fs.readFileSync(path.join(directory, "acorn.js"), "utf8");
    var implementation = fs.readFileSync(path.join(directory, "interpreter.js"), "utf8");
    var polyfill = fs.readFileSync(path.join(__dirname, "js_interpreter_polyfills.js"), "utf8");
    var context = vm.createContext({}), output = [];
    var PROGRESS_INTERVAL_STEPS = 50000, EXECUTION_LIMIT_MS = 120000;
    function log(s) { fs.writeSync(1, s + "\n"); }
    function clock() { var t = process.hrtime(); return t[0] * 1000 + t[1] / 1000000; }
    new vm.Script(acorn, {filename: "acorn.js"}).runInContext(context);
    new vm.Script(implementation, {filename: "interpreter.js"}).runInContext(context);
    context.Interpreter.prototype.REGEXP_MODE = 1;
    var target = 'var message = "Hello, world!"; print(message);';
    var source = polyfill + "\n" + acorn + "\n" + implementation + "\n" +
        'Interpreter.prototype.REGEXP_MODE = 1;\n' +
        'report("inner implementation loaded");\n' +
        'var inner = new Interpreter(' + JSON.stringify(target) + ', function (instance, global) {\n' +
        '  instance.setProperty(global, "print", instance.createNativeFunction(function (text) {\n' +
        '    report(String(text));\n' +
        '  }));\n' +
        '});\n' +
        'report("inner interpreter constructed");\n' +
        'if (inner.run()) throw new Error("unexpected pending async work");\n' +
        'report("inner execution complete");\n';
    var start = clock();
    var outer = new context.Interpreter(source, function (instance, global) {
        instance.setProperty(global, "report", instance.createNativeFunction(function (text) {
            output.push(String(text));
            log("OUTPUT: " + text + "; elapsed ms: " + (clock() - start).toFixed(3));
        }));
    });
    log("setup ms: " + (clock() - start).toFixed(3));
    var realParse = context.acorn.parse, steps = 0, helperParses = 0;
    context.acorn.parse = function (code, options) {
        /* JS-Interpreter's native coercion bridge parses these fixed helpers.
         * Allow only those: the nested target and polyfills must be parsed by
         * the interpreted Acorn implementation, not the Node parser. */
        if (code !== "this.toString();" && code !== "this.valueOf();") {
            throw new Error("unexpected outer parse during execution: " + code.slice(0, 120));
        }
        helperParses++;
        return realParse(code, options);
    };
    try {
        while (outer.step()) {
            steps++;
            if (steps % PROGRESS_INTERVAL_STEPS === 0) {
                var elapsed = clock() - start;
                log("progress: " + steps + " steps; elapsed ms: " + elapsed.toFixed(3));
                if (elapsed > EXECUTION_LIMIT_MS) throw new Error("cooperative diagnostic time limit exceeded");
            }
        }
    } finally { context.acorn.parse = realParse; }
    var expected = ["inner implementation loaded", "inner interpreter constructed",
        "Hello, world!", "inner execution complete"];
    if (JSON.stringify(output) !== JSON.stringify(expected)) throw new Error("incorrect nested output");
    log("PASS: interpreted JS-Interpreter parsed and executed hello world; no target-parser forwarding");
    log("outer fixed coercion-helper parses: " + helperParses);
    log("steps: " + steps + "; total ms: " + (clock() - start).toFixed(3));
}());
