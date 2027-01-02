# Contract 200 regression recovery: validation ledger

Source through `75a43a2`, standalone format 2. Validation is **in progress**;
pending entries below are not inherited from an earlier image. The previous
completed cross-platform baseline is contract 186.

The correction combines [prepared activation layout](activation-layout.md),
[native return ownership](native-return-continuations.md), and
[one call-entry commit with safe kernel tail transfers](call-entry-handoff.md).
The execution watchdog, external tests, demos and configured exclusions are
unchanged. Intermediate unsuccessful full runs remain in the ECMA matrix.

## Artifact identity

- Snapshot SHA-256:
  `2f56b131b159f882ae4e632ef5d114b069a5a0abcec718b3797d053b86591d3b`.
- Linux executable SHA-256:
  `9967e5b852cad612eaa53943958fbf8908ca1bc732827680f579b9adb4a6c281`.
- Retained seed: `artifacts/parity200-seed.snap`. Each executable acceptance
  selection removes its own actual input snapshot before starting programs.
  The seed is a separate control, not an executable input.

## Completed full Linux snapshot selection

Started 1 January 2027 at 22:58 UTC; finished at 23:35 UTC with
`accepted=true` and no unexpected outcomes. Receipt:
`artifacts/parity200-snapshot-cycle/results.json`.

- Core: 15 programs / 376 assertions plus integration checks; 167.99 s,
  268496 KiB peak RSS.
- Tokenizer, language, object, bounded GC and JSON gates pass.
- All eleven bounded graphical/server outcomes pass; 80.63 s, 65640 KiB.
- Test262: **3292 pass / zero fail, timeout or unrun**; 293.90 s,
  217156 KiB. Harness 293322 ms; summed test time 266442 ms.
- ECMA: **1228 pass / 20 known fail / 85 configured skips / zero unrun**;
  14 of the known failures are watchdog timeouts. Exact filename verdicts
  match accepted 186. Process 417.49 s, 264980 KiB; harness 417174 ms.
- All fifteen stock Octane groups complete, including RegExp and Mandreel.
- Genuine source rebuild produces the identical snapshot; 98.24 s,
  199744 KiB. This is compilation from source, not snapshot copying.

Snapshot Octane scores, one serial full run:

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 99.9 | 3.38 | 24064 |
| DeltaBlue | 95.9 | 4.44 | 58880 |
| Crypto | 181 | 25.59 | 38656 |
| RayTrace | 228 | 11.82 | 58880 |
| EarleyBoyer | 455 | 26.99 | 58880 |
| RegExp | 3.29 | 496.42 | 59136 |
| Splay | 572 | 5.33 | 295168 |
| NavierStokes | 251 | 10.93 | 27904 |
| PdfJS | 955 | 21.10 | 97556 |
| Mandreel | 335 | 125.30 | 383568 |
| Gameboy | 897 | 15.66 | 57088 |
| CodeLoad | 96.4 | 30.61 | 59136 |
| Box2D | 439 | 13.28 | 59008 |
| zlib | 579 | 264.28 | 60416 |
| Typescript | 1387 | 103.26 | 290408 |

## Completed executable ECMA preflight

The complete 1 January executable run restores **all 1333 filename verdicts**
of accepted 186: 1228 pass, 20 known fail, 85 skips, zero unrun. There are no
lost passes or incidental gains. Fourteen known failures are watchdog
timeouts, not additional failures outside the twenty. Matrix column:
`standalone200_2027_01_01`.

Process wall 426.68 s, user 401.43 s, system 22.50 s, peak RSS 264968 KiB;
harness 426342 ms. FunctionObjects/15.3.1.1-3 passes in 8128 ms, dictionary
partition 6 in 9734 ms, and the large JSON array in 8176 ms. Snapshot input
is absent throughout. Receipts: `artifacts/parity200-ecma.{log,time}`.

Against the retained Node control this is 1194 common passes, 20 Node-only
passes and 34 guest-only passes. It is not full ES5.1 compliance.

## Remaining acceptance work

The executable Test262 gate has also completed: **3292 pass / zero fail,
timeout or unrun**, process 290.70 s / 202144 KiB; harness 290143 ms and
summed tests 264218 ms. Core, tokenizer, language, objects, GC, JSON and all
eleven bounded application outcomes pass. The executable queue is now in
Octane; its overall acceptance is not yet complete.

- Finish the separate executable queue, without unnecessarily repeating its
  completed full ECMA preflight.
- Supplementary programs and bounded structural GC through both launchers.
- Fresh js_min, Microsoft cscript and Windows self-build identity and memory
  measurements; Windows packaging and runtime checks.
- Clean Linux/Windows mishmashvm bootstraps and SDL input checks.
- Packaging, optimized/O0 debug consumers, and JS-Interpreter checks.
- Review current CPU/RSS/build measurements against controls before making
  performance claims. Historical samples are not paired measurements.

The snapshot self-build is slower than the historical 186 snapshot sample
(98.24 versus 83.09 s), despite lower peak RSS (199744 versus 238464 KiB).
Some stock scores also move down while Box2D and Typescript improve. These
observations must not be described as a universal speedup or hidden by the
correctness passing-set recovery.
