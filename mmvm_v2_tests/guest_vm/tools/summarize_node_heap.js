/* Read Node built-in .heapprofile or .heapsnapshot, without addons.
 * node guest_vm/tools/summarize_node_heap.js AFTER.heapprofile [BEFORE.heapprofile]
 * node guest_vm/tools/summarize_node_heap.js FILE.heapsnapshot
 * Allocation samples include collected objects when enabled by the recorder.
 * Snapshot self sizes are live sizes after snapshot-triggered GC. Root paths
 * below are shortest strong-edge paths, NOT dominator/retained-size estimates.
 * String contents are never printed. Raw profiles remain local artifacts.
 */
(function () {
    var fs = require("fs"), path = require("path"), args = process.argv.slice(2);
    if (!args.length) throw new Error("expected PROFILE_OR_SNAPSHOT [BEFORE_PROFILE]");
    var input = JSON.parse(fs.readFileSync(args[0], "utf8"));
    var TOP = 25, MAX_PATH = 24, LABEL_BYTES = 100;
    function sorted(map) {
        var rows = [], key;
        for (key in map) if (Object.prototype.hasOwnProperty.call(map, key)) rows.push(map[key]);
        rows.sort(function (a, b) { return b.bytes - a.bytes; });
        return rows;
    }
    function source(url) {
        var at = url.indexOf("/guest_vm/");
        if (at >= 0) return url.substring(at + 1);
        if (url.indexOf("file://") === 0) url = url.substring(7);
        if (url.indexOf(process.cwd() + path.sep) === 0) return path.relative(process.cwd(), url);
        return url;
    }
    function count(map, label, bytes) {
        var key = "$" + label;
        if (!map[key]) map[key] = {name: label, bytes: 0, count: 0};
        map[key].bytes += bytes; map[key].count++;
    }
    function sampleNodes(profile) {
        var result = {}, stack = [{node: profile.head, parent: null}];
        while (stack.length) {
            var current = stack.pop(), node = current.node;
            result["$" + node.id] = {node: node, parent: current.parent};
            for (var i = 0; i < node.children.length; i++) stack.push({node: node.children[i], parent: node.id});
        }
        return result;
    }
    function allocationSummary(profile, before) {
        var nodes = sampleNodes(profile), previous = before ? sampleNodes(before) : {};
        var leaves = {}, modules = {}, chains = [], total = 0, observerBytes = 0, decreased = 0;
        for (var key in nodes) if (Object.prototype.hasOwnProperty.call(nodes, key)) {
            var entry = nodes[key], bytes = entry.node.selfSize -
                (previous[key] ? previous[key].node.selfSize : 0);
            if (bytes < 0) { decreased++; continue; }
            if (!bytes) continue;
            total += bytes;
            var chain = [], cursor = entry, observer = false, projectModule = null;
            while (cursor) {
                var frame = cursor.node.callFrame, url = source(frame.url || "");
                /* An observer wrapper can be an ancestor of real build work
                 * (Module._load in particular). Only classify observer work
                 * before reaching the nearest actual project frame. */
                if (!projectModule && (url.indexOf("guest_vm/tools/profile_node_build_") === 0 || url === "node:inspector")) observer = true;
                if (!projectModule && url.indexOf("guest_vm/") === 0) projectModule = url;
                chain.push((frame.functionName || "<anonymous>") + " @ " + url + ":" + (frame.lineNumber + 1));
                cursor = nodes["$" + cursor.parent];
            }
            if (observer) { observerBytes += bytes; continue; }
            var leaf = entry.node.callFrame;
            count(leaves, (leaf.functionName || "<anonymous>") + " @ " + source(leaf.url || "") + ":" + (leaf.lineNumber + 1), bytes);
            count(modules, projectModule || source(leaf.url || "") || "native/unknown", bytes);
            chains.push({bytes: bytes, stack: chain});
        }
        chains.sort(function (a, b) { return b.bytes - a.bytes; });
        return {kind: before ? "sampled allocation delta" : "sampled allocations",
            totalSampledBytes: total, observerSampledBytes: observerBytes,
            decreasingNodes: decreased, modules: sorted(modules),
            largestLeaves: sorted(leaves).slice(0, TOP), largestStacks: chains.slice(0, TOP)};
    }
    function snapshotSummary(snapshot) {
        var meta = snapshot.snapshot.meta, nodes = snapshot.nodes, edges = snapshot.edges;
        var fields = meta.node_fields, edgeFields = meta.edge_fields;
        var stride = fields.length, edgeStride = edgeFields.length;
        var typeField = fields.indexOf("type"), nameField = fields.indexOf("name");
        var sizeField = fields.indexOf("self_size"), countField = fields.indexOf("edge_count");
        var edgeTypeField = edgeFields.indexOf("type"), edgeNameField = edgeFields.indexOf("name_or_index");
        var targetField = edgeFields.indexOf("to_node");
        if (Math.min(typeField, nameField, sizeField, countField, edgeTypeField, edgeNameField, targetField) < 0) {
            throw new Error("unsupported heap snapshot fields");
        }
        var typeNames = meta.node_types[typeField], edgeNames = meta.edge_types[edgeTypeField];
        var length = nodes.length / stride, starts = new Uint32Array(length + 1);
        var parent = new Int32Array(length), parentEdge = new Int32Array(length), queue = new Uint32Array(length);
        function nodeType(index) { return typeNames[nodes[index * stride + typeField]]; }
        function nodeName(index) { return snapshot.strings[nodes[index * stride + nameField]]; }
        function nodeSize(index) { return nodes[index * stride + sizeField]; }
        function edgeType(at) { return edgeNames[edges[at + edgeTypeField]]; }
        function edgeTarget(at) { return edges[at + targetField] / stride; }
        function edgeName(at) {
            var type = edgeType(at), value = edges[at + edgeNameField];
            return type === "element" || type === "hidden" ? "[" + value + "]" : snapshot.strings[value];
        }
        function label(index) {
            var type = nodeType(index), name = nodeName(index);
            if (type.indexOf("string") >= 0) return type + " (content omitted)";
            return type + " " + name.substring(0, LABEL_BYTES);
        }
        var types = {}, constructors = {}, total = 0, biggest = [], position = 0, i;
        for (i = 0; i < length; i++) {
            starts[i] = position;
            position += nodes[i * stride + countField] * edgeStride;
            parent[i] = -1; parentEdge[i] = -1;
            var bytes = nodeSize(i), type = nodeType(i);
            total += bytes; count(types, type, bytes);
            if (type === "object" || type === "array" || type === "native") count(constructors, label(i), bytes);
            if (bytes >= 32768) biggest.push({index: i, bytes: bytes});
        }
        starts[length] = position;
        if (position !== edges.length) throw new Error("heap edge count mismatch");
        /* No invented ownership or double-counted descendant sums. Find one
         * shortest path through actual nonweak, nonshortcut graph edges. */
        parent[0] = 0; queue[0] = 0;
        var head = 0, tail = 1;
        while (head < tail) {
            var from = queue[head++];
            for (var at = starts[from]; at < starts[from + 1]; at += edgeStride) {
                var kind = edgeType(at), to = edgeTarget(at);
                if (kind === "weak" || kind === "shortcut" || parent[to] !== -1) continue;
                parent[to] = from; parentEdge[to] = at; queue[tail++] = to;
            }
        }
        biggest.sort(function (a, b) { return b.bytes - a.bytes; });
        var paths = biggest.slice(0, TOP).map(function (entry) {
            var index = entry.index, result = [], hops = 0;
            while (index && parent[index] !== -1 && hops++ < MAX_PATH) {
                result.push({via: edgeName(parentEdge[index]), node: label(index)});
                index = parent[index];
            }
            result.reverse();
            return {bytes: entry.bytes, node: label(entry.index), rootPath: result,
                reachedRoot: index === 0, truncated: hops >= MAX_PATH};
        });
        return {kind: "live snapshot self sizes", nodes: length, totalSelfBytes: total,
            strongReachableNodes: tail, types: sorted(types),
            constructorsAndBackingKinds: sorted(constructors).slice(0, TOP), largestNodes: paths};
    }
    var report = input.snapshot ? snapshotSummary(input) : allocationSummary(input,
        args[1] ? JSON.parse(fs.readFileSync(args[1], "utf8")) : null);
    console.log(JSON.stringify(report, null, 2));
}());
