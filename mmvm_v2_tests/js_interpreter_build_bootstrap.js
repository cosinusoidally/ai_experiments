/* Experiment-only interpreted host adapter. The WSH-named globals implement
 * existing build-host interfaces; this is not Microsoft WSH impersonation.
 * Node callbacks below perform only I/O, clocks, GC and byte-memory primitives.
 */
var arguments = JSON.parse(__experimentArguments());
var experimentGlobal = this;
function print(text) { __experimentPrint(String(text)); }
function quit(code) { throw new Error("experiment exit " + code); }
function read(filename) { return __experimentRead(String(filename)); }
function load(filename) {
    __experimentMilestone("load " + filename);
    Function("arguments", "print", "read", "load", read(filename)).call(
        experimentGlobal, experimentGlobal.arguments, print, read, load);
}
(function (root) {
    function unavailable() { throw new Error("service unavailable in JS-Interpreter build experiment"); }
    function fileBuffer(filename) {
        return {path: filename, toString: function (encoding) {
            if (encoding && encoding !== "utf8" && encoding !== "utf-8") unavailable();
            return read(filename);
        }};
    }
    function stat(filename) {
        var info = JSON.parse(__experimentStat(String(filename)));
        return {size: info.size, isFile: function () { return info.file; },
            isDirectory: function () { return info.directory; }};
    }
    var callbacks = [];
    root.GuestVMWSHMemory = {
        readByte: __memoryReadByte, writeByte: __memoryWriteByte,
        readWord: __memoryReadWord, writeWord: __memoryWriteWord,
        copy: __memoryCopy, fill: __memoryFill
    };
    root.GuestVMWSHHost = {
        fs: {readFileSync: function (filename, encoding) {
                return encoding ? read(filename) : fileBuffer(filename);
            }, statSync: stat,
            readdirSync: function (filename) { return JSON.parse(__experimentList(String(filename))); }},
        net: {createConnection: unavailable}, http: {createServer: unavailable},
        process: {env: {}, cwd: __experimentCwd, exitCode: 0,
            stdout: {write: print}, stderr: {write: print}},
        buffer: {from: function (bytes) { return bytes; }},
        bytes: function (value) {
            if (Array.isArray(value)) return value;
            var text = __experimentReadBinary(value.path), result = [];
            for (var i = 0; i < text.length; i++) result.push(text.charCodeAt(i));
            return result;
        },
        readText: read,
        enqueue: function (callback) { callbacks.push(callback); },
        run: function () { while (callbacks.length) callbacks.shift()(); },
        setTimeout: unavailable, clearTimeout: unavailable,
        collectBuildGarbage: __experimentCollect,
        writeSnapshot: function (output, filename, image, imageLength) {
            var handle = __experimentOpen(String(filename));
            var done = false;
            function allocation(value, length) {
                var offset = 0;
                while (offset < length) {
                    var end = Math.min(offset + 16384, length), strings = [];
                    while (offset + 4 <= end) {
                        var word = output.host.read32LETrusted(value, offset);
                        strings.push(String.fromCharCode(word & 255, (word >>> 8) & 255,
                            (word >>> 16) & 255, word >>> 24));
                        offset += 4;
                    }
                    while (offset < end) strings.push(String.fromCharCode(output.host.read8Trusted(value, offset++)));
                    __experimentWrite(handle, strings.join(""));
                }
            }
            try {
                allocation(output.allocation, output.length);
                if (imageLength) allocation(image, imageLength);
                __experimentCommit(handle); done = true; return true;
            } finally { if (!done) __experimentCancel(handle); }
        }
    };
    var host = root.GuestVMWSHHost;
    host.fs.readFile = function (filename, callback) { host.enqueue(function () {
        try { var value = fileBuffer(filename); } catch (error) { callback(error); return; }
        callback(null, value);
    }); };
    host.fs.stat = function (filename, callback) { host.enqueue(function () {
        try { var value = stat(filename); } catch (error) { callback(error); return; }
        callback(null, value);
    }); };
    host.fs.readdir = function (filename, callback) { host.enqueue(function () {
        try { var value = host.fs.readdirSync(filename); } catch (error) { callback(error); return; }
        callback(null, value);
    }); };
}(this));
load("guest_runner.js");
if (GuestVMWSHHost.process.exitCode) throw new Error("guest runner failed: " + GuestVMWSHHost.process.exitCode);
