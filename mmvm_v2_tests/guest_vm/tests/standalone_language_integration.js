print("standalone integration: globals");
/* These conversions must not depend on a particular CRT's strtod extensions.
 * Keep coverage in the existing cross-platform language integration workload. */
if (Number("0x10000000") !== 268435456 || Number("0x000A") !== 10 ||
    Number("0x1fffffffffffff") !== 9007199254740991 ||
    Number("0x20000000000001") !== 9007199254740992 ||
    Number("0x20000000000003") !== 9007199254740996 ||
    Number("Infinity") !== Infinity || Number("-Infinity") !== -Infinity ||
    parseFloat("-Infinity suffix") !== -Infinity ||
    !isNaN(Number("+0x1")) || !isNaN(Number("0x1p0"))) {
    throw new Error("shared numeric string conversion is incorrect");
}
var standalonePerformance = standalonePerformance || {};
print("standalone integration: global object ready");
standalonePerformance.now = (function () {
    return standalonePerformance.now || Date.now;
}());
print("standalone integration: callback selected");

print("standalone integration: prototypes");
function StandaloneResult(time) {
    this.time = time;
}
StandaloneResult.prototype.valueOf = function () {
    return this.time;
};

print("standalone integration: static properties");
function StandaloneSuite(name, values) {
    this.name = name;
    this.values = values;
    StandaloneSuite.suites.push(this);
}
StandaloneSuite.suites = [];
StandaloneSuite.config = {
    enabled: undefined,
    deterministic: undefined
};
StandaloneSuite.makeCallback = function () {
    var seed = 49734321;
    return function () {
        seed = ((seed + 2127912214) + (seed << 12)) & -1;
        return seed;
    };
};

print("standalone integration: ES5 native operations");
if ("abc"[1] !== "b" || "\u20ac"[0] !== "\u20ac" ||
    "abc"[9] !== undefined) {
    throw new Error("native string index access is incorrect");
}
/* Character methods use ToInteger, not modulo-2^32 indexing. Exercise the
 * integer/float paths and independently allocated non-Latin-1 result too. */
var standaloneCharacters = "A\u20ac";
if (standaloneCharacters.charAt(4294967296) !== "" ||
    standaloneCharacters.charAt(-4294967296) !== "" ||
    !isNaN(standaloneCharacters.charCodeAt(Infinity)) ||
    standaloneCharacters.charAt(-0.5) !== "A" ||
    standaloneCharacters.charAt(1.9) !== "\u20ac" ||
    standaloneCharacters.charCodeAt(NaN) !== 65) {
    throw new Error("native character conversion or bounds are incorrect");
}
if (typeof Date.now() !== "number") {
    throw new Error("Date.now did not return a number");
}
var standaloneEncoded = encodeURIComponent("a b\u00a3");
if (standaloneEncoded !== "a%20b%C2%A3") {
    throw new Error("encodeURIComponent produced " + standaloneEncoded);
}
var standaloneBytes = unescape(standaloneEncoded);
if (standaloneBytes.length !== 5 ||
    standaloneBytes.charCodeAt(3) !== 194 ||
    standaloneBytes.charCodeAt(4) !== 163) {
    throw new Error("legacy unescape did not decode encoded UTF-8 bytes");
}
if (unescape("%u0x41%G1%2") !== "%u0x41%G1%2") {
    throw new Error("legacy unescape consumed an invalid escape");
}
var standaloneSplice = [1, 2, 3];
standaloneSplice.reverse();
standaloneSplice.splice(1, 1, 4, 5);
if (standaloneSplice.join(",") !== "3,4,5,1") {
    throw new Error("native reverse/splice result is incorrect");
}
if (Boolean(null) !== false || Boolean(standaloneSplice) !== true) {
    throw new Error("native Boolean conversion is incorrect");
}
var standaloneBooleanJSON = JSON.stringify({flags: [true, false, new Boolean(true), new Boolean(false)]});
if (standaloneBooleanJSON !== '{"flags":[true,false,true,false]}' ||
        Boolean.prototype.valueOf.call(Boolean.prototype) !== false ||
        Boolean.prototype.valueOf.call(true) !== true ||
        Boolean.prototype.toString.call(new Boolean(false)) !== "false") {
    throw new Error("Boolean methods or nested JSON serialization are incorrect");
}
var standaloneBooleanReceivers = [undefined, null, 0, "true", {}, Object.create(Boolean.prototype)];
for (var standaloneBooleanIndex = 0; standaloneBooleanIndex < standaloneBooleanReceivers.length; standaloneBooleanIndex++) {
    var standaloneBooleanRejected = 0;
    try { Boolean.prototype.valueOf.call(standaloneBooleanReceivers[standaloneBooleanIndex]); }
    catch (standaloneBooleanError) {
        if (!(standaloneBooleanError instanceof TypeError)) throw standaloneBooleanError;
        standaloneBooleanRejected++;
    }
    try { Boolean.prototype.toString.call(standaloneBooleanReceivers[standaloneBooleanIndex]); }
    catch (standaloneBooleanStringError) {
        if (!(standaloneBooleanStringError instanceof TypeError)) throw standaloneBooleanStringError;
        standaloneBooleanRejected++;
    }
    if (standaloneBooleanRejected !== 2) throw new Error("Boolean receiver branding was bypassed");
}
var standaloneTyped = new Uint8Array(4);
standaloneTyped.set([7, 8], 1);
if (standaloneTyped[1] !== 7 || standaloneTyped[2] !== 8) {
    throw new Error("native typed-array set is incorrect");
}
var standaloneCopiedTyped = new Uint8Array([3, 4]);
if (standaloneCopiedTyped[0] !== 3 || standaloneCopiedTyped[1] !== 4) {
    throw new Error("native typed-array array copy is incorrect");
}
var standaloneArrayBuffer = new ArrayBuffer(16);
var standaloneInt32 = new Int32Array(standaloneArrayBuffer);
standaloneInt32[1] = -123456;
if (standaloneInt32.length !== 4 || standaloneInt32[1] !== -123456) {
    throw new Error("native shared ArrayBuffer view is incorrect");
}
if (["Richards"].indexOf("Richards") !== 0) {
    throw new Error("Array.prototype.indexOf failed");
}
if (Math.log(Math.E) < 0.999 || Math.log(Math.E) > 1.001) {
    throw new Error("Math.log failed");
}
if ((89.456).toPrecision(3) !== "89.5") {
    throw new Error("Number.prototype.toPrecision failed");
}

function standaloneSourceRetention(value) {
    /* source-retention-marker */
    return value + 1;
}
if (standaloneSourceRetention.toString().indexOf("source-retention-marker") < 0 ||
        standaloneSourceRetention(4) !== 5) {
    throw new Error("function source or execution was lost");
}
var standaloneLargeBuffer = Buffer.alloc(1024 * 1024 + 3);
standaloneLargeBuffer[0] = 65;
standaloneLargeBuffer[standaloneLargeBuffer.length - 1] = 91;
var standaloneLargeCopy = Buffer.from(standaloneLargeBuffer);
standaloneLargeCopy[1] = 66;
if (standaloneLargeCopy[standaloneLargeCopy.length - 1] !== 91 ||
        standaloneLargeBuffer[1] !== 0 ||
        standaloneLargeCopy.slice(0, 2).toString("ascii") !== "AB") {
    throw new Error("large buffer copy/view contents or ownership are incorrect");
}

print("standalone integration: dynamic library loading");
var standaloneIndirectEval = eval;
var standaloneLoadedLibrary = standaloneIndirectEval(
    "var standaloneLibrary = (function () {" +
    "var list = {length: 0};" +
    "Array.prototype.push.apply(list, ['a', 'b']);" +
    "var key = (function () {return this;}).call('named'); list[key] = 'ok';" +
    "var copied = Array.prototype.slice.call(list, 0);" +
    "var caught = false; try {Array.prototype.slice.call(undefined);} catch (e) {caught = true;}" +
    "return {text: copied[0] + copied[1], named: list[key], caught: caught," +
    "arrayText: ['a'] + ['b']," +
    "missing: (function () {})['notThere']," +
    "errorClass: Object.prototype.toString.call(new Error('probe'))};" +
    "}()); standaloneLibrary;");
if (standaloneLoadedLibrary.text !== "ab" ||
    standaloneLoadedLibrary.named !== "ok" || !standaloneLoadedLibrary.caught ||
    standaloneLoadedLibrary.arrayText !== "ab" ||
    standaloneLoadedLibrary.missing !== undefined ||
    standaloneLoadedLibrary.errorClass !== "[object Error]") {
    throw new Error("dynamic library loading/call semantics are incorrect");
}
if (standaloneIndirectEval("'use strict'; var standaloneStrictPrivate = 7; standaloneStrictPrivate;") !== 7 ||
    typeof standaloneStrictPrivate !== "undefined") {
    throw new Error("strict indirect eval completion or declaration isolation is incorrect");
}

print("standalone integration: direct eval continuations");
function standaloneDirectEval(value) {
    var originalEval = eval;
    eval("var introduced = 2; var value; function addIntroduced(n) { return n + introduced; }");
    var completion = eval("addIntroduced(value)");
    var nested = eval("eval('value + introduced')");
    var receiver = eval("this");
    var syntaxCaught = false, runtimeCaught = false;
    try { eval("var broken = ;"); }
    catch (syntaxError) { syntaxCaught = syntaxError instanceof SyntaxError; }
    try { eval("throw new Error('eval continuation');"); }
    catch (runtimeError) { runtimeCaught = runtimeError.message === "eval continuation"; }
    return completion === 42 && nested === 42 && receiver === this &&
        value === 40 && eval === originalEval && syntaxCaught && runtimeCaught;
}
function standaloneStrictDirectEval(value) {
    "use strict";
    var completion = eval("var privateValue = 2; value + privateValue;");
    return completion === 42 && typeof privateValue === "undefined" &&
        eval("this") === undefined;
}
function standaloneScopedDirectEval() {
    var scope = {value: 40};
    var answer = 0;
    with (scope) {
        try { throw 2; }
        catch (extra) { answer = eval("var added = extra; value + added;"); }
    }
    return answer === 42 && added === 2 && !scope.hasOwnProperty("added");
}
if (!standaloneDirectEval.call({marker: 1}, 40) ||
        !standaloneStrictDirectEval(40) || !standaloneScopedDirectEval()) {
    throw new Error("native direct eval scope/completion/unwinding is incorrect");
}
function standaloneEvalClosure(value, strict) {
    return strict ? eval("'use strict'; var privateValue = value; (function () { return ++privateValue; });") :
        eval("(function () { return ++value; })");
}
var standaloneSloppyClosure = standaloneEvalClosure(40, false);
var standaloneStrictClosure = standaloneEvalClosure(40, true);
if (standaloneSloppyClosure() !== 41 || standaloneSloppyClosure() !== 42 ||
        standaloneStrictClosure() !== 41 || standaloneStrictClosure() !== 42 ||
        eval("var standaloneEvalGlobal = 40; standaloneEvalGlobal += 2;") !== 42 ||
        standaloneEvalGlobal !== 42) {
    throw new Error("native direct eval closure lifetime or global declaration is incorrect");
}
function standaloneEvalArguments(value, detachFirst) {
    if (detachFirst) delete arguments[0];
    eval("var added = 2;");
    if (!detachFirst) delete arguments[0];
    arguments[0] = 99;
    return eval("value + added") === 42 && value === 40 && arguments[0] === 99;
}
if (!standaloneEvalArguments(40, true) || !standaloneEvalArguments(40, false)) {
    throw new Error("eval bindings and detached arguments must have independent storage");
}
function standaloneForwardedEval() {
    var privateForForwarding = 42;
    var forwardedEval = standaloneIndirectEval.bind(null);
    var indirectFromCall = Function.prototype.call.bind(standaloneIndirectEval, null);
    with ({eval: forwardedEval}) {
        if (eval("typeof privateForForwarding") !== "undefined") return false;
    }
    with ({eval: indirectFromCall}) {
        if (eval("typeof privateForForwarding") !== "undefined") return false;
    }
    return standaloneIndirectEval.call(null, "typeof privateForForwarding") === "undefined" &&
        standaloneIndirectEval.apply(null, ["typeof privateForForwarding"]) === "undefined";
}
if (!standaloneForwardedEval()) {
    throw new Error("forwarded eval must not inherit syntactic direct-eval eligibility");
}

print("standalone integration: callbacks and typed views");
var standaloneView = new Uint16Array(new ArrayBuffer(24), 4, 3);
var standaloneViewByteKey = "byte" + "Length";
if (standaloneView.byteLength !== 6 || standaloneView[standaloneViewByteKey] !== 6 ||
        standaloneView.byteOffset !== 4 || standaloneView.buffer.byteLength !== 24) {
    throw new Error("typed view byte metadata is incorrect");
}
function StandaloneBoundExample(left, right) { this.sum = left + right; return this.sum; }
var standaloneWordView = new Int32Array([1, 2, 3, 4, 5, 6]);
standaloneWordView.set(standaloneWordView.subarray(0, 4), 2);
if (standaloneWordView[2] !== 1 || standaloneWordView[5] !== 4) {
    throw new Error("overlapping rightward typed copy is incorrect");
}
standaloneWordView.set(standaloneWordView.subarray(2, 6), 0);
if (standaloneWordView[0] !== 1 || standaloneWordView[3] !== 4) {
    throw new Error("overlapping leftward typed copy is incorrect");
}
var standaloneFloatBits = new ArrayBuffer(16);
new Int32Array(standaloneFloatBits).set([0x1234, 0x7ff80000, 0, -2147483648]);
var standaloneCopiedFloatBits = new ArrayBuffer(16);
new Float64Array(standaloneCopiedFloatBits).set(new Float64Array(standaloneFloatBits));
var standaloneCopiedWords = new Int32Array(standaloneCopiedFloatBits);
if (standaloneCopiedWords[0] !== 0x1234 || standaloneCopiedWords[1] !== 0x7ff80000 ||
        standaloneCopiedWords[2] !== 0 || standaloneCopiedWords[3] !== -2147483648) {
    throw new Error("typed copy changed NaN payload or negative-zero bits");
}
var standaloneBoundReceiver = {};
var standaloneBoundCall = StandaloneBoundExample.bind(standaloneBoundReceiver, 7);
if (standaloneBoundCall(5) !== 12 || standaloneBoundReceiver.sum !== 12 ||
        standaloneBoundCall.length !== 1) throw new Error("bound call is incorrect");
var standaloneBoundInstance = new standaloneBoundCall(9);
if (standaloneBoundInstance.sum !== 16 ||
        !(standaloneBoundInstance instanceof StandaloneBoundExample) ||
        !(standaloneBoundInstance instanceof standaloneBoundCall)) {
    throw new Error("bound construction is incorrect");
}
var standaloneCallbackSource = [1, , 3], standaloneCallbackTotal = 0;
standaloneCallbackSource.forEach(function (value, index, source) {
    if (source !== standaloneCallbackSource || this !== standaloneBoundReceiver) {
        throw new Error("forEach callback arguments are incorrect");
    }
    standaloneCallbackTotal += value;
    if (index === 0) source.push(9);
}, standaloneBoundReceiver);
if (standaloneCallbackTotal !== 4) throw new Error("forEach visitation is incorrect");
var standaloneKeySource = Object.create({inherited: true});
standaloneKeySource.first = 1;
standaloneKeySource.second = 2;
Object.defineProperty(standaloneKeySource, "hidden", {value: 3});
if (Object.keys(standaloneKeySource).join(",") !== "first,second" ||
        " \ttext\u00a0".trim() !== "text" || Math.tan(0) !== 0) {
    throw new Error("own enumeration/string/numeric library operations are incorrect");
}

function standaloneNamedClosure() {
    var privateState = {value: 42};
    /* Direct eval makes descendant free-name resolution dynamic even though
     * this empty evaluation does not itself change the environment. */
    eval("");
    return function () { return privateState.value; };
}
if (standaloneNamedClosure()() !== 42 ||
        Object.prototype.hasOwnProperty.call("abc", "length") !== true ||
        Object.prototype.hasOwnProperty.call("abc", "1") !== true ||
        Object.prototype.hasOwnProperty.call("abc", "type") !== false ||
        [0.5, true, false, -0, NaN, Infinity].join("|") !== "0.5|true|false|0|NaN|Infinity") {
    throw new Error("dynamic closure lookup or primitive string conversion is incorrect");
}

print("standalone integration: compiler platform services");
/* Browser/platform probes routinely catch property-access errors across call
 * frames. Both computed and constant keys must throw in the guest, including
 * under finally, rather than request host-language semantic support. */
function standaloneProbeProperty(base, key) { return base[key]; }
var standalonePropertyErrors = 0, standaloneProbeFinalized = false;
try {
    standaloneProbeProperty(undefined, "prototype");
} catch (standaloneComputedError) {
    if (!(standaloneComputedError instanceof TypeError)) throw standaloneComputedError;
    standalonePropertyErrors++;
} finally {
    standaloneProbeFinalized = true;
}
try {
    (function () { return null.prototype; }());
} catch (standaloneConstantError) {
    if (!(standaloneConstantError instanceof TypeError)) throw standaloneConstantError;
    standalonePropertyErrors++;
}
if (standalonePropertyErrors !== 2 || !standaloneProbeFinalized) {
    throw new Error("native property exception/catch/finally transition is incorrect");
}
var standaloneSignedKeys = Object.create({"-7": "inherited"});
var standaloneSignedIndex = -1;
standaloneSignedKeys[standaloneSignedIndex] = "own";
standaloneSignedKeys[-2147483648] = "minimum";
if (standaloneSignedKeys[standaloneSignedIndex] !== "own" ||
        standaloneSignedKeys[-7] !== "inherited" ||
        standaloneSignedKeys[-2147483648] !== "minimum" ||
        standaloneSignedKeys[-9] !== undefined) {
    throw new Error("signed ordinary-object property keys are incorrect");
}
var standaloneModulePaths = require("module")._nodeModulePaths("/one/node_modules/two");
if (standaloneModulePaths.join("|") !==
        "/one/node_modules/two/node_modules|/one/node_modules|/node_modules" ||
        "compiler_input.ts".toLocaleUpperCase() !== "COMPILER_INPUT.TS" ||
        "COMPILER_INPUT.TS".toLocaleLowerCase() !== "compiler_input.ts" ||
        String.prototype.toLocaleUpperCase === String.prototype.toUpperCase) {
    throw new Error("module search paths or locale case method installation is incorrect");
}

print(require("./heap_access_test.js")(require("../heap.js")));
print("standalone integration: passed");
