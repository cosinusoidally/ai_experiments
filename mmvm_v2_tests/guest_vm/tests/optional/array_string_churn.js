/* Optional, slow allocation-churn reproduction. Never part of the default suite.
 * IMAGE guest_vm/tests/optional/array_string_churn.js [iterations]
 * Default workload matches the million-call array/toString reproduction.
 * Progress retains no arrays or output strings between calls. */
function foo() {
    var a = [];
    for (var i = 0; i < 1000; i++) a[i] = i;
    a = a.toString();
}
function bar() {
    var count = arrayChurnIterations;
    for (var i = 0; i < count; i++) {
        foo();
        if ((i + 1) % 1000 === 0) print("completed " + (i + 1));
    }
}
var arrayChurnArguments = typeof process !== "undefined" ?
    process.argv.slice(2) : this.arguments;
var arrayChurnIterations = arrayChurnArguments && arrayChurnArguments.length ?
    Number(arrayChurnArguments[0]) : 1000000;
if (!(arrayChurnIterations >= 1 && arrayChurnIterations === Math.floor(arrayChurnIterations))) {
    throw new Error("iterations must be a positive integer");
}
if (typeof print === "undefined") {
    var print = function (line) { console.log(line); };
}
bar();
