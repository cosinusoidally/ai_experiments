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

## Completed remaining Linux executable selection

The executable Test262 gate has also completed: **3292 pass / zero fail,
timeout or unrun**, process 290.70 s / 202144 KiB; harness 290143 ms and
summed tests 264218 ms. Core, tokenizer, language, objects, GC, JSON and all
eleven bounded application outcomes pass. Core takes 158.05 s / 268488 KiB.
The selected queue finishes on 2 January at 10:30 UTC with `accepted=true`;
receipt `artifacts/parity200-exe-cycle/results.json`. Its 26 gates exclude
the separately completed full executable ECMA preflight above, deliberately
avoiding a duplicate full run. The actual input snapshot was removed before
the first executable gate.

All fifteen stock groups pass. The following compares completed serial
executable runs; the 186 samples are historical, not adjacent controls.
Score is the stock overall group score, not a total-process speed ratio.

| Group | Historical 186 score | Current 200 score | 200 wall seconds | 200 peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 101 | 106 | 3.34 | 24320 |
| DeltaBlue | 101 | 104 | 3.33 | 54912 |
| Crypto | 192 | 193 | 23.16 | 37760 |
| RayTrace | 235 | 246 | 11.26 | 59136 |
| EarleyBoyer | 466 | 486 | 24.64 | 59136 |
| RegExp | 3.22 | 3.43 | 481.10 | 59136 |
| Splay | 568 | 620 | 4.85 | 295424 |
| NavierStokes | 253 | 269 | 10.19 | 27904 |
| PdfJS | 988 | 1078 | 19.35 | 97984 |
| Mandreel | 341 | 359 | 116.46 | 383736 |
| Gameboy | 845 | 964 | 14.50 | 57600 |
| CodeLoad | 93.5 | 104 | 28.85 | 59136 |
| Box2D | 375 | 444 | 13.09 | 59136 |
| zlib | 573 | 602 | 254.23 | 60416 |
| Typescript | 1239 | 1496 | 95.81 | 290748 |

The executable's genuine source rebuild also matches the seed byte for byte:
89.06 s / 216108 KiB, versus historical 186's 98.55 s / 239644 KiB.
The snapshot sample above is slower, illustrating why these observations
are not a paired build-speed claim. Mandreel RSS increases from historical
377284 to 383736 KiB (1.7%); Typescript from 274076 to 290748 KiB (6.1%).
Those changes are retained rather than describing every resource metric as
improved.

## Supplementary and build/platform progress

- Supplementary validation is complete: **14/14 outcomes**, seven through
  each launcher. Structural GC performs 30 audits over 169619 edges, with
  425 property-index and 57 binding-index audits, 86 embedding collections,
  maximum bump 515984 bytes under the unchanged 8-MiB cap. Raw FFI, frontend,
  frontend compilation of net.js, native dependencies, demo8 I/O and three
  multiplexed contexts pass. Actual input is deleted between launcher halves.
  Receipt: `artifacts/parity200-extra/results.json`.
- Fresh js_min source build is complete and byte-identical: **110.38 s**,
  user 109.47 s, system 0.47 s, **280292 KiB** peak RSS. Historical 186 was
  112.64 s / 280000 KiB; this is no material observed regression, not a
  paired speedup. The existing binary uses the normal library path and is
  not rebuilt. Receipts: `artifacts/parity200-jsmin.{log,time}`.
- Microsoft cscript **5.7**, verified before use, builds the identical snapshot
  from source in **628.010 s**. Actual main-process high-water RSS is
  **1143760 KiB**; maximum aggregate RSS plus swap, including the conversion
  helper, is **1164560 KiB**. Target swap is **zero**, the sustained-exchange
  counter is zero, no guard fires, and minimum host available memory is
  **805912 KiB**. Historical 186 source HWM/aggregate were 1135188/1155844
  KiB: increases of 0.8%, not a substantial observed regression. Host-wide
  cold-page swap-out is recorded separately; zero *host-wide* paging is not
  claimed. Receipt: `artifacts/parity200-wsh.result.json`, with one-second
  per-process samples and mappings retained beside it.
- Node Windows packaging passes **17 structural checks**. Microsoft cscript
  produces the identical PE bytes in **47.948 s**, maximum aggregate RSS plus
  swap **81148 KiB**, target swap zero, minimum host available **1780640 KiB**.
  Receipt: `artifacts/parity200-wsh-pe.result.json`. The actual PE packaging
  input is renamed away before executable-only Windows validation.
- Windows self-build and runtime checks remain pending.

## Remaining acceptance work

- Clean Linux/Windows mishmashvm bootstraps and SDL input checks.
- Packaging, optimized/O0 debug consumers, and JS-Interpreter checks.
- Review current CPU/RSS/build measurements against controls before making
  performance claims. Historical samples are not paired measurements.

The snapshot self-build is slower than the historical 186 snapshot sample
(98.24 versus 83.09 s), despite lower peak RSS (199744 versus 238464 KiB).
Some stock scores also move down while Box2D and Typescript improve. These
observations must not be described as a universal speedup or hidden by the
correctness passing-set recovery.
