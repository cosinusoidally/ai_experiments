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

## Contract 186: binary64 boundaries and guest URI conversion

The i386 backend saves the incoming x87 control word and selects binary64
significand precision at each public entry (flat, structured or graph root).
It restores that complete word at the common return. Internal graph functions
inherit the scope with no transition. Root tail-call elimination is disabled:
restoring before jumping would run the callee under the wrong precision, and
jumping without restoring would leak state to the caller. Other tail calls
are unchanged. Rounding/exception settings are preserved; this is not a new
transcendental-accuracy or full subnormal-rounding guarantee. No SSE2 or new
libc dependency is introduced. One tracked stack word holds the two 16-bit
control words, with a displacement-width correction for frameless arguments.

The existing broad kernel/backend integration fixture now calls actual
generated arithmetic under single, double and extended incoming precision.
A macro-assembled caller verifies both the computed result and restoration,
then restores its own caller before returning to JS. Flat, structured and
graph entries pass. This checks an observable ABI contract, not opcode shape.
Default/O0 debug generation retains matching debug/non-debug instructions,
canonical source locations and safe variable ranges (395 kernel functions).

URI fallback functions now call Runtime.toString before URI encoding/decoding.
The embedding facade for a guest array is not itself its ES5.1 primitive value;
outer String(facade) could incorrectly become `[object Object]`. The existing
guest conversion machinery observes the object's methods, receiver and errors
instead. This does not claim to implement the still-missing standalone native
encodeURI intrinsic or remove every portable execution transition.

Both unchanged corpus files pass through the executable's ECMA runner:
`ecma_5/Date/timeclip.js` (66 ms) and
`ecma_3/extensions/regress-430740.js` (79 ms). Direct Node core, native kernel
ABI integration and default/O0 debug checks pass. Full-suite passing-set,
memory/CPU, stock benchmarks and cross-host build identity are still pending.
Receipts: `artifacts/parity186-{focused,kernel-boundaries,node-core-final,debug}.log`.
