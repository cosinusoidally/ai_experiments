/* Small parse-only ES5 fixture: declarations, objects and control flow. */
function summarize(items) {
    "use strict";
    var result = {total: 0, seen: 0, names: [],
        get count() { return this.names.length; }};
    var pattern = /^([a-z]+):(\d+)$/i;
    for (var i = 0; i < items.length; i++) {
        var match = pattern.exec(items[i]);
        if (!match) continue;
        try {
            switch (match[1].toLowerCase()) {
                case "skip": break;
                case "bad": throw new Error("bad item");
                default:
                    result.total += parseInt(match[2], 10);
                    result.names.push(match[1]);
            }
        } catch (error) {
            result.names.push("error:" + error.message);
        } finally {
            result.seen++;
        }
    }
    return {
        total: result.total,
        count: result.count,
        seen: result.seen,
        label: result.total > 10 ? "large" : "small",
        names: result.names.map(function(name) { return name.toUpperCase(); })
    };
}
var summary = summarize(["apple:3", "skip:9", "bad:1", "pear:12"]);
summary.total;
