/* Direct Node reference: builtin modules only, no guest VM or CommonJS
 * wrapper around the external classic scripts. Same harness and cases. */
(function () {
    var fs = require("fs"), path = require("path"), vm = require("vm");
    var base = __dirname;
    var context = vm.createContext({arguments: process.argv.slice(2),
        print: function (text) { fs.writeSync(1, String(text) + "\n"); }});
    context.read = function (filename) {
        return fs.readFileSync(path.resolve(base, filename), "utf8");
    };
    context.load = function (filename) {
        var source = context.read(filename);
        new vm.Script(source, {filename: filename}).runInContext(context);
    };
    try { context.load("js_interpreter_runner.js"); }
    catch (error) {
        fs.writeSync(2, String(error && error.stack || error) + "\n");
        process.exitCode = 1;
    }
}());
