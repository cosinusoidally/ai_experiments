# Contract-150 regression validation

Implementation: 373fbbe and b74d7ee, default optimized image, default
512 MiB maximum heap. Heavy jobs run serially. No corpus, demo, mishmashvm,
test harness policy, C implementation or external source modifications.
The executable is tested with its source snapshot pathname absent; the
retained comparison image has the suffix .snap.held. Generated receipts
and images remain in ignored artifacts, not in this repository.

## Completed language and application gates

- Node core: 15 programs / 324 assertions pass. Standalone language
  integration also passes.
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

## Remaining gates at this checkpoint

Full stock Octane is running serially, followed by a genuine from-source
self-hosted build, an independent js_min build and js_min core tests.
This file does not yet claim their completion. Fresh cscript/Windows or
mishmashvm results for contract 150 have not been collected; the preceding
contract-149 results are historical, not relabelled as current acceptance.

Receipts use artifacts/ecma-slot-hints-*; program and application gate
directories each contain results.json. Source implementation remains fixed
through the serial build-identity gates.
