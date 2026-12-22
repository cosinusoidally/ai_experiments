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
            output: ["Hello, world!"],
            checkReentrancy: true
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
                'var holder = {}, stored = 0;' +
                'Object.defineProperty(holder, "x", {get: function() { return stored; },' +
                'set: function(v) { stored = v; }, configurable: true});' +
                'holder.x = 11; var descriptor = Object.getOwnPropertyDescriptor(holder, "x");' +
                'if (holder.x !== 11 || typeof descriptor.get !== "function" ||' +
                'typeof descriptor.set !== "function") throw "accessor descriptor";' +
                'Object.defineProperty(holder, "x", {value: 13, writable: true});' +
                'descriptor = Object.getOwnPropertyDescriptor(holder, "x");' +
                'if (holder.x !== 13 || descriptor.get !== undefined ||' +
                'descriptor.value !== 13) throw "accessor replacement";' +
                'Object.defineProperty(holder, "y", {set: function(v) { stored = v; }, configurable: true});' +
                'descriptor = Object.getOwnPropertyDescriptor(holder, "y");' +
                'if (descriptor.get !== undefined || typeof descriptor.set !== "function") throw "setter-only descriptor";' +
                'holder.y = 17; delete holder.y;' +
                'if (stored !== 17 || "y" in holder) throw "accessor deletion";' +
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
