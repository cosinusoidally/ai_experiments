# JSON correctness and large-input work

## Scope (2026-12-11)

Fix the unchanged ECMA JSON corpus in the standalone guest VM. Do not change
the corpus, increase its default watchdog, or recognize particular test inputs.
Date support is in scope only where serialization requires it. The existing
Date case in `ecma_5/JSON/stringify.js` passes without a Date implementation
change.

## Key enumeration

`Object.keys`, `Object.getOwnPropertyNames`, and JSON serialization now use
ascending canonical array-index names, followed by other string names in
insertion order. Index names range from `0` through `4294967294`; leading-zero
names and `4294967295` are ordinary strings. This matches the corpus and Node
ordering. ES5.1 itself does not prescribe the modern enumeration order.

The shared property-semantics module defines index ordering. The reference
runtime applies it to own-key results. The native implementation detects an
already ordered result during its existing property-count walk, allocating no
sort scratch in that case. Otherwise it reserves an integer ordinal vector
with the result allocation, heapsorts those ordinals, and applies their
permutation to the key vector. Original ordinals preserve string-name order.
It invokes no guest getters, callbacks, or collector during sorting. For-in
retains its existing per-owner insertion policy on both backends.

JSON captures the ordinary `Object.keys` implementation when its library is
initialized rather than maintaining an independent enumeration policy. The
runtime-backed adapter delegates to the same runtime own-key operation.

Numeric property reads on ordinary objects must fall back from the data-only
probe to ordinary lookup when encountering accessors. The standalone JSON
getter regression exposed this pre-existing missing transition. Getter
execution retains the original receiver.

## Validation and remaining work

The shared parser retains the next token code from whitespace scanning and
uses it directly in token/number recognition. Decimal scanning reads each
boundary once; exact integer accumulation retains the original-token binary64
conversion for fractional, exponential, and out-of-safe-integer-range values.
The token loop uses an explicit parent-container stack rather than recursive
value-parser activations. Only entering a container saves parent state;
primitive elements are recognized and attached in the same loop. Parsing
does not consume the JS call stack in proportion to JSON nesting. Reviver
traversal retains its existing separate callback traversal. Negative zero
remains negative zero.

Array growth uses the shared 3/2 policy, reuses physical record slack, and can
extend a frontier backing without retaining a second complete copy. Portable
backing replacement uses the memory layer's checked disjoint bulk copy. See
[arrays and arguments](data-structures.md#arrays-and-arguments).

- Node core suite: 15 guest programs, 324 assertions, plus its integration
  checks, passed with the ordering change.
- Standalone object-operations integration: passed with numeric getters,
  high sparse indices, own-key ordering, and JSON serialization checks.
- Initial whole-JSON run: 36 executed, 35 passed, one watchdog timeout
  (`ecma_5/JSON/parse-mega-huge-array.js`). These are focused results, not a new
  whole-ECMA acceptance total.
- The large-array test constructs a multi-megabyte string before parsing it.
  Its original diagnostic exhausted the worker's unchanged 128 MiB heap
  after the normal ten-second watchdog had already expired. With the array
  changes, it completes correctly under that same heap bound: 27.82 seconds
  in a diagnostic using a longer watchdog. This is not a normal-watchdog
  acceptance pass. Reducing the remaining nested-execution overhead remains
  outstanding; the normal ten-second watchdog has not changed.

Experiments with eager contiguous-string preparation and synchronous worker
slices did not materially improve this case and are not retained. The test
harness, its execution slices, and public VM APIs remain unchanged.

Native interpreter contract 156 invalidates images compiled before these
native implementation changes. Generated images and diagnostic logs belong
under ignored `artifacts/` and are not checked in.
