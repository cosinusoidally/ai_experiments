# Contract-149 regression validation

Implementation: `27626f6`, native contract 149, default optimized image and
default 512 MiB maximum heap. Heavy jobs run serially. No external corpus,
mishmashvm source, demo, harness limit, skip policy or C implementation changes.
Generated images, objects and raw receipts remain ignored artifacts.

## Build identity and WSH memory: complete

Fresh Node and Microsoft cscript 5.7 source builds produce byte-identical
8,158,016-byte snapshots. Independently packaging each host's own snapshot
produces byte-identical 8,200,192-byte Windows executables. The main cscript
source-build process peaks at 1,183,076 KiB resident, with zero own swap;
packaging peaks at 58,988 KiB, also zero own swap. See the
[full memory methodology and hashes](guest_vm/WSH_BUILD_VALIDATION_2026-12-03.md).

The ELF executable hash is
`7cd8e25fe24a5658ac3c93798bb59cdd091b57a3703a28620532eafcb3460805`.
It is byte-identical to the preceding contract-149 executable used for the
completed program/demo checks. Source snapshots are moved out of their
original paths; subsequent executable suites start with those paths absent.

## Full language suites: complete

- Test262: **3292 pass / zero fail / zero timeout / zero unrun**.
  Process **373.26 s / 303344 KiB**, compared with contract 148's
  364.82 s / 578864 KiB. Harness 371220.629 ms; summed tests 333223.857 ms.
- Historical ECMA: **1087 pass / 242 fail (23 timeouts included) /
  four existing skips / zero unrun**, 1333 files accounted for. Process
  **515.59 s / 381348 KiB**, compared with 541.44 s / 529620 KiB.
  Harness 513833.230 ms. Exact per-file comparison with contract 148:
  **one gain, zero lost passes**. Dictionary-redefinition partition 8
  passes in 9897.973 ms; partition 7 passes in 8478.609 ms. The watchdog
  remains ten seconds and the first-run outcomes are retained.
- Against the archived Node matrix: 1053 common passes, 165 Node-only
  passes and 34 guest-only passes. This is not complete ECMA Node parity.
  Full outcomes are in ECMA_TEST_RESULTS.tsv, column
  `growth_accounting_2026_12_03`.

These are unpaired timing observations, not confidence intervals or a claim
that every workload gets faster. Test262 process time is slightly higher;
both suites' resident peaks are substantially lower.

## Completed bounded integration

Node core: 15 guest programs / 324 assertions. Expanded standalone integration
passes normally and under aggressive GC (124 native collections). All seven
supplementary program gates and eleven graphical/server gates pass on the
same executable, with source snapshot absent. The structural GC workload
completes 30 audits, checks 160061 edges and 254 property indices under its
8 MiB cap. These bounded checks are not long endurance runs.

Receipts: `artifacts/parity-growth149-{core,integration,stress-integration,
programs,apps}*`, and `artifacts/recheck149-{test262,ecma}.{log,time}`.

## Full stock Octane: complete

**15/15 suites pass**, each in a fresh serial Linux executable process,
with all stock warmup/iteration settings and correctness checks enabled.
Every process exits zero and emits its aggregate score. No timeout, semantic
exit, segmentation fault or `FAILED` result occurs. Source snapshot paths
are absent. These are full stock measurements, not the earlier quick checks.

The comparison is the last complete published contract-130 sweep
(`e7779fe`, 2026-11-29), not a newly paired control. It spans several
subsequent changes and host sessions. Keep lower scores visible rather than
claiming universal performance neutrality. Higher scores are better.

| Suite | Nov 29 score | Current score | Seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 96.1 | 87.4 | 3.46 | 24064 |
| DeltaBlue | 95.5 | 99.2 | 4.50 | 58752 |
| Crypto | 183 | 172 | 27.26 | 42368 |
| RayTrace | 276 | 235 | 12.57 | 58624 |
| EarleyBoyer | 474 | 469 | 26.26 | 58752 |
| RegExp | 2.82 | 2.89 | 568.64 | 58880 |
| Splay | 687 | 631 | 4.33 | 382976 |
| NavierStokes | 246 | 251 | 11.11 | 28288 |
| PdfJS | 769 | 892 | 17.79 | 132772 |
| Mandreel | 344 | 351 | 121.97 | 574992 |
| Gameboy | 822 | 881 | 15.92 | 83584 |
| CodeLoad | 92.8 | 106 | 27.65 | 83456 |
| Box2D | 407 | 408 | 14.41 | 58752 |
| zlib | 574 | 547 | 280.01 | 60160 |
| Typescript | 1406 | 1394 | 102.95 | 382892 |

The current RegExp resident peak is 58880 KiB versus the contract-148 quick
regression's 374400 KiB and the older full run's 533504 KiB. RayTrace's
lower stock score needs a retained-image control before attributing it to
the current growth correction. No benchmark-specific VM change is used.
Receipts: ignored `artifacts/recheck149-stock-SUITE.{log,time}`.

## Fresh js_min and self-hosting: complete

- js_min core: **15 guest programs / 324 assertions**, plus tokenizer,
  compiler, heap and embedding checks. **272.38 s / 292504 KiB**.
- Fresh js_min source build: **101.24 s / 394208 KiB**, versus preceding
  105.38 s / 325460 KiB. Time is lower, but the observed host-build resident
  peak is higher by 68748 KiB; this is explicitly not a memory-neutral claim.
- Genuine self-hosted source build through the ELF executable:
  **86.06 s / 400252 KiB**, versus 92.06 s / 485832 KiB. It loads sources,
  parses/lowers/assembles and prepares a new runtime, not a snapshot copy.
- Both new snapshots compare byte-for-byte equal to the fresh Node and
  cscript snapshots, SHA-256
  `ee8d4787c476b8bb0d8a5b83cf3bb7cec122fb4081fca76ff696044c203ee9f4`.
  Each is 8158016 bytes. Existing js_min is used with LD_LIBRARY_PATH;
  it is not rebuilt.
- Receipts: ignored artifacts/recheck149-jsmin-{core,build}.{log,time},
  recheck149-self.{log,time}. Timings are individual unpaired observations.

## Remaining acceptance work

The retained-image performance control and clean Linux/Windows mishmashvm
bootstraps remain pending. Their completion must be recorded before treating
this document as final acceptance.
