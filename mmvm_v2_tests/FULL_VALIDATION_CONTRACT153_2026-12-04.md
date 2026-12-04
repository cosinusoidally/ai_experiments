# Contract-153 Linux validation checkpoint

Implementation: 4d5d23e and 3bfc3f9. Default optimized image and default
512 MiB maximum heap. Heavy jobs ran serially. No external corpus, demo,
mishmashvm, Test262 harness, instruction-limit or skip-policy changes. No
threads, downloaded dependencies or C implementation changes.

This is a working architectural checkpoint, not a claim of full ES5.1
compliance or universally unchanged performance. In particular, the nearby
full Test262 comparison is 2.6% slower; the older low self-build RSS remains
an open concern. Earlier failed candidates are retained in the work log and
ECMA matrix, not replaced by successful retries.

## What changed

- Larger declarative environments use a program-owned, traced binding-name
  index. It caches slots, never activation values or mutable environment
  addresses. Register-only programs do not create an unused index.
- Cached and allocated calls share frame entry, with explicit argument source
  modes and register-bank identity. Cached FREE frames regain their FRAME
  type before publication. Parameter aliases, receiver normalization,
  construction and cross-context calls retain the same implementation.
- Compiler metadata shares an immutable dynamic-scope marker and stores a
  single source-location row inline, without discarding diagnostic locations
  or function source text.
- Boolean prototype operations and construction have standalone kernel
  implementations, including receiver brands and guest TypeError handling.
- Free-index transfer uses a symmetric bulk memory API and a shared
  ordinary-free-record validator/summary kernel. A portable array mirror is
  deferred until needed; scratch reuse and ownership transfer explicitly
  preserve or consume that representation. Native collections invalidate old
  mirrors without unnecessarily relinquishing native allocator authority.

Design: guest_vm/docs/binding-name-index.md, call-setup-refactor.md,
execution-and-gc.md, compilation.md and semantic-unification.md.

## Language and application results

- Node and js_min core each pass **15 programs / 324 assertions**. js_min:
  **262.41 s / 281756 KiB**, versus previously recorded 290.24 s / 288304 KiB.
  These are unpaired measurements, not proof of a universal speedup.
- Full Test262 executable run: **3292 pass / zero fail / zero timeout /
  zero unrun**, **359.77 s / 303388 KiB**. Nearby retained contract-150
  full control: **3292/3292**, **350.66 s / 303160 KiB**. The older recorded
  baseline was 330.73 s; do not attribute that whole historical difference
  to this code change.
- Full ECMA: **1090 pass / 239 fail (20 timeouts included) / four existing
  skips / zero unrun**, **518.74 s / 381604 KiB**. Every specific status
  matches accepted 150: zero gains, zero lost passes, zero other changes.
  Node overlap stays **1056 common / 162 Node-only / 34 guest-only**.
- ECMA dictionary partitions 7/8 pass in **9118.118 / 9812.516 ms**;
  FunctionObjects/15.3.1.1-3.js passes in **9911.885 ms**. The unchanged
  10-second watchdog still leaves little margin. Previous complete ECMA:
  512.61 s / 381344 KiB; this run is 1.2% slower, not a whole-suite speedup.
- The corrected executable structural GC gate passes **30 audits / 164190
  checked edges / 254 property-index / 57 binding-index checks**, 86 embedding
  collections, observed bump 517032 and an **8 MiB cap**. **42.03 s /
  177408 KiB**. The initial validator failure was a live-record accessor
  incorrectly used for a FREE header; the typed free-record accessor fixes
  that check without removing the check or changing a corpus test.
- The ordinary snapshot loader passes **all seven program gates**, including
  the same structural GC workload, frontend compilation, FFI and contexts.
  The packaged executable also passes structural GC; the other six program
  gates passed the immediately preceding image before that validator-only
  correction. Do not describe those as seven fresh executable runs.
- **All eleven demo/server gates pass on both launchers**: demos 1--8 and
  net.js, node_web.js and node_hello.js. Checks include binary HTTP files,
  directory/index handling and demo8 garage/autodrive transitions. These are
  bounded interaction checks, not long endurance runs. The first demo8 FPS
  window is 19.5 versus the older 19.1 at 320x240; demos 1--7 each report
  about 0.1 FPS less in their first window. Such small single-window readings
  are not controlled throughput measurements or proof of performance parity.

Executable checks ran with the original source snapshot pathname absent.
Normal-loader checks deliberately use the retained .snap.held input. The
normal loader was built from unchanged js_runner.c using the existing README
recipe; standalone executable packaging itself remains pure JavaScript.
The full corpora and scored Octane runs below use the packaged executable;
they were not redundantly rerun in full through the unchanged loader.

## Stock Octane

All **fourteen non-RegExp groups** complete their stock scored workloads and
validation, including full Mandreel. RegExp passes quick correctness; no new
stock RegExp score or all-suite geometric mean is claimed. This respects the
earlier decision not to spend another long run on its score.

Previous scores are the recorded contract-150 full run, not a contemporaneous
paired control. Higher is better. Changes near one percent should not be
treated as established improvements/regressions from a single measurement.

| Group | Contract 150 | Contract 153 | Change | Seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Richards | 97.0 | 96.3 | -0.7% | 3.39 | 24320 |
| DeltaBlue | 101 | 103 | +2.0% | 3.43 | 55296 |
| Crypto | 180 | 181 | +0.6% | 25.39 | 43008 |
| RayTrace | 248 | 250 | +0.8% | 11.13 | 58880 |
| EarleyBoyer | 460 | 457 | -0.7% | 27.36 | 58752 |
| Splay | 629 | 744 | +18.3% | 3.92 | 382976 |
| NavierStokes | 244 | 267 | +9.4% | 10.29 | 28288 |
| PdfJS | 872 | 964 | +10.6% | 17.06 | 125120 |
| Mandreel | 314 | 311 | -1.0% | 133.84 | 575060 |
| Gameboy | 841 | 888 | +5.6% | 15.77 | 83712 |
| CodeLoad | 100 | 109 | +9.0% | 26.98 | 83200 |
| Box2D | 387 | 423 | +9.3% | 13.98 | 58880 |
| zlib | 543 | 540 | -0.6% | 283.67 | 60288 |
| Typescript | 1222 | 1292 | +5.7% | 111.01 | 382920 |
| RegExp | 2.91 stock | quick passed | not comparable | 65.45 | 58752 |

## Cross-host reproducibility and builds

Independent Node, independent js_min, genuine self-hosting and the retained
old executable building current sources produce identical **8234264-byte**
snapshots, SHA-256:

`7cfde1bb892fd6485d75053975c292d237921ef854626fb5f06a74a84175821b`.

The snapshot is dense, below 8 MiB, and unchanged after normal-loader use.
No program, environment, output filename or timestamp is added to the image.

- Node source build: **5.92 s / 312128 KiB**.
- Retained-150 executable, current sources: **83.14 s / 399336 KiB**.
- Contract-153 executable, same sources: **83.01 s / 400744 KiB**.
  This is effectively equal speed/RSS, not a significant speedup. The earlier
  suspected source-build time regression does not reproduce in this pair.
- Independent js_min source build: **97.44 s / 398540 KiB**. Previous
  recorded 150 build: 109.93 s / 390680 KiB. Faster elapsed time, somewhat
  higher RSS, in unpaired measurements. The existing binary was used with
  the correct LD_LIBRARY_PATH; js_min was not rebuilt.

An older self-build peaked near 274 MiB. The current roughly 400 MiB peak
also occurs when the retained executable builds current sources; it is not
explained by the retained binding indexes' **10 tables / 13888 bytes** alone
(none on register-backed programs). That larger
high-water-memory difference remains open, not silently dismissed.

## Scope and next work

No additional Node-passing ECMA files were gained here. Date and Unicode
remain postponed. The next proposed allocation cleanup is to create compact
call-argument tables only when a compiler first sees a CALL/CONSTRUCT list,
rather than allocating unused page tables for every tiny eval. It is not
implemented in this checkpoint and needs its own measurements.

Fresh Windows/Wine/WSH and mishmashvm bootstrap runs are **not** included in
this Linux checkpoint. No unchanged older results are represented as new runs.

Subsequent fresh checks on 2026-12-04 are now documented separately:
[Microsoft cscript source build and output identity](guest_vm/WSH_BUILD_VALIDATION_2026-12-04.md)
and [mishmashvm bootstraps/applications](guest_vm/MISHMASH_VALIDATION_2026-12-04.md).
All four clean bootstraps have identical expected outputs. Windows Penguin
has three successful input/rendering/normal-exit repeats, but an initial
stack-overflow failure remains unexplained; this is not a wholly clean
Windows stability result. No VM implementation changes were made for these
additional checks.

Receipts remain ignored under artifacts/ecma-authority153b-*: corpus .log and
.time files, stock-GROUP logs/times, application/program results.json files,
source-host build logs and snapshots. Per-file ECMA outcomes are checked in
under allocator_authority_2026_12_04 in ECMA_TEST_RESULTS.tsv; full history and
rejected experiments are in PERFORMANCE_WORK_2026-12-03.md.
