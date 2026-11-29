# Mandreel restoration: full stock Octane and regression validation

Current implementation `e7779fe`, native contract 130, default optimized Linux image
and unchanged 512 MiB main-heap maximum. This follows the program-storage fix
`9b95d60` and bounded-page follow-up `4667ad7`. No external benchmark, test
corpus, demo, C code, timeout, correctness check or heap option was changed.
Heavy runs are serial. Generated binaries and logs remain ignored artifacts.

## Current full stock sweep (`e7779fe`)

**15/15 stock suites pass through js_runner**, each in a fresh serial process,
all correctness checks and original warmup/iteration settings enabled, all
exit zero. No larger heap, disk parse cache, timed-call wrapper or special
case for any benchmark is used.

```sh
TZ=UTC artifacts/js_runner.exe artifacts/mandreel-private-tail.saved.snap octane_runner.js --diagnostics SUITE
```

| Suite | Stock aggregate score | Process seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 96.1 | 3.36 | 23808 |
| DeltaBlue | 95.5 | 4.46 | 61824 |
| Crypto | 183 | 25.27 | 43904 |
| RayTrace | 276 | 10.18 | 150144 |
| EarleyBoyer | 474 | 25.85 | 530560 |
| RegExp | 2.82 | 583.79 | 533504 |
| Splay | 687 | 4.01 | 419456 |
| NavierStokes | 246 | 11.14 | 27776 |
| PdfJS | 769 | 20.15 | 255064 |
| Mandreel | 344 | 131.87 | 574628 |
| Gameboy | 822 | 17.23 | 101504 |
| CodeLoad | 92.8 | 30.43 | 310528 |
| Box2D | 407 | 14.96 | 116864 |
| zlib | 574 | 266.54 | 112384 |
| Typescript | 1406 | 102.79 | 533368 |

Snapshot **7928936 bytes**, SHA256
`e12deb23dfc0470644682302d68db698f60f555018068ab5ba66c737a0c2e765`,
identical across Node, js_min and a genuine self-hosted rebuild. Receipts:
ignored `artifacts/mandreel-private-tail-octane-SUITE.log` and `.time`.

The RegExp score/time gap against the fresh control is recovered: **2.82 /
583.79 s** versus **2.77 / 592.91 s**. Mandreel is back at the historical
working elapsed time (**131.87 s**, historical **131.57 s**), with score
**344** versus historical **333**. The repeated-call Gameboy slowdown is
absent. Adjacent RayTrace/CodeLoad pairs and Splay repeats are documented
below rather than hidden behind favorable single scores.

These observations do not mean every score is strictly monotonic or that RSS
is unchanged. Some RSS receipts are about 64 MiB higher than the older/fresh
control; in particular RegExp is **533504 KiB** versus **468224 KiB**.
The main-heap maximum remains 512 MiB, not a total-process RSS guarantee.
Final `e7779fe` Test262 passes **3292/3292**, zero failures/timeouts/unrun,
unchanged harness/corpus/limits. Process **377.33 s / 578352 KiB**, harness
**376553.393 ms**, summed tests **355175.402 ms**, versus preceding compiler
candidate **389.89 s / 578260 KiB**. This is not historical time/RSS parity
with the older **360.07 s / 512644 KiB** receipt. Source snapshot pathname
absent. Receipts: `artifacts/mandreel-private-tail-test262.log` and `.time`.
Final ECMA preserves **all 1333 per-file statuses** from `af3c405`: **1041
pass / 288 fail (39 timeouts included) / four existing skips / zero unrun**,
1329 executed, zero gained/lost passes and zero missing/extra files. Harness
**602516.365 ms**, process **604.33 s / 529544 KiB**, versus preceding compiler
**612.30 s / 529472 KiB** and older **609.94 s / 464040 KiB**. Source snapshot
pathname absent; corpus/harness/limits unchanged. Receipts:
`artifacts/mandreel-private-tail-ecma.log` and `.time`.
Final application and packaging reruns pass on this same `e7779fe` candidate:

- **Seven standalone program gates**, including raw FFI, frontend/net.js
  compilation, native compiler dependencies, demo8 I/O and multiplexed contexts.
- **Eight live demos**, including demo8 garage/autodrive transitions, plus
  **three HTTP examples** with text/binary/index/HEAD/redirect/error checks.
  These are bounded execution/input/exit checks, not a long endurance or
  perfect-rendering proof.
- **Native bounded GC:** 30 audits, 141980 edges, 254 property-index audits,
  84 embedding collections, one runtime bound function, 8 MiB cap, maximum
  observed bump **432736**; workload/check time **21894.617 ms**.
- **61 ELF/launch checks**, including cross-host packaging and source-map
  page boundaries. Original source snapshot pathname absent throughout the
  executable gates; input snapshot remains unchanged.

Receipts: ignored `artifacts/mandreel-private-tail-programs/`,
`artifacts/mandreel-private-tail-apps/`, and
`artifacts/mandreel-private-tail-packager.log`. No remaining correctness gate
is pending for this Linux/i386 validation pass. The inherited ECMA failures
and higher RSS observations above remain explicit. No fresh Windows/WSH or
external mishmashvm bootstrap run is claimed in this pass. Earlier complete
`3136c32` gates remain separately identified below.

## Earlier bounded-inlining sweep (`3136c32`)

**15/15 stock suites pass** through the normal snapshot launcher on `3136c32`,
each in a fresh serial process, all correctness checks enabled and exit zero.
No quick substitution, iteration wrapping, cache or heap override is used.

```sh
TZ=UTC artifacts/js_runner.exe artifacts/mandreel-transitive.saved.snap octane_runner.js --diagnostics SUITE
```

| Suite | Stock aggregate score | Process seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 96.3 | 3.36 | 23680 |
| DeltaBlue | 99.9 | 3.50 | 54272 |
| Crypto | 175 | 25.72 | 43648 |
| RayTrace | 276 | 10.19 | 150016 |
| EarleyBoyer | 450 | 27.04 | 533376 |
| Splay | 709 | 4.02 | 423680 |
| NavierStokes | 255 | 10.81 | 27904 |
| PdfJS | 803 | 19.56 | 297332 |
| Mandreel | 334 | 138.47 | 574488 |
| Gameboy | 819 | 17.36 | 104156 |
| CodeLoad | 91.7 | 30.75 | 310656 |
| Box2D | 403 | 15.06 | 116864 |
| zlib | 525 | 291.49 | 112384 |
| Typescript | 1296 | 111.14 | 441712 |
| RegExp | 2.63 | 625.28 | 533632 |

Snapshot **7912448 bytes**, SHA256
`9827fa2191b093e7eab5a1ecb5b916de753c931e130ed50cc85394a2f8d93896`;
Node, js_min and genuine self-builds match as detailed below. Receipts:
ignored `artifacts/mandreel-transitive-octane-SUITE.log` and `.time`.

This closed stock correctness for that compiler checkpoint. It did **not**
close the performance gate: full RegExp was **5.05% lower-scoring** than
the fresh `af3c405` control (**2.77**), with **625.28 s** versus **592.91 s**
and **533632 KiB** versus **468224 KiB**. The subsequent private-inline
tail-return correction recovers the score/time gap as recorded above.
RayTrace and CodeLoad adjacent pairs and Splay repeats below separately
resolve the earlier isolated large gaps; these are not substitutes for the
current full-score observations.

## Earlier executable sweep (`2efad9a`)

That image is built from `artifacts/mandreel-growth.saved.snap`, **7882176
bytes**, SHA256
`1c459a9f5b1e1fc0b001cd1a251ae67fae93af75a147211f393ac20e63d2a702`.
The original snapshot pathname was moved aside before executable acceptance.
The default executable runs without opening that source snapshot.

### Complete stock Octane sweep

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

## Initial performance comparison (history; final acceptance above)

The [November 22 stock sweep](PROPERTY_CUTOVER_VALIDATION_2026-11-22.md)
predates the current Array/Number/RegExp work. It is historical context, not
an isolated pre-patch control. Several current scores are higher, but Splay,
RayTrace, PdfJS and CodeLoad are lower, and some RSS observations are higher.
The older full RegExp observation was **2.88 / 570.92 s / 467712 KiB** on
November 14. The current result must not be described as performance-neutral
against that historical observation.

A fresh optimized `af3c405` control is built from local git sources, not a
backup checkout or the user's `-O0` executable. Fresh serial stock controls:

| Suite | Control score | Candidate score | Score difference |
| --- | ---: | ---: | ---: |
| RayTrace | 267 | 252 | -5.62% |
| Splay | 702 | 649 | -7.55% |
| PdfJS | 288 | 781 | +171.18% |
| CodeLoad | 95.2 | 90.9 | -4.52% |
| RegExp | 2.77 | 2.71 | -2.17% |

The RegExp control completes in **592.91 s / 468224 KiB**, versus candidate
**609.15 s / 533760 KiB**. RayTrace and Splay have larger score differences;
these initial gaps motivated the profiling and adjacent repeats recorded below.
The RegExp performance gate was open at this checkpoint; `e7779fe` recovers
the measured score/time gap above. Candidate RayTrace
RSS **261504 KiB** is lower than this
control's **297856 KiB**, and candidate Splay **402688 KiB** is lower than
control **419584 KiB**; the old historical RSS comparison alone would have
misidentified those as fresh increases. PdfJS exhibits placement-sensitive
array-growth behavior; this observed gain is not a general 2.7x speedup claim.

Receipts: ignored `artifacts/mandreel-control-SUITE.log` and `.time`.
The stock Gameboy control itself reproduced the severe repeated-call slowdown;
its interrupted run is not a passing baseline score.

### Bounded accessor inlining follow-up (`3136c32`, history)

Both old and new constants resolvers remain eligible for small-body inlining
(36 versus 62 IR nodes), disproving the initial cutoff hypothesis. However,
the old one-layer expansion left the new bytecode-span helper as a native
call inside an inlined execution-entry helper. The compiler now permits
bounded transitive expansion under the same 96-node budget, with explicit
cycle guards and original-body snapshots. No benchmark names or source
patterns enter this policy; `-O0` and ordinary JS semantics are unchanged.

Initial stock probes: RayTrace **259**, Splay **667**, CodeLoad **89.8**,
PdfJS **787**. Adjacent serial Splay repeats reveal substantial variation:

- `af3c405` control: **635, 667, 674**, median **667**.
- Bounded-inlining candidate: **667, 661, 654**, median **661** (0.90% lower).

The earlier isolated **702 versus 649** comparison therefore overstates the
repeatable Splay gap. This is not proof of exact parity; the subsequent paired
samples and final-candidate gates are recorded separately. A collector-hoist
and compiler lookup-order experiment produced no useful measured gain and is
not retained. These uncommitted experiments are not hidden acceptance passes.

Additional adjacent stock pairs on the bounded-inlining candidate:

- RayTrace: **254 -> 262**, then **251 -> 276**, control -> candidate.
- CodeLoad: **95.1 -> 95.7**, then **95.3 -> 94.4**; the mean score ratios
  are effectively equal (about 0.2% lower overall).

These probes no longer reproduce the isolated large score gaps. They are
small serial samples, not a claim of exact deterministic throughput. Ignored
receipts use `artifacts/mandreel-paired-SUITE-VARIANT-ROUND` and
`artifacts/mandreel-splay-VARIANT-ROUND` prefixes. A full final-candidate
15-suite stock sweep through the ordinary js_runner snapshot path is complete
and recorded at the top of this report.

Node and i386 js_min core pass the bounded-inlining implementation, including
the extended existing graph integration check for nested return scopes and
memory effects, rather than new language micro-tests. js_min core takes
**239.20 s / 238880 KiB**, with 15 guest programs / 321 assertions and the
existing compiler, interpreter, heap and embedding checks passing.

The original Node snapshot, fresh Node, js_min and genuine self-hosted rebuild
are bit-identical, **7912448 bytes**, SHA256
`9827fa2191b093e7eab5a1ecb5b916de753c931e130ed50cc85394a2f8d93896`.
Build observations:

- Node **5.33 s / 332392 KiB**.
- js_min **97.93 s / 395196 KiB**.
- Genuine self-hosted **88.34 s / 512792 KiB**.

The preceding storage checkpoint measured **5.43 s / 331456 KiB**,
**97.35 s / 397416 KiB**, and **88.09 s / 526664 KiB**. These observations
show essentially unchanged build times, with lower self-hosted peak RSS;
they are not an isolated large-speedup claim. Receipts use ignored
`artifacts/mandreel-transitive-build-{node,jsmin,self}` and
`artifacts/mandreel-transitive-core-jsmin` prefixes. A new full stock sweep,
Live application and packaging gates now pass for this compiler follow-up;
the complete 15/15 table above belongs to `2efad9a`.

Final compiler-candidate Test262 passes **3292/3292**, zero failures/timeouts/
unrun, unchanged corpus/harness/limits, source snapshot pathname absent.
Harness **389152.161 ms**, summed tests **367920.472 ms**, process
**389.89 s / 578260 KiB**. This is slower than the preceding **380.20 s**
observation, not an improvement claim. Receipt:
`artifacts/mandreel-transitive-test262.log` and `.time`.

Final compiler-candidate ECMA preserves all **1333 per-file statuses** from
`af3c405`: **1041 pass / 288 fail (39 timeouts included) / four configured
skips / zero unrun**, 1329 executed. No gained/lost passes or missing/extra
files. Harness **610521.616 ms**, process **612.30 s / 529472 KiB**, versus
the older **609.94 s / 464040 KiB** receipt. Source snapshot pathname absent;
corpus, harness and limits unchanged. Receipts:
`artifacts/mandreel-transitive-ecma.log` and `.time`. The nonzero process
status reflects the known failures, not a new regression.

Final compiler-candidate executable gates, original source snapshot pathname
absent throughout:

- All **seven program gates** pass: bounded structural GC, raw FFI, frontend,
  unchanged net.js compilation, native compiler dependencies, demo8 I/O and
  multiplexed contexts. Native GC: **30 audits / 141980 edges / 254 property
  index audits / 84 embedding collections**, 8 MiB cap, maximum bump **432736**.
- All **eight live demos** pass bounded window/input/exit checks; demo8 includes
  garage and autodrive transitions. No long endurance/perfect-image claim.
- All **three HTTP examples** pass; file servers include directory listing,
  text/binary content, HEAD, escaped paths, redirects and missing-file checks.
- **61 ELF/launch checks** pass, including source-map page boundaries and
  cross-host packaging. Receipts: `artifacts/mandreel-transitive-programs/`,
  `artifacts/mandreel-transitive-apps/`, and
  `artifacts/mandreel-transitive-packager.log`.

At `3136c32` the remaining acceptance issue was RegExp performance, not a known
correctness failure. Inspection identified a forwarding-helper call inside a private
inline return scope: the inliner currently treats that return as a real native
tail position and declined another eligible small body. The correction below
retains the original whole-function tail-call policy, budget, cycle guards,
JS semantics and build identity. No runtime cache fields or
benchmark-specific shortcuts have been introduced.

### Private-inline tail-return correction (`e7779fe`, validated)

The correction now distinguishes a real native function return from the
private return scope of an inserted body. Real tails retain tail-call lowering;
small forwarding calls inside an inserted body may expand within the existing
96-node budget and active-call guards. The existing multi-function integration
fixture includes a forwarding return followed by work in its enclosing caller.

The new portable inspector mode
`guest_vm/tools/inspect_kernel_build.js --calls reserveNativeAllocationKernel`
shows **two inline region-limit sites**, with no retained direct call to that
helper in this function. These are static IR sites, not execution counts.
This restores abstraction without manually duplicating the field algorithm.

- Node and i386 js_min core pass **15 programs / 321 assertions** plus the
  existing compiler/heap/embedding checks. js_min **230.48 s / 240796 KiB**,
  versus preceding **239.20 s / 238880 KiB**.
- RegExp **quick correctness** passes in **67.16 s / 304256 KiB**. This is
  diagnostic only, not a stock acceptance score.
- Full **stock RegExp passes: 2.82 / 583.79 s / 533504 KiB**, exit zero.
  The fresh control scored **2.77 / 592.91 s / 468224 KiB**, and the preceding
  compiler candidate **2.63 / 625.28 s / 533632 KiB**. The score/time gap is
  recovered in these observations (+1.81% score against control, +7.22%
  against the preceding candidate); higher RSS remains explicit.
- Node, js_min and genuine self-build snapshots match, **7928936 bytes**,
  SHA256 `e12deb23dfc0470644682302d68db698f60f555018068ab5ba66c737a0c2e765`.
- js_min build **95.17 s / 388508 KiB**; genuine self-build **84.13 s /
  527056 KiB**. Preceding observations were **97.93 s / 395196 KiB** and
  **88.34 s / 512792 KiB**. Times improve in these observations; self-build
  peak RSS rises, so there is no blanket memory improvement claim.

Native contract/layout stays 130. No runtime cache field, source-parse cache,
heap override or benchmark-name test is added. Full stock RegExp ran first,
then all fourteen other stock suites passed. Final corpus and application
checks also pass as recorded at the top; the top table records this `e7779fe` sweep.
Ignored receipts use the
`artifacts/mandreel-private-tail-` prefix.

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
  61 packager checks and seven standalone program gates. Compiler-candidate
  build identity, Test262, ECMA, packager/program and live demo/server gates
  are now rechecked above. RegExp's performance gap remains explicit.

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
