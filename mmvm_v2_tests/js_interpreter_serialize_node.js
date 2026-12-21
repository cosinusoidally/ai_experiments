/* Optional Node-only demonstration of the external JS-Interpreter serializer.
 * No external source changes; no minimized bundle or compiler required.
 * Default: writes a hello image, then reloads/runs it in a fresh realm.
 * self-build: generate an image of the implementation without executing it.
 * self-verify: separately restore/re-serialize that image without execution.
 */
(function () {
    var fs = require("fs"), path = require("path"), vm = require("vm");
    var base = __dirname, directory = path.resolve(base, "../../js_tests/JS-Interpreter");
    var outputDirectory = path.join(base, "artifacts");
    var program = 'var greeting = "Hello, world!";\nprint(greeting);\n';
    var mode = process.argv[2] || "hello";
    if (process.argv.length > 3 ||
            (mode !== "hello" && mode !== "self-build" && mode !== "self-verify")) {
        throw new Error("usage: node js_interpreter_serialize_node.js [hello|self-build|self-verify]");
    }
    if (!fs.existsSync(outputDirectory)) fs.mkdirSync(outputDirectory);
    function realm() {
        var context = vm.createContext({});
        var files = [path.join(base, "js_interpreter_polyfills.js"),
            path.join(directory, "acorn.js"), path.join(directory, "interpreter.js"),
            path.join(directory, "demos/serialize.js")];
        for (var i = 0; i < files.length; i++) {
            new vm.Script(fs.readFileSync(files[i], "utf8"),
                {filename: path.basename(files[i])}).runInContext(context);
        }
        context.Interpreter.prototype.REGEXP_MODE = 1;
        /* Native wrappers must belong to this realm: the serializer identifies
         * functions through their actual Function.prototype identity. */
        new vm.Script('var demoOutput = [];\n' +
            'function demoInitialize(instance, globalObject) {\n' +
            '  instance.setProperty(globalObject, "print",\n' +
            '    instance.createNativeFunction(function (text) {\n' +
            '      demoOutput.push(String(text));\n' +
            '    }));\n' +
            '}\n', {filename: "serialization-host-bindings.js"}).runInContext(context);
        return context;
    }
    function clock() {
        var time = process.hrtime();
        return time[0] * 1000 + time[1] / 1000000;
    }
    if (mode !== "hello") {
        var started = clock(), phaseStarted = started, timings = {};
        var selfRealm = realm();
        timings.loadHostMilliseconds = clock() - phaseStarted;
        var selfPrefix = path.join(outputDirectory, "js-interpreter-self");
        if (mode === "self-build") {
            var selfSource = fs.readFileSync(path.join(base, "js_interpreter_polyfills.js"), "utf8") +
                "\n" + fs.readFileSync(path.join(directory, "acorn.js"), "utf8") +
                "\n" + fs.readFileSync(path.join(directory, "interpreter.js"), "utf8") +
                "\nInterpreter.prototype.REGEXP_MODE = 1;\n";
            phaseStarted = clock();
            var selfInstance = new selfRealm.Interpreter(selfSource, selfRealm.demoInitialize);
            timings.constructMilliseconds = clock() - phaseStarted;
            if (selfRealm.demoOutput.length || selfInstance.getProperty(
                    selfInstance.globalObject, "Interpreter") !== undefined) {
                throw new Error("interpreted implementation executed before snapshot");
            }
            phaseStarted = clock();
            var selfImage = selfRealm.serialize(selfInstance);
            timings.serializeGraphMilliseconds = clock() - phaseStarted;
            phaseStarted = clock();
            var selfCompact = JSON.stringify(selfImage);
            var selfPretty = JSON.stringify(selfImage, null, 2) + "\n";
            timings.stringifyMilliseconds = clock() - phaseStarted;
            phaseStarted = clock();
            fs.writeFileSync(selfPrefix + ".image.json", selfCompact);
            fs.writeFileSync(selfPrefix + ".image.pretty.json", selfPretty);
            fs.writeFileSync(selfPrefix + ".js", selfSource);
            timings.writeMilliseconds = clock() - phaseStarted;
            var typeCounts = {};
            for (var entry = 0; entry < selfImage.length; entry++) {
                var recordType = selfImage[entry].type;
                typeCounts[recordType] = (typeCounts[recordType] || 0) + 1;
            }
            var selfReport = {sourceBytes: Buffer.byteLength(selfSource),
                sourceCodeUnits: selfSource.length, records: selfImage.length,
                compactImageBytes: Buffer.byteLength(selfCompact),
                prettyImageBytes: Buffer.byteLength(selfPretty), recordTypes: typeCounts,
                timings: timings, totalHarnessMilliseconds: clock() - started,
                cpuMicroseconds: process.cpuUsage(), peakRssKiB: process.resourceUsage().maxRSS,
                interpretedProgramExecuted: false};
            fs.writeFileSync(selfPrefix + ".image-report.json", JSON.stringify(selfReport, null, 2) + "\n");
            console.log(JSON.stringify(selfReport, null, 2));
            console.log("PASS: pre-execution self image generated without running the interpreted implementation");
        } else {
            var savedText = fs.readFileSync(selfPrefix + ".image.json", "utf8");
            var fresh = new selfRealm.Interpreter("", selfRealm.demoInitialize);
            selfRealm.acorn.parse = function () { throw new Error("unexpected parse during image restore"); };
            selfRealm.deserialize(JSON.parse(savedText), fresh);
            var restoredState = fresh.getStateStack()[0];
            if (restoredState.done !== false || selfRealm.demoOutput.length ||
                    fresh.getProperty(fresh.globalObject, "Interpreter") !== undefined) {
                throw new Error("restored image is not at the pre-execution boundary");
            }
            /* A byte-identical graph reserialization verifies all persisted
             * records without executing the interpreted implementation. */
            if (JSON.stringify(selfRealm.serialize(fresh)) !== savedText) {
                throw new Error("restored graph reserialization differs");
            }
            console.log("PASS: fresh-realm restore and byte-identical graph reserialization; no target execution or parsing");
            console.log("verification milliseconds: " + (clock() - started).toFixed(3));
        }
        return;
    }
    var originalRealm = realm(), originalOutput = originalRealm.demoOutput;
    var original = new originalRealm.Interpreter(program, originalRealm.demoInitialize);
    /* Construction initializes builtins, but neither step nor run has been
     * called on the user program. The serialization API returns object records,
     * not a JSON string despite its older JSDoc return annotation. */
    var image = originalRealm.serialize(original);
    var compact = JSON.stringify(image), pretty = JSON.stringify(image, null, 2) + "\n";
    var imageFile = path.join(outputDirectory, "js-interpreter-hello.image.json");
    fs.writeFileSync(imageFile, pretty);
    fs.writeFileSync(path.join(outputDirectory, "js-interpreter-hello.js"), program);
    if (originalOutput.length) throw new Error("user program ran before serialization");

    /* Fresh realm recreates builtin/native functions in the same order.
     * Deserialize requires an initialized interpreter, but not the target
     * program's source: only the empty placeholder is parsed here. */
    var restoredRealm = realm(), restoredOutput = restoredRealm.demoOutput;
    var restored = new restoredRealm.Interpreter("", restoredRealm.demoInitialize);
    restoredRealm.acorn.parse = function () {
        throw new Error("unexpected parsing during restore/execution");
    };
    restoredRealm.deserialize(JSON.parse(fs.readFileSync(imageFile, "utf8")), restored);
    if (restoredOutput.length) throw new Error("deserialization executed user code");
    if (restored.run()) throw new Error("unexpected pending asynchronous work");
    if (restoredOutput.length !== 1 || restoredOutput[0] !== "Hello, world!") {
        throw new Error("restored program produced incorrect output");
    }
    var counts = {};
    for (var index = 0; index < image.length; index++) {
        var type = image[index].type;
        counts[type] = (counts[type] || 0) + 1;
    }
    var report = {program: program, records: image.length,
        compactBytes: Buffer.byteLength(compact), prettyFileBytes: Buffer.byteLength(pretty),
        recordTypes: counts, outputBeforeSerialization: originalOutput,
        restoredOutput: restoredOutput,
        targetParsedDuringRestore: false};
    fs.writeFileSync(path.join(outputDirectory, "js-interpreter-hello.image-report.json"),
        JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify(report, null, 2));
    console.log("PASS: restored pre-execution image printed Hello, world! without reparsing the target");
    console.log("Image: artifacts/js-interpreter-hello.image.json");
}());
