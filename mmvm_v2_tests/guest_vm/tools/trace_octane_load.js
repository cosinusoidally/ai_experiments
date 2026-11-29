/* Diagnostic loader for unchanged Octane inputs. No benchmark is rewritten.
 * Run with Node, js_min, or a standalone image, followed by octane_runner
 * arguments, for example: IMAGE guest_vm/tools/trace_octane_load.js Mandreel.
 * File-load timing includes guest parse/compile/top-level execution, not the
 * subsequently timed benchmark iterations. Optional --compile-progress logs
 * guest function compilation boundaries, never individual bytecode operations.
 * --no-source-locations is a diagnostic A/B override of frontend metadata
 * capture; it is never used for acceptance scores or normal image execution.
 * --iteration-progress reports benchmark-call boundaries and measurement
 * progress. It wraps timed calls: its scores are diagnostic, not acceptance.
 */
var traceOctaneGlobal = this;
if (typeof load === "undefined") {
    var traceOctaneFS = require("fs"), traceOctaneVM = require("vm");
    traceOctaneGlobal = global;
    global.arguments = process.argv.slice(2);
    global.require = require;
    global.print = function (message) { console.log(message); };
    global.load = function (filename) {
        traceOctaneVM.runInThisContext(
            traceOctaneFS.readFileSync(filename, "utf8"), {filename: filename});
    };
}
var traceOctaneArgs = traceOctaneGlobal.arguments;
var traceOctaneIterations = false;
var traceOctaneArgumentIndex = 0;
while (traceOctaneArgumentIndex < traceOctaneArgs.length) {
    if (traceOctaneArgs[traceOctaneArgumentIndex] === "--iteration-progress") {
        traceOctaneArgs.splice(traceOctaneArgumentIndex, 1);
        traceOctaneIterations = true;
    } else if (traceOctaneArgs[traceOctaneArgumentIndex] === "--no-source-locations") {
        traceOctaneArgs.splice(traceOctaneArgumentIndex, 1);
        if (typeof GuestStandaloneFrontend === "undefined") {
            throw new Error("source-location comparison requires the standalone frontend");
        }
        /* Diagnostic A/B policy only: do not modify benchmark source or the
         * production image's default. Compare loading with the same heap cap. */
        var traceOctaneCompileExecutable = GuestStandaloneFrontend.compileExecutable;
        GuestStandaloneFrontend.compileExecutable = function (
                source, filename, anchor, global, captureLocations) {
            return traceOctaneCompileExecutable(source, filename, anchor, global, false);
        };
        print("diagnostic source-location capture disabled");
    } else if (traceOctaneArgs[traceOctaneArgumentIndex] === "--compile-progress") {
        traceOctaneArgs.splice(traceOctaneArgumentIndex, 1);
        if (typeof GuestVMCompiler !== "function" ||
                typeof GuestStandaloneFrontend === "undefined") {
            throw new Error("compile progress requires the standalone frontend");
        }
        /* The snapshot frontend is primed with this constructor. Requiring
         * compiler.js would create another module, not observe the seed. */
        var traceOctaneCompiler = GuestVMCompiler;
        var traceOctaneCompileFunction = traceOctaneCompiler.prototype.compileFunction;
        traceOctaneCompiler.prototype.compileFunction = function (expression) {
            var name = expression.name || "<anonymous>";
            var started = new Date().getTime();
            print("compile begin: " + name + "; statements=" + expression.body.body.length);
            var result = traceOctaneCompileFunction.call(this, expression);
            print("compile end: " + name + "; elapsed ms: " +
                (new Date().getTime() - started));
            return result;
        };
        print("guest compiler progress enabled");
    } else traceOctaneArgumentIndex++;
}
var traceOctaneOriginalLoad = traceOctaneGlobal.load;
traceOctaneGlobal.load = function (filename) {
    print("load begin: " + filename);
    var started = new Date().getTime();
    var result = traceOctaneOriginalLoad(filename);
    if (traceOctaneIterations && /\/base\.js$/.test(filename)) {
        var originalMeasure = BenchmarkSuite.prototype.RunSingleBenchmark;
        BenchmarkSuite.prototype.RunSingleBenchmark = function (benchmark, data) {
            if (!benchmark.traceOriginalRun) {
                benchmark.traceOriginalRun = benchmark.run;
                benchmark.traceCalls = 0;
                benchmark.traceNextCall = 1;
                benchmark.run = function () {
                    this.traceCalls++;
                    var report = this.traceCalls <= 8 ||
                        this.traceCalls === this.traceNextCall;
                    if (this.traceCalls === this.traceNextCall) this.traceNextCall *= 2;
                    var started = new Date().getTime();
                    if (report) print("iteration begin: " + this.name +
                        "; call=" + this.traceCalls + "; clock=" + started);
                    var result = this.traceOriginalRun.apply(this, arguments);
                    if (report) print("iteration end: " + this.name +
                        "; call=" + this.traceCalls + "; elapsed ms=" +
                        (new Date().getTime() - started));
                    return result;
                };
            }
            print("measurement begin: " + benchmark.name + "; runs=" +
                (data ? data.runs : 0));
            var measured = originalMeasure.call(this, benchmark, data);
            print("measurement end: " + benchmark.name + "; runs=" +
                (measured ? measured.runs : "complete"));
            return measured;
        };
    }
    print("load end: " + filename + "; elapsed ms: " +
        (new Date().getTime() - started));
    return result;
};
load("octane_runner.js");
