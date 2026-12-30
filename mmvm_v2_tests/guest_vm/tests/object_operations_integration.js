/* End-to-end ES5.1 properties and legacy with-declaration compatibility,
 * run via guest_runner on either host
 * or a standalone image. Modern Node differs on reference-conversion timing.
 * No host-language semantic helpers. */
(function () {
    function check(condition, message) {
        if (!condition) throw new Error(message);
    }
    var mutationDictionary = {}, mutationKey, mutationRound, mutationIndex;
    for (mutationIndex = 0; mutationIndex < 96; mutationIndex++) {
        mutationDictionary["field" + mutationIndex] = mutationIndex;
    }
    for (mutationRound = 0; mutationRound < 3; mutationRound++) {
        for (mutationIndex = 0; mutationIndex < 96; mutationIndex += 2) {
            delete mutationDictionary["field" + mutationIndex];
        }
        for (mutationIndex = 0; mutationIndex < 96; mutationIndex++) {
            mutationKey = "field" + mutationIndex;
            check(mutationIndex % 2 ? mutationDictionary[mutationKey] === mutationIndex :
                  !(mutationKey in mutationDictionary), "indexed deletion preserves surviving probe chains");
        }
        for (mutationIndex = 0; mutationIndex < 96; mutationIndex += 2) {
            mutationDictionary["field" + mutationIndex] = mutationIndex;
        }
        var mutationNames = Object.keys(mutationDictionary);
        check(mutationNames.length === 96 && mutationNames[0] === "field1" &&
              mutationNames[95] === "field94", "reinserted properties append without changing hash enumeration order");
    }
    var mutablePrototype = {north: 1, south: 2, east: 3, west: 4};
    var inheritedMutation = Object.create(mutablePrototype);
    for (mutationRound = 0; mutationRound < 24; mutationRound++) {
        check(inheritedMutation.west === 4 && "west" in inheritedMutation,
              "prototype index observes inherited data");
        delete mutablePrototype.west;
        check(inheritedMutation.west === undefined && !("west" in inheritedMutation),
              "prototype index cannot resurrect deleted entries");
        mutablePrototype.west = 4;
    }
    function conditionalDeclarations(enabled) {
        if (enabled) function selected() { return "selected"; }
        if (false) function selected() { return "not selected"; }
        return typeof selected === "undefined" ? "uninitialized" : selected();
    }
    check(conditionalDeclarations(true) === "selected" &&
          conditionalDeclarations(false) === "uninitialized",
          "direct legacy if declarations initialize only the selected arm");
    var conditionalScope = {value: "captured", selectedInWith: "untouched"};
    with (conditionalScope) {
        if (true) function selectedInWith() { return value; }
    }
    check(selectedInWith() === "captured" && conditionalScope.selectedInWith === "untouched",
          "conditional declaration captures with but publishes in the variable scope");
    function inactiveArgumentsProbe() {}
    var inactiveArgumentsDescriptor = Object.getOwnPropertyDescriptor(
        inactiveArgumentsProbe, "arguments");
    check(inactiveArgumentsProbe.arguments === null &&
          inactiveArgumentsDescriptor.value === null &&
          inactiveArgumentsDescriptor.writable === false &&
          inactiveArgumentsDescriptor.enumerable === false &&
          inactiveArgumentsDescriptor.configurable === false,
          "inactive non-strict Function.arguments is an immutable own null property");
    inactiveArgumentsProbe.arguments = 7;
    check(inactiveArgumentsProbe.arguments === null,
          "sloppy assignment cannot replace Function.arguments");
    var strictArgumentsProbe = function () { "use strict"; };
    var strictArgumentsRejected = false;
    try { strictArgumentsProbe.arguments; }
    catch (restrictedArgumentsError) {
        strictArgumentsRejected = restrictedArgumentsError instanceof TypeError;
    }
    check(strictArgumentsRejected, "strict Function.arguments remains restricted");
    strictArgumentsRejected = false;
    try { strictArgumentsProbe.arguments = 1; }
    catch (restrictedArgumentsWriteError) {
        strictArgumentsRejected = restrictedArgumentsWriteError instanceof TypeError;
    }
    check(strictArgumentsRejected, "strict Function.arguments setter throws even in sloppy caller code");
    var retainedLegacyArguments;
    function legacyArgumentsProbe(value) {
        value = 40;
        var first = legacyArgumentsProbe.arguments;
        var second = legacyArgumentsProbe.arguments;
        check(first !== second && first !== arguments && first[0] === 2 &&
              first[1] === 3 && first.length === 2 && first.callee === legacyArgumentsProbe,
              "Function.arguments snapshots original actuals, including extra arguments");
        first[0] = 90;
        check(value === 40 && arguments[0] === 40 && second[0] === 2 &&
              legacyArgumentsProbe.arguments[0] === 2,
              "legacy snapshots are independent of formals, arguments and one another");
        check(Object.prototype.toString.call(first) === "[object Arguments]" &&
              Object.getOwnPropertyDescriptor(legacyArgumentsProbe, "arguments").value[0] === 2,
              "legacy snapshot branding and descriptor queries");
        check(Object.create(legacyArgumentsProbe).arguments[0] === 2,
              "inherited arguments data is resolved at the function owner");
        var redefineRejected = false;
        try { Object.defineProperty(legacyArgumentsProbe, "arguments", {value: null}); }
        catch (redefineError) { redefineRejected = redefineError instanceof TypeError; }
        check(redefineRejected, "active Function.arguments cannot be redefined as null");
        retainedLegacyArguments = second;
    }
    legacyArgumentsProbe(2, 3);
    check(legacyArgumentsProbe.arguments === null && retainedLegacyArguments[1] === 3,
          "legacy snapshots outlive the activation without keeping it active");
    function recursiveLegacyProbe(depth) {
        var before = recursiveLegacyProbe.arguments;
        if (depth > 0) recursiveLegacyProbe(depth - 1);
        check(before[0] === depth && recursiveLegacyProbe.arguments[0] === depth,
              "nested calls restore the correct active recursive invocation");
    }
    recursiveLegacyProbe(3);
    var legacyApplyInputs = [7, 8];
    function appliedLegacyProbe() {
        legacyApplyInputs[0] = 99;
        check(appliedLegacyProbe.arguments[0] === 7,
              "legacy original inputs do not alias a mutable apply array");
    }
    appliedLegacyProbe.apply(null, legacyApplyInputs);
    function legacyCallerCapture(value) {
        var callerArguments = arguments;
        function changeCaller() { value = 9; callerArguments[0] = 10; }
        function observeOriginal(actual) {
            changeCaller();
            check(observeOriginal.arguments[0] === 6 && actual === 6,
                  "original inputs survive caller mutations through closures and mapped arguments");
        }
        observeOriginal(value);
    }
    legacyCallerCapture(6);
    function boundLegacyProbe(a, b) {
        var snapshot = boundLegacyProbe.arguments;
        check(snapshot[0] === 4 && snapshot[1] === 5 && snapshot.length === 2,
              "bound forwarding retains both bound and supplied original arguments");
    }
    var boundLegacy = boundLegacyProbe.bind(null, 4);
    boundLegacy(5);
    var boundArgumentsRejected = false;
    try { boundLegacy.arguments; }
    catch (boundArgumentsError) { boundArgumentsRejected = boundArgumentsError instanceof TypeError; }
    check(boundArgumentsRejected, "bound Function.arguments remains restricted");
    var failedLegacySnapshot;
    function failingLegacyProbe(value) {
        failedLegacySnapshot = failingLegacyProbe.arguments;
        throw value;
    }
    try { failingLegacyProbe(11); }
    catch (expectedLegacyError) { check(expectedLegacyError === 11, "legacy snapshot preserves exception value"); }
    check(failingLegacyProbe.arguments === null && failedLegacySnapshot[0] === 11,
          "exception unwinding ends the invocation but preserves retained snapshots");
    function makeLegacyClosure() {
        return function legacyClosure() {
            if (legacyClosure !== secondLegacyClosure) {
                check(secondLegacyClosure.arguments === null,
                      "another closure sharing the active program is not the active callable");
            }
            return legacyClosure.arguments;
        };
    }
    var firstLegacyClosure = makeLegacyClosure(), secondLegacyClosure = makeLegacyClosure();
    check(firstLegacyClosure(5).callee === firstLegacyClosure &&
          secondLegacyClosure.arguments === null,
          "legacy invocation identity is the function object, not just its program");
    check(String() === "" && String(undefined) === "undefined", "String conversion distinguishes a missing argument");
    var stringConversionOrder = [];
    var stringReceiver = {toString: function () { stringConversionOrder.push("receiver"); return "abc"; }};
    var stringSearch = {toString: function () { stringConversionOrder.push("search"); return "b"; }};
    var stringPosition = {valueOf: function () { stringConversionOrder.push("position"); return 0.8; }};
    check(String.prototype.indexOf.call(stringReceiver, stringSearch, stringPosition) === 1 &&
          stringConversionOrder.join(",") === "receiver,search,position",
          "String conversion order is shared with callback-capable arguments");
    var originalRegExp = /a(b)?/gi;
    originalRegExp.lastIndex = 3;
    var copiedRegExp = new RegExp(originalRegExp, undefined);
    check(RegExp(originalRegExp) === originalRegExp && copiedRegExp !== originalRegExp &&
          copiedRegExp.source === originalRegExp.source && copiedRegExp.global &&
          copiedRegExp.ignoreCase && copiedRegExp.lastIndex === 0,
          "RegExp Call preserves identity and Construct copies without lastIndex");
    var malformedPatternCaught = false, malformedPatternDetail = "no exception";
    try { new RegExp("("); } catch (patternError) {
        malformedPatternCaught = patternError instanceof SyntaxError;
        malformedPatternDetail = String(patternError);
    }
    check(malformedPatternCaught, "RegExp constructor validates before the first match: " + malformedPatternDetail);
    originalRegExp.lastIndex = 2;
    "abxab".split(originalRegExp);
    check(originalRegExp.lastIndex === 2, "String.split uses a private matcher without changing separator state");
    var enumerationSource = {first: 1, removed: 2, last: 3};
    var originalEnumerationSource = enumerationSource, enumerationSeen = [];
    for (var enumerationName in enumerationSource) {
        enumerationSeen.push(enumerationName);
        if (enumerationName === "first") {
            delete originalEnumerationSource.removed;
            enumerationSource = {};
        }
    }
    check(enumerationSeen.join(",") === "first,last",
          "enumeration retains its source and suppresses deleted pending keys");
    var enumerationTargetCalls = 0, enumerationTarget = {};
    function enumerationLeft() { enumerationTargetCalls++; return enumerationTarget; }
    for (enumerationLeft().name in {a: 1, b: 2}) {}
    check(enumerationTargetCalls === 2 && enumerationTarget.name === "b",
          "enumeration evaluates its assignment target for each visit");
    var enumerationInitialOrder = [];
    for (var initializedEnumeration = enumerationInitialOrder.push("initial") in
            (enumerationInitialOrder.push("source"), {only: 1})) {}
    check(enumerationInitialOrder.join(",") === "initial,source" &&
          initializedEnumeration === "only", "for-in initializes its var before evaluating the source");
    Number.prototype.enumerationNumber = 1;
    Boolean.prototype.enumerationBoolean = 1;
    var primitiveNames = [];
    for (var numericName in 7) primitiveNames.push(numericName);
    for (var booleanName in false) primitiveNames.push(booleanName);
    delete Number.prototype.enumerationNumber;
    delete Boolean.prototype.enumerationBoolean;
    check(primitiveNames.join(",") === "enumerationNumber,enumerationBoolean",
          "primitive enumeration includes inherited enumerable properties");
    var plain = {label: "object"};
    check("prefix:" + plain === "prefix:[object Object]" &&
          plain + 7 === "[object Object]7" &&
          plain + plain === "[object Object][object Object]",
          "addition applies ordinary default object conversion on both sides");
    function conversionCallback() { return 17; }
    check("callback:" + conversionCallback ===
          "callback:" + Function.prototype.toString.call(conversionCallback),
          "function addition preserves the actual function source");
    var namedArray = [];
    namedArray[-1] = "saved";
    namedArray[-1.5] = "fraction";
    check(namedArray.length === 0 && namedArray[-1] === namedArray["-1"] &&
          namedArray[-1.5] === "fraction", "negative numeric array keys are named properties");
    namedArray[-0] = 7;
    check(namedArray.length === 1 && namedArray[0] === 7, "negative zero remains index zero");
    /* Form the reference before its RHS, retain its normalized key through
     * read/modify/write, and keep callback progress in guest activations. */
    var keyOrder = [], keyTarget = {slot: 10}, keyConversions = 0;
    var callbackKey = {toString: function () {
        keyConversions++;
        keyOrder.push("key");
        var garbage = [], n;
        for (n = 0; n < 48; n++) garbage.push({index: n});
        return keyConversions === 1 ? "slot" : "wrong";
    }};
    function keyRHS() { keyOrder.push("rhs"); return 7; }
    keyTarget[callbackKey] = keyRHS();
    check(keyOrder.join(",") === "key,rhs" && keyTarget.slot === 7,
          "assignment key converts before RHS");
    keyConversions = 0; keyOrder = [];
    keyTarget[callbackKey] += keyRHS();
    check(keyConversions === 1 && keyTarget.slot === 14 &&
          keyOrder.join(",") === "key,rhs", "compound reference converts once");
    keyConversions = 0;
    check(keyTarget[callbackKey]++ === 14 && keyTarget.slot === 15 && keyConversions === 1,
          "update reuses its captured key");
    keyConversions = 0;
    check(keyTarget[callbackKey] === 15 && typeof callbackKey.toString === "function",
          "read conversion does not overwrite source binding");
    keyConversions = 0;
    check(callbackKey in keyTarget, "membership converts callback key");
    check(keyConversions === 1, "membership conversion count");
    var keySentinel = {}, keyCaught, rhsCalls = 0;
    var throwingKey = {toString: function () { throw keySentinel; }};
    try { keyTarget[throwingKey] = ++rhsCalls; } catch (keyError) { keyCaught = keyError; }
    check(keyCaught === keySentinel && rhsCalls === 0, "key exception precedes RHS");
    var nullCaught = false;
    try { null.slot = ++rhsCalls; } catch (nullError) { nullCaught = nullError instanceof TypeError; }
    check(nullCaught && rhsCalls === 0, "null base checked before RHS");
    keyConversions = 0;
    var membershipCaught = false;
    try { callbackKey in 0; } catch (membershipError) { membershipCaught = membershipError instanceof TypeError; }
    check(membershipCaught && keyConversions === 0, "membership validates receiver before conversion");
    keyConversions = 0;
    check(delete keyTarget[callbackKey] && !("slot" in keyTarget), "delete converts callback key");
    Object.defineProperty(keyTarget, "slot", {value: 23, configurable: false});
    keyConversions = 0;
    check(delete keyTarget[callbackKey] === false, "sloppy callback-key delete");
    keyConversions = 0;
    var deleteCaught = false;
    try { (function () { "use strict"; delete keyTarget[callbackKey]; }()); }
    catch (deleteError) { deleteCaught = deleteError instanceof TypeError; }
    check(deleteCaught && keyConversions === 1, "strict callback-key delete");
    var indexed = [], indexCalls = 0;
    var indexKey = {toString: function () { indexCalls++; return "3"; }};
    indexed[indexKey] = 29;
    check(indexCalls === 1 && indexed.length === 4 && indexed[3] === 29,
          "converted index writes retain array length semantics");
    indexCalls = 0;
    check(indexed[indexKey] === 29 && indexKey in indexed && indexCalls === 2,
          "converted indices read and probe dense array properties");
    var characterKey = {toString: function () { return "1"; }};
    check("a\u6f22c"[characterKey] === "\u6f22", "converted index reads a UTF-16 string character");
    var invalidPrimitiveKey = {toString: function () { return {}; }, valueOf: function () { return {}; }};
    var invalidPrimitiveCaught = false;
    try { keyTarget[invalidPrimitiveKey]; } catch (primitiveError) { invalidPrimitiveCaught = primitiveError instanceof TypeError; }
    check(invalidPrimitiveCaught, "failed key conversion throws the guest TypeError");
    var negativeSetter = 0;
    Object.defineProperty(namedArray, "-2", {
        get: function () { return negativeSetter; },
        set: function (value) { negativeSetter = value; }, configurable: true
    });
    namedArray[-2] = 19;
    check(namedArray[-2] === 19 && namedArray.length === 1,
          "negative numeric keys honor accessor descriptors without changing length");
    var order = [], target = {}, source = {}, key = {};
    key.toString = function () { order.push("key"); return "answer"; };
    var fields = ["enumerable", "configurable", "value", "writable", "get", "set"];
    var values = [true, true, 42, true, undefined, undefined];
    function fieldGetter(index) {
        return function () {
            order.push(fields[index]);
            /* Allocation and reentrancy while an earlier field result lives
             * in the suspended built-in's activation. */
            var temporary = [], n;
            for (n = 0; n < 24; n++) temporary.push({index: n});
            Object.defineProperty(target, "during", {value: temporary.length, configurable: true});
            return values[index];
        };
    }
    var index;
    for (index = 0; index < 4; index++) {
        Object.defineProperty(source, fields[index], {get: fieldGetter(index)});
    }
    check(Object.defineProperty(target, key, source) === target, "definition result");
    check(order.join(",") === "key,enumerable,configurable,value,writable", "descriptor conversion order");
    check(target.answer === 42 && target.during === 24, "reentrant conversion");
    var sentinel = {}, caught;
    Object.defineProperty(source, "get", {get: function () { throw sentinel; }});
    try { Object.defineProperty(target, "unpublished", source); }
    catch (error) { caught = error; }
    check(caught === sentinel && !target.hasOwnProperty("unpublished"), "getter exception identity/atomicity");
    var accessor = {}, receiver;
    Object.defineProperty(accessor, "value", {get: function () { receiver = this; return 73; }});
    var inherited = Object.create(accessor);
    Object.defineProperty(target, "inherited", inherited);
    check(target.inherited === 73 && receiver === inherited, "inherited descriptor receiver");
    var original = Object.defineProperty;
    Object.defineProperty = function () { throw new Error("public method was consulted internally"); };
    try {
        Object.defineProperties(target, {composite: {value: 91}});
        check(target.composite === 91, "captured primitive ownership");
    } finally { Object.defineProperty = original; }
    var array = [11, , 33];
    var element = Object.getOwnPropertyDescriptor(array, "0");
    var length = Object.getOwnPropertyDescriptor(array, "length");
    check(element.value === 11 && element.writable && element.enumerable && element.configurable,
          "dense element descriptor");
    check(Object.getOwnPropertyDescriptor(array, "1") === undefined, "hole is not an own property");
    check(length.value === 3 && length.writable && !length.enumerable && !length.configurable,
          "virtual array length descriptor");
    check(Object.getOwnPropertyNames(array).join(",") === "0,2,length", "array own names");
    Object.defineProperty(array, "0", {writable: false});
    check(array[0] === 11 && !Object.getOwnPropertyDescriptor(array, "0").writable,
          "dense materialization preserves value and attributes");
    Object.defineProperty(array, "4", {get: function () { return this[2] + 9; }, configurable: true});
    check(array.length === 5 && array[4] === 42, "indexed accessor extends length and preserves receiver");
    var lengthConversions = 0;
    Object.defineProperty(array, "length", {value: {valueOf: function () {
        lengthConversions++;
        return 2;
    }}});
    check(lengthConversions === 2 && array.length === 2 && !array.hasOwnProperty("4"),
          "length conversion and descending deletion");
    Object.defineProperty(array, "length", {writable: false});
    var lengthRejected = false;
    try { Object.defineProperty(array, "3", {value: 9}); }
    catch (error) { lengthRejected = error instanceof TypeError; }
    check(lengthRejected && array.length === 2, "nonwritable length prevents new index");
    var blocked = [1, 2, 3, 4];
    Object.defineProperty(blocked, "2", {configurable: false});
    var truncationRejected = false;
    try { Object.defineProperty(blocked, "length", {value: 1, writable: false}); }
    catch (error) { truncationRejected = error instanceof TypeError; }
    check(truncationRejected && blocked.length === 3 && !blocked.hasOwnProperty("3") &&
          !Object.getOwnPropertyDescriptor(blocked, "length").writable,
          "failed truncation publishes partial length and requested writability");
    (function (parameter) {
        parameter = 29;
        check(Object.getOwnPropertyDescriptor(arguments, "0").value === 29,
              "mapped argument descriptor reads current parameter");
        Object.defineProperty(arguments, "0", {value: 41});
        check(parameter === 41, "argument definition updates parameter");
        parameter = 43;
        check(arguments[0] === 43 && Object.getOwnPropertyDescriptor(arguments, "0").value === 43,
              "materialized data descriptor keeps parameter mapping live");
        Object.defineProperty(arguments, "0", {writable: false});
        parameter = 59;
        check(arguments[0] === 43 && !Object.getOwnPropertyDescriptor(arguments, "0").writable,
              "freezing argument snapshots and detaches parameter mapping");
    }(7));
    var boxed = Object("A\u20ac");
    var character = Object.getOwnPropertyDescriptor(boxed, "1");
    check(character.value === "\u20ac" && character.enumerable &&
          !character.writable && !character.configurable, "boxed string virtual character");
    check(Object.getOwnPropertyNames(boxed).join(",") === "0,1,length" &&
          Object.keys(boxed).join(",") === "0,1" && boxed.hasOwnProperty("1") &&
          boxed.propertyIsEnumerable("1") && !boxed.propertyIsEnumerable("length"),
          "wrapper enumeration and own-property predicates");
    Object.defineProperty(boxed, "1", {value: "\u20ac"});
    var characterRejected = false;
    try { Object.defineProperty(boxed, "1", {value: "X"}); }
    catch (error) { characterRejected = error instanceof TypeError; }
    check(characterRejected && boxed[1] === "\u20ac", "boxed character immutable definition");
    boxed[1] = "X";
    check(boxed[1] === "\u20ac" && delete boxed[1] === false,
          "sloppy boxed character write/delete");
    var strictWriteRejected = false, strictDeleteRejected = false;
    (function () {
        "use strict";
        try { boxed[1] = "X"; } catch (error) { strictWriteRejected = error instanceof TypeError; }
        try { delete boxed[1]; } catch (error) { strictDeleteRejected = error instanceof TypeError; }
    }());
    check(strictWriteRejected && strictDeleteRejected, "strict virtual-property rejection stays in guest");
    var view = new Uint16Array(3);
    view[1] = 513;
    check(Object.keys(view).join(",") === "0,1,2" &&
          Object.getOwnPropertyNames(view).join(",") === "0,1,2" &&
          Object.getOwnPropertyDescriptor(view, "1").value === 513,
          "typed view virtual indices participate in shared reflection");
    var viewConversions = 0;
    Object.defineProperty(view, "1", {value: {valueOf: function () { viewConversions++; return 1025; }}});
    check(view[1] === 1025 && viewConversions === 1, "view definition converts value in guest activation");
    var viewRejected = false;
    try { Object.defineProperty(view, "1", {value: {valueOf: function () {
        throw new Error("invalid descriptor must reject before conversion");
    }}, writable: false}); }
    catch (error) { viewRejected = error instanceof TypeError; }
    check(viewRejected && view[1] === 1025, "invalid view descriptor rejects before conversion");
    check(Object.getOwnPropertyDescriptor(target, key).value === 42 && target.hasOwnProperty(key),
          "reflective key conversion uses guest callbacks");
    var invalidKeysRejected = false;
    try { Object.keys(null); } catch (error) { invalidKeysRejected = error instanceof TypeError; }
    check(invalidKeysRejected, "invalid reflection target throws in guest");
    var frozenDuringConversion = [1, 2, 3], freezeConversions = 0;
    Object.defineProperty(frozenDuringConversion, "length", {value: {valueOf: function () {
        if (freezeConversions++ === 0) Object.defineProperty(frozenDuringConversion, "length", {writable: false});
        return 3;
    }}});
    check(freezeConversions === 2 && !Object.getOwnPropertyDescriptor(frozenDuringConversion, "length").writable,
          "conversion cannot resurrect length writability");
    var retainedDescriptor = {};
    Object.defineProperty(retainedDescriptor, "value", {get: function () { return {child: {marker: 17}}; }});
    Object.defineProperty(retainedDescriptor, "writable", {get: function () {
        for (var round = 0; round < 600; round++) {
            var garbage = {round: round, values: [round, round + 1]};
        }
        return true;
    }});
    Object.defineProperty(target, "retained", retainedDescriptor);
    check(target.retained.child.marker === 17, "earlier descriptor result survives later callback allocation");
    var originalCall = Function.prototype.call;
    Function.prototype.call = function () { throw new Error("public call consulted by an internal operation"); };
    try {
        var protectedKey = {toString: function () { return "protectedCall"; }};
        Object.defineProperty(target, protectedKey, {value: 67});
        check(Object.getOwnPropertyDescriptor(target, protectedKey).value === 67,
              "internal conversion does not consult mutable Function.prototype.call");
    } finally { Function.prototype.call = originalCall; }
    var privateArray = [1, 2, 3];
    Object.defineProperty(privateArray, "1", {enumerable: false});
    privateArray.extra = 7;
    check(Object.keys(privateArray).join(",") === "0,2,extra" &&
          Object.getOwnPropertyNames(privateArray).join(",") === "0,1,2,length,extra",
          "materialized indices have numeric ordering and honor enumerability");
    var wideArray = new Array(4294967295);
    wideArray[4294967294] = "edge";
    Object.defineProperty(wideArray, "987654321", {value: "stop", configurable: false});
    wideArray["4294967295"] = "ordinary";
    wideArray.length = 0;
    check(wideArray.length === 987654322 && wideArray[4294967294] === undefined &&
          wideArray[987654321] === "stop" && wideArray["4294967295"] === "ordinary",
          "uint32 sparse truncation deletes descending and stops at a nonconfigurable index");
    var concatInput = [1, , 3], concatReads = 0;
    Object.defineProperty(concatInput, "0", {get: function () {
        concatReads++; concatInput[1] = 2; return 1;
    }});
    check(concatInput.concat([4]).join(",") === "1,2,3,4" && concatReads === 1,
          "concat does not skip future holes when an indexed getter can fill them");
    var prototypeLength = Array.prototype.length, inheritedArray = [];
    inheritedArray.annotation = "ordinary named property";
    check(inheritedArray[173] === undefined, "hole before prototype mutation");
    try {
        Object.defineProperty(Array.prototype, "173", {
            value: "inherited index", writable: true, configurable: true
        });
        check(inheritedArray[173] === "inherited index",
              "named numeric prototype definition is visible after an earlier miss");
        Object.defineProperty(inheritedArray, "173", {
            get: function () { return "own getter"; }, configurable: true
        });
        check(inheritedArray[173] === "own getter", "indexed getter overrides inherited data");
        delete inheritedArray[173];
        check(inheritedArray[173] === "inherited index", "deleting an indexed getter reveals the prototype");
    } finally {
        delete Array.prototype[173];
        Array.prototype.length = prototypeLength;
    }
    check(inheritedArray[173] === undefined, "prototype deletion restores the hole");
    var orderedKeys = {z: "first string"}, keyReads = [];
    orderedKeys[4294967294] = "wide index";
    Object.defineProperty(orderedKeys, "10", {enumerable: true,
        get: function () { keyReads.push("10"); return "getter"; }});
    orderedKeys["01"] = "not an index";
    orderedKeys[2] = "small index";
    orderedKeys[0] = "zero";
    orderedKeys[4294967295] = "not an index either";
    var expectedKeys = "0,2,10,4294967294,z,01,4294967295";
    check(Object.keys(orderedKeys).join(",") === expectedKeys &&
          Object.getOwnPropertyNames(orderedKeys).join(",") === expectedKeys && keyReads.length === 0,
          "own keys sort uint32 indices without invoking getters or reordering string names");
    check(JSON.stringify(orderedKeys) ===
          '{"0":"zero","2":"small index","10":"getter","4294967294":"wide index","z":"first string","01":"not an index","4294967295":"not an index either"}' &&
          keyReads.join(",") === "10",
          "JSON follows own-key order and invokes each getter only for its value");
    var sparseKeys = [0, 1];
    sparseKeys[4294967294] = 2;
    sparseKeys.label = 3;
    check(Object.getOwnPropertyNames(sparseKeys).join(",") === "0,1,4294967294,length,label",
          "sparse high array indices precede length and other names without dense allocation");
    var jsonPush = Array.prototype.push, jsonPop = Array.prototype.pop, jsonStackCalls = 0;
    var parsedWithChangedArrayMethods;
    try {
        Array.prototype.push = Array.prototype.pop = function () {
            jsonStackCalls++;
            throw new Error("JSON parser exposed its internal stack");
        };
        parsedWithChangedArrayMethods = JSON.parse('{"items":[1,{"ok":true}]}');
    } finally {
        Array.prototype.push = jsonPush;
        Array.prototype.pop = jsonPop;
    }
    check(parsedWithChangedArrayMethods.items[1].ok === true && jsonStackCalls === 0,
          "JSON parser control state does not invoke user-replaced array methods");
    function makeWithReader(value) {
        var scope = {value: value, declaredReader: "unchanged object property"};
        with (scope) {
            function declaredReader() { return value; }
        }
        scope.value++;
        return {read: declaredReader, scope: scope};
    }
    var firstReader = makeWithReader(40), secondReader = makeWithReader(80);
    check(firstReader.read() === 41 && secondReader.read() === 81 &&
          firstReader.scope.declaredReader === "unchanged object property" &&
          secondReader.scope.declaredReader === "unchanged object property" &&
          typeof declaredReader === "undefined",
          "with declarations capture independent live scopes, publish locally and do not overwrite object properties");
    var legacyGetter = Object.prototype.__defineGetter__;
    var legacySetter = Object.prototype.__defineSetter__;
    var legacyTarget = {}, legacyKeyReads = 0;
    var legacyKey = {toString: function () { legacyKeyReads++; return "value"; }};
    var legacyRead = function () { return this.stored; };
    var legacyWrite = function (value) { this.stored = value; };
    check(legacyGetter.length === 2 && legacySetter.length === 2 &&
          !Object.getOwnPropertyDescriptor(Object.prototype, "__defineGetter__").enumerable,
          "legacy accessor entry points have builtin lengths and non-enumerability");
    check(legacyGetter.call(legacyTarget, legacyKey, legacyRead) === undefined &&
          legacyKeyReads === 1, "legacy getter converts a borrowed key once and returns undefined");
    var publicDefine = Object.defineProperty;
    try {
        Object.defineProperty = function () { throw new Error("mutable public DefineProperty consulted"); };
        legacySetter.call(legacyTarget, "value", legacyWrite);
        legacyTarget.value = 42;
        check(legacyTarget.value === 42, "legacy accessors preserve their counterpart and original receiver");
    } finally { Object.defineProperty = publicDefine; }
    var invalidLegacyAccessor = false, invalidLegacyReceiver = false;
    try { legacyGetter.call(legacyTarget, legacyKey, 0); }
    catch (legacyAccessorError) { invalidLegacyAccessor = legacyAccessorError instanceof TypeError; }
    try { legacyGetter.call(null, legacyKey, legacyRead); }
    catch (legacyReceiverError) { invalidLegacyReceiver = legacyReceiverError instanceof TypeError; }
    check(invalidLegacyAccessor && invalidLegacyReceiver && legacyKeyReads === 1,
          "legacy accessor validation rejects bad callbacks/receivers before key conversion");
    var legacyMatch = /(left)|(right)/.exec("right");
    legacyMatch[0] = legacyMatch[2] = legacyMatch.input = "changed result";
    check(RegExp.lastMatch === "right" && RegExp.$1 === "" && RegExp.$2 === "right",
          "legacy result state does not alias the returned mutable match array");
    /no-match/.test("different input");
    check(RegExp.lastMatch === "right", "failed matching preserves the last successful result");
    /(keep)/.test("before keep after");
    RegExp.input = "replacement input";
    check(RegExp.input === "replacement input" && RegExp.leftContext === "before " &&
          RegExp.rightContext === " after", "legacy input setter does not replace the matched subject");
    check(RegExp["$&"] === "keep" && RegExp.lastParen === "keep",
          "legacy result aliases share the same successful state");
    var legacyCaptureDescriptor = Object.getOwnPropertyDescriptor(RegExp, "$1");
    check(legacyCaptureDescriptor.get.call({}) === "", "borrowed result getter returns empty state");
    var recompiled = /old/g, recompiledPrototype = Object.getPrototypeOf(recompiled);
    recompiled.extra = "preserved";
    recompiled.lastIndex = 12;
    check(recompiled.compile("new", "i") === recompiled && recompiled.source === "new" &&
          recompiled.ignoreCase && !recompiled.global && recompiled.lastIndex === 0 &&
          recompiled.test("NEW") && recompiled.extra === "preserved" &&
          Object.getPrototypeOf(recompiled) === recompiledPrototype,
          "recompilation publishes internal slots and mirrors without replacing receiver storage");
    var invalidRecompile = false;
    try { recompiled.compile("["); }
    catch (invalidPattern) { invalidRecompile = invalidPattern instanceof SyntaxError; }
    check(invalidRecompile && recompiled.source === "new", "invalid compilation leaves receiver unchanged");
    Object.defineProperty(recompiled, "lastIndex", {writable: false});
    var frozenRecompile = false;
    try { recompiled.compile("changed", "m"); }
    catch (frozenIndexError) { frozenRecompile = frozenIndexError instanceof TypeError; }
    check(frozenRecompile && recompiled.source === "changed" && recompiled.multiline &&
          recompiled.test("changed"), "frozen lastIndex rejects its write after pattern publication");
    var callbackRegExp = /test/g;
    var callbackReplacement = "test test".replace(callbackRegExp, function () {
        callbackRegExp.compile("string", "g");
        callbackRegExp.lastIndex = 23;
        return "replaced";
    });
    check(callbackReplacement === "replaced replaced" && callbackRegExp.source === "string" &&
          callbackRegExp.lastIndex === 23,
          "replacement callback may recompile its active RegExp without corrupting its plan");
    /* Standard-library operations keep their implementation primitives even
     * when application code replaces public globals and prototype methods. */
    var datePrototype = Date.prototype, stringPrototype = String.prototype;
    var functionPrototype = Function.prototype;
    check(datePrototype.toString !== datePrototype.toLocaleString &&
          datePrototype.toDateString !== datePrototype.toLocaleDateString &&
          datePrototype.toTimeString !== datePrototype.toLocaleTimeString,
          "locale Date methods are distinct built-in function objects");
    check(datePrototype.toGMTString === datePrototype.toUTCString,
          "legacy GMT method retains the specified UTC alias");
    var originalString = String, originalNumber = Number;
    var originalCharAt = stringPrototype.charAt, originalCharCodeAt = stringPrototype.charCodeAt;
    var originalGetTime = datePrototype.getTime, originalNow = Date.now;
    var originalCall = functionPrototype.call;
    var dateCall = originalCall.bind(originalCall);
    var originalFloor = Math.floor, originalAbs = Math.abs;
    var dateISO = "2000-02-29T13:14:15.016Z";
    var dateTime = Date.UTC(2000, 1, 29, 13, 14, 15, 16);
    function poisonedDatePrimitive() { throw new Error("Date read a replaced public primitive"); }
    try {
        stringPrototype.charAt = poisonedDatePrimitive;
        stringPrototype.charCodeAt = poisonedDatePrimitive;
        datePrototype.getTime = poisonedDatePrimitive;
        functionPrototype.call = poisonedDatePrimitive;
        Date.now = poisonedDatePrimitive;
        Math.floor = poisonedDatePrimitive;
        Math.abs = poisonedDatePrimitive;
        String = poisonedDatePrimitive;
        Number = poisonedDatePrimitive;
        check(Date.parse(dateISO) === dateTime,
              "Date parsing uses captured character and numeric primitives");
        var protectedDate = new Date(dateISO);
        check(dateCall(originalGetTime, protectedDate) === dateTime &&
              protectedDate.toISOString() === dateISO &&
              protectedDate.toJSON() === dateISO,
              "Date construction and ISO/toJSON formatting survive public replacement");
        check(typeof Date() === "string", "Date Call uses its internal clock");
    } finally {
        String = originalString;
        Number = originalNumber;
        Math.floor = originalFloor;
        Math.abs = originalAbs;
        Date.now = originalNow;
        functionPrototype.call = originalCall;
        datePrototype.getTime = originalGetTime;
        stringPrototype.charAt = originalCharAt;
        stringPrototype.charCodeAt = originalCharCodeAt;
    }
    check(JSON.stringify(protectedDate) === '"' + dateISO + '"',
          "normal JSON serialization observes the Date JSON method");
    var message = "object operations integration passed";
    if (typeof print === "function") print(message);
    else console.log(message);
}());
