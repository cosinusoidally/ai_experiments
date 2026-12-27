# Contract 178: cache-first lookup and acceptance

Started 27 December 2026. This continues the compatibility/index work without
promoting [contract 176](full-cycle-176.md) or [contract 177](full-cycle-177.md)
to full acceptance. External tests, demos, limits and default skips are unchanged.
All heavy jobs run serially; generated receipts stay under `artifacts/`.

## Lookup correction

Prototype lookup formerly prepared an optional index before trying positive
slot hints. That added work even for an already valid inherited hit, and the
following ordinary lookup could prepare the same index again. The common
cached lookup now receives the role's explicit minimum threshold and probes
hints first. Index preparation occurs only on a miss through the shared
indexed fallback. The ordinary/prototype thresholds remain 32/four; no new
negative cache, builtin identity case or extra object-layout field is added.

The shared owner-resolver factory composes an initial-own lookup with one
ancestor traversal. Portable lookup similarly tries its guarded cached entry
before preparing an index after a miss. The composition is ordinary JS,
with named kernel dependencies, not special compile-time local-variable
semantics. Both backends compile the same algorithm.

## Completed working-point checks

- Node core: 15 programs / 376 assertions, passing.
- Direct standalone object integration passes with its packaging input
  renamed away, including native-shaped guest-builtin getters/setters,
  recompilation, replacement callbacks and indexed mutation.
- Structural GC: 24 rounds / 30 audits, 169327 edges, 425 property-index and
  57 binding-index audits, 86 embedding collections; maximum bump 515664
  under the unchanged 8 MiB cap.
- Adjacent same-session heavy lexical control, unchanged
  `ch07/7.8/7.8.5/S7.8.5_A1.1_T2.js`: old contract-172 image **61558.944 ms**,
  current image **61414.813 ms**, both passing. This pair is effectively flat.
  The preceding 70492.488 ms current-image sample remains recorded, rather
  than silently discarded or mixed into an adjacent comparison.

Receipts: `parity178-node-core-fixed.log`, `parity178-direct-objects.log`,
`parity178-gc.log`, and `parity178-heavy-{old-control,fresh}.{log,time}`.
The paired command walls are 80.14/80.68 seconds and peak RSS 140892/154676 KiB;
the complete-process peak is higher, not claimed as memory parity from the
matching execution times. An initial graph-arity check caught two missed
internal callers during the explicit-threshold refactor; corrected core runs
are the accepted working-point receipts.

## Outstanding final acceptance

Source-build identity is in progress. Still required: five-host snapshot and
Node/cscript PE identity with guarded WSH memory; both full Linux launcher
queues (core/apps/Test262/ECMA/all fifteen stock Octane groups/self-build);
additional program/I/O/network/packaging gates; Wine Test262 and shell/HTTP;
original-tree Linux/Wine mishmashvm clean bootstraps and bounded SDL test(16)
including `i`. Do not inherit the earlier images' completed results.
