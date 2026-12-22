/* Direct Acorn diagnostic: no JS-Interpreter, metadata walk or VM changes.
 * HOST js_interpreter_acorn_perf.js INPUT REPEATS [--json]
 * --json emits the final AST only after all separately timed parse samples.
 * Use trusted local ES5 input. Run heavy diagnostics serially.
 */
(function (root, shellArguments) {
    var shell = typeof load === "function" && typeof read === "function";
    var args = shell ? shellArguments : process.argv.slice(2);
    var count = Number(args[1]), dump = false, inspect = false, discard = false;
    for (var option = 2; option < args.length; option++) {
        if (args[option] === "--json") dump = true;
        else if (args[option] === "--inspect-gc") inspect = true;
        else if (args[option] === "--discard-results") discard = true;
        else throw new Error("unknown option: " + args[option]);
    }
    if (!args[0] || count !== Math.floor(count) || count < 1 || count > 20 || dump && discard) {
        throw new Error("expected INPUT REPEATS (1..20), options --json, --inspect-gc, --discard-results");
    }
    if (inspect && !shell) throw new Error("--inspect-gc requires the Linux guest and its inspection supervisor");
    var filename = args[0], acorn, source, fs, vm;
    function now() {
        if (shell) return Date.now();
        var value = process.hrtime();
        return value[0] * 1000 + value[1] / 1000000;
    }
    function output(text) { if (shell) print(text); else fs.writeSync(1, text + "\n"); }
    var raiseAddress = 0, LINUX_SIGSTOP = 19;
    function checkpoint(label) {
        if (!inspect) return;
        if (!raiseAddress) {
            raiseAddress = ffi_call(get_dlsym(), 0, "raise");
            if (!raiseAddress) throw new Error("missing libc raise");
        }
        output("ACORN CHECKPOINT " + label);
        ffi_call(raiseAddress, LINUX_SIGSTOP);
    }
    var started = now();
    if (shell) {
        load("../../js_tests/JS-Interpreter/acorn.js"); acorn = root.acorn;
        source = read(filename);
    } else {
        fs = require("fs"); vm = require("vm");
        var context = vm.createContext(vm.constants.DONT_CONTEXTIFY);
        new vm.Script(fs.readFileSync("../../js_tests/JS-Interpreter/acorn.js", "utf8"),
            {filename: "acorn.js"}).runInContext(context);
        acorn = context.acorn; source = fs.readFileSync(filename, "utf8");
    }
    output("ACORN SETUP " + JSON.stringify({milliseconds: now() - started,
        filename: filename, codeUnits: source.length, version: acorn.version}));
    var ast, samples = [], options = {ecmaVersion: 5, locations: true, ranges: true,
        sourceFile: filename};
    var lastStatementCount = 0;
    /* Distinct diagnostic lifetime: an AST never escapes this call. This
     * distinguishes parser allocation from caller temporary-root retention.
     * It is not a change to Acorn or the VM, or the default benchmark path.
     */
    function parseAndDiscard(iteration) {
        var before = now(), parsed = acorn.parse(source, options), elapsed = now() - before;
        if (!parsed || parsed.type !== "Program" || !(parsed.end > 0 && parsed.end <= source.length)) {
            throw new Error("invalid discarded AST result");
        }
        samples.push(elapsed); lastStatementCount = parsed.body.length;
        output("ACORN PARSE " + JSON.stringify({iteration: iteration, milliseconds: elapsed,
            statements: lastStatementCount, end: parsed.end, discarded: true}));
    }
    checkpoint("before-parse");
    for (var i = 0; i < count; i++) {
        if (discard) {
            parseAndDiscard(i + 1); checkpoint("after-parse-" + (i + 1)); continue;
        }
        ast = null;
        var before = now();
        ast = acorn.parse(source, options);
        var elapsed = now() - before;
        if (!ast || ast.type !== "Program" || !(ast.end > 0 && ast.end <= source.length)) {
            throw new Error("invalid AST result");
        }
        samples.push(elapsed);
        output("ACORN PARSE " + JSON.stringify({iteration: i + 1, milliseconds: elapsed,
            statements: ast.body.length, end: ast.end}));
        checkpoint("after-parse-" + (i + 1));
    }
    output("ACORN RESULT " + JSON.stringify({filename: filename, codeUnits: source.length,
        repeats: count, parseMilliseconds: samples, statements: discard ? lastStatementCount : ast.body.length,
        discardResults: discard}));
    if (dump) {
        var jsonStarted = now(), json = JSON.stringify(ast);
        output("ACORN SERIALIZE " + JSON.stringify({milliseconds: now() - jsonStarted,
            codeUnits: json.length}));
        output("AST JSON: " + json);
    }
}(this, typeof arguments === "undefined" ? [] : arguments));
