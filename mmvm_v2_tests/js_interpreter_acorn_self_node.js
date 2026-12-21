/* Optional, relatively slow Node-only self-parsing benchmark.
 * Run separately with direct or interpreted; no external files are modified.
 * Both modes parse the complete unmodified Acorn source with the same options.
 */
(function () {
    var fs = require("fs"), vm = require("vm"), path = require("path");
    var mode = process.argv[2];
    if (process.argv.length !== 3 || (mode !== "direct" && mode !== "interpreted")) {
        throw new Error("usage: node js_interpreter_acorn_self_node.js direct|interpreted");
    }
    var directory = path.resolve(__dirname, "../../js_tests/JS-Interpreter");
    var source = fs.readFileSync(path.join(directory, "acorn.js"), "utf8");
    var context = vm.createContext({});
    var options = {ecmaVersion: 5, locations: true, ranges: true};
    function clock() {
        var t = process.hrtime();
        return t[0] * 1000 + t[1] / 1000000;
    }
    function log(s) { fs.writeSync(1, s + "\n"); }
    var start = clock(), json, parseStart;
    new vm.Script(source, {filename: "acorn.js"}).runInContext(context);
    if (mode === "direct") {
        parseStart = clock();
        json = JSON.stringify(context.acorn.parse(source, options));
        log("parse/serialize ms: " + (clock() - parseStart).toFixed(3));
    } else {
        new vm.Script(fs.readFileSync(path.join(directory, "interpreter.js"), "utf8"),
            {filename: "interpreter.js"}).runInContext(context);
        context.Interpreter.prototype.REGEXP_MODE = 1;
        var interpreter = new context.Interpreter(source);
        var realParse = context.acorn.parse, steps = 0, lastProgress = clock();
        function refuseParse() {
            throw new Error("outer parser called during interpreted execution");
        }
        function execute() {
            context.acorn.parse = refuseParse;
            try {
                while (interpreter.step()) {
                    steps++;
                    if (steps % 50000 === 0 && clock() - lastProgress >= 5000) {
                        log("progress: " + steps + " steps; elapsed ms: " +
                            (clock() - start).toFixed(3));
                        lastProgress = clock();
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
    var outputDirectory = path.join(__dirname, "artifacts");
    if (!fs.existsSync(outputDirectory)) fs.mkdirSync(outputDirectory);
    var output = path.join(outputDirectory, "acorn-self-" + mode + ".ast.json");
    fs.writeFileSync(output, json + "\n");
    log("source code units: " + source.length + "; AST JSON bytes: " + Buffer.byteLength(json));
    log("total harness ms: " + (clock() - start).toFixed(3));
    log("AST: artifacts/acorn-self-" + mode + ".ast.json");
}());
