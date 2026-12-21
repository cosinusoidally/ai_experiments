/* Small end-to-end workloads for the unmodified external JS-Interpreter.
 * Outer code is ES3-compatible. Each source string is interpreted by that
 * project's own Interpreter, not directly by Node or the guest VM. */
(function (root) {
    root.JSInterpreterCases = [
        {
            name: "hello",
            description: "completion value and an explicitly exposed print API",
            source: 'print("Hello, world!"); 6 * 7;',
            expected: 42,
            output: ["Hello, world!"]
        },
        {
            name: "fibonacci",
            description: "functions, loops and array operations from the documented example",
            source: 'var result = []; function fibonacci(n, output) {' +
                'var a = 1, b = 1, sum; for (var i = 0; i < n; i++) {' +
                'output.push(a); sum = a + b; a = b; b = sum; }}' +
                'fibonacci(16, result); result.join(", ");',
            expected: "1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987"
        },
        {
            name: "collections",
            description: "closures, prototypes, accessors, arrays, exceptions, JSON and RegExp",
            source: 'function adder(base) { return function(n) { return base + n; }; }' +
                'function Item(value) { this.value = value; }' +
                'Item.prototype.read = function() { return this.value; };' +
                'var item = new Item(7);' +
                'Object.defineProperty(item, "twice", {' +
                'get: function() { return this.value * 2; }, enumerable: true});' +
                'var values = [3, 1, 2].map(adder(1)); values.sort();' +
                'var sum = values.reduce(function(a, b) { return a + b; }, 0);' +
                'var caught; try { throw "caught"; } catch (e) { caught = e; }' +
                'finally { sum++; }' +
                'if (caught !== "caught") { throw new Error("lost exception"); }' +
                'JSON.stringify({sum: sum, value: item.read(), twice: item.twice,' +
                'match: /a(b+)/.exec("abbb")[1]});',
            expected: '{"sum":10,"value":7,"twice":14,"match":"bbb"}'
        },
        {
            name: "append-step",
            description: "run, appendCode and step share persistent interpreter state",
            source: "var total = 0; function add(n) { total += n; return total; } add(2);",
            expected: 2,
            appendSource: "add(40);",
            appendExpected: 42
        }
    ];
}(this));
