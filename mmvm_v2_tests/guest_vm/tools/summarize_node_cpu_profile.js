/* Summarize Node --cpu-prof JSON using weighted samples, not hit counts.
 * Usage: node guest_vm/tools/summarize_node_cpu_profile.js INPUT.cpuprofile
 * Writes JSON to stdout; redirect it to artifacts/ to retain a report.
 */
(function () {
    var fs = require("fs"), filename = process.argv[2];
    if (process.argv.length !== 3) throw new Error("expected one CPU profile filename");
    var profile = JSON.parse(fs.readFileSync(filename, "utf8"));
    var nodes = {}, parents = {}, groups = {}, total = 0;
    var index, node, key, frame;
    function label(frame) {
        return (frame.functionName || "(anonymous)") + " @ " +
            (frame.url || "(runtime)") + ":" + (frame.lineNumber + 1);
    }
    for (index = 0; index < profile.nodes.length; index++) {
        node = profile.nodes[index]; nodes[node.id] = node;
        key = label(node.callFrame);
        if (!groups[key]) groups[key] = {function: key, self: 0, inclusive: 0};
        var children = node.children || [];
        for (var child = 0; child < children.length; child++) parents[children[child]] = node.id;
    }
    var samples = profile.samples || [], deltas = profile.timeDeltas || [];
    if (samples.length !== deltas.length) throw new Error("sample/delta count mismatch");
    for (index = 0; index < samples.length; index++) {
        var id = samples[index], weight = deltas[index];
        total += weight;
        groups[label(nodes[id].callFrame)].self += weight;
        /* Recursion/context copies must not multiply a function's inclusive time. */
        var seen = {};
        while (id !== undefined) {
            key = label(nodes[id].callFrame);
            if (!seen[key]) { groups[key].inclusive += weight; seen[key] = true; }
            id = parents[id];
        }
    }
    var entries = [];
    for (key in groups) {
        var group = groups[key];
        if (group.inclusive) entries.push({function: key,
            selfMilliseconds: group.self / 1000,
            selfPercent: group.self * 100 / total,
            inclusiveMilliseconds: group.inclusive / 1000,
            inclusivePercent: group.inclusive * 100 / total});
    }
    var self = entries.slice().sort(function (a, b) { return b.selfMilliseconds - a.selfMilliseconds; });
    var inclusive = entries.slice().sort(function (a, b) { return b.inclusiveMilliseconds - a.inclusiveMilliseconds; });
    console.log(JSON.stringify({sampleCount: samples.length,
        weightedSampleMilliseconds: total / 1000,
        profileDurationMilliseconds: (profile.endTime - profile.startTime) / 1000,
        self: self, inclusive: inclusive}, null, 2));
}());
