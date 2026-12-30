(function (root) {
    var Parser = root.GuestVMParser;
    var Compiler = root.GuestVMCompiler;
    var SemanticRuntime = root.GuestVMRuntime;
    var Execution = root.GuestVMExecution;
    var verify = root.GuestVMVerify;
    var NativeIntrinsics = root.GuestVMNativeIntrinsics;
    var HeapRecords = root.GuestVMHeapRecords;
    var PropertyOperations = root.GuestVMPropertyOperationsRuntime;
    if (typeof module !== "undefined" && module.exports) {
        Parser = require("./parser.js");
        Compiler = require("./compiler.js");
        SemanticRuntime = require("./runtime.js");
        Execution = require("./interpreter.js");
        verify = require("./verifier.js");
        NativeIntrinsics = require("./native_intrinsics.js");
        HeapRecords = require("./heap_records.js");
        PropertyOperations = require("./property_operations_runtime.js");
    }

    function own(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    }

    var BUILTIN_GLOBAL_ATTRIBUTES = 5;

    function JSRuntime(options) {
        this.runtime = new SemanticRuntime(options || {});
        this.contexts = [];
        this.functionConstructorPrograms = {};
        this.emptyEvalPrograms = {};
        this.destroyed = false;
        var semanticRuntime = this.runtime;
        var jsRuntime = this;
        semanticRuntime.adoptContext = function (address) {
            return new JSContext(jsRuntime, address);
        };
        this.runtime.interpretGuest = function (callable, receiver, args,
                                                context) {
            var execution = Execution.fromFunction(callable, semanticRuntime,
                semanticRuntime.functionHomeContext(callable, context), receiver, args || []);
            execution.compiledEntry = null;
            semanticRuntime.activeExecutions.push(execution);
            try {
                while (true) {
                    var result = execution.resume(
                        semanticRuntime.synchronousExecutionBudget());
                    if (result.status === "hostCall") execution.serviceHostCall();
                    else if (result.status === "budget") {
                        semanticRuntime.gcSafePoint();
                    } else if (result.status === "completed") return result.value;
                    else if (result.status === "threw") throw result.exception;
                    else throw new Error("guest callback did not complete");
                }
            } finally {
                semanticRuntime.activeExecutions.pop();
            }
        };
        if (this.runtime.threadedCompiler) {
            this.runtime.threadedCompiler.setFallback(function (
                    callable, receiver, args, context) {
                var execution = Execution.fromFunction(
                    callable, semanticRuntime, context, receiver, args);
                execution.compiledEntry = null;
                semanticRuntime.activeExecutions.push(execution);
                try {
                    while (true) {
                        var result = execution.resume(Infinity);
                        if (result.status === "hostCall") execution.serviceHostCall();
                        else if (result.status === "completed") return result.value;
                        else if (result.status === "threw") throw result.exception;
                        else throw new Error("threaded fallback did not complete");
                    }
                } finally {
                    semanticRuntime.activeExecutions.pop();
                }
            });
        }
        try {
            this.installContextFunctions();
            this.installPropertyOperations();
        } catch (initializationError) {
            this.destroy();
            throw initializationError;
        }
    }

    JSRuntime.prototype.installPropertyOperations = function () {
        var runtime = this.runtime, records = runtime.heapRecords;
        var context = this.createContext();
        try {
            /* Public String later gains a guest fallback. Capture a distinct
             * primitive callable, not that mutable callable object; otherwise
             * the portable fallback would recurse KEY -> String -> KEY. */
            var stringConstructor = runtime.getGlobal(context, "String");
            runtime.defineBuiltinProperty(context.globalObject, "__guestPropertyString",
                runtime.makeNativeFunction("String", stringConstructor.callback,
                    "intrinsic", NativeIntrinsics.STRING_CONSTRUCTOR));
            /* The temporary global roots the factory result across vector
             * allocation. Publish the vector before any subsequent operation
             * can collect; the ordinary root-owner walk covers both backends. */
            context.run("this.__guestPrivatePropertyOperations = " + PropertyOperations.source,
                        "<property-operations>");
            var operations = runtime.getGlobal(context, "__guestPrivatePropertyOperations");
            var vector = records.allocateValueVector(PropertyOperations.methods.length);
            runtime.propertyOperationsAddress = vector;
            if (runtime.nativeInterpreter) runtime.nativeInterpreter.setPropertyOperations(vector);
            for (var index = 0; index < PropertyOperations.methods.length; index++) {
                runtime.writeHeapValue(records.vectorCell(vector, index),
                    runtime.getProperty(operations, PropertyOperations.methods[index]));
                records.setVectorLength(vector, index + 1);
            }
            runtime.deleteProperty(context.globalObject, "__guestPrivatePropertyOperations", false);
            runtime.deleteProperty(context.globalObject, "__guestPropertyString", false);
        } finally { context.destroy(); }
    };

    JSRuntime.prototype.installContextFunctions = function () {
        var jsRuntime = this;
        var semanticRuntime = this.runtime;
        var functionProgramCache = semanticRuntime.makeObject();
        this.functionProgramCache = functionProgramCache;
        if (semanticRuntime.nativeInterpreter) {
            semanticRuntime.nativeInterpreter.setFunctionProgramCache(
                functionProgramCache);
        }
        var functionConstructor = semanticRuntime.makeNativeFunction(
            "Function", function (receiver, args, callContext) {
                callContext = semanticRuntime.userExecutionContext(callContext);
                if (!callContext) {
                    throw new Error("Function constructor needs a JSContext");
                }
                var parameterParts = [];
                var argumentIndex = 0;
                while (argumentIndex + 1 < args.length) {
                    parameterParts.push(String(args[argumentIndex++]));
                }
                var body = args.length ? String(args[args.length - 1]) : "";
                var source = "function anonymous(" +
                    parameterParts.join(",") + ") {\n" + body + "\n}";
                var cacheKey = "$" + source;
                var program = own(jsRuntime.functionConstructorPrograms,
                                  cacheKey) ?
                    jsRuntime.functionConstructorPrograms[cacheKey] : null;
                if (!program) {
                    var parsed = new Parser(source, "<Function>",
                        {compactLiterals: true}).parseProgram();
                    if (!parsed.body.length ||
                        parsed.body[0].type !== "FunctionDeclaration") {
                        throw new SyntaxError(
                            "invalid Function constructor source");
                    }
                    var compiler = new Compiler(null, null, false,
                        executionCompilerOptions(semanticRuntime));
                    compiler.filename = "<Function>";
                    program = verify(
                        compiler.compileFunction(parsed.body[0]));
                    semanticRuntime.retainProgram(program);
                    jsRuntime.functionConstructorPrograms[cacheKey] = program;
                    if (args.length === 1) {
                        var cacheProperty = semanticRuntime.heapRecords.
                            defineOwnPropertyEntry(functionProgramCache.heapAddress,
                                semanticRuntime.internStringAddress(body), 7);
                        semanticRuntime.valueCells.writeReferenceAt(
                            semanticRuntime.heapRecords.ownPropertyEntryValueCell(
                                functionProgramCache.heapAddress, cacheProperty), program.heapAddress);
                    }
                }
                return semanticRuntime.makeGuestFunction(
                    program, null, callContext);
            }, "intrinsic", NativeIntrinsics.FUNCTION_CONSTRUCTOR);
        functionConstructor.constructCallback = function (args, callContext) {
            return functionConstructor.callback(undefined, args, callContext);
        };
        if (semanticRuntime.functionPrototype) {
            semanticRuntime.defineDataProperty(functionConstructor, "prototype",
                                        semanticRuntime.functionPrototype, 0);
            semanticRuntime.defineBuiltinProperty(semanticRuntime.functionPrototype,
                                        "constructor", functionConstructor);
        }
        semanticRuntime.defineDataProperty(
            semanticRuntime.globalObject, "Function", functionConstructor,
            BUILTIN_GLOBAL_ATTRIBUTES);

        var evalFunction = semanticRuntime.makeNativeFunction(
            "eval", function (receiver, args, callContext) {
                callContext = semanticRuntime.userExecutionContext(callContext);
                var source = args.length ? args[0] : undefined;
                if (typeof source !== "string") return source;
                if (!callContext) {
                    throw new Error("indirect eval needs a JSContext");
                }
                var evalContext = jsRuntime.createContext();
                evalContext.shareGlobalObject(callContext);
                try {
                    return evalContext.runEval(source, "<eval>");
                } finally {
                    evalContext.destroy();
                }
            }, "intrinsic", NativeIntrinsics.EVAL);
        evalFunction.directEval = true;
        semanticRuntime.defineDataProperty(
            semanticRuntime.globalObject, "eval", evalFunction,
            BUILTIN_GLOBAL_ATTRIBUTES);
    };

    JSRuntime.prototype.createContext = function () {
        if (this.destroyed) throw new Error("runtime has been destroyed");
        this.runtime.prepareContextAllocation();
        var context = new JSContext(this);
        this.contexts.push(context);
        this.runtime.registerContext(context);
        return context;
    };

    /* Install portable bytecode implementations once per runtime, before
     * application code or per-test realm preparation. Source delivery is an
     * embedding concern: no Node module, filesystem or shell load() is
     * required by this API. A private context keeps bootstrap bindings out
     * of application globals and owns the functions' lexical environment. */
    JSRuntime.prototype.installStandardLibrary = function (readSource) {
        if (this.destroyed) throw new Error("runtime has been destroyed");
        if (typeof readSource !== "function") {
            throw new TypeError("standard library installation needs a source reader");
        }
        if (this.standardLibraryInstalled) return;
        var runtime = this.runtime;
        var context = this.createContext();
        /* Library closures keep a private lexical global, but their frames
         * are implementation details, not the calling realm of eval or
         * Function passed as an application callback. */
        runtime.heapRecords.markImplementationContext(context.heapAddress);
        function loadLibrary(filename) {
            var source = readSource(filename);
            if (typeof source !== "string") {
                throw new TypeError("standard library source must be a string: " + filename);
            }
            context.run(source, filename);
        }
        function install(prototype, name, globalName, builtinName) {
            var callable = runtime.getGlobal(context, globalName);
            if (own(NativeIntrinsics.formalLengths, builtinName)) {
                runtime.defineDataProperty(callable, "length",
                    NativeIntrinsics.formalLengths[builtinName], 0);
            }
            runtime.defineBuiltinProperty(prototype, name, callable);
            runtime.deleteProperty(context.globalObject, globalName, false);
        }
        function installBuiltin(prototype, name, globalName, builtinName) {
            var implementation = runtime.getGlobal(context, globalName);
            runtime.defineBuiltinProperty(prototype, name,
                runtime.makeGuestBuiltin(builtinName, implementation));
            runtime.deleteProperty(context.globalObject, globalName, false);
        }
        function installFallback(prototype, name, globalName, preserveCallerContext) {
            var implementation = runtime.getGlobal(context, globalName);
            var callable = runtime.getProperty(prototype, name);
            runtime.setGuestBuiltinImplementation(callable, implementation, preserveCallerContext);
            runtime.deleteProperty(context.globalObject, globalName, false);
        }
        /* Public Math functions keep their existing numeric entry points.
         * Separate, private primitive callables prevent a fallback from
         * recursively invoking itself on an unsupported numeric case. */
        var mathObject = runtime.getGlobal(context, "Math");
        var mathPrimitives = runtime.makeObject();
        var mathAlgorithms = ["abs", "atan", "atan2", "ceil", "floor", "round",
            "sqrt", "log", "sin", "cos", "tan", "min", "max", "pow"];
        for (var mathIndex = 0; mathIndex < mathAlgorithms.length; mathIndex++) {
            var mathName = mathAlgorithms[mathIndex];
            var numericMethod = runtime.getProperty(mathObject, mathName);
            runtime.defineBuiltinProperty(mathPrimitives, mathName,
                runtime.makeNativeFunction("Math." + mathName, numericMethod.callback,
                    "intrinsic", numericMethod.nativeIntrinsic));
        }
        context.installGlobal("__guestMathPrimitives", mathPrimitives);
        loadLibrary("guest_vm/math_runtime.js");
        for (mathIndex = 0; mathIndex < mathAlgorithms.length; mathIndex++) {
            mathName = mathAlgorithms[mathIndex];
            installFallback(mathObject, mathName, "__guestMath" +
                mathName.charAt(0).toUpperCase() + mathName.substring(1));
        }
        var compositeMath = ["acos", "asin", "exp"];
        for (mathIndex = 0; mathIndex < compositeMath.length; mathIndex++) {
            mathName = compositeMath[mathIndex];
            installBuiltin(mathObject, mathName, "__guestMath" +
                mathName.charAt(0).toUpperCase() + mathName.substring(1), "Math." + mathName);
        }
        runtime.deleteProperty(context.globalObject, "__guestMathPrimitives", false);
        loadLibrary("guest_vm/array_runtime.js");
        loadLibrary("guest_vm/buffer_runtime.js");
        installBuiltin(runtime.arrayPrototype, "map", "__guestArrayMap", "Array.map");
        installBuiltin(runtime.arrayPrototype, "forEach", "__guestArrayForEach", "Array.forEach");
        installBuiltin(runtime.arrayPrototype, "sort", "__guestArraySort", "Array.sort");
        var arrayAlgorithms = ["every", "some", "filter", "reduce", "reduceRight", "lastIndexOf"];
        for (var arrayAlgorithmIndex = 0; arrayAlgorithmIndex < arrayAlgorithms.length; arrayAlgorithmIndex++) {
            var arrayName = arrayAlgorithms[arrayAlgorithmIndex];
            installBuiltin(runtime.arrayPrototype, arrayName, "__guestArray" +
                arrayName.charAt(0).toUpperCase() + arrayName.substring(1), "Array." + arrayName);
        }
        if (runtime.nativeInterpreter) {
            runtime.nativeInterpreter.setArrayMethodFallback("push",
                runtime.getGlobal(context, "__guestArrayPushGeneric"));
            runtime.nativeInterpreter.setArrayMethodFallback("slice",
                runtime.getGlobal(context, "__guestArraySliceGeneric"));
        }
        var arrayFallbacks = ["push", "slice", "pop", "shift", "unshift", "reverse", "splice", "join", "toString", "concat"];
        for (var arrayFallbackIndex = 0; arrayFallbackIndex < arrayFallbacks.length; arrayFallbackIndex++) {
            var fallbackName = arrayFallbacks[arrayFallbackIndex];
            installFallback(runtime.arrayPrototype, fallbackName, "__guestArray" +
                fallbackName.charAt(0).toUpperCase() + fallbackName.substring(1) + "Generic");
        }
        installBuiltin(runtime.arrayPrototype, "toLocaleString", "__guestArrayToLocaleString", "Array.toLocaleString");
        runtime.deleteProperty(context.globalObject, "__guestArrayPushGeneric", false);
        runtime.deleteProperty(context.globalObject, "__guestArraySliceGeneric", false);
        install(runtime.getGlobal(context, "Buffer"), "byteLength",
            "__guestBufferByteLength", "Buffer.byteLength");
        var objectConstructor = runtime.getGlobal(context, "Object");
        /* Private primitives cannot recursively re-enter public conversion
         * continuations. Guest library closures capture this table once. */
        var objectPrimitives = runtime.makeObject();
        runtime.defineBuiltinProperty(objectPrimitives, "primitive",
            runtime.propertyOperationCallable(PropertyOperations.slots.PRIMITIVE));
        runtime.defineBuiltinProperty(objectPrimitives, "propertyKey",
            runtime.propertyOperationCallable(PropertyOperations.slots.KEY));
        var objectPrimitiveNames = ["defineProperty", "getOwnPropertyDescriptor", "getOwnPropertyNames", "keys", "getPrototypeOf"];
        for (var objectPrimitiveIndex = 0; objectPrimitiveIndex < objectPrimitiveNames.length; objectPrimitiveIndex++) {
            var objectPrimitiveName = objectPrimitiveNames[objectPrimitiveIndex];
            var objectPrimitive = runtime.getProperty(objectConstructor, objectPrimitiveName);
            runtime.defineBuiltinProperty(objectPrimitives, objectPrimitiveName,
                runtime.makeNativeFunction("Object." + objectPrimitiveName, objectPrimitive.callback,
                    "intrinsic", objectPrimitive.nativeIntrinsic));
        }
        context.installGlobal("__guestObjectPrimitives", objectPrimitives);
        /* Bind Call to itself while intrinsics are pristine. Later user
         * changes to Function.prototype.call must not change internal Call. */
        context.run("this.__guestObjectCall = Function.prototype.call.bind(Function.prototype.call);",
            "<object-internal-call>");
        runtime.defineBuiltinProperty(objectPrimitives, "call", runtime.getGlobal(context, "__guestObjectCall"));
        runtime.deleteProperty(context.globalObject, "__guestObjectCall", false);
        /* Clone the primitive before attaching the public continuation. A
         * captured reference to the public callable would recurse on fallback. */
        var applyPrimitive = runtime.makeNativeFunction("Function.apply",
            runtime.functionMethods.apply.callback, "intrinsic", NativeIntrinsics.FUNCTION_APPLY);
        applyPrimitive.intrinsicKind = "functionApply";
        context.installGlobal("__guestFunctionApplyPrimitive", applyPrimitive);
        loadLibrary("guest_vm/function_runtime.js");
        installFallback(runtime.functionPrototype, "apply", "__guestFunctionApply", true);
        runtime.deleteProperty(context.globalObject, "__guestFunctionApplyPrimitive", false);
        runtime.defineBuiltinProperty(objectPrimitives, "indexedViewLength",
            runtime.makeNativeFunction("<indexed-view-length>", function (receiver, args) {
                var value = args[0];
                if (!value || (value.guestType !== "buffer" && value.guestType !== "typedArray")) return -1;
                return runtime.heapRecords.bufferViewLength(value.heapAddress);
            }, "intrinsic", NativeIntrinsics.OBJECT_INDEXED_VIEW_LENGTH));
        /* Read identical text on every bootstrap host: Function.toString
         * pretty-printing differs between Node and old SpiderMonkey. */
        loadLibrary("guest_vm/indexed_view_policy.js");
        loadLibrary("guest_vm/object_runtime.js");
        /* Date conversion/formatting executes in the guest. Only internal
         * brand/value operations and the clock remain numeric primitives. */
        var dateConstructor = runtime.getGlobal(context, "Date");
        var datePrimitives = runtime.makeObject();
        var numericDate = runtime.makeNativeFunction("Date", dateConstructor.callback,
            "intrinsic", NativeIntrinsics.DATE_CONSTRUCTOR);
        numericDate.constructCallback = dateConstructor.constructCallback;
        runtime.defineBuiltinProperty(datePrimitives, "construct", numericDate);
        var dateGetTime = runtime.getProperty(runtime.datePrototype, "getTime");
        runtime.defineBuiltinProperty(datePrimitives, "getTime",
            runtime.makeNativeFunction("Date.getTime", dateGetTime.callback,
                "intrinsic", NativeIntrinsics.DATE_GET_TIME));
        var dateSetTime = runtime.getProperty(runtime.datePrototype, "setTime");
        runtime.defineBuiltinProperty(datePrimitives, "setTime",
            runtime.makeNativeFunction("Date.setTime", dateSetTime.callback,
                "intrinsic", NativeIntrinsics.DATE_SET_TIME));
        context.installGlobal("__guestDatePrimitives", datePrimitives);
        loadLibrary("guest_vm/date.js");
        loadLibrary("guest_vm/date_runtime.js");
        runtime.setGuestConstructorImplementation(dateConstructor,
            runtime.getGlobal(context, "__guestDateConstructor"));
        runtime.deleteProperty(context.globalObject, "__guestDateConstructor", false);
        installBuiltin(dateConstructor, "UTC", "__guestDateUTC", "Date.UTC");
        installBuiltin(dateConstructor, "parse", "__guestDateParse", "Date.parse");
        installBuiltin(runtime.datePrototype, "setTime", "__guestDateSetTime", "Date.setTime");
        var dateFields = ["Milliseconds", "Seconds", "Minutes", "Hours", "Date", "Month", "FullYear"];
        for (var dateIndex = 0; dateIndex < dateFields.length; dateIndex++) {
            var dateField = dateFields[dateIndex];
            var dateImplementation = runtime.getGlobal(context, "__guestDateSet" + dateField);
            runtime.defineBuiltinProperty(runtime.datePrototype, "set" + dateField,
                runtime.makeGuestBuiltin("Date.set" + dateField, dateImplementation));
            runtime.defineBuiltinProperty(runtime.datePrototype, "setUTC" + dateField,
                runtime.makeGuestBuiltin("Date.setUTC" + dateField, dateImplementation));
            runtime.deleteProperty(context.globalObject, "__guestDateSet" + dateField, false);
        }
        installBuiltin(runtime.datePrototype, "getYear", "__guestDateGetYear", "Date.getYear");
        installBuiltin(runtime.datePrototype, "setYear", "__guestDateSetYear", "Date.setYear");
        installBuiltin(runtime.datePrototype, "toISOString", "__guestDateISOString", "Date.toISOString");
        installBuiltin(runtime.datePrototype, "toUTCString", "__guestDateUTCString", "Date.toUTCString");
        runtime.defineBuiltinProperty(runtime.datePrototype, "toGMTString",
            runtime.getProperty(runtime.datePrototype, "toUTCString"));
        function installDateFormatter(name, localeName, globalName) {
            var implementation = runtime.getGlobal(context, globalName);
            /* Shared UTC formatting policy does not make these the same
             * function object. Only the specified GMT/UTC pair is an alias. */
            runtime.defineBuiltinProperty(runtime.datePrototype, name,
                runtime.makeGuestBuiltin("Date." + name, implementation));
            runtime.defineBuiltinProperty(runtime.datePrototype, localeName,
                runtime.makeGuestBuiltin("Date." + localeName, implementation));
            runtime.deleteProperty(context.globalObject, globalName, false);
        }
        installDateFormatter("toString", "toLocaleString", "__guestDateString");
        installDateFormatter("toDateString", "toLocaleDateString", "__guestDateDateString");
        installDateFormatter("toTimeString", "toLocaleTimeString", "__guestDateTimeString");
        installBuiltin(runtime.datePrototype, "toJSON", "__guestDateJSON", "Date.toJSON");
        runtime.deleteProperty(context.globalObject, "GuestVMDateSupport", false);
        runtime.deleteProperty(context.globalObject, "__guestDatePrimitives", false);
        var stringPrimitives = runtime.makeObject();
        runtime.defineDataProperty(stringPrimitives, "maximumLength",
            HeapRecords.KernelConstants.MAX_STRING_CODE_UNITS, 0);
        var stringPrimitiveNames = ["charAt", "charCodeAt", "indexOf", "lastIndexOf",
            "substring", "substr", "toLowerCase", "toUpperCase"];
        for (var stringIndex = 0; stringIndex < stringPrimitiveNames.length; stringIndex++) {
            var stringName = stringPrimitiveNames[stringIndex];
            var stringMethod = runtime.getProperty(runtime.stringPrototype, stringName);
            runtime.defineBuiltinProperty(stringPrimitives, stringName,
                runtime.makeNativeFunction("String." + stringName, stringMethod.callback,
                    "intrinsic", stringMethod.nativeIntrinsic));
        }
        context.installGlobal("__guestStringPrimitives", stringPrimitives);
        loadLibrary("guest_vm/string_runtime.js");
        var stringFallbacks = stringPrimitiveNames.concat([
            "toLocaleLowerCase", "toLocaleUpperCase"]);
        for (stringIndex = 0; stringIndex < stringFallbacks.length; stringIndex++) {
            stringName = stringFallbacks[stringIndex];
            installFallback(runtime.stringPrototype, stringName, "__guestString" +
                stringName.charAt(0).toUpperCase() + stringName.substring(1));
        }
        installBuiltin(runtime.stringPrototype, "concat", "__guestStringConcat", "String.concat");
        runtime.deleteProperty(context.globalObject, "__guestStringPrimitives", false);
        installFallback(context.globalObject, "String", "__guestStringConvert");
        installBuiltin(runtime.stringPrototype, "slice", "__guestStringSlice", "String.slice");
        installBuiltin(runtime.errorPrototypes.$Error, "toString", "__guestErrorToString", "Error.toString");
        installFallback(objectConstructor, "defineProperty", "__guestObjectDefineProperty");
        installFallback(objectConstructor, "getOwnPropertyDescriptor", "__guestObjectGetOwnPropertyDescriptor");
        installFallback(objectConstructor, "getOwnPropertyNames", "__guestObjectGetOwnPropertyNames");
        installFallback(objectConstructor, "keys", "__guestObjectKeys");
        installFallback(objectConstructor, "getPrototypeOf", "__guestObjectGetPrototypeOf");
        installFallback(runtime.objectPrototype, "hasOwnProperty", "__guestObjectHasOwnProperty");
        installBuiltin(runtime.objectPrototype, "propertyIsEnumerable", "__guestObjectPropertyIsEnumerable", "Object.propertyIsEnumerable");
        installBuiltin(runtime.objectPrototype, "__defineGetter__", "__guestObjectDefineGetter", "Object.__defineGetter__");
        installBuiltin(runtime.objectPrototype, "__defineSetter__", "__guestObjectDefineSetter", "Object.__defineSetter__");
        runtime.deleteProperty(context.globalObject, "__guestObjectPrimitives", false);
        runtime.deleteProperty(context.globalObject, "GuestVMIndexedViewDescriptorAllowed", false);
        installBuiltin(runtime.objectPrototype, "toLocaleString", "__guestObjectToLocaleString", "Object.toLocaleString");
        installBuiltin(runtime.numberPrototype, "toLocaleString", "__guestNumberToLocaleString", "Number.toLocaleString");
        installBuiltin(objectConstructor, "defineProperties", "__guestObjectDefineProperties", "Object.defineProperties");
        installBuiltin(objectConstructor, "create", "__guestObjectCreate", "Object.create");
        installBuiltin(objectConstructor, "seal", "__guestObjectSeal", "Object.seal");
        installBuiltin(objectConstructor, "freeze", "__guestObjectFreeze", "Object.freeze");
        installBuiltin(objectConstructor, "isSealed", "__guestObjectIsSealed", "Object.isSealed");
        installBuiltin(objectConstructor, "isFrozen", "__guestObjectIsFrozen", "Object.isFrozen");
        loadLibrary("guest_vm/json.js");
        context.run("var __guestJSON = GuestVMJSONSupport.forValues();\n" +
            "this.__guestJSONParse = function (text, reviver) { return __guestJSON.parse(text, reviver); };\n" +
            "this.__guestJSONStringify = function (value, replacer, space) { return __guestJSON.stringify(value, replacer, space); };",
            "<guest-json-library>");
        var jsonObject = runtime.getGlobal(context, "JSON");
        installBuiltin(jsonObject, "parse", "__guestJSONParse", "JSON.parse");
        installBuiltin(jsonObject, "stringify", "__guestJSONStringify", "JSON.stringify");
        if (runtime.regexpPrototype && runtime.numberPrototype) {
            var numberToString = runtime.getProperty(runtime.numberPrototype, "toString");
            context.installGlobal("__guestNumberToStringPrimitive",
                runtime.makeNativeFunction("Number.toString", numberToString.callback,
                    "intrinsic", numberToString.nativeIntrinsic));
            var numberValueOf = runtime.getProperty(runtime.numberPrototype, "valueOf");
            context.installGlobal("__guestNumberValueOfPrimitive",
                runtime.makeNativeFunction("Number.valueOf", numberValueOf.callback,
                    "intrinsic", numberValueOf.nativeIntrinsic));
            loadLibrary("guest_vm/number_runtime.js");
            /* Contexts already share this builtin callable. Attach its guest
             * implementation in place, including the runtime's template. */
            installFallback(context.globalObject, "isFinite", "__guestIsFinite");
            installFallback(runtime.numberPrototype, "valueOf", "__guestNumberValueOf");
            installFallback(runtime.numberPrototype, "toString", "__guestNumberToString");
            installBuiltin(runtime.numberPrototype, "toPrecision", "__guestNumberToPrecision", "Number.toPrecision");
            installBuiltin(runtime.numberPrototype, "toExponential", "__guestNumberToExponential", "Number.toExponential");
            runtime.deleteProperty(context.globalObject, "__guestNumberToStringPrimitive", false);
            runtime.deleteProperty(context.globalObject, "__guestNumberValueOfPrimitive", false);
            var regexpConstructor = runtime.getGlobal(context, "RegExp");
            context.installGlobal("__guestRegExpPrimitive",
                runtime.makeNativeFunction("RegExp", regexpConstructor.callback,
                    "intrinsic", regexpConstructor.nativeIntrinsic));
            context.installGlobal("__guestRegExpReplaceContentsPrimitive",
                runtime.makeNativeFunction("RegExp.replaceContents", function (receiver, args) {
                    var target = args[0], replacement = args[1];
                    return !!(target && replacement && target.guestType === "regexp" &&
                        replacement.guestType === "regexp" && runtime.heapRecords.replaceRegExpContents(
                            target.heapAddress, replacement.heapAddress));
                }, "intrinsic", NativeIntrinsics.REGEXP_REPLACE_CONTENTS));
            loadLibrary("guest_vm/regexp_parser.js");
            loadLibrary("guest_vm/regexp_runtime.js");
            var resultDefinitions = runtime.getGlobal(context, "__guestRegExpResultDefinitions");
            var resultDefinitionCount = runtime.getProperty(resultDefinitions, "length");
            for (var resultIndex = 0; resultIndex < resultDefinitionCount; resultIndex++) {
                var resultDefinition = runtime.getProperty(resultDefinitions, String(resultIndex));
                var resultName = runtime.getProperty(resultDefinition, "name");
                var resultGetter = runtime.makeGuestBuiltin("get " + resultName,
                    runtime.getProperty(resultDefinition, "get"));
                var resultSetter = runtime.makeGuestBuiltin("set " + resultName,
                    runtime.getProperty(resultDefinition, "set"));
                runtime.defineDataProperty(resultGetter, "length", 0, 0);
                runtime.defineDataProperty(resultSetter, "length", 1, 0);
                runtime.defineAccessorProperty(regexpConstructor, runtime.internStringAddress(resultName),
                    resultGetter, resultSetter, HeapRecords.Attributes.CONFIGURABLE);
            }
            runtime.deleteProperty(context.globalObject, "__guestRegExpResultDefinitions", false);
            runtime.setGuestConstructorImplementation(regexpConstructor,
                runtime.getGlobal(context, "__guestRegExpConstructor"));
            runtime.deleteProperty(context.globalObject, "__guestRegExpConstructor", false);
            runtime.deleteProperty(context.globalObject, "__guestRegExpPrimitive", false);
            runtime.deleteProperty(context.globalObject, "__guestRegExpReplaceContentsPrimitive", false);
            installBuiltin(runtime.regexpPrototype, "compile", "__guestRegExpCompile", "RegExp.compile");
            install(runtime.regexpPrototype, "exec", "__guestRegExpExec", "RegExp.exec");
            install(runtime.regexpPrototype, "test", "__guestRegExpTest", "RegExp.test");
            install(runtime.regexpPrototype, "toString", "__guestRegExpToString", "RegExp.toString");
            install(runtime.stringPrototype, "match", "__guestStringMatch", "String.match");
            install(runtime.stringPrototype, "replace", "__guestStringReplace", "String.replace");
            install(runtime.stringPrototype, "split", "__guestStringSplit", "String.split");
            install(runtime.stringPrototype, "search", "__guestStringSearch", "String.search");
            install(runtime.stringPrototype, "trim", "__guestStringTrim", "String.trim");
            install(runtime.numberPrototype, "toFixed", "__guestNumberToFixed", "Number.toFixed");
        }
        runtime.deleteProperty(context.globalObject, "__guestStringOperations", false);
        runtime.deleteProperty(context.globalObject, "GuestVMRegExpParser", false);
        this.standardLibraryInstalled = true;
    };

    JSRuntime.prototype.internString = function (value) {
        return this.runtime.internString(value);
    };

    function runtimeForRootOperation(jsRuntime) {
        if (jsRuntime.destroyed) throw new Error("JSRuntime has been destroyed");
        return jsRuntime.runtime;
    }

    JSRuntime.prototype.retain = function (value) {
        return runtimeForRootOperation(this).retain(value);
    };

    JSRuntime.prototype.retained = function (handle) {
        return runtimeForRootOperation(this).retained(handle);
    };

    JSRuntime.prototype.release = function (handle) {
        return runtimeForRootOperation(this).release(handle);
    };

    JSRuntime.prototype.collect = function () {
        return this.runtime.collect();
    };

    JSRuntime.prototype.inspectHeapRecord = function (address) {
        return this.runtime.inspectHeapRecord(address);
    };

    JSRuntime.prototype.inspectExecution = function (execution) {
        return this.runtime.inspectExecution(execution);
    };

    JSRuntime.prototype.inspectNativeFrames = function (maximumFrames) {
        return this.runtime.inspectNativeFrames(maximumFrames);
    };

    JSRuntime.prototype.destroy = function () {
        if (this.destroyed) return;
        while (this.contexts.length) this.contexts[0].destroy();
        this.runtime.destroy();
        this.destroyed = true;
    };

    function JSContext(jsRuntime, retainedAddress) {
        this.jsRuntime = jsRuntime;
        this.runtime = jsRuntime.runtime;
        if (retainedAddress) {
            this.heapAddress = retainedAddress;
            this.globalObject = this.runtime.readHeapReference(
                this.runtime.heapRecords.contextGlobal(retainedAddress));
        } else {
            this.globalObject = this.runtime.makeObject();
            this.heapAddress = this.runtime.heapRecords.allocateContext(
                this.globalObject.heapAddress);
        }
        this.execution = null;
        this.destroyed = false;
        if (!retainedAddress) {
            this.runtime.cloneOwnProperties(
                this.runtime.globalObject, this.globalObject);
        }
    }

    function executionCompilerOptions(runtime) {
        /* Preserve distinct virtual definitions for the optimizer. The
         * standalone packed frontend retains its bounded-temporary policy
         * for generated sources; neither choice changes bytecode semantics. */
        return runtime.nativeInterpreter && !runtime.threadedCompiler ?
            Compiler.executionOptions({reuseStatementTemps: false}) : null;
    }

    JSContext.prototype.compile = function (source, filename) {
        if (this.destroyed) throw new Error("context has been destroyed");
        var options = executionCompilerOptions(this.runtime);
        var ast = new Parser(source, filename,
            {compactLiterals: true, shareIdentifiers: !!options}).parseProgram();
        var program = verify(new Compiler(null, null, false, options).compile(ast));
        this.runtime.registerProgram(program);
        return program;
    };

    JSContext.prototype.compileEval = function (source, filename, strict,
                                                callerProgram,
                                                callerEnvironment) {
        if (this.destroyed) throw new Error("context has been destroyed");
        var options = executionCompilerOptions(this.runtime);
        var ast = new Parser(source, filename,
            {strict: !!strict, compactLiterals: true, shareIdentifiers: !!options}).parseProgram();
        /* Comment-only and otherwise empty eval sources are common in lexer
         * conformance workloads. Parsing must still happen for lexical errors,
         * but the resulting no-op program is immutable and independent of the
         * caller's lexical environment. Reuse its guest program graph instead
         * of retaining thousands of identical empty programs until GC. */
        if (!ast.body.length) {
            var emptyKind = ast.strict ? "$strict" : "$sloppy";
            var emptyProgram = this.jsRuntime.emptyEvalPrograms[emptyKind];
            if (!emptyProgram) {
                emptyProgram = verify(ast.strict ?
                    Compiler.compileStrictEval(ast, null, options) :
                    Compiler.compileSloppyDirectEval(ast, null, options));
                this.runtime.retainProgram(emptyProgram);
                this.jsRuntime.emptyEvalPrograms[emptyKind] = emptyProgram;
            }
            return emptyProgram;
        }
        /* Preserve global/indirect execution's declaration policy. Direct
         * eval resolves the actual caller environment at execution time,
         * rather than manufacturing a compiler map of that activation. */
        var program = verify(callerProgram ? Compiler.compileDirectEval(ast, options) :
            ast.strict ? Compiler.compileStrictEval(ast, null, options) :
            new Compiler(null, null, false, options).compile(ast, true));
        this.runtime.registerProgram(program);
        return program;
    };

    JSContext.prototype.shareGlobalObject = function (otherContext) {
        if (this.destroyed) throw new Error("context has been destroyed");
        if (!otherContext || otherContext.destroyed ||
            otherContext.jsRuntime !== this.jsRuntime) {
            throw new TypeError("shared global must belong to the same JSRuntime");
        }
        this.globalObject = otherContext.globalObject;
        this.runtime.heapRecords.setContextGlobal(
            this.heapAddress, this.globalObject.heapAddress);
    };

    JSContext.prototype.start = function (source, filename) {
        return this.startProgram(this.compile(source, filename));
    };

    JSContext.prototype.startProgram = function (program, configurableBindings) {
        if (this.destroyed) throw new Error("context has been destroyed");
        if (this.execution) throw new Error("context already has an active execution");
        this.runtime.declareGlobalBindings(this, program.globalDeclarations,
            program.globalFunctionDeclarations, !!configurableBindings);
        this.execution = new Execution(program, this.runtime, this);
        return this.execution;
    };

    JSContext.prototype.startFunction = function (callable, receiver, args) {
        if (this.destroyed) throw new Error("context has been destroyed");
        if (this.execution) throw new Error("context already has an active execution");
        this.execution = Execution.fromFunction(
            callable, this.runtime, this, receiver, args || []);
        return this.execution;
    };

    JSContext.prototype.runProgram = function (program) {
        return this.runExecutionToCompletion(this.startProgram(program));
    };

    JSContext.prototype.evaluateProgram = function (program) {
        if (this.execution) {
            throw new Error("context already has an active execution");
        }
        try {
            return this.runExecutionToCompletion(this.startProgram(program));
        } finally {
            if (this.execution && this.execution.status !== "completed" &&
                this.execution.status !== "threw") {
                this.execution.abort();
            }
            this.execution = null;
            this.runtime.heapRecords.setContextActiveFrame(
                this.heapAddress, 0);
        }
    };

    JSContext.prototype.createSnapshot = function () {
        if (this.destroyed || this.execution) {
            throw new Error("context must be idle before it is snapshotted");
        }
        return {context: this,
                heapState: this.runtime.createHeapStateSnapshot(
                    this.heapAddress)};
    };

    JSContext.prototype.restoreSnapshot = function (snapshot) {
        if (this.destroyed || this.execution || !snapshot ||
            snapshot.context !== this) {
            throw new Error("invalid context snapshot restore");
        }
        this.runtime.restoreHeapStateSnapshot(snapshot.heapState);
        this.runtime.heapRecords.setContextActiveFrame(this.heapAddress, 0);
        return this;
    };

    JSContext.prototype.run = function (source, filename) {
        return this.runExecutionToCompletion(this.start(source, filename));
    };

    JSContext.prototype.runEval = function (source, filename) {
        return this.runExecutionToCompletion(
            this.startProgram(this.compileEval(source, filename), true));
    };

    JSContext.prototype.runExecutionToCompletion = function (execution) {
        /* Synchronous embedding does not imply an unbounded engine run.  A
         * finite slice publishes native frames and gives the runtime a safe
         * point at which to service pending collection before resuming. */
        var completionBudget = this.runtime.synchronousExecutionBudget();
        while (true) {
            var result = execution.resume(completionBudget);
            if (result.status === "hostCall") {
                execution.serviceHostCall();
                if (execution.status === "threw") throw execution.exception;
            } else if (result.status === "budget") {
                /* The synchronous embedder immediately grants another slice. */
                this.runtime.gcSafePoint();
            } else if (result.status === "completed") {
                return result.value;
            } else if (result.status === "threw") {
                throw result.exception;
            } else {
                throw new Error("unknown synchronous execution status: " +
                                result.status);
            }
        }
    };

    JSContext.prototype.installGlobal = function (name, value) {
        if (this.destroyed) throw new Error("context has been destroyed");
        return this.runtime.setGlobal(this, name, value);
    };

    JSContext.prototype.makeHostFunction = function (name, callback) {
        return this.runtime.makeHostFunction(name, callback);
    };

    JSContext.prototype.destroy = function () {
        if (this.destroyed) return;
        if (this.execution) this.execution.abort();
        this.runtime.unregisterContext(this);
        var survivors = [];
        var index = 0;
        while (index < this.jsRuntime.contexts.length) {
            if (this.jsRuntime.contexts[index] !== this) {
                survivors.push(this.jsRuntime.contexts[index]);
            }
            index++;
        }
        this.jsRuntime.contexts = survivors;
        this.globalObject = null;
        this.destroyed = true;
    };

    function VM(options) {
        this.jsRuntime = new JSRuntime(options || {});
        this.context = this.jsRuntime.createContext();
        this.runtime = this.jsRuntime.runtime;
    }

    VM.prototype.compile = function (source, filename) {
        return this.context.compile(source, filename);
    };

    VM.prototype.run = function (source, filename) {
        return this.context.run(source, filename);
    };

    VM.prototype.installStandardLibrary = function (readSource) {
        return this.jsRuntime.installStandardLibrary(readSource);
    };

    VM.prototype.execute = function (program) {
        return this.context.runProgram(program);
    };

    VM.prototype.start = function (source, filename) {
        return this.context.start(source, filename);
    };

    VM.prototype.startProgram = function (program) {
        return this.context.startProgram(program);
    };

    VM.prototype.installGlobal = function (name, value) {
        return this.context.installGlobal(name, value);
    };

    VM.prototype.makeNativeFunction = function (name, callback) {
        return this.context.makeHostFunction(name, callback);
    };

    VM.prototype.retain = function (value) { return this.jsRuntime.retain(value); };
    VM.prototype.retained = function (handle) { return this.jsRuntime.retained(handle); };
    VM.prototype.release = function (handle) { return this.jsRuntime.release(handle); };
    VM.prototype.collect = function () { return this.jsRuntime.collect(); };
    VM.prototype.inspectHeapRecord = function (address) {
        return this.jsRuntime.inspectHeapRecord(address);
    };
    VM.prototype.inspectExecution = function (execution) {
        return this.jsRuntime.inspectExecution(execution);
    };

    VM.prototype.inspectNativeFrames = function (maximumFrames) {
        return this.jsRuntime.inspectNativeFrames(maximumFrames);
    };
    VM.prototype.destroy = function () { this.jsRuntime.destroy(); };

    VM.JSRuntime = JSRuntime;
    VM.JSContext = JSContext;
    VM.Execution = Execution;
    /* The shell bootstrap and an embedded frontend must use the same loaded
     * implementation, rather than evaluating a second CommonJS copy of the
     * parser/compiler dependency graph. This is module reuse, not cached
     * syntax or compilation: each input program is still parsed normally. */
    VM.Frontend = {Parser: Parser, Compiler: Compiler, verify: verify};
    root.GuestVM = VM;
    root.GuestVMJSRuntime = JSRuntime;
    root.GuestVMJSContext = JSContext;
    if (typeof module !== "undefined" && module.exports) module.exports = VM;
}(this));
