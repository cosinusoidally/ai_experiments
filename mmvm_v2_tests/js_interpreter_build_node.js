/* Supervised, experiment-only snapshot build inside JS-Interpreter.
 * node --expose-gc js_interpreter_build_node.js artifacts/NEW.snap
 * Compiler/assembler/heap algorithms stay interpreted; native services are
 * limited to ordinary filesystem, byte memory, monitoring and source access.
 */
(function () {
    var fs = require("fs"), path = require("path"), childProcess = require("child_process");
    var base = __dirname, worker = process.argv[2] === "--worker";
    var outputIndex = worker ? 3 : 2;
    var output = process.argv[outputIndex];
    var checkExit = false, interpreterPath = path.resolve(base, "../../js_tests/JS-Interpreter/interpreter.js");
    var customInterpreter = false;
    for (var option = outputIndex + 1; option < process.argv.length; option++) {
        if (process.argv[option] === "--check-exit") checkExit = true;
        else if (process.argv[option] === "--interpreter" && option + 1 < process.argv.length) {
            interpreterPath = path.resolve(base, process.argv[++option]); customInterpreter = true;
        } else throw new Error("expected --check-exit or --interpreter FILE");
    }
    if (!output) throw new Error("expected one new snapshot path");
    output = path.resolve(output);
    var artifacts = path.join(base, "artifacts") + path.sep;
    if (output.indexOf(artifacts) !== 0 || fs.existsSync(output)) throw new Error("output must be a new file in artifacts/");
    var MAX_RSS_KIB = 768 * 1024, MIN_AVAILABLE_KIB = 512 * 1024;
    var MAX_HEAP_BYTES = 440 * 1024 * 1024, MAX_SECONDS = 3600;
    var receipt = output + ".experiment";
    function meminfo(filename) {
        var text = fs.readFileSync(filename, "utf8"), info = {};
        text.split("\n").forEach(function (line) {
            var m = line.match(/^([A-Za-z_]+):\s+(\d+)/);
            if (m) info[m[1]] = Number(m[2]);
        });
        return info;
    }
    if (!worker) {
        var available = meminfo("/proc/meminfo").MemAvailable;
        if (available < MAX_RSS_KIB + MIN_AVAILABLE_KIB) throw new Error("not enough available memory for safe trial");
        var log = fs.openSync(receipt + ".log", "wx");
        var samples = fs.openSync(receipt + ".memory.jsonl", "wx");
        var started = Date.now(), peak = 0, stopped = null, progress = null;
        var childArguments = ["--expose-gc", "--max-old-space-size=512", __filename, "--worker", output];
        if (checkExit) childArguments.push("--check-exit");
        if (customInterpreter) childArguments.push("--interpreter", interpreterPath);
        var child = childProcess.spawn(process.execPath, childArguments,
            {cwd: base, stdio: ["ignore", "pipe", "pipe", "ipc"]});
        child.stdout.on("data", function (data) { fs.writeSync(log, data); process.stdout.write(data); });
        child.stderr.on("data", function (data) { fs.writeSync(log, data); process.stderr.write(data); });
        child.on("message", function (message) {
            if (message.stopReason) stopped = message.stopReason;
            else progress = message;
        });
        function stop(reason) {
            if (stopped) return;
            stopped = reason; console.log("SUPERVISOR STOP: " + reason); child.kill("SIGTERM");
        }
        var timer = setInterval(function () {
            try {
                var status = meminfo("/proc/" + child.pid + "/status");
                var system = meminfo("/proc/meminfo");
                peak = Math.max(peak, status.VmHWM || 0, status.VmRSS || 0);
                fs.writeSync(samples, JSON.stringify({elapsedSeconds: (Date.now() - started) / 1000,
                    rssKiB: status.VmRSS, highWaterKiB: status.VmHWM, swapKiB: status.VmSwap,
                    availableKiB: system.MemAvailable}) + "\n");
                if (status.VmRSS > MAX_RSS_KIB) stop("child RSS limit");
                else if (system.MemAvailable < MIN_AVAILABLE_KIB) stop("system available-memory floor");
                else if (status.VmSwap > 0) stop("child started swapping");
                else if (Date.now() - started > MAX_SECONDS * 1000) stop("one-hour experiment limit");
            } catch (error) { if (error.code !== "ENOENT" && error.code !== "ESRCH") stop("monitor error: " + error); }
        }, 250);
        child.on("close", function (code, signal) {
            clearInterval(timer); fs.closeSync(log); fs.closeSync(samples);
            var result = {exitCode: code, signal: signal, stopped: stopped,
                wallSeconds: (Date.now() - started) / 1000, observedPeakRssKiB: peak,
                progress: progress, outputExists: fs.existsSync(output), exitAdapterCheck: checkExit,
                interpreter: path.relative(base, interpreterPath),
                limits: {rssKiB: MAX_RSS_KIB, availableKiB: MIN_AVAILABLE_KIB,
                    workerOldSpaceMiB: 512, workerHeapBytes: MAX_HEAP_BYTES, seconds: MAX_SECONDS}};
            fs.writeFileSync(receipt + ".result.json", JSON.stringify(result, null, 2) + "\n");
            console.log("RESULT " + JSON.stringify(result));
            process.exitCode = code === 0 && !stopped && (checkExit || result.outputExists) ? 0 : 1;
        });
        return;
    }

    var vm = require("vm"), context = vm.createContext(vm.constants.DONT_CONTEXTIFY);
    var external = path.resolve(base, "../../js_tests/JS-Interpreter");
    ["acorn.js", "interpreter.js"].forEach(function (name) {
        var filename = name === "interpreter.js" ? interpreterPath : path.join(external, name);
        new vm.Script(fs.readFileSync(filename, "utf8"),
            {filename: customInterpreter && name === "interpreter.js" ? path.relative(base, filename) : name}).runInContext(context);
    });
    context.Interpreter.prototype.REGEXP_MODE = 1;
    var sourceSpans = new WeakMap(), sourceTags = {}, realParse = context.acorn.parse;
    var sourceRequests = 0, bytesRead = 0, reads = 0, lastRead = null;
    context.acorn.parse = function (text, options) {
        var ast = realParse(text, options), pending = [ast];
        var origin = options && options.sourceFile || "generated";
        if (lastRead && text.indexOf(lastRead.text) >= 0) origin = lastRead.filename;
        if (ast.loc && ast.loc.source) sourceTags[ast.loc.source] = {text: text, origin: origin};
        while (pending.length) {
            var node = pending.pop();
            if (!node || typeof node !== "object") continue;
            if (node.type === "FunctionDeclaration" || node.type === "FunctionExpression") {
                sourceSpans.set(node, {text: text, start: node.start, end: node.end});
            }
            Object.keys(node).forEach(function (key) { if (node[key] && typeof node[key] === "object") pending.push(node[key]); });
        }
        return ast;
    };
    var began = Date.now(), steps = 0, milestone = "starting", openFiles = {}, nextHandle = 1;
    var exitSignal = new Error("experiment requested exit"), requestedExit = null, published = false;
    var pages = new WeakMap(), PAGE_BYTES = 65536;
    function allocation(a, offset, count) {
        var p = a && a.properties;
        if (!p || p.freed || offset < 0 || count < 0 || offset + count > p.length ||
                offset !== Math.floor(offset) || count !== Math.floor(count)) throw new RangeError("invalid experiment memory range");
        var table = pages.get(p.pages);
        if (!table) { table = {}; pages.set(p.pages, table); }
        return table;
    }
    function readByte(a, offset) {
        var table = allocation(a, offset, 1), page = table[offset >>> 16];
        return page ? page[offset & 65535] : 0;
    }
    function writeByte(a, offset, value) {
        var table = allocation(a, offset, 1), index = offset >>> 16, page = table[index];
        value &= 255;
        if (!page) { if (!value) return; page = table[index] = Buffer.alloc(PAGE_BYTES); }
        page[offset & 65535] = value;
    }
    function readWord(a, offset) {
        var table = allocation(a, offset, 4), position = offset & 65535, page;
        if (position <= PAGE_BYTES - 4) { page = table[offset >>> 16]; return page ? page.readUInt32LE(position) : 0; }
        return (readByte(a, offset) | readByte(a, offset + 1) << 8 |
            readByte(a, offset + 2) << 16 | readByte(a, offset + 3) << 24) >>> 0;
    }
    function writeWord(a, offset, value) {
        var table = allocation(a, offset, 4), position = offset & 65535, index = offset >>> 16, page;
        if (position <= PAGE_BYTES - 4) {
            page = table[index]; value >>>= 0;
            if (!page) { if (!value) return; page = table[index] = Buffer.alloc(PAGE_BYTES); }
            page.writeUInt32LE(value, position); return;
        }
        writeByte(a, offset, value); writeByte(a, offset + 1, value >>> 8);
        writeByte(a, offset + 2, value >>> 16); writeByte(a, offset + 3, value >>> 24);
    }
    function copy(destination, destinationOffset, source, sourceOffset, length) {
        allocation(destination, destinationOffset, length); allocation(source, sourceOffset, length);
        if (destination === source && destinationOffset > sourceOffset && destinationOffset < sourceOffset + length) {
            for (var reverse = length - 1; reverse >= 0; reverse--) writeByte(destination, destinationOffset + reverse, readByte(source, sourceOffset + reverse));
        } else {
            var index = 0;
            while (index + 4 <= length) { writeWord(destination, destinationOffset + index, readWord(source, sourceOffset + index)); index += 4; }
            while (index < length) { writeByte(destination, destinationOffset + index, readByte(source, sourceOffset + index)); index++; }
        }
    }
    function fill(a, offset, length, value) {
        var table = allocation(a, offset, length); value &= 255;
        while (length) {
            var index = offset >>> 16, start = offset & 65535;
            var count = Math.min(length, PAGE_BYTES - start), page = table[index];
            if (!page && value) page = table[index] = Buffer.alloc(PAGE_BYTES);
            if (page) page.fill(value, start, start + count);
            offset += count; length -= count;
        }
    }
    var bindings = {
        __experimentArguments: function () { return JSON.stringify(["--vm-native", "--snapshot", path.relative(base, output)]); },
        __experimentPrint: function (text) { milestone = String(text); console.log("BUILD " + milestone); },
        __experimentMilestone: function (text) { milestone = String(text); console.log("STAGE " + milestone); },
        __experimentRead: function (filename) {
            var text = fs.readFileSync(path.resolve(base, filename), "utf8");
            reads++; bytesRead += Buffer.byteLength(text); lastRead = {filename: filename, text: text}; return text;
        },
        __experimentReadBinary: function (filename) { return fs.readFileSync(path.resolve(base, filename)).toString("latin1"); },
        __experimentStat: function (filename) { var stat = fs.statSync(path.resolve(base, filename));
            return JSON.stringify({size: stat.size, file: stat.isFile(), directory: stat.isDirectory()}); },
        __experimentList: function (filename) { return JSON.stringify(fs.readdirSync(path.resolve(base, filename)).sort()); },
        __experimentCwd: function () { return base; },
        __experimentCollect: function () { if (global.gc) global.gc(); },
        __experimentExit: function (code) { requestedExit = code | 0; throw exitSignal; },
        __memoryReadByte: readByte, __memoryWriteByte: writeByte,
        __memoryReadWord: readWord, __memoryWriteWord: writeWord, __memoryCopy: copy, __memoryFill: fill,
        __experimentOpen: function (filename) {
            if (path.resolve(base, filename) !== output) throw new Error("unexpected output path");
            var temporary = output + ".partial." + process.pid;
            var handle = nextHandle++;
            openFiles[handle] = {fd: fs.openSync(temporary, "wx", 384), path: temporary, bytes: 0}; return handle;
        },
        __experimentWrite: function (handle, text) {
            var entry = openFiles[handle], buffer = Buffer.from(text, "latin1"), done = 0;
            while (done < buffer.length) done += fs.writeSync(entry.fd, buffer, done, buffer.length - done);
            entry.bytes += done; milestone = "writing image: " + entry.bytes + " bytes";
        },
        __experimentCommit: function (handle) {
            var entry = openFiles[handle]; fs.closeSync(entry.fd);
            fs.linkSync(entry.path, output); fs.unlinkSync(entry.path); delete openFiles[handle];
            published = true;
        },
        __experimentCancel: function (handle) {
            var entry = openFiles[handle];
            if (entry) { fs.closeSync(entry.fd); fs.unlinkSync(entry.path); delete openFiles[handle]; }
        }
    };
    var source = fs.readFileSync(path.join(base, "js_interpreter_build_bootstrap.js"), "utf8");
    if (checkExit) {
        source = source.slice(0, source.lastIndexOf('load("guest_runner.js");')) + 'quit(0);\n';
    }
    var interpreter = new context.Interpreter(source, function (instance, globalObject) {
        Object.keys(bindings).forEach(function (name) { instance.setProperty(globalObject, name, instance.createNativeFunction(bindings[name])); });
        instance.setProperty(instance.FUNCTION_PROTO, "toString", instance.createNativeFunction(function () {
            if (!instance.isa(this, instance.FUNCTION)) instance.throwException(instance.TYPE_ERROR, "not a function");
            if (!this.node) return "function () { [native code] }";
            var span = sourceSpans.get(this.node);
            if (!span) throw new Error("missing experiment source metadata");
            sourceRequests++; return span.text.slice(span.start, span.end);
        }, false), context.Interpreter.NONENUMERABLE_DESCRIPTOR);
    });
    var nextProgress = Date.now();
    try {
        var executionBatched = typeof interpreter.runSteps === "function";
        while (true) {
            if (executionBatched) {
                var batch = interpreter.runSteps(50000);
                steps += batch.steps;
                if (batch.waiting) throw new Error("unexpected async wait in interpreted snapshot build");
                if (batch.done) break;
            } else {
                if (!interpreter.step()) break;
                steps++;
            }
            if (executionBatched || steps % 50000 === 0) {
                if (process.memoryUsage().heapUsed > MAX_HEAP_BYTES) {
                    var beforeCollection = process.memoryUsage().heapUsed;
                    if (global.gc) global.gc();
                    var afterCollection = process.memoryUsage().heapUsed;
                    console.log("HEAP GUARD GC " + JSON.stringify({beforeBytes: beforeCollection,
                        afterBytes: afterCollection, limitBytes: MAX_HEAP_BYTES}));
                    if (afterCollection > MAX_HEAP_BYTES) {
                        if (process.send) process.send({stopReason: "live host-heap safety limit"});
                        throw new Error("experiment live host-heap safety limit after collection");
                    }
                }
                if (Date.now() >= nextProgress) {
                    var state = interpreter.stateStack[interpreter.stateStack.length - 1];
                    var node = state.node, tag = node.loc && node.loc.source, origin = sourceTags[tag];
                    var progress = {elapsedSeconds: (Date.now() - began) / 1000, steps: steps,
                        milestone: milestone, reads: reads, bytesRead: bytesRead, sourceRequests: sourceRequests,
                        location: {source: origin ? origin.origin : tag, line: node.loc && node.loc.start.line,
                            type: node.type, snippet: origin ? origin.text.slice(node.start, Math.min(node.end, node.start + 100)) : ""},
                        memory: process.memoryUsage(), cpuMicroseconds: process.cpuUsage()};
                    console.log("PROGRESS " + JSON.stringify(progress));
                    if (process.send) process.send(progress);
                    nextProgress = Date.now() + 5000;
                }
            }
        }
        if (!published) throw new Error("interpreted program completed without publishing a snapshot");
        console.log("PASS interpreted build complete; steps=" + steps + "; bytes=" + fs.statSync(output).size);
    } catch (error) {
        if (error === exitSignal && requestedExit === 0 && (published || checkExit)) {
            console.log(checkExit ? "PASS exit adapter: interpreted quit(0), no build executed" :
                "PASS interpreted build published snapshot and requested quit(0); bytes=" + fs.statSync(output).size);
        } else { console.error(error && error.stack || error); process.exitCode = requestedExit || 1; }
    }
}());
