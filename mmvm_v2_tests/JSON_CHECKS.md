# Everyday JSON checks

## 2026-12-11 JSON bring-up checkpoint

The unchanged ECMA JSON directory currently runs **36 pass / zero failures /
zero timeouts / zero skips** under the ordinary standalone runner.
`stringify.js` is a new pass: own-key ordering and numeric accessor reads are
fixed. Its existing Date serialization assertion passes without changing
Date. The final large-array case passes in **7169.841 ms**, below the unchanged
ten-second watchdog and within the unchanged 128 MiB worker heap maximum.
The complete ECMA run confirms exactly two new passes and zero lost baseline
passes: **1094 pass / 235 fail (19 timeouts) / four existing skips / zero unrun**.
Implementation and ongoing measurements are in
[JSON bring-up](guest_vm/docs/json-bringup.md).

The shared parser now uses an explicit container stack. Array backing growth
uses a shared 3/2 policy, can extend at allocation frontiers, and uses checked
bulk copying on the reference path. These are general operations, not
recognition of test inputs. The bounded selection below still passes all
908 assertions under Node; current standalone/core checks are recorded in
the bring-up report. The accepted matrix column is `json157_2026_12_11`.

The standalone VM now runs the same character-by-character JSON parser and
serializer as the embedding implementation, using an adapter for ordinary
guest values rather than host callbacks. No host JSON implementation is used
by guest execution. Parsing validates number grammar, strings/escapes, arrays,
objects, whitespace and trailing input; duplicate object keys are defined as
ordinary writable/enumerable/configurable own data properties. Serialization
handles ordinary data, escaping, omitted functions/undefined, array nulls,
non-finite numbers and cycles.

This is deliberately not a complete JSON conformance claim. The shared codec
now implements reviver traversal, function/array replacers, indentation,
boxed-value conversion and `toJSON` calls. The ECMA corpus exercises those
features beyond the bounded default selection below; its remaining failures
are recorded in [ECMA_TESTS_STATUS.md](ECMA_TESTS_STATUS.md). Exhaustive
number-to-string conformance and all surrounding VM object semantics are not
claimed complete. There are no SpiderMonkey-specific JSON semantics or
modern JSON extensions.

## Running the bounded checks

Run from `mmvm_v2_tests`:

```sh
# Black-box reference using stock Node's JSON implementation.
node json_runner.js --reference

# Our codec, in fresh Node contexts using the same unchanged assertions.
node json_runner.js

# Guest execution, without requiring Node.
LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_runner.js json_runner.js

# Standalone execution using a freshly built current snapshot.
./artifacts/js_runner.exe artifacts/snap json_runner.js
```

The default selection is 12 modest JSON integration files from the read-only
`../../js_tests/tests/ecma_5/JSON` directory: primitives and nested data,
invalid numeric/octal syntax, truncated arrays/objects/escapes, trailing
commas, control characters, escaping, omitted elements and missing arguments.
Stock Node, our codec in Node, the js_min-hosted guest and the standalone
image each pass **908 assertions** in those files.
This runner's default is a selected subset; the separate full ECMA run also
confirms all 36 external JSON test files pass.
The multi-million-element stress test and optional JSON-feature tests are
not part of this bounded selection; they remain in the full ECMA run.
Individual external filenames may be supplied
to the runner to investigate additional cases; failures are reported, not
silently treated as passing.

The adapter supplies `assertEq`, `reportCompare`, and `testJSON`. The latter
preserves the external harness's four whitespace variants and exact
parse/SyntaxError acceptance checks, but does not stringify caught Error
objects solely to construct messages for successful assertions. This avoids
turning JSON rejection checks into unrelated native Error coercion checks.
External test sources are loaded unchanged; no files under `js_tests` are
rewritten. No SpiderMonkey GC hooks or extensions are emulated. The local
Test262 import only has chapters 6, 7 and 9–13; it does not include ES5.1's
JSON chapter 15.12.

Node is an optional reference and test host, not an implementation dependency.
Its modern behavior is not the specification for ES5.1 differences such as
lone-surrogate serialization. The functional checks use ES3-compatible
source and need no npm packages, Python or downloads.
