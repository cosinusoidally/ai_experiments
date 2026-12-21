/* Harness-only compatibility for this JS-Interpreter revision. ES3 syntax.
 * Install in the OUTER realm before loading the external classic scripts.
 * This is an ES5-flags subset, not support for later RegExp flag features.
 */
(function (root) {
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
    /* The standalone guest exposes encodeURI but cannot execute its native
     * binding yet. Select this workaround explicitly by the guest FFI marker;
     * do not probe it by calling a function that would terminate the process.
     * Leave Node's implementation and ordinary interpreted realms untouched. */
    if (typeof get_dlsym === "function") {
        var reserved = {"%3B": ";", "%2F": "/", "%3F": "?", "%3A": ":",
            "%40": "@", "%26": "&", "%3D": "=", "%2B": "+",
            "%24": "$", "%2C": ",", "%23": "#"};
        Object.defineProperty(root, "encodeURI", {
            configurable: true,
            enumerable: false,
            writable: true,
            value: function encodeURI(value) {
                return encodeURIComponent(value).replace(
                    /%3B|%2F|%3F|%3A|%40|%26|%3D|%2B|%24|%2C|%23/g,
                    function (escape) { return reserved[escape]; });
            }
        });
    }
}(this));
