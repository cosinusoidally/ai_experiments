/* Harness-only compatibility for this JS-Interpreter revision. ES3 syntax.
 * Install in the OUTER realm before loading the external classic scripts.
 * This is an ES5-flags subset, not support for later RegExp flag features.
 */
(function () {
    if (!Object.getOwnPropertyDescriptor(RegExp.prototype, "flags")) {
        Object.defineProperty(RegExp.prototype, "flags", {
            configurable: true,
            enumerable: false,
            get: function () {
                var flags = "";
                if (this.global) flags += "g";
                if (this.ignoreCase) flags += "i";
                if (this.multiline) flags += "m";
                return flags;
            }
        });
    }
}());
