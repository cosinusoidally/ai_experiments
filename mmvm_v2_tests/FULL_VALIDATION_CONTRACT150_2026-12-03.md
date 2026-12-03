# Contract-150 regression validation

Implementation: 373fbbe and b74d7ee, default optimized image, default
512 MiB maximum heap. Heavy jobs run serially. No corpus, demo, mishmashvm,
test harness policy, C implementation or external source modifications.
The executable is tested with its source snapshot pathname absent; the
retained comparison image has the suffix .snap.held. Generated receipts
and images remain in ignored artifacts, not in this repository.

## Completed language and application gates

- Node core: 15 programs / 324 assertions pass. Standalone language
  integration also passes. The full js_min core suite independently passes
  15 programs / 324 assertions, 290.24 s / 288304 KiB (previous recorded
  272.38 s / 292504 KiB); elapsed time remains an open comparison concern.
- Full Test262: 3292 pass / zero fail / zero timeout / zero unrun;
  330.73 s / 303164 KiB. Previous contract 149: 373.26 s / 303344 KiB.
- Full ECMA: 1090 pass / 239 fail, including 20 timeouts / four existing
  skips / zero unrun; 512.61 s / 381344 KiB. Previous: 1087 pass / 242 fail,
  including 23 timeouts; 515.59 s / 381348 KiB. Exact file comparison:
  three gains, zero lost passes. Node overlap: 1056 common / 162 Node-only /
  34 guest-only. See ECMA_TEST_RESULTS.tsv for individual outcomes.
- Seven executable program gates pass, including the bounded 8 MiB GC
  structural workload: 24 rounds, 30 audits, 160061 checked edges and
  254 property-index checks. These are structural checks, not a claim that
  every possible GC lifetime is covered.
- Eleven executable application gates pass: the eight demos and three
  server examples. These are bounded interaction checks, not long endurance
  runs. No seven-minute demo8 run is used as a substitute for GC stress.

The large Function/eval gains follow removal of unused caller-scope-map
rebuilding. Completion initialization and a smaller, validated two-slot
property hint cache supply the subsequent changes. No source parsing cache,
test-specific substitution or alternate watchdog is enabled. Dictionary
partition 8 still takes 9960.735 ms and is marginal at the unchanged
10-second watchdog. Do not hide a future timeout by replacing it with a retry.

## Complete stock Octane run

All fifteen groups exit zero and emit stock scores. Higher scores are better.
The previous column is the recorded contract-149 run, not a paired control.

| Group | Previous score | Current score | Change | Seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Richards | 87.4 | 97.0 | +11.0% | 3.40 | 24192 |
| DeltaBlue | 99.2 | 101 | +1.8% | 3.51 | 55168 |
| Crypto | 172 | 180 | +4.7% | 25.56 | 42496 |
| RayTrace | 235 | 248 | +5.5% | 11.19 | 59008 |
| EarleyBoyer | 469 | 460 | -1.9% | 26.38 | 58880 |
| RegExp | 2.89 | 2.91 | +0.7% | 562.69 | 58880 |
| Splay | 631 | 629 | -0.3% | 4.05 | 382976 |
| NavierStokes | 251 | 244 | -2.8% | 11.29 | 28160 |
| PdfJS | 892 | 872 | -2.2% | 18.59 | 132896 |
| Mandreel | 351 | 314 | -10.5% | 133.53 | 574908 |
| Gameboy | 881 | 841 | -4.5% | 16.80 | 83584 |
| CodeLoad | 106 | 100 | -5.7% | 29.25 | 83456 |
| Box2D | 408 | 387 | -5.1% | 15.19 | 58880 |
| zlib | 547 | 543 | -0.7% | 281.81 | 61696 |
| Typescript | 1394 | 1222 | -12.3% | 117.64 | 382928 |

Lower scores remain visible: this is not performance-neutral acceptance.
Serial retained-baseline/current controls for Box2D score 377/379 and
383/371; Gameboy scores 811/817 and 824/831. Thus the historical Gameboy
drop does not reproduce in these nearby pairs; Box2D is mixed. These small
controls do not by themselves clear the larger historical differences.
A subsequent stock Typescript pair scores **1275 baseline / 1280 current**,
112.29/111.80 seconds and 382904/382996 KiB RSS. Its historical 12.3% score
drop does not reproduce in this nearby comparison. Mandreel baseline/current
scores **324/310**, 128.83/134.44 seconds and 575132/574940 KiB RSS: a remaining
4.3% score regression, not cleared by these other controls.
Paired receipts: artifacts/ecma-paired-* and
artifacts/ecma-heavy-control-*. Full-run receipts:
artifacts/ecma-slot-hints-stock-SUITE.log and .time.

## Cross-host build identity

Node, genuine self-hosted execution and independent js_min source builds
produce identical **8155144-byte** snapshots, SHA-256:

`cfa20bf2dacd57a6be38ad26d9e25503bbf7196210f5119a54261d0ebef9464c`.

The executable tested above has SHA-256
`45f56bad2ef72e17f5a5c02090a52a632bebbf96306308c4fcb280ea368db311`.

- Genuine self-build: **92.73 s / 274668 KiB**, compared with the previous
  recorded 86.06 s / 400252 KiB.
- js_min source build: **109.93 s / 390680 KiB**, compared with the previous
  recorded 101.24 s / 394208 KiB.

The memory reductions do not clear the observed slower build times. These
are unpaired observations; source-build performance is still an open concern.
No cache or snapshot copying bypasses source compilation. Receipts:
artifacts/ecma-slot-hints-self.{log,time} and
artifacts/ecma-slot-hints-jsmin-build.{log,time}.

A subsequent same-source control builds this exact current source tree under
the retained contract-149 interpreter and then under contract 150. Both outputs
compare identical to the accepted snapshot. Old/new results are **91.60 s /
274960 KiB** and **89.30 s / 274896 KiB**. This nearby pair does not reproduce
an interpreter-induced build slowdown; it does not erase the earlier historical
timings or establish a universal speedup. Receipts:
artifacts/ecma-build-control-{functions-base,slot-hints}.{log,time}.

## Rejected follow-up: primary/secondary helper split

Stock Octane, build identity and js_min core tests have finished.
Retained-baseline build and heavy-benchmark controls have finished. A follow-up
candidate separated the secondary property-slot probe from the primary path:
shared-IR inspection confirms primary validation now inlines into lookup,
whereas previously both validations remained native calls. No heuristic,
per-function inline override, benchmark detection or layout change is added.
The candidate passed Node core and standalone integration and scored **331**
on stock Mandreel, 131.34 seconds / 575056 KiB. However, its complete ECMA
run produced **1088 pass / 241 fail (22 timeouts) / four skips / zero unrun**,
538.86 seconds / 381344 KiB. Exact comparison lost two watchdog-sensitive
passes: FunctionObjects/15.3.1.1-3.js and dictionary-redefinition-8-of-8.js.
There were no gains. Dictionary partition 7 passed at 9873.379 ms, also
slower than before. The automatic lost-pass guard stopped the follow-on
candidate suites. This experiment is **not shipped**; the source matches the
fully tested implementation b74d7ee. No successful retry replaces this result.
Receipts: artifacts/ecma-split-hints-*. The Mandreel difference of the accepted
implementation remains an open performance concern, not a resolved regression.

## Remaining validation scope

Fresh cscript/Windows or
mishmashvm results for contract 150 have not been collected; the preceding
contract-149 results are historical, not relabelled as current acceptance.

Receipts use artifacts/ecma-slot-hints-*; program and application gate
directories each contain results.json. Source implementation remains fixed
through the serial build-identity gates.
