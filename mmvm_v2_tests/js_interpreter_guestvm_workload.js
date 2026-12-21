/* Shared experiment driver: executed directly on Node or inside JS-Interpreter.
 * GuestVM, experimentCases, phaseBegin/phaseEnd and report are supplied by
 * js_interpreter_guestvm_node.js. Timing callbacks only read the host clock;
 * they never perform guest VM operations on behalf of this program.
 */
(function () {
    phaseBegin("vm-construction");
    var innerVM = new GuestVM({heapBytes: 2 * 1024 * 1024,
        maxHeapBytes: 16 * 1024 * 1024});
    phaseEnd("vm-construction");
    report("guest VM constructed");

    phaseBegin("smoke-run");
    innerVM.run("var answer = 6 * 7;", "nested-guest.js");
    var value = innerVM.runtime.getGlobal(innerVM.context, "answer");
    if (value !== 42) throw new Error("incorrect guest result");
    phaseEnd("smoke-run");
    report("guest result: " + value);

    for (var test = 0; test < experimentCases.length; test++) {
        var item = experimentCases[test];
        report("RUN " + item.name);
        phaseBegin("context-create|" + item.name);
        var testContext = innerVM.jsRuntime.createContext();
        phaseEnd("context-create|" + item.name);
        var assertionsBefore = innerVM.runtime.assertions;
        try {
            phaseBegin("compile|" + item.name);
            var program = testContext.compile(item.source, item.name);
            phaseEnd("compile|" + item.name);
            phaseBegin("execute|" + item.name);
            testContext.runProgram(program);
            phaseEnd("execute|" + item.name);
        } finally {
            /* Leave a failed phase identifiable instead of pretending that
             * cleanup time completed that phase. The outer harness reports it. */
            phaseBegin("context-destroy|" + item.name);
            testContext.destroy();
            phaseEnd("context-destroy|" + item.name);
        }
        report("PASS " + item.name + "; assertions: " +
            (innerVM.runtime.assertions - assertionsBefore));
    }
    report("fixtures completed: " + experimentCases.length + "; assertions: " + innerVM.runtime.assertions);
    phaseBegin("vm-destroy");
    innerVM.destroy();
    phaseEnd("vm-destroy");
}());
