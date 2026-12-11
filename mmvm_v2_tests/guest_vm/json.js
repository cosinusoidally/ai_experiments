/* ES5 JSON support that converts directly between text and guest-heap values.
 * The parser intentionally performs character-by-character scanning so it is
 * usable by the ES3-era shell and does not depend on host JSON objects. */
(function (root) {
    function JSONSupport(runtime) {
        this.runtime = runtime;
        this.values = runtime ? runtimeValues(runtime) : ordinaryValues;
        if (runtime) this.install();
    }

    /* One parser/serializer, with only the value representation abstracted.
     * When this module executes inside the VM, ordinary JS objects already
     * are guest-heap values and none of these operations crosses to a host. */
    var objectClass = Object.prototype.toString;
    var booleanValue = Boolean.prototype.valueOf;
    var objectKeys = Object.keys;
    /* Decimal accumulation is exact within the consecutive binary64 integer
     * range. Larger integers, fractions and exponents retain full conversion
     * from the original token, never from a rounded intermediate value. */
    var MAX_EXACT_JSON_INTEGER = 9007199254740991;
    var ordinaryValues = {
        toString: function (value) { return String(value); },
        toNumber: function (value) { return Number(value); },
        callable: function (value) { return typeof value === "function"; },
        call: function (fn, receiver, args) { return fn.apply(receiver, args); },
        remove: function (object, key) { delete object[key]; },
        propertyName: function (value) {
            if (typeof value === "string" || typeof value === "number") return String(value);
            if (value !== null && typeof value === "object") {
                var kind = objectClass.call(value);
                if (kind === "[object Number]" || kind === "[object String]") return String(value);
            }
            return undefined;
        },
        unbox: function (value) {
            var kind = objectClass.call(value);
            if (kind === "[object Number]") return Number(value);
            if (kind === "[object String]") return String(value);
            if (kind === "[object Boolean]") return booleanValue.call(value);
            return value;
        },
        makeObject: function () { return {}; },
        makeArray: function () { return []; },
        arrayLength: function (array) { return array.length; },
        arrayGet: function (array, index) { return array[index]; },
        arraySet: function (array, index, value) { array[index] = value; },
        getProperty: function (object, key) { return object[key]; },
        defineProperty: function (object, key, value) {
            Object.defineProperty(object, key, {value: value,
                writable: true, enumerable: true, configurable: true});
        },
        identity: function (object) { return object; },
        kind: function (value) {
            if (typeof value === "function") return "function";
            return Array.isArray(value) ? "array" : "object";
        },
        keys: function (object) {
            if (typeof objectKeys === "function") return objectKeys(object);
            var keys = [], key;
            for (key in object) {
                if (Object.prototype.hasOwnProperty.call(object, key)) keys.push(key);
            }
            var policy = root.GuestVMPropertySemanticsKernel;
            return policy ? policy.orderOwnKeys(keys) : keys;
        }
    };

    function runtimeValues(runtime) {
        var dataAttributes = runtime.heapRecords.constructor.Attributes.DEFAULT;
        return {
            toString: function (value) { return runtime.toString(value); },
            toNumber: function (value) { return runtime.toNumber(value); },
            callable: function (value) { return runtime.typeOf(value) === "function"; },
            call: function (fn, receiver, args) { return runtime.invokePropertyFunction(fn, receiver, args); },
            remove: function (object, key) { runtime.deleteProperty(object, key, false); },
            propertyName: function (value) {
                if (typeof value === "string" || typeof value === "number") return runtime.toString(value);
                var boxed = runtime.primitiveWrapperValue(value);
                if (boxed.found && (typeof boxed.value === "string" || typeof boxed.value === "number")) {
                    return runtime.toString(value);
                }
                return undefined;
            },
            unbox: function (value) {
                var boxed = runtime.primitiveWrapperValue(value);
                if (!boxed.found) return value;
                if (typeof boxed.value === "number") return runtime.toNumber(value);
                if (typeof boxed.value === "string") return runtime.toString(value);
                return boxed.value;
            },
            makeObject: function () { return runtime.makeObject(); },
            makeArray: function () { return runtime.makeArray(); },
            arrayLength: function (array) { return runtime.arrayLength(array); },
            arrayGet: function (array, index) { return runtime.arrayGet(array, index); },
            arraySet: function (array, index, value) { runtime.arraySet(array, index, value); },
            getProperty: function (object, key) { return runtime.getProperty(object, key); },
            defineProperty: function (object, key, value) {
                runtime.defineDataProperty(object, key, value, dataAttributes);
            },
            identity: function (object) { return object.heapAddress; },
            kind: function (value) {
                if (!value || !value.guestType) return "unsupported";
                if (value.guestType === "function" || value.guestType === "bytecodeFunction") return "function";
                return value.guestType === "array" ? "array" : "object";
            },
            keys: function (object) { return runtime.keys(object); }
        };
    }

    JSONSupport.forValues = function () { return new JSONSupport(null); };

    JSONSupport.prototype.install = function () {
        var support = this;
        var json = this.runtime.makeObject();
        this.runtime.defineBuiltinProperty(json, "parse",
            this.runtime.makeNativeFunction("JSON.parse", function (receiver, args) {
                return support.parse(args[0], args[1]);
            }));
        this.runtime.defineBuiltinProperty(json, "stringify",
            this.runtime.makeNativeFunction("JSON.stringify", function (receiver, args) {
                return support.stringify(args[0], args[1], args[2]);
            }));
        this.runtime.setGlobal("JSON", json);
    };

    JSONSupport.prototype.parse = function (text, reviver) {
        var support = this;
        text = support.values.toString(text);
        var position = 0;
        function fail() {
            throw new SyntaxError("invalid JSON at character " + position);
        }
        function space() {
            var code = text.charCodeAt(position);
            while (code === 32 || code === 9 || code === 10 || code === 13) {
                code = text.charCodeAt(++position);
            }
            return code;
        }
        function stringValue() {
            if (text.charAt(position++) !== '"') fail();
            var result = "";
            while (position < text.length) {
                var character = text.charAt(position++);
                if (character === '"') return result;
                if (character === "\\") {
                    if (position >= text.length) fail();
                    character = text.charAt(position++);
                    if (character === '"' || character === "\\" || character === "/") {
                        result += character;
                    } else if (character === "b") result += "\b";
                    else if (character === "f") result += "\f";
                    else if (character === "n") result += "\n";
                    else if (character === "r") result += "\r";
                    else if (character === "t") result += "\t";
                    else if (character === "u") {
                        var value = 0;
                        var digitIndex = 0;
                        while (digitIndex < 4) {
                            if (position >= text.length) fail();
                            var code = text.charCodeAt(position++);
                            var digit = code >= 48 && code <= 57 ? code - 48 :
                                code >= 65 && code <= 70 ? code - 55 :
                                code >= 97 && code <= 102 ? code - 87 : -1;
                            if (digit < 0) fail();
                            value = value * 16 + digit;
                            digitIndex++;
                        }
                        result += String.fromCharCode(value);
                    } else fail();
                } else {
                    if (character.charCodeAt(0) < 32) fail();
                    result += character;
                }
            }
            fail();
        }
        function objectKey() {
            if (space() !== 34) fail(); // quote
            var name = stringValue();
            if (space() !== 58) fail(); // colon
            position++;
            return name;
        }
        /* Only containers need saved parser state. Primitive elements stay
         * in this one token loop; they do not allocate recursive parser
         * activations. The explicit parent stack also bounds JS call depth
         * independently of JSON nesting depth. */
        var parents = null, container = null, arrayContainer = false;
        var arrayIndex = 0, key, result, finished = false;
        function finishContainer() {
            var completed = container, parent = parents;
            parents = parent.parent;
            container = parent.container;
            arrayContainer = parent.arrayMode;
            arrayIndex = parent.index;
            key = parent.key;
            return completed;
        }
        while (!finished) {
            var code = space(), item, boundaryReady = false;
            if (code === 34) item = stringValue(); // quote
            else if (code === 91 || code === 123) { // [ or {
                /* Private linked frames use only literal own fields, never
                 * user-replaceable Array.prototype.push/pop methods. */
                parents = {parent: parents, container: container, arrayMode: arrayContainer,
                    index: arrayIndex, key: key};
                arrayContainer = code === 91;
                container = arrayContainer ? support.values.makeArray() : support.values.makeObject();
                arrayIndex = 0;
                position++;
                if (space() === (arrayContainer ? 93 : 125)) { // ] or }
                    position++;
                    item = finishContainer();
                } else {
                    if (!arrayContainer) key = objectKey();
                    continue;
                }
            } else if (code === 116 && text.substring(position, position + 4) === "true") {
                position += 4;
                item = true;
            } else if (code === 102 && text.substring(position, position + 5) === "false") {
                position += 5;
                item = false;
            } else if (code === 110 && text.substring(position, position + 4) === "null") {
                position += 4;
                item = null;
            } else {
                /* The remaining token must be a JSON number. */
                var start = position;
                var negative = code === 45; // minus
                var integer = 0, integerOnly = true;
                if (negative) code = text.charCodeAt(++position);
                if (code === 48) code = text.charCodeAt(++position); // zero
                else {
                    if (!(code >= 49 && code <= 57)) fail();
                    while (code >= 48 && code <= 57) {
                        integer = integer * 10 + (code - 48);
                        code = text.charCodeAt(++position);
                    }
                }
                if (code === 46) { // decimal point
                    integerOnly = false;
                    code = text.charCodeAt(++position);
                    if (!(code >= 48 && code <= 57)) fail();
                    while (code >= 48 && code <= 57) code = text.charCodeAt(++position);
                }
                if (code === 101 || code === 69) { // e or E
                    integerOnly = false;
                    code = text.charCodeAt(++position);
                    if (code === 43 || code === 45) code = text.charCodeAt(++position);
                    if (!(code >= 48 && code <= 57)) fail();
                    while (code >= 48 && code <= 57) code = text.charCodeAt(++position);
                }
                item = integerOnly && integer <= MAX_EXACT_JSON_INTEGER ?
                    (negative ? -integer : integer) : Number(text.substring(start, position));
                /* Number recognition already read its terminating code unit.
                 * Reuse grammatical delimiters; whitespace and malformed
                 * boundaries still go through the ordinary scanner below. */
                boundaryReady = code === 44 || code === 93 || code === 125;
            }
            /* Attach a completed value, closing as many enclosing containers
             * as necessary before expecting the next value token. */
            while (true) {
                if (container === null) {
                    result = item;
                    finished = true;
                    break;
                }
                if (arrayContainer) support.values.arraySet(container, arrayIndex++, item);
                else support.values.defineProperty(container, key, item);
                if (!boundaryReady) code = space();
                boundaryReady = false;
                position++;
                if (code === (arrayContainer ? 93 : 125)) { // ] or }
                    item = finishContainer();
                    continue;
                }
                if (code !== 44) fail(); // comma
                if (!arrayContainer) key = objectKey();
                break;
            }
        }
        space();
        if (position !== text.length) fail();
        if (support.values.callable(reviver)) {
            var holder = support.values.makeObject();
            support.values.defineProperty(holder, "", result);
            function walk(object, key) {
                var item = support.values.getProperty(object, key);
                var kind = support.values.kind(item), index, child, replacement;
                if (item !== null && typeof item === "object" && kind !== "unsupported") {
                    if (kind === "array") {
                        var length = support.values.arrayLength(item);
                        for (index = 0; index < length; index++) {
                            child = String(index);
                            replacement = walk(item, child);
                            if (replacement === undefined) support.values.remove(item, child);
                            else support.values.defineProperty(item, child, replacement);
                        }
                    } else {
                        var list = support.values.keys(item);
                        for (index = 0; index < support.values.arrayLength(list); index++) {
                            child = support.values.arrayGet(list, index);
                            replacement = walk(item, child);
                            if (replacement === undefined) support.values.remove(item, child);
                            else support.values.defineProperty(item, child, replacement);
                        }
                    }
                }
                return support.values.call(reviver, object, [key, item]);
            }
            return walk(holder, "");
        }
        return result;
    };

    JSONSupport.prototype.stringify = function (value, replacer, space) {
        var support = this;
        var active = [];
        var replacerFunction = support.values.callable(replacer);
        var propertyList = null, gap = "", indent = "";
        if (!replacerFunction && replacer !== null && support.values.kind(replacer) === "array") {
            propertyList = [];
            var length = support.values.arrayLength(replacer);
            for (var listIndex = 0; listIndex < length; listIndex++) {
                /* Replacer names use ToString on the original boxed value,
                 * not ToNumber followed by ToString. Overrides of toString
                 * and valueOf must therefore retain their normal ordering. */
                var entry = support.values.propertyName(support.values.arrayGet(replacer, listIndex));
                if (entry === undefined) continue;
                var duplicate = false;
                for (var earlier = 0; earlier < propertyList.length; earlier++) {
                    if (propertyList[earlier] === entry) duplicate = true;
                }
                if (!duplicate) propertyList.push(entry);
            }
        }
        space = support.values.unbox(space);
        if (typeof space === "number") {
            var spaces = Math.min(10, Math.max(0, Math.floor(space)));
            for (var gapIndex = 0; gapIndex < spaces; gapIndex++) gap += " ";
        } else if (typeof space === "string") gap = space.substring(0, 10);
        function quote(text) {
            text = String(text);
            var result = '"';
            var index = 0;
            while (index < text.length) {
                var code = text.charCodeAt(index++);
                if (code === 34) result += '\\"';
                else if (code === 92) result += "\\\\";
                else if (code === 8) result += "\\b";
                else if (code === 9) result += "\\t";
                else if (code === 10) result += "\\n";
                else if (code === 12) result += "\\f";
                else if (code === 13) result += "\\r";
                else if (code < 32) {
                    var hex = code.toString(16);
                    while (hex.length < 4) hex = "0" + hex;
                    result += "\\u" + hex;
                } else result += String.fromCharCode(code);
            }
            return result + '"';
        }
        function encode(holder, key) {
            var item = support.values.getProperty(holder, key);
            if (item !== null && (typeof item === "object" || typeof item === "function")) {
                var toJSON = support.values.getProperty(item, "toJSON");
                if (support.values.callable(toJSON)) item = support.values.call(toJSON, item, [key]);
            }
            if (replacerFunction) item = support.values.call(replacer, holder, [key, item]);
            item = support.values.unbox(item);
            if (item === null) return "null";
            if (typeof item === "string") return quote(item);
            if (typeof item === "number") return item === item && item !== Infinity && item !== -Infinity ? String(item) : "null";
            if (typeof item === "boolean") return item ? "true" : "false";
            if (item === undefined) return undefined;
            var kind = support.values.kind(item);
            if (kind === "function") {
                return undefined;
            }
            if (kind === "unsupported") return undefined;
            var identity = support.values.identity(item);
            var activeIndex = 0;
            while (activeIndex < active.length) {
                if (active[activeIndex++] === identity) {
                    throw new TypeError("cyclic object value");
                }
            }
            active.push(identity);
            var previousIndent = indent;
            indent += gap;
            var parts = [];
            var index;
            if (kind === "array") {
                index = 0;
                var arrayLength = support.values.arrayLength(item);
                while (index < arrayLength) {
                    var element = encode(item, String(index++));
                    parts.push(element === undefined ? "null" : element);
                }
                active.pop();
                var arrayText = !parts.length ? "[]" : gap ?
                    "[\n" + indent + parts.join(",\n" + indent) + "\n" + previousIndent + "]" : "[" + parts.join(",") + "]";
                indent = previousIndent;
                return arrayText;
            }
            var keys = propertyList || support.values.keys(item);
            var keyCount = propertyList ? keys.length : support.values.arrayLength(keys);
            index = 0;
            while (index < keyCount) {
                var propertyKey = propertyList ? keys[index++] : support.values.arrayGet(keys, index++);
                var encoded = encode(item, propertyKey);
                if (encoded !== undefined) parts.push(quote(propertyKey) + (gap ? ": " : ":") + encoded);
            }
            active.pop();
            var objectText = !parts.length ? "{}" : gap ?
                "{\n" + indent + parts.join(",\n" + indent) + "\n" + previousIndent + "}" : "{" + parts.join(",") + "}";
            indent = previousIndent;
            return objectText;
        }
        var rootHolder = support.values.makeObject();
        support.values.defineProperty(rootHolder, "", value);
        return encode(rootHolder, "");
    };

    root.GuestVMJSONSupport = JSONSupport;
    if (typeof module !== "undefined" && module.exports) module.exports = JSONSupport;
}(this));
