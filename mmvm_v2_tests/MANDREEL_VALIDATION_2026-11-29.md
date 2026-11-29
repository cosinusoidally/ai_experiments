# Mandreel restoration: full stock Octane and regression validation

Implementation `2efad9a`, native contract 130, default optimized Linux image
and unchanged 512 MiB main-heap maximum. This follows the program-storage fix
`9b95d60` and bounded-page follow-up `4667ad7`. No external benchmark, test
corpus, demo, C code, timeout, correctness check or heap option was changed.
Heavy runs are serial. Generated binaries and logs remain ignored artifacts.

The final image is built from `artifacts/mandreel-growth.saved.snap`, **7882176
bytes**, SHA256
`1c459a9f5b1e1fc0b001cd1a251ae67fae93af75a147211f393ac20e63d2a702`.
The original snapshot pathname was moved aside before executable acceptance.
The default executable runs without opening that source snapshot.

## Complete stock Octane sweep

**15/15 stock suites pass**, each in a fresh serial process with unchanged
warmup, iteration counts and benchmark correctness checks. RegExp is a full
stock result, not quick correctness. All processes exit zero.

```sh
TZ=UTC artifacts/mandreel-growth.exe octane_runner.js --diagnostics SUITE
```

The diagnostic flag prints completed stock measurements; no timed benchmark
function is wrapped. The iteration-progress wrapper used to investigate
Gameboy is not used for any acceptance score below. Higher score is better.

| Suite | Stock aggregate score | Process seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 92.4 | 3.41 | 23936 |
| DeltaBlue | 94.1 | 4.61 | 62592 |
| Crypto | 171 | 26.91 | 43904 |
| RayTrace | 252 | 10.87 | 261504 |
| EarleyBoyer | 427 | 28.71 | 533632 |
| Splay | 649 | 4.16 | 402688 |
| NavierStokes | 253 | 10.93 | 28160 |
| PdfJS | 781 | 20.49 | 264104 |
| Mandreel | 337 | 135.55 | 574804 |
| Gameboy | 807 | 17.59 | 101876 |
| CodeLoad | 90.9 | 31.89 | 286080 |
| Box2D | 408 | 14.89 | 117248 |
| zlib | 546 | 280.35 | 111360 |
| Typescript | 1296 | 111.64 | 435636 |
| RegExp | 2.71 | 609.15 | 533760 |

Receipts: ignored `artifacts/mandreel-growth-octane-SUITE.log` and `.time`.

## Performance comparison: acceptance still in progress

The [November 22 stock sweep](PROPERTY_CUTOVER_VALIDATION_2026-11-22.md)
predates the current Array/Number/RegExp work. It is historical context, not
an isolated pre-patch control. Several current scores are higher, but Splay,
RayTrace, PdfJS and CodeLoad are lower, and some RSS observations are higher.
The older full RegExp observation was **2.88 / 570.92 s / 467712 KiB** on
November 14. The current result must not be described as performance-neutral
against that historical observation.

A fresh optimized `af3c405` control is built from local git sources, not a
backup checkout or the user's `-O0` executable. Matched stock control runs
are in progress for the lower-scoring cases, including RegExp. Results will
be recorded here before making a no-regression claim. The stock Gameboy
control itself reproduced the severe repeated-call slowdown; its interrupted
run is not a passing baseline score.

## Correctness/build gates and their scope

- Final candidate: Node core **15 programs / 321 assertions**, plus the
  existing compiler/heap/embedding checks, passes.
- Final candidate: bounded Node GC **30 audits / 141980 checked edges /
  254 property-index audits**, 78 embedding collections, **8 MiB** cap,
  maximum observed bump **3564024**; passes.
- Preceding `4667ad7` storage candidate: full Test262 **3292/3292** and
  exact ECMA baseline parity **1041 pass / 288 fail (39 timeouts included) /
  four configured skips**, zero unrun. These are not yet final-candidate
  corpus receipts; the shared array-growth change requires new checks.
- The main storage fix has identical Node/js_min/genuine self-build snapshots,
  61 packager checks and seven standalone program gates. Final-candidate
  build identity, full corpora and live demo/server checks remain pending.

## What was fixed

The [investigation](guest_vm/MANDREEL_REGRESSION_2026-11-28.md) records failed
experiments as well as working results. The general changes bound compiler
metadata, separate placement preference from actual exhaustion, and move large
program payloads to existing traced, budgeted backing storage. They do not
recognize benchmark names or source patterns.

Stock validation also exposed a repeated-array problem hidden by quick
Gameboy: a failed dense vector reservation installed thousands of indexed
descriptors instead of collecting/retrying. Dense assignment now shares the
existing array-capacity transaction and common absent-cell clearer. This
removes duplicate growth code and restores normal stock Gameboy completion.
