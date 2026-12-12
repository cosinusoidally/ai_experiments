# ECMA execution work, contracts 164–165

## Scope and acceptance

Work started 12 December 2026. The accepted contract-163 matrix is 1102 pass /
227 fail (19 timeouts included), four configured skips and zero unrun.
Specific Node overlap is 1068/1218, with 150 Node-only passes and 34 guest-only
passes. No Date, Unicode, external corpus, demo, or harness changes are in scope.

The immediate targets are dictionary-redefinition partitions 1–6 and
`ecma_3/Statements/regress-444979.js`. Normal ten-second watchdog acceptance
is required. Longer diagnostics measure costs, not additional passing tests.
Prioritize general interpreter/compiler changes, not source recognition.

Before accepting a candidate, compare the full ECMA filename set, Test262,
existing core/native/backend integration, structural GC, application/program
gates, Octane and source-build identity/performance. Run heavy jobs serially.
Historical validation must not be described as fresh validation.

## Fresh evidence

The retained contract-163 snapshot runs correctly as an i386 executable.
A six-second inner-kernel CPU window, after three seconds of warmup on the
unchanged dictionary partition 1, collected 512 samples:

- Interpreter: 36.3%.
- Frame entry: 11.7%; bytecode call setup: 8.8%; bytecode return: 3.3%.
- Hinted own-property lookup: 5.5%; HasProperty: 3.9%.
- Flat string concatenation: 4.1%.
- Object.defineProperty itself: 1.6%.

This is exclusive sampled native-PC attribution, not an inclusive guest call
tree. Dispatch case/line-region boundaries are approximate. It does not justify
optimizing Object.defineProperty alone or treating every timeout as a feature
gap. Profiling used the existing single-child libc-profil diagnostic, not threads.

A completed counter-enabled diagnostic of partition 1 takes 14798.020 ms,
including 10972.738 ms in the inner native engine: 175704883 test instructions,
1788 native runs and one semantic exit (`load`). The normal watchdog still fails.

## Candidate implementation

- Kernel inline substitution folds newly constant integer expressions using
  the same operation catalog and folding implementation as initial lowering.
  Newly constant conditional branches select only their executable body.
  Call-argument evaluation remains owned by the existing ordered inline
  bindings. No compile-time semantics are assigned to ordinary JS locals.
  This operates during existing cloning rather than adding a whole-graph pass.
- CALL already classifies its target for validation/diagnostics. Ordinary
  native intrinsics now route directly to intrinsic dispatch rather than first
  attempting bytecode frame setup. Bytecode functions and native call/apply
  forwarding retain the existing shared activation/argument protocol.
- Comparison branch lookahead uses a bounded successor helper. Matching uses
  execution-encoded operands. Producer values remain
  published, both instructions consume budget, and profiling counts the branch.
  Fusion declines with only one budget unit or any aggressive-GC interval.
  The earlier comparison-only path lacked the latter accounting/safepoint guards.
- Named field/index address constructors remove neutral additions and fold
  constant scaled indices/displacements before inline eligibility. The same
  96-node budget now measures canonical expressions instead of redundant IR.
- Execution-local bytecode bounds refresh alongside the decoded bytecode
  address at all frame/code-view transitions, not on each lookahead.

No bytecode format, guest heap layout, function lifetime, allocation policy,
host semantic dependency or platform service is added. Contract 164 rejects
native images made with the preceding implementation. The JS reference backend
still executes ordinary independent bytecodes and supplies the semantic control.

## Intermediate measurements (not final acceptance)

- Constant-folding-only candidate: dictionary 1/6 still time out; 7/8 pass in
  7668.527/8624.410 ms. Retained control selection passes 7/8 in
  7567.360/8593.988 ms. This does **not** establish a dictionary speedup.
- Folding plus direct intrinsic routing: completed counter diagnostic 1 takes
  14124.164 ms, inner native time 10666.771 ms, identical test instruction count,
  run count and exit count. About 4.6% lower total elapsed in these observations,
  not a new normal-watchdog pass or a statistically established general gain.
- Initial NOT/IN lookahead candidate: 1/6 still time out, 7/8 pass in
  7648.827/8502.474 ms. No new pass claimed. Consolidated comparison-helper
  version requires its own validation below.

Raw receipts are ignored `artifacts/batch*` logs/images/profiles. None are
checked in. The first broad kernel/backend check passes; full acceptance is
pending. This worklog must not be used to relabel the accepted ECMA matrix.

## Rejected extension and fix-forward measurements

The initial consolidated candidate completed the full unchanged UTC ECMA run:
1101 pass / 228 fail (20 timeouts), four skips, zero unrun, 515.791 seconds
harness / 516.12 seconds wall, 266316 KiB peak RSS. It lost the large
Function-constructor file `ecma/FunctionObjects/15.3.1.1-3.js` to the watchdog,
with zero gains. **This candidate is not accepted.** Its NOT/IN lookahead
extension is removed; it added work even when no conditional followed.

The branch helper also exceeded inline eligibility before address
canonicalization: repeated zero-base/zero-displacement IR made it appear larger
than its actual work. Canonical lowering makes it 52 nodes and eligible under
the unchanged budget. Address candidate dictionary 7/8 measurements are
6946.603 / 8190.047 ms; the Function file still timed out. Following execution-
view bounds caching restores the focused Function pass at 9139.238 ms;
the serial retained contract-163 control passes at 9954.686 ms. These are
focused observations, not yet a new full-suite acceptance result.

## Execution-view candidate: focused and build gates

The focused Function pass remains at 9139.238 ms. Dictionary 7/8 pass at
6761.439 / 7925.206 ms; 1/6 still time out. This is not a claim that the
seven outstanding performance cases are solved.

Fresh builds all compare byte for byte, SHA-256
`740f1a909bdbff137279b441bed9d7f139e5916916038c38009f71d73988275f`:

- Node: 5.66 s / 324168 KiB peak RSS.
- Existing js_min with its library path set: 100.59 s / 396760 KiB.
- Genuine self-host: 84.90 s / 255956 KiB.
- Retained contract-163 executable building the **same current sources**:
  83.62 s / 255820 KiB.

The same-source self-build pair is about 1.5% slower on the candidate, not a
build-time speedup claim. Its RSS is essentially identical between the two
execution engines. Both current-source builds peak above the old-source
contract-163 receipt (239272 KiB); that historical difference must not be
mistaken for a measured execution-engine-only memory regression, nor silently
discarded. Node/js_min wall times remain near preceding source-build receipts.
These are individual observations, not a statistical nonregression proof.

## Contract-164 complete corpus gate and remaining regression

The corrected execution-view candidate completes UTC ECMA at **1102 pass /
227 fail (19 timeouts) / four skips / zero unrun**, 496538.827 ms harness /
496.82 seconds wall, 266196 KiB peak RSS. All 1333 filename outcomes match
the accepted matrix: zero gains, zero losses, zero missing. Full-run Function
is 9246.512 ms; dictionary 7/8 are 7398.165 / 8172.488 ms.

Imported Test262 completes **3292/3292**, zero failures/timeouts/unrun,
366.79 seconds / 247288 KiB. A fresh retained contract-163 control completes
3292/3292 in 350.63 seconds / 230844 KiB. The candidate is about 4.6% slower
in this pair and uses about one additional 16 MiB step of RSS. **Its correctness
does not establish performance acceptance.** The same two earliest heavy
lexical files take about 69.1/69.6 seconds versus 66.1/66.6 seconds in control.

Contract 165 investigates the abstraction cost rather than accepting that
regression: a simple inlined predicate return can branch directly on its
expression, preserving short-circuit order, inline debug scope and source
positions. Expression-value uses and helpers with argument-evaluation bindings
retain their existing emission. Comparison lookahead now expresses a boolean
match rather than materializing an intermediate successor/sentinel value.
This is a general backend conditional-lowering facility, not test recognition.
Contract-165 validation remains pending.

### Contract-165 WIP checkpoint

Simple predicate lowering passes existing kernel/backend integration, native
interpreter integration on the JS backend in both operand modes, and actual
kernel debug/non-debug byte equality in optimized and -O0 configurations.
The selected heavy lexical file S7.8.5_A1.1_T2 passes in **61492.370 ms**,
versus **66067.194 ms** fresh retained control and 69109.164 ms contract 164.
That is about 6.9% lower test time than control, not an all-suite speedup claim.

Completing direct conditional lowering for both polarities removes duplicate
if/while/replicated-loop fallback emission as well. Current focused results:
Function **8717.054 ms**; dictionary 6/7/8 **9856.567 / 6600.383 / 7736.751 ms**.
Dictionary 1 still times out. Partition 6 is close to the watchdog and is **not
yet entered as a gained full-suite pass**. Node source build **5.63 s /
317312 KiB**, snapshot 8301376 bytes, code 835765 bytes; SHA-256
`47bf8dea8ae8c5fa08208ff2fa62d8fe7da8e9a6f50633b21f722e373b533d52`.
Debug checks confirm unchanged machine code with/without debug information for
both optimization policies. Full contract-165 corpus, cross-host/self-build,
native fixture, application and benchmark gates remain pending.

The preceding contract-164 candidate additionally passed all 22 application
and 14 program outcomes through C snapshot and executable launchers, with the
source inputs absent for executable phases. Those are control results, not
contract-165 acceptance. No Date, Unicode, demo, external corpus or C source
was changed. The existing C loader was compiled unchanged for validation.

Node's native-interpreter fixture passes both operand modes; the i386 fixture
passed both modes before address canonicalization. Both full host core suites
passed before that final cleanup. Final structural GC passes: 24 rounds,
30 audits, 167613 edges, 254 property-index audits, 57 binding-index audits,
86 embedding collections, maximum observed bump 521168 bytes, 8 MiB cap.
Final i386 fixture/corpus/benchmark/application gates are still pending.

### Final contract-165 corpus results

The frozen c6991d3 implementation passes the actual i386 interpreter fixture
in both operand modes and structural GC stress (the figures above). Its full
ECMA run preserves all 1333 file statuses: **1102 pass / 227 fail (19 timeouts)
/ four configured skips / zero unrun**. Filename comparison reports no
gains, losses or missing files. Wall time **482.04 s**, harness
481757.945 ms, peak RSS **266196 KiB**. In particular, the near-watchdog
focused partition-6 result is not a full-suite gain.

Full Test262: **3292/3292 pass**, zero failures/timeouts/unrun; wall time
**320.46 s**, harness 319911.783 ms, individual-test sum 302457.177 ms,
peak RSS **214304 KiB**. The fresh retained contract-163 control takes
350.63 s / 230844 KiB, so the full-suite wall reduction is **8.6%**, with
16540 KiB lower peak RSS. Both runs are serial. This does not imply that
every individual test speeds up, or that outstanding ECMA timeout cases
are fixed. Cross-host builds, application and stock benchmark gates remain
pending; earlier contract-164 application passes are not substituted for them.

### Final contract-165 reproducibility and application gates

Node, js_min and genuine self-hosted source builds produce byte-identical
8301376-byte snapshots with SHA-256
`47bf8dea8ae8c5fa08208ff2fa62d8fe7da8e9a6f50633b21f722e373b533d52`.
Node takes **5.63 s / 317312 KiB**, js_min **100.51 s / 396872 KiB**,
self-hosted **82.20 s / 255844 KiB**. The immediately preceding candidate's
same-source old-seed build was 83.62 s / 255820 KiB; the historical old-source
build's lower 239272 KiB should not be confused with a same-source control.
No claim of reduced self-build memory is made.

Both complete core host suites pass, as do the final native fixture in both
operand modes and debug/non-debug machine-code identity checks in optimized
and -O0 modes. All **22 application outcomes and 14 program outcomes** pass
through both the C snapshot loader and executable. Applications cover demos
1–8 and the three HTTP examples. Programs cover bounded structural GC, raw
FFI, self-hosted compilation, compiler dependencies, I/O and multiplexed
contexts. The supplied packaging snapshot is removed before each executable
phase; the executable's original packaging input is also absent. These are
bounded checks, not a long graphical soak.

Full stock Octane validation is in progress. In particular, Mandreel passes
but has higher RSS than its historical record; a fresh retained-control
measurement is queued. No fresh Windows/cscript/mishmashvm validation has
been performed for this checkpoint, and prior contract-163 results are not
relabelled as contract-165 results.

### Stock Octane measurements, 12 December 2026

Each group runs in a fresh standalone executable process, serially, with
the unmodified stock workload. Scores below are overall group scores;
Splay and Mandreel include their latency component. The historical control
column comes from the accepted contract-163 report, not an adjacent paired
run. Consequently small score differences are not proof of a regression
or improvement. Fresh outlier controls are recorded below.

| Group | Previous score | Contract 165 score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 100 | 98.4 | 3.42 | 23936 |
| DeltaBlue | 102 | 103 | 3.43 | 54784 |
| Crypto | 177 | 184 | 25.31 | 39936 |
| RayTrace | 232 | 234 | 11.52 | 58880 |
| EarleyBoyer | 441 | 451 | 27.68 | 58624 |
| Splay | 646 | 736 | 3.90 | 382976 |
| NavierStokes | 246 | 258 | 10.62 | 28032 |
| PdfJS | 964 | 1089 | 18.21 | 103264 |
| Mandreel | 326 | 342 | 121.55 | 493144 |
| Gameboy | 855 | 896 | 15.46 | 75392 |
| CodeLoad | 97.1 | 103 | 29.13 | 59136 |
| Box2D | 403 | 416 | 14.12 | 59008 |
| zlib | 520 | 571 | 267.87 | 60288 |
| Typescript | 1362 | 1427 | 99.93 | 292556 |
| RegExp | 3.13 | 3.39 | 485.25 | 58880 |

All fifteen groups pass their stock correctness checks. Zlib's
recorded runtime is 9.0% lower than its historical 294.27 s; Typescript's
4.7% lower than 104.90 s. Memory is essentially unchanged for those two.
Mandreel's historical RSS was 448116 KiB, but a fresh retained-contract-163
control reaches **493192 KiB**, effectively identical to current **493144**.
That control scores **341** in **122.75 s**, versus current **342 / 121.55 s**.
The old report's lower memory is not reproduced by the retained binary;
it is not evidence of a current-change regression, and its cause remains
unexplained. Splay control: **715 / 4.02 s / 383104 KiB**, versus current
736 / 3.90 s / 382976 KiB. Richards control: **100 / 3.31 s / 24064 KiB**,
versus current 98.4 / 3.42 s / 23936 KiB. Retain that small short-run slowdown;
do not claim universal improvement. No benchmark, demo, external test,
watchdog or skip policy was changed.

The checkpoint's planned Linux gates are complete: full ECMA and Test262,
both host core suites, actual native fixtures and structural GC, debug code
identity, three-way source-build identity, both application launch paths,
and all stock Octane groups. Earlier pending statements above describe the
chronology, not outstanding Linux gates. Windows/cscript and mishmashvm
were not rerun in this batch. This is a validated performance checkpoint,
**not a completion of the seven outstanding ECMA performance cases**.
