/* Optional bounded-size interpreted workloads, not language micro-unit tests.
 * Same sources/checks under the external and local interpreter on each host.
 * Acorn itself is interpreted in the acorn-parse case, not delegated to host.
 */
(function (root) {
    root.JSInterpreterBenchmarkCases = function (directory) {
        var program = '"use strict"; function total(values) {' +
            'var sum = 0; for (var i = 0; i < values.length; i++) {' +
            'if (values[i] > 0) sum += values[i]; } return sum; }' +
            'try { var result = total([1, -2, 3]); } catch (error) { throw error; }';
        return [
            {name: "numeric-loop", description: "arithmetic, branches and loop dispatch",
                source: 'var sum = 0; for (var i = 0; i < 10000; i++) sum += i & 255; sum;',
                expected: 1273080},
            {name: "closure-calls", description: "frequent interpreted calls and lexical captures",
                source: 'function makeAdder(n) { return function(x) { return x + n; }; }' +
                    'var add = makeAdder(7), sum = 0;' +
                    'for (var i = 0; i < 5000; i++) sum += add(i); sum;',
                expected: 12532500},
            {name: "object-array", description: "object allocation, prototypes, properties and arrays",
                source: 'function Pair(n) { this.a = n; this.b = n + 1; }' +
                    'Pair.prototype.sum = function() { return this.a + this.b; };' +
                    'var items = [], sum = 0; for (var i = 0; i < 2000; i++) {' +
                    'var p = new Pair(i); items.push(p); sum += p.sum(); } sum + items.length;',
                expected: 4002000},
            /* Implicit object coercion in outer ADD is currently unsupported
             * by the guest host, even with the unmodified interpreter. Keep
             * these matched timing workloads on the common working subset;
             * exercise user methods/getters explicitly, not host coercion.
             */
            {name: "accessor-methods", description: "getters and user conversion-method calls",
                source: 'var count = 0, x = {valueOf: function() { count++; return 7; },' +
                    'toString: function() { return "value"; }};' +
                    'Object.defineProperty(x, "twice", {get: function() { return this.valueOf() * 2; }});' +
                    'var sum = 0; for (var i = 0; i < 200; i++) {' +
                    'sum += x.valueOf() + 1; sum += x.twice; if (x.toString() !== "value") throw "conversion"; }' +
                    'sum + count;', expected: 4800},
            {name: "acorn-parse", description: "interpreted Acorn initialization and mixed-syntax parsing",
                source: read(directory + "/acorn.js") + '\nvar parsed = acorn.parse(' +
                    JSON.stringify(program) + ', {ecmaVersion: 5});' +
                    'JSON.stringify([parsed.type, parsed.body.length, parsed.body[0].type,' +
                    'parsed.body[1].type, parsed.body[2].type, parsed.end]);',
                expected: '["Program",3,"ExpressionStatement","FunctionDeclaration","TryStatement",' +
                    program.length + ']'}
        ];
    };
}(this));
