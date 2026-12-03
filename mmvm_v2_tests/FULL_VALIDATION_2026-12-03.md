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

## Remaining acceptance work

At this checkpoint the full stock Octane sweep is in progress. Fresh js_min
core/build, genuine self-hosted rebuild and clean Linux/Windows mishmashvm
bootstraps remain pending. Their completion must be recorded before treating
this document as final acceptance. All 15 quick Octane groups already pass;
quick checks are not stock scores.
