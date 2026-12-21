/* Optional Node-only demonstration of the external JS-Interpreter serializer.
 * No external source changes; no minimized bundle or compiler required.
 * Writes a pre-execution image, then reloads it in a fresh interpreter realm.
 */
(function () {
    var fs = require("fs"), path = require("path"), vm = require("vm");
    var base = __dirname, directory = path.resolve(base, "../../js_tests/JS-Interpreter");
    var outputDirectory = path.join(base, "artifacts");
    var program = 'var greeting = "Hello, world!";\nprint(greeting);\n';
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
