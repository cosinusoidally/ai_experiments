/* Optional, bounded snapshot-build experiment. ES3 syntax; run from this dir:
 *   artifacts/guest.exe js_interpreter_build_guest.js artifacts/NEW.snap 300
 * Add --source-loading-only to stop after module initialization and report
 * exclusive parser/metadata/I/O times plus residual interpreted-loader time.
 * No guest VM or external JS-Interpreter implementation is modified.
 * Use js_interpreter_build_guest_monitor.js for independent memory/time limits.
 */
(function (root, args) {
    var sourceOnly = false, interpreterPath = "../../js_tests/JS-Interpreter/interpreter.js";
    for (var option = 2; option < args.length; option++) {
        if (args[option] === "--source-loading-only") sourceOnly = true;
        else if (args[option] === "--interpreter" && option + 1 < args.length) interpreterPath = String(args[++option]);
        else throw new Error("expected trial options --source-loading-only, --interpreter FILE");
    }
    if (args.length < 2 || !/^artifacts\/[A-Za-z0-9_.-]+$/.test(args[0])) {
        throw new Error("expected a new artifacts/NAME and trial seconds");
    }
    var output = args[0], seconds = Number(args[1]);
    if (!(seconds >= 1 && seconds <= 600)) throw new Error("trial must be 1..600 seconds");
    var fs = require("fs"), began = Date.now(), steps = 0, reads = 0, bytesRead = 0;
    var requests = 0, milestone = "loading outer JS-Interpreter", lastRead = null;
    var sourceTags = {}, realParse, instance, nextProgress = began;
    var timing = {parseMs: 0, metadataMs: 0, readMs: 0, callbacksMs: 0, progressMs: 0};
    var loadingStarted = null, loadingFinished = null, loadingBaseline = null, loadingTotals = null;
    function timingSnapshot() {
        return {parseMs: timing.parseMs, metadataMs: timing.metadataMs, readMs: timing.readMs,
            callbacksMs: timing.callbacksMs, progressMs: timing.progressMs};
    }
    var symbols = {}, resolver = get_dlsym();
    /* All raw calls stay in this outer adapter, never in the interpreted realm. */
    function libc(name, a, b, c, d) {
        var address = symbols[name];
        if (!address) {
            address = ffi_call(resolver, 0, name);
            if (!address) throw new Error("missing libc symbol: " + name);
            symbols[name] = address;
        }
        if (arguments.length === 1) return ffi_call(address);
        if (arguments.length === 2) return ffi_call(address, a);
        if (arguments.length === 3) return ffi_call(address, a, b);
        if (arguments.length === 4) return ffi_call(address, a, b, c);
        return ffi_call(address, a, b, c, d);
    }
    function allocatePage() {
        if (pointers.length >= MAX_NATIVE_PAGES) throw new Error("trial native-memory ceiling");
        var pointer = libc("calloc", PAGE_BYTES, 1);
        if (!pointer) throw new Error("trial calloc failed");
        pointers.push(pointer); return pointer;
    }
    function releasePointer(pointer) { libc("free", pointer); }
    function workingDirectory() {
        var pointer = libc("calloc", 4096, 1), result = "";
        if (!pointer) throw new Error("cwd allocation failed");
        try {
            if (!libc("getcwd", pointer, 4096)) throw new Error("getcwd failed");
            for (var i = 0; peek8(pointer + i); i++) result += String.fromCharCode(peek8(pointer + i));
            return result;
        } finally { releasePointer(pointer); }
    }
    try { fs.statSync(output); throw new Error("output already exists"); }
    catch (error) { if (String(error).indexOf("already exists") >= 0) throw error; }
    var cwd = workingDirectory();
    /* This revision uses ES6 Array.from for array-like arguments internally.
     * Only that array-like form is needed here; do not alter the shared harness
     * or imply iterator support. Keep this shim local to this experiment.
     */
    if (!Array.from) Object.defineProperty(Array, "from", {value: function (value) {
        if (value === null || value === undefined) throw new TypeError("array-like value required");
        if (arguments.length !== 1) throw new Error("trial Array.from only supports one array-like argument");
        var result = [], length = Number(value.length) || 0;
        for (var i = 0; i < length; i++) result.push(value[i]);
        return result;
    }, configurable: true, writable: true});
    load("js_interpreter_polyfills.js");
    load("../../js_tests/JS-Interpreter/acorn.js");
    print("INTERPRETER " + interpreterPath);
    load(interpreterPath);
    root.Interpreter.prototype.REGEXP_MODE = 1;
    realParse = root.acorn.parse;
    root.acorn.parse = function (text, options) {
        var parseStarted = Date.now(), ast = realParse(text, options);
        var metadataStarted = Date.now();
        timing.parseMs += metadataStarted - parseStarted;
        var pending = [ast];
        var origin = options && options.sourceFile || "generated";
        if (lastRead && text.indexOf(lastRead.text) >= 0) origin = lastRead.filename;
        if (ast.loc && ast.loc.source) sourceTags[ast.loc.source] = {text: text, origin: origin};
        while (pending.length) {
            var node = pending.pop();
            if (!node || typeof node !== "object") continue;
            var keys = Object.keys(node);
            for (var k = 0; k < keys.length; k++) {
                var child = node[keys[k]];
                if (child && typeof child === "object") pending.push(child);
            }
            if (node.type === "FunctionDeclaration" || node.type === "FunctionExpression") {
                Object.defineProperty(node, "__buildSourceSpan", {value: {
                    text: text, start: node.start, end: node.end, origin: origin}});
            }
        }
        timing.metadataMs += Date.now() - metadataStarted;
        return ast;
    };
    /* Sparse primitive memory, not an implementation of VM records/GC.
     * Unlike Node's WeakMap adapter, this short trial owns all native pages
     * until shutdown. No interpreted owners are rooted by the pointer list.
     * Enforce 64 MiB and free every page in finally; not a full-build adapter.
     */
    var PAGE_SHIFT = 16, PAGE_BYTES = 1 << PAGE_SHIFT, PAGE_MASK = PAGE_BYTES - 1;
    var MAX_NATIVE_PAGES = 1024, pointers = [];
    function allocation(a, offset, count) {
        var p = a && a.properties;
        if (!p || p.freed || !p.pages || offset < 0 || count < 0 ||
                offset + count > p.length || offset !== Math.floor(offset) ||
                count !== Math.floor(count)) {
            throw new RangeError("invalid experiment memory range");
        }
        var owner = p.pages;
        if (!owner.__buildNativePages) owner.__buildNativePages = {};
        return owner.__buildNativePages;
    }
    function readByte(a, offset) {
        var page = allocation(a, offset, 1)[offset >>> PAGE_SHIFT];
        return page ? peek8(page + (offset & PAGE_MASK)) & 255 : 0;
    }
    function writeByte(a, offset, value) {
        var table = allocation(a, offset, 1), index = offset >>> PAGE_SHIFT, page = table[index];
        value &= 255;
        if (!page) { if (!value) return; page = table[index] = allocatePage(); }
        poke8(page + (offset & PAGE_MASK), value);
    }
    function readWord(a, offset) {
        var table = allocation(a, offset, 4), position = offset & PAGE_MASK, page;
        if (position <= PAGE_BYTES - 4) {
            page = table[offset >>> PAGE_SHIFT]; return page ? peek32(page + position) >>> 0 : 0;
        }
        return (readByte(a, offset) | readByte(a, offset + 1) << 8 |
            readByte(a, offset + 2) << 16 | readByte(a, offset + 3) << 24) >>> 0;
    }
    function writeWord(a, offset, value) {
        var table = allocation(a, offset, 4), position = offset & PAGE_MASK, page, index = offset >>> PAGE_SHIFT;
        if (position <= PAGE_BYTES - 4) {
            page = table[index]; value >>>= 0;
            if (!page) { if (!value) return; page = table[index] = allocatePage(); }
            poke32(page + position, value); return;
        }
        writeByte(a, offset, value); writeByte(a, offset + 1, value >>> 8);
        writeByte(a, offset + 2, value >>> 16); writeByte(a, offset + 3, value >>> 24);
    }
    function copy(destination, destinationOffset, source, sourceOffset, length) {
        allocation(destination, destinationOffset, length); allocation(source, sourceOffset, length);
        var i;
        if (destination === source && destinationOffset > sourceOffset && destinationOffset < sourceOffset + length) {
            for (i = length - 1; i >= 0; i--) writeByte(destination, destinationOffset + i, readByte(source, sourceOffset + i));
        } else {
            for (i = 0; i + 4 <= length; i += 4) writeWord(destination, destinationOffset + i, readWord(source, sourceOffset + i));
            for (; i < length; i++) writeByte(destination, destinationOffset + i, readByte(source, sourceOffset + i));
        }
    }
    function fill(a, offset, length, value) {
        var table = allocation(a, offset, length); value &= 255;
        while (length) {
            var index = offset >>> PAGE_SHIFT, position = offset & PAGE_MASK;
            var count = Math.min(length, PAGE_BYTES - position), page = table[index];
            if (!page && value) page = table[index] = allocatePage();
            if (page) libc("memset", page + position, value, count);
            offset += count; length -= count;
        }
    }
    function trialWriteUnavailable() {
        throw new Error("progress-only trial: snapshot publication is deliberately disabled");
    }
    var bindings = {
        __experimentArguments: function () { return JSON.stringify(["--vm-native", "--snapshot", output]); },
        __experimentPrint: function (text) {
            milestone = String(text);
            if (loadingStarted !== null && milestone.indexOf("guest VM source loading:") === 0) {
                loadingFinished = Date.now(); loadingTotals = timingSnapshot();
            }
            print("BUILD " + milestone);
        },
        __experimentMilestone: function (text) {
            milestone = String(text);
            if (milestone === "load guest_vm/guest_vm.js") {
                loadingStarted = Date.now(); loadingBaseline = timingSnapshot();
            }
            print("STAGE " + milestone);
        },
        __experimentRead: function (filename) {
            var started = Date.now(), text = read(String(filename));
            timing.readMs += Date.now() - started;
            reads++; bytesRead += text.length;
            lastRead = {filename: filename, text: text}; return text;
        },
        __experimentReadBinary: function () { throw new Error("binary input not implemented in bounded trial"); },
        __experimentStat: function (filename) {
            var stat = fs.statSync(filename);
            return JSON.stringify({size: stat.size, file: stat.isFile(), directory: stat.isDirectory()});
        },
        __experimentList: function (filename) { return JSON.stringify(fs.readdirSync(filename).sort()); },
        __experimentCwd: function () { return cwd; },
        /* The bottom guest VM already collects automatically. No GC shortcut. */
        __experimentCollect: function () {},
        __experimentExit: function (code) { throw new Error("unexpected early inner exit: " + code); },
        __memoryReadByte: readByte, __memoryWriteByte: writeByte,
        __memoryReadWord: readWord, __memoryWriteWord: writeWord, __memoryCopy: copy, __memoryFill: fill,
        __experimentOpen: trialWriteUnavailable, __experimentWrite: trialWriteUnavailable,
        __experimentCommit: trialWriteUnavailable, __experimentCancel: trialWriteUnavailable
    };
    function timedBinding(fn) {
        return function () {
            var started = Date.now();
            try { return fn.apply(this, arguments); }
            finally { timing.callbacksMs += Date.now() - started; }
        };
    }
    instance = new root.Interpreter(read("js_interpreter_build_bootstrap.js"), function (interpreter, globalObject) {
        var names = Object.keys(bindings);
        for (var i = 0; i < names.length; i++) {
            interpreter.setProperty(globalObject, names[i], interpreter.createNativeFunction(timedBinding(bindings[names[i]])));
        }
        interpreter.setProperty(interpreter.FUNCTION_PROTO, "toString", interpreter.createNativeFunction(function () {
            if (!interpreter.isa(this, interpreter.FUNCTION)) interpreter.throwException(interpreter.TYPE_ERROR, "not a function");
            if (!this.node) return "function () { [native code] }";
            var span = this.node.__buildSourceSpan;
            if (!span) throw new Error("missing experiment source metadata");
            requests++;
            if (requests <= 5) print("FUNCTION SOURCE " + JSON.stringify({request: requests,
                name: this.node.id && this.node.id.name, origin: span.origin,
                codeUnits: span.end - span.start}));
            return span.text.slice(span.start, span.end);
        }, false), root.Interpreter.NONENUMERABLE_DESCRIPTOR);
    });
    /* Read existing interpreted state without calling into the tokenizer.
     * This measures forward movement even before a whole parse phase ends.
     */
    function tokenizerProgress() {
        for (var i = instance.stateStack.length - 1; i >= 0; i--) {
            var scope = instance.stateStack[i].scope;
            while (scope) {
                var receiver = scope.object && scope.object.properties["this"];
                var p = receiver && receiver.properties;
                if (p && p.tokenizer) p = p.tokenizer.properties;
                if (p && typeof p.filename === "string" && typeof p.index === "number" &&
                        typeof p.length === "number" && p.length > 0) {
                    return {filename: p.filename, index: p.index, length: p.length,
                        percent: Math.round(10000 * p.index / p.length) / 100};
                }
                scope = scope.parentScope;
            }
        }
        return null;
    }
    function progress() {
        var started = Date.now();
        var state = instance.stateStack[instance.stateStack.length - 1];
        var node = state && state.node, tag = node && node.loc && node.loc.source, origin = sourceTags[tag];
        print("PROGRESS " + JSON.stringify({elapsedSeconds: (Date.now() - began) / 1000,
            steps: steps, milestone: milestone, reads: reads, sourceCodeUnitsRead: bytesRead,
            sourceRequests: requests, nativePages: pointers.length, tokenizer: tokenizerProgress(),
            location: node ? {source: origin ? origin.origin : tag,
                line: node.loc && node.loc.start.line, type: node.type,
                snippet: origin ? origin.text.slice(node.start, Math.min(node.end, node.start + 100)) : ""} : null}));
        timing.progressMs += Date.now() - started;
    }
    function reportLoadingTiming() {
        var total = loadingFinished - loadingStarted;
        var parsing = loadingTotals.parseMs - loadingBaseline.parseMs;
        var metadata = loadingTotals.metadataMs - loadingBaseline.metadataMs;
        var reading = loadingTotals.readMs - loadingBaseline.readMs;
        var callbacks = loadingTotals.callbacksMs - loadingBaseline.callbacksMs;
        var reporting = loadingTotals.progressMs - loadingBaseline.progressMs;
        print("SOURCE LOADING TIMING " + JSON.stringify({totalMs: total,
            acornParsingMs: parsing, sourceMetadataMs: metadata, sourceReadsMs: reading,
            otherHostCallbacksMs: callbacks - reading, progressReportingMs: reporting,
            interpretedLoaderAndUnmeasuredHarnessMs: total - parsing - metadata - callbacks - reporting,
            reads: reads, sourceCodeUnitsRead: bytesRead, steps: steps,
            boundary: "load guest_vm/guest_vm.js callback to guest VM source loading message"}));
    }
    try {
        print("READY outer JS-Interpreter; elapsedSeconds=" + (Date.now() - began) / 1000);
        var executionBatched = !sourceOnly && typeof instance.runSteps === "function";
        while (true) {
            if (executionBatched) {
                var batch = instance.runSteps(5000);
                steps += batch.steps;
                if (batch.waiting) throw new Error("unexpected async wait in bounded build");
                if (batch.done) break;
            } else {
                if (!instance.step()) break;
                steps++;
            }
            if (sourceOnly && loadingFinished !== null) {
                reportLoadingTiming();
                print("TRIAL COMPLETE source-loading measurement; runtime construction not started; no snapshot produced");
                return;
            }
            if ((executionBatched || steps % 5000 === 0) && Date.now() >= nextProgress) {
                progress(); nextProgress = Date.now() + 5000;
                if (Date.now() - began >= seconds * 1000) {
                    print("TRIAL COMPLETE bounded progress measurement; no snapshot produced"); return;
                }
            }
        }
        throw new Error("inner build ended unexpectedly without reaching trial limit");
    } catch (error) {
        progress();
        print("TRIAL ERROR " + String(error));
        throw error;
    } finally {
        while (pointers.length) releasePointer(pointers.pop());
    }
}(this, arguments));
