# General VM recovery and ECMA parity batch

Started 31 December 2026 after the completed contract-184 cycle. Work is in
progress; focused checks below do not inherit broad acceptance from that image.
Keep external tests, demos and JS-Interpreter unchanged. No moving GC, threads,
larger heap, workload cache, timeout change or new default exclusion.

## Priorities

1. Address measured general CPU/memory costs, not benchmark-specific behavior.
2. Fix the numeric boundary in `ecma_5/Date/timeclip.js`, which fails before
   invoking Date, and the array/string coercion in
   `ecma_3/extensions/regress-430740.js`.
3. Use existing higher-level cases during implementation, then run the full
   passing-set/benchmark/build/application gates on the stable batch.

## Contract 185: strict vector search

The unchanged JS-Interpreter serializer's ES5 fallback exposes an ordinary
Array.indexOf cost. A 12-second native profile, after eight seconds of warmup,
collects 1189 samples: 76.8% in strictValueCellsEqualKernel and 9.5% in
arrayIntrinsicKernel. Published guest frames locate objectHunt_'s array search.
The ES6 Map path on Node is not used as a replacement or added to the guest.

`findStrictValueInVectorKernel` classifies the immutable search value once.
Non-string references need identity only; the loop checks cell tag and handle
without calling generic strict equality for each element. Strings and numeric
values retain the shared comparison, including NaN, signed zero and mixed
integer/double representation. Holes remain skipped. The enclosing guarded
array path and argument conversion are unchanged. There is no allocation,
callback, retained search index or heap-layout change.

Focused results on the same unchanged self-image workload:

- Generation: **68.48 -> 19.49 s**, RSS **219136 -> 219520 KiB**.
- Graph serialization: **51867 -> 4925 ms**, about 10.5 times faster.
- Restore/reserialization: **71.96 -> 29.32 s**, RSS **259112 -> 259164 KiB**.
- Image SHA-256 remains
  `a4037fb494a662ad301bb72ec3d04d04fd082c5445fce1650f0760aa3a407bcc`.
  All 32834 records are preserved. The known 148 Function.name differences
  against Node remain; this performance change does not normalize them away.
- Direct Node core passes 15 programs / 376 assertions plus existing checks.

Receipts are `artifacts/jsinterp-profile.log`, `parity185-node-core.log` and
`parity185-self-{build,verify}.{log,time}`. No full-cycle claim yet.

## Numeric diagnosis

The standalone Linux process enters with x87 control word 0x037f: extended
significand precision. An ordinary fegetenv/fesetenv diagnostic selecting
binary64 precision corrects `8.64e15 + 0.5000000000000001` without changing the
program. The failure is double rounding, not the Date TimeClip implementation.
Any fix must preserve caller state, use macro assembly rather than byte blobs,
and avoid per-helper control-word transitions. Numeric/core/Octane and debug
entry/exit checks must cover the resulting ABI boundary changes.
