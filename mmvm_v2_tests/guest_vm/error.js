/* ES5.1 native Error objects and their prototype hierarchy. */
(function (root) {
    var NativeIntrinsics = root.GuestVMNativeIntrinsics;
    var HeapRecords = root.GuestVMHeapRecords;
    if (typeof module !== "undefined" && module.exports) {
        NativeIntrinsics = require("./native_intrinsics.js");
        HeapRecords = require("./heap_records.js");
    }
    function intrinsicImplementedByRuntime() {
        throw new Error("Error intrinsic must be dispatched by Runtime");
    }

    function makeErrorObject(runtime, name, message) {
        var prototype = runtime.errorPrototypes &&
            runtime.errorPrototypes["$" + name];
        if (!prototype && runtime.errorPrototypes) {
            prototype = runtime.errorPrototypes.$Error;
        }
        var error = runtime.makeObjectWithPrototype(
            prototype || runtime.objectPrototype);
        runtime.linearHeap.setFlags(error.heapAddress, HeapRecords.ObjectClassFlags.ERROR);
        /* ES5.1 15.11.1.1: the name is inherited. An absent/undefined
         * message creates no own property; supplied messages are WC, not
         * enumerable. Keep imported execution errors on this same path. */
        if (message !== undefined) {
            runtime.defineBuiltinProperty(error, "message", runtime.toString(message));
        }
        return error;
    }

    function makeErrorConstructor(runtime, name, prototype) {
        runtime.linearHeap.setFlags(prototype.heapAddress, HeapRecords.ObjectClassFlags.ERROR);
        /* Runtime.call/construct implement this intrinsic from the metadata.
         * Avoid a constructor-specific host closure: js_min's SpiderMonkey
         * predates modern closure fixes, and the guest operation should be
         * directly recognizable by the native interpreter anyway. */
        var index = 0;
        while (NativeIntrinsics.ERROR_CONSTRUCTOR_NAMES[index] !== name) index++;
        var constructor = runtime.makeNativeFunction(
            name, intrinsicImplementedByRuntime, "intrinsic",
            NativeIntrinsics.FIRST_ERROR_CONSTRUCTOR + index);
        constructor.errorConstructorName = name;
        runtime.defineDataProperty(constructor, "prototype", prototype, 0);
        runtime.defineBuiltinProperty(prototype, "constructor", constructor);
        return constructor;
    }

    function install(runtime) {
        runtime.errorPrototypes = {};
        for (var constructorIndex = 0;
                constructorIndex < NativeIntrinsics.ERROR_CONSTRUCTOR_NAMES.length;
                constructorIndex++) {
            var name = NativeIntrinsics.ERROR_CONSTRUCTOR_NAMES[constructorIndex];
            var parentPrototype = runtime.objectPrototype;
            if (constructorIndex !== 0) parentPrototype = runtime.errorPrototypes.$Error;
            /* js_min's legacy host can misbind a loop-local named prototype;
             * use an explicit name without changing guest Error semantics. */
            var errorPrototype = runtime.makeObjectWithPrototype(parentPrototype);
            runtime.defineBuiltinProperty(errorPrototype, "name", name);
            runtime.defineBuiltinProperty(errorPrototype, "message", "");
            runtime.errorPrototypes["$" + name] = errorPrototype;
            runtime.setGlobal(name, makeErrorConstructor(runtime, name, errorPrototype));
        }
        var toStringFunction = runtime.makeNativeFunction(
            "Error.toString", intrinsicImplementedByRuntime);
        toStringFunction.errorToString = true;
        runtime.defineBuiltinProperty(runtime.errorPrototypes.$Error, "toString", toStringFunction);
    }

    var api = {install: install, makeErrorObject: makeErrorObject};
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.GuestVMErrorSupport = api;
}(this));
