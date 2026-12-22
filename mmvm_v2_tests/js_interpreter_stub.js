/* Local alternative-interpreter skeleton, ES3 syntax, no npm/CommonJS.
 * Select explicitly with js_interpreter_runner.js --interpreter THIS_FILE.
 * This is deliberately NOT an interpreter and must never yield fake passes,
 * delegate execution to the host, or silently load the external implementation.
 * Acorn is already available as root.acorn when this classic script loads.
 */
(function (root) {
    function notImplemented() {
        throw new Error("Local interpreter stub is not implemented (js_interpreter_stub.js)");
    }
    /* A real constructor will initialize instance.value, its execution state,
     * and a global object, then call initialize(instance, globalObject).
     */
    function Interpreter(source, initialize) {
        notImplemented();
    }
    /* Harness API: run() executes until completion or async suspension;
     * step() returns true while execution remains; appendCode(source) extends
     * the same execution environment. The final expression is instance.value.
     * setProperty and createNativeFunction expose the test's print callback.
     * REGEXP_MODE=1 requests synchronous trusted-input regexp execution.
     */
    Interpreter.prototype.run = notImplemented;
    Interpreter.prototype.step = notImplemented;
    Interpreter.prototype.appendCode = notImplemented;
    Interpreter.prototype.setProperty = notImplemented;
    Interpreter.prototype.createNativeFunction = notImplemented;
    Interpreter.prototype.REGEXP_MODE = 1;
    root.Interpreter = Interpreter;
}(this));
