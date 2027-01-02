# Test262 status

## Contract 201, 2 January 2027 — Linux and Wine

- Source `d7ccd6c`; 3292 pass, zero failures, timeouts or unrun on each path.
- Snapshot: 321.47 s, 231160 KiB peak RSS. Standalone executable with
  its input snapshot removed: 311.66 s, 216420 KiB peak RSS.
- Win32 executable under Wine: 3292 passed, zero failed, timed out or
  unrun. Wall time 307.41 s, harness elapsed 306784 ms.

## Contract 200, 2 January 2027 — Linux and Wine complete

- Source through `75a43a2`; snapshot SHA-256
  `2f56b131b159f882ae4e632ef5d114b069a5a0abcec718b3797d053b86591d3b`.
- Snapshot: **3292 pass / 0 fail / 0 timeout / 0 unrun**, exit zero.
  Harness **293322 ms**, summed tests **266442 ms**, process wall
  **293.90 s**, peak RSS **217156 KiB**. Corpus, limits and strict policy
  are unchanged.
- Executable, input snapshot absent: **3292 pass / 0 fail / 0 timeout /
  0 unrun**, exit zero. Harness **290143 ms**, summed tests **264218 ms**,
  process wall **290.70 s**, peak RSS **202144 KiB**.
- The complete snapshot acceptance queue finished with `accepted=true`.
  The remaining executable selection subsequently accepts all selected gates.
- Windows executable under Wine: **3292 pass / 0 fail / 0 timeout / 0 unrun**;
  harness **317249 ms**, summed tests **289031 ms**, process **317.82 s**,
  peak RSS **206580 KiB**. Its packaging input snapshot is absent. Receipt:
  `artifacts/parity200-wine-test262.{log,time}`.
- The separate application/debug acceptance also completes; see the
  [full ledger](guest_vm/docs/full-cycle-200.md). These Test262 results alone
  do not establish full ES5.1 compliance.
- Receipt: `artifacts/parity200-snapshot-cycle/results.json` and
  `snapshot-test262.{log,time.json}` in that directory.
  Executable receipt: `artifacts/parity200-exe-cycle/exe-test262.{log,time.json}`.

## Paged-metadata candidate 194, 1 January 2027, both Linux launchers

- Source through `70d6be1`, snapshot SHA-256
  `001f4dc95028a67c42e42791325e23344a5457d615620f40d3c0e15b490b899e`.
- Snapshot: **3292 pass / 0 fail / 0 timeout / 0 unrun**, exit zero. Harness
  **320819 ms**, summed tests **294635 ms**, process wall **321.41 s**,
  peak RSS **217740 KiB**. No corpus or limit changes.
- Executable, input snapshot absent: **3292 pass / 0 fail / 0 timeout /
  0 unrun**, exit zero. Harness **327688 ms**, summed tests **304216 ms**,
  process wall **328.22 s**, peak RSS **218352 KiB**.
- Both core and all eleven bounded demo/server outcomes pass. The full
  two-launcher queue is still running; remaining executable/platform gates
  are not inherited from 193. Receipts:
  `artifacts/parity194-linux-cycle/{snapshot,exe}-test262.{log,time.json}`.

## Cleanup candidate 193, 1 January 2027, 11:29--11:35 UTC

- Standalone executable, source through `c543d3f`; snapshot SHA-256
  `aceff702511f1ac68bb32d47d8d6c5c5b3c51344c30942ab2e5241139800b39b`.
  The disposable input snapshot is absent throughout executable acceptance.
- **3292 pass / 0 fail / 0 timed out / 0 unrun**, exit zero. Harness
  **329286 ms**, summed tests **304334 ms**, process wall **329.84 s**,
  peak RSS **218584 KiB**. No corpus, instruction-limit or strict-policy changes.
- Freestanding core and all eleven bounded demo/server outcomes also pass.
  Full ECMA/Octane/build/platform gates are pending, not inherited. See the
  [recovery report](guest_vm/docs/ecma-general-recovery.md).
- Receipt: `artifacts/parity193-exe-cycle/exe-test262.{log,time.json}`.

Recent preceding full executable runs, same imported test scope:

- 1 January, candidate 192: **3292/0/0/0**, **339.10 s / 216448 KiB**.
  Its later ECMA/Mandreel failures still reject that broader cycle.
- 1 January, candidate 191: **3292/0/0/0**, **373.08 s / 229012 KiB**.
  Its later ECMA/resource regressions still reject that broader cycle.
- 31 December, accepted contract 186: **3292/0/0/0**,
  **336.28 s / 212192 KiB**. The linked recovery report records the separate
  snapshot-launcher and Wine runs as well; these lines are executable metrics.

## Final Date-library image, 30 December 2026

- Source through `dde0e86`, snapshot `38b077fb...8271a4`, executable acceptance
  with its disposable snapshot input absent from before the first gate.
- **3292 pass / 0 fail / 0 timed out / 0 unrun**, all imported variants.
  Harness **356277 ms**, summed tests **327942 ms**, process wall **356.85 s**,
  peak RSS **215532 KiB**, exit zero. No corpus/limit/strict-policy changes.
- Core and all eleven bounded executable demo/server outcomes also pass.
  ECMA/Octane/platform/build checks are still in progress, not inherited from
  the earlier image. See [contract 183](guest_vm/docs/full-cycle-183.md).
- Receipt: `artifacts/date183-exe-cycle/exe-test262.{log,time.json}`.

## Contract 183 Date bring-up, 30 December 2026

- Corrected standalone executable: **3292 pass / 0 fail / 0 timeout /
  0 unrun**, all imported files/variants, unchanged limits and strict policy.
- Harness **344004 ms**, summed test execution **316840 ms**, process wall
  **344.52 s**, peak RSS **215912 KiB**, zero swap, exit zero. The executable's
  original snapshot input pathname is absent throughout this run.
- Snapshot SHA-256:
  `999bd3ec4a109d3def44906c12a99f53647bc320b590e5678a021a1550d8b7f2`.
  Receipt: `artifacts/date183-recovered-test262.{log,stderr}`.
- The first Date candidate had **3291 pass / one fail**, not a full pass.
  `S11.4.3_A3.5.js` caught Call-form `Date()` entering construction in a bare
  embedding runtime. The correction preserves that configuration's existing
  adapter path; installed Date algorithms still enter ordinary guest frames.
  The exact case and the complete suite pass after the correction.
- Structural GC also passes: 30 audits / 169327 checked edges / 86 embedding
  collections under an 8-MiB guest cap. Full ECMA before the narrow bare-call
  correction gains 72 passes and loses none. Broader build/platform/Octane
  validation is still pending; earlier contract-182 receipts are not relabeled.
  See [Date design and validation](guest_vm/docs/date-basic-bringup.md).

## Completed contract-182 cycle, 29 December 2026

- Latest imported-suite result on **each** Linux snapshot, Linux executable
  and Wine executable path: **3292 pass / 0 fail / 0 timed out / 0 unrun**.
  No cases, limits or strict/sloppy policy changed. Detailed runs below retain
  their own timings, memory measurements and source-absent conditions.
- Both full Linux ECMA runs preserve all baseline passes and gain one file.
  All fifteen stock Octane groups pass on both deployment paths; five-host
  source builds, packaging, applications, GC and real debugger gates complete.
- This is acceptance of the imported corpus and stated cycle, not a claim of
  full ES5.1 compliance: ECMA still has known failures and four configured
  slow skips. See [the complete report](guest_vm/docs/full-cycle-182.md) for
  exact scope and performance qualifications. No test/build process remains
  running at handoff.

2026-12-29 22:40--22:46, contract-182 Windows executable under Wine:

- **3292 pass / 0 fail / 0 timed out / 0 unrun**, all imported files/variants.
  Harness **352104.131 ms**, summed tests **322759.434 ms**, process wall
  **352.84 s**, GNU-time peak RSS **203292 KiB**, exit zero.
- Uses the five-host-identical snapshot, freshly packaged as PE. Original
  packaging input pathnames are absent throughout executable testing. Corpus,
  limits and strict/sloppy policy are unchanged. This is Wine acceptance, not
  a new physical XP/Win11 run or a full Windows ECMA result.
- Receipts: `artifacts/final182-wine-test262.{log,time}`. Shell/ctypes,
  loopback/default-bind HTTP (106 checks each), and raw-MSVCRT packaging also
  pass. See [contract 182](guest_vm/docs/full-cycle-182.md).

2026-12-29 12:17--12:22, contract-182 Linux executable, source snapshot absent:

- **3292 pass / 0 fail / 0 timed out / 0 unrun**, all imported files/variants.
  Harness **324010.342 ms**, summed tests **300796.255 ms**, process wall
  **324.57 s**, peak RSS **214968 KiB**, exit zero.
- This is the completed source-absent executable gate, separate from the
  earlier preliminary conformance run. The snapshot-launcher run below also
  passes all cases. Kernel, harness, limits and image bytes are unchanged.
- Receipts: `artifacts/cycle182/exe-test262.{log,time.json}`. The selected
  Linux launcher queue finishes with `accepted=true`; fresh Windows and the
  remaining full-cycle/platform gates are still pending. See
  [contract 182](guest_vm/docs/full-cycle-182.md).

2026-12-29 11:58--12:03, contract-182 Linux snapshot loader:

- **3292 pass / 0 fail / 0 timed out / 0 unrun**, all imported files/variants.
  Harness **335543.067 ms**, summed tests **312078.799 ms**, process wall
  **336.09 s**, peak RSS **214932 KiB**, exit zero.
- Sources/image are unchanged from `cbe297c`; current validation supervisor
  is `0c7bce0`. Snapshot SHA-256 is the same as the executable run below.
  Corpus, harness, strict/sloppy policy and instruction limits are unchanged.
- Receipts: `artifacts/cycle182/snapshot-test262.{log,time.json}`. This is the
  completed snapshot-launcher gate; the source-absent executable half and
  platform/full-cycle gates are still pending. No historical receipt is
  relabeled and the difference from the earlier executable timing is not a
  matched same-launcher speedup claim. See
  [contract 182](guest_vm/docs/full-cycle-182.md).

2026-12-29 11:09--11:14, recovered contract-182 Linux executable:

- Complete imported selection: **3292 pass / 0 fail / 0 timed out / 0 unrun**.
  Harness **351047.766 ms**, summed tests **325428.837 ms**, process wall
  **351.54 s**, peak RSS **215036 KiB**, exit status zero.
- Fresh Node build and executable packaging from recovered `cbe297c` sources;
  snapshot SHA-256
  `9835485c0f6a57fa26592c895c8b9bfd431f368322a2924daae91fb367670dd8`.
  Documentation-only recovery commit `df4a152` was current during this run.
  No harness, corpus, instruction limit or strict/sloppy policy changes.
- The pre-crash run was truncated and is not counted. Receipts:
  `artifacts/recovery182-test262.{log,time}`. The source snapshot remained
  present for this conformance run; this is not the separate source-absent
  executable packaging gate or fresh snapshot-loader/Windows acceptance.
- This single run is faster than the historical contract-178 executable
  sample below, but it is not an adjacent alternating performance control.
  Full Octane performance controls are running separately and serially.

2026-12-28, old-image performance control (not new conformance coverage):

- Retained contract-172 executable: **3292/3292**, zero failures/timeouts/unrun;
  harness **354810.422 ms**, summed tests **331674.582 ms**, wall **355.36 s**,
  peak RSS **228292 KiB**. Receipt:
  `artifacts/parity178-full-test262-old-control.{log,time}`.
- Completed current executable: **366.90 s / 199192 KiB**. Current is about
  3.2% slower and has lower peak RSS in these samples. These are same-launcher
  observations, not a repeated alternating pair or exact performance-parity
  proof. The four dominant lexical tests total 274412.215 / 279818.016 ms
  old/current; full-suite timing differs from isolated-file timing on both.
- The current-image full suites were not repeated to obtain this control.
  See [contract 178](guest_vm/docs/full-cycle-178.md) for the complete scope.

2026-12-28, contract 178 Windows executable under Wine:

- **3292/3292**, zero failures/timeouts/unrun; harness **365505.163 ms**,
  individual-test sum **336283.270 ms**, process wall **366.18 s**.
- GNU time reports peak RSS **214908 KiB**. A live sample during the lexical
  group reports 202592 KiB high-water and zero process swap; that sample is
  not substituted for the final process peak.
- Receipts: `artifacts/parity178-wine-test262.{log,time}`. The executable is
  built from the same five-host-identical snapshot as both Linux launchers.
  Corpus, harness, instruction limits and strict/sloppy policy are unchanged.

2026-12-27, contract 178 executable full run:

- **3292/3292**, zero failures/timeouts/unrun; harness **366290.423 ms**,
  individual-test total **342450.506 ms**. Receipt:
  `artifacts/cycle178/exe-test262.log`.
- The disposable snapshot is absent throughout executable acceptance. Both
  Linux launchers now pass the full imported subset. This is not a fresh
  Wine result or completed performance-acceptance claim.

2026-12-27, contract 178 snapshot-loader full run:

- **3292/3292**, zero failures/timeouts/unrun; harness **384965.555 ms**,
  individual-test total **357425.864 ms**. Receipt:
  `artifacts/cycle178/snapshot-test262.log`.
- Correctness passes; whole-suite performance is not called restored from
  the isolated-file control. The full run remains slower than the older
  contract-174/172 receipts; an adjacent old-image full-suite comparison is
  still required. A sampled process reports 99.4% CPU and zero cgroup
  throttling, so contention is not assumed to explain the difference.
- Executable/Wine full runs and broader acceptance remain pending. See
  [contract 178](guest_vm/docs/full-cycle-178.md).

2026-12-27, contract 177 performance-control cycle:

- Full Linux snapshot launcher: **3292/3292**, zero failures/timeouts/unrun;
  harness **380061.641 ms**, individual-test total **353929.321 ms**.
- The slower heavy lexical timings prompted a cache-first lookup correction
  before the remaining long suites. This is not completed all-platform or
  performance acceptance. Receipt: `artifacts/cycle177/snapshot-test262.log`.
- Contract 178's fresh adjacent heavy-file control passes in **61414.813 ms**
  versus **61558.944 ms** on the old image. Full current-image results remain
  pending; see [contract 178](guest_vm/docs/full-cycle-178.md).

2026-12-27, compatibility working point, native contract 174:

- Full Linux freestanding executable: **3292/3292**, zero failures, timeouts
  or unrun tests; harness elapsed **327400.867 ms**, individual-test total
  **303339.123 ms**. Receipt: `artifacts/parity174-test262.log`.
- The packaging snapshot was renamed away before execution. Corpus, harness,
  variant policy and instruction limits are unchanged.
- This validates the accessor/RegExp-result changes, not a fresh Wine,
  snapshot-launcher, source-build identity or all-suite acceptance cycle.
  See [the batch report](guest_vm/docs/property-compatibility-batch.md).

2026-12-27, completed full cycle, native contract 172:

- Full Linux snapshot launcher: **3292/3292**, zero failures/timeouts/unrun;
  **348.81 s / 212336 KiB**, harness **348259.395 ms**.
- The retained same-image Linux executable run below passes **3292/3292**,
  **358.63 s / 228388 KiB**. It is not needlessly rerun or relabelled fresh.
- Full Wine executable: **3292/3292**, zero failures/timeouts/unrun;
  **365.614 s / 232032 KiB** actual process high-water, zero swap;
  harness **363369.068 ms**.
- Corpus, harness, strict/sloppy policy and limits are unchanged. A later
  debug-metadata-only correction produces byte-identical normal snapshots,
  so these execution results remain valid. This is not a claim that all
  historical ECMA files pass or that this imported corpus proves full ES5.1.
- Receipts: `artifacts/cycle172-snapshot/snapshot-test262.*`,
  `artifacts/cycle172-win-test262.*`; complete scope and qualifications are in
  the [full-cycle report](guest_vm/docs/full-cycle-172.md).

2026-12-26, immutable activation-backed function caller, native contract 172:

- Corrected Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun;
  corpus, harness, strict/sloppy policy and instruction limits unchanged.
- Process **358.63 s / 228388 KiB**, harness **357701.274 ms**, summed tests
  **329649.547 ms**. Receipt: `artifacts/ecma172-stable-test262.time`.
- Initial candidate also passed 3292/3292 (335.40 s / 211096 KiB), before
  the shared-template SameValue guard. That earlier run is not relabeled as
  acceptance of the correction. Both full runs are retained.
- This is a regression check, not new Test262 coverage or an ES5.1-compliance
  claim; the separate full ECMA run gains two specific Node-passing files.
- See [caller implementation and precise gate scope](guest_vm/docs/legacy-function-caller.md).

2026-12-20, phased program reservation, native contract 171:

- Full Linux snapshot launcher: **3292/3292 pass**, zero failures/timeouts/
  unrun; **376.97 s / 229248 KiB**. Harness **376353.516 ms**, summed tests
  **349612.644 ms**.
- Full Linux freestanding executable, actual suite snapshot deleted:
  **3292/3292 pass**, zero failures/timeouts/unrun; **327.69 s / 228728 KiB**.
  Harness **327077.454 ms**, summed tests **306370.416 ms**.
- Same corpus, strict/sloppy policy and limits. Each complete launcher run
  has an observed zero process exit. The timing difference is retained;
  these are separate serial samples, not a controlled compiler speedup.
- Full Wine guest executable: **3292/3292 pass**, zero failures/timeouts/unrun,
  **357.439 s / 232432 KiB** actual guest-process VmHWM, 357 samples and zero
  observed process/mapped swap. Harness **356773.235 ms**, summed tests
  **331227.659 ms**. Receipt: `artifacts/cycle171-win-test262.result.json`
  and its log. No fresh physical-Windows claim.
- Receipts: `artifacts/cycle171-suites/{snapshot,exe}-test262.{log,time.json}`.
  See the [full-cycle report](guest_vm/docs/isfinite-full-validation.md).

2026-12-20, guest-owned isFinite, native contract 170:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun.
- **331.20 seconds / 213144 KiB** peak RSS; harness **330678.007 ms**,
  summed tests **309286.510 ms**. Corpus, harness and limits are unchanged.
- This fixes a direct-root global gap, not previously failing imported tests.
  The standalone numeric-globals section passes 29 assertions; an injected
  always-true implementation is correctly rejected by those assertions.
- Both core hosts pass 372 assertions. Node/js_min/self-hosted source builds
  produce identical snapshots. Other full-platform/Octane/application results
  remain those of contract 169; they were not rerun in this focused batch.
- Receipts: `artifacts/finite-test262.{log,time}`. See
  [implementation and exact validation scope](guest_vm/docs/global-isfinite.md).

2026-12-19, post-GC allocation budget, native contract 169:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun;
  manifest, harness, strict/sloppy policy and instruction limits unchanged.
- **358.64 seconds / 230020 KiB**, harness **358003.368 ms**, summed tests
  **332505.788 ms**. Receipt: artifacts/proto169-test262.log and .time.
- Contract 168 was 344.32 s / 230756 KiB; contract 167 was 355.00 s /
  214416 KiB. Keep the measured timing increase rather than claiming a suite
  speedup from the separate Typescript memory improvement.
- Full ECMA preserves all 1333 contract-168 statuses. Both core hosts, all 15
  stock Octane groups, application/program matrices, four-host source identity
  and Wine's 36 focused prototype files pass. Linux/Windows mishmashvm clean
  bootstraps match eight reference objects; bounded SDL checks pass including
  `i` and normal close. See [budget report](guest_vm/docs/post-gc-allocation-budget.md).

2026-12-19, legacy prototype accessor, native contract 168:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun,
  unchanged manifest, harness and limits.
- **344.32 seconds / 230756 KiB**, harness **343729.224 ms**, summed tests
  **321729.781 ms**. Receipt: artifacts/proto168-test262.log and .time.
- Previous 355.00 s / 214416 KiB; earlier contract 166 was 230628 KiB. The
  immediate-predecessor RSS increase is retained, not attributed to a GC
  policy change or hidden by choosing the older comparison.
- Full ECMA gains the targeted 36 Node/SpiderMonkey prototype files. Exact
  full-run losses and outstanding validation are documented in the
  [batch report](guest_vm/docs/legacy-prototype-accessor.md).

2026-12-19, receiver/coercion compliance batch, native contract 167:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun;
  manifest, harness, strict/sloppy policy and limits unchanged.
- **355.00 seconds / 214416 KiB**; harness **354403.823 ms**, summed tests
  **332037.198 ms**. Receipt: artifacts/receiver167-test262.log.
- Prior accepted run: 351.55 seconds / 230628 KiB. Wall time is approximately
  unchanged; lower observed peak is not attributed to a GC-policy change.
- Full ECMA gains nine specific Node-passing files with no lost baseline
  passes. Node/js_min/self/cscript source snapshots and Node/cscript Win32
  packaging now pass byte identity. Full stock Octane passes 15/15 groups;
  Linux/Windows mishmashvm bootstraps match all eight reference objects;
  Linux test(0)/(16) and Windows SDL test(2)/(16) pass bounded checks including
  `i` and normal close. Older receipts are not silently applied to this code.
  See [current batch report](guest_vm/docs/ecma-receiver-coercion.md).

2026-12-14, native call instruction selection, native contract 166:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun.
  Manifest, harness, authored strict/sloppy policy and budgets unchanged.
- **351.55 seconds / 230628 KiB**; harness **350937.968 ms**, summed tests
  **328960.383 ms**. Receipt: artifacts/call-aligned-test262.log.
- Fresh retained control: **3292/3292**, **354.81 seconds / 230724 KiB**.
  The historical-to-current peak increase also occurs with the unchanged
  old executable; it is not an observed old/new runtime memory regression.
- Runs are serial. This is the full imported subset, not proof of complete
  ES5.1 compliance. See [measurements and limits](guest_vm/docs/call-entry-throughput.md).

2026-12-13, compiler scratch pool (45cd37b), native contract 165 unchanged:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun;
  unchanged manifest, harness and strict/sloppy policy.
- **335.22 seconds / 214428 KiB**; harness **334685.176 ms**, summed tests
  **316990.994 ms**. Receipt: artifacts/pool-test262.log.
- Preceding shared-walker run: 334.25 seconds / 230600 KiB. Time is
  approximately unchanged; observed peak is 16172 KiB lower (7.0%).
- All heavy runs are serial. This is the imported subset, not full ES5.1
  compliance. See [scratch-pool design and acceptance scope](guest_vm/docs/compiler-scratch-ownership.md).

2026-12-13, shared declaration traversal (de7473b), native contract 165:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun.
  Manifest, harness and strict/sloppy policy are unchanged.
- **334.25 seconds / 230600 KiB**; harness **333715.755 ms**, summed tests
  **315706.890 ms**. Receipt: artifacts/stateless-test262.log.
- Root-scope predecessor: **329.38 seconds / 230800 KiB**. Fresh retained
  control: **346.94 seconds / 214028 KiB**. The shared traversal does not
  eliminate the reproduced peak-memory increase; no RSS-fix claim is made.
- These runs are serial. This is the whole imported 3292-test subset, not
  a claim of complete ES5.1 coverage. See [the frontend worklog](guest_vm/docs/frontend-throughput-cleanup.md).

2026-12-12, allocation-driven heap growth (d081a7f), native contract 163:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun;
  unchanged manifest, harness, skips policy and authored strict/sloppy policy.
- **338.84 seconds / 230848 KiB**, harness **338279.902 ms**, summed tests
  **316318.115 ms**. Prior contract-162 receipt: 356.32 seconds / 303344 KiB.
  These are historical full-run comparisons, not paired CPU controls.
- This completed run was serial. An earlier brief accidental overlap with
  unfinished ECMA was terminated and is not counted as a suite result.
- Receipt: artifacts/reuse163c-test262.log. Growth implementation, memory
  measurements and other gates: [allocation-driven heap growth](guest_vm/docs/allocation-driven-heap-growth.md).

2026-12-11, Function.arguments compatibility (56a6250), native contract 162:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun,
  unchanged manifest, harness and authored strict/sloppy policy.
- **356.32 s / 303344 KiB**, harness **355710.870 ms**, summed tests
  **334288.435 ms**. Retained pre-feature: 315.76 s / 303488 KiB,
  harness 315212.607 ms. The slower raw full-run time is retained, not hidden.
- Heavy lexical tests: **66605.907, 66755.411, 71982.372, 67172.165 ms**.
  A fresh adjacent retained contract-157 executable control takes **68481.450
  ms** for the first case, versus the new image's 66605.907 ms. This does not
  reproduce a regression on that measured case; it is not proof of universal
  performance parity. Receipt: artifacts/arguments162-baseline-heavy-control.log.
- Final ECMA: **1102 pass / 227 fail (19 timeouts) / four existing skips /
  zero unrun**, eight specific Node-parity gains and zero lost baseline passes.
  Matrix function_arguments162_2026_12_11. GC and focused/core checks pass.
- Final Node/js_min/genuine self-build snapshots are bit identical, as is an
  adjacent old-seed build of current sources. All 22 application and 14 program
  outcomes pass through both launchers, with actual packaging inputs deleted
  before executable phases. Octane quick correctness passes 15/15 groups;
  these are not fresh stock scores or Windows/cscript/mishmashvm receipts.
- [Design, caught failures and validation scope](guest_vm/docs/function-arguments-compatibility.md).

2026-12-11, JSON/allocation follow-up (bcfc9fc), native contract 157:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun,
  unchanged imported manifest, harness and authored strict/sloppy policy.
- **315.76 s / 303488 KiB**, harness **315212.607 ms**, summed tests
  **297813.171 ms**. Retained pre-JSON receipt: 315.57 s / 303140 KiB,
  harness 314950.552 ms. Time and memory remain in that envelope.
- Four heavy lexical/eval tests: **58926.871, 59674.885, 63067.059,
  60768.479 ms**. The adjacent old-image control for the first case takes
  66768.446 ms; individual historical timings vary, so no universal speedup
  is inferred from one comparison.
- A doubling-policy experiment also passed but peaked at 427756 KiB; it was
  not retained. The final implementation uses uniform 3/2 growth and a small
  inlinable capacity guard separate from the cold growth transaction.
- Final complete ECMA: **1094 pass / 235 fail (19 timeouts) / four existing
  skips / zero unrun**. Exactly two new JSON passes and no lost baseline
  passes. Full JSON is 36/36; Date and Unicode code are unchanged.
- Node/js_min/genuine self-build snapshots compare bit for bit. Source build
  times are 5.60 / 99.07 / 81.46 seconds. Final application gates pass 22/22,
  standalone program gates 14/14, and Octane quick correctness 15/15 groups.
  Structural and native-root GC checks pass. Scope and receipts are recorded
  in guest_vm/docs/json-bringup.md; no new stock Octane scores are claimed.

2026-12-11, legacy with declarations (7a8b882), native contract 154:

- Full Linux executable: **3292/3292 pass**, zero failures/timeouts/unrun,
  exit zero. Imported manifest and harness remain unchanged.
- **315.57 s / 303140 KiB**, harness 314950.552 ms, tests 294146.373 ms.
- Full ECMA gains exactly the two requested with/declaration compatibility
  targets, with zero lost baseline passes: **1092 pass / 237 fail (20 timeouts)
  / four skips / zero unrun**. Date and Unicode implementations are unchanged.
- Final native core/build/application checks pass. Broader validation exposed
  a predecode addressing defect, fixed under contract 155; all 820597 ordinary
  native code bytes remain identical to the full-suite image above. Those full
  receipts are not relabeled as later-contract runs. Node/js_min core, three-host
  build identity, structural GC, 22/22 applications and fifteen quick Octane
  groups pass; both target files also pass under the final Win32 PE in Wine.
  See guest_vm/LEGACY_WITH_DECLARATIONS.md for exact scope and receipts.

2026-12-10, packed-analysis fix 5dcb43b (contract 154), full Linux executable:

- **3292/3292 pass**, zero failures/timeouts/unrun; exit zero. Complete
  imported manifest, unchanged harness/corpus/variant policy.
- **355.57 s / 303352 KiB**, harness 354997.379 ms, summed tests 334875.031 ms.
  Four heavy lexical tests take 68187.936, 68956.598, 69469.785 and
  67851.601 ms. These single-run timings do not isolate compiler effects
  from the retained-image variability described below.
- Node core and fixed-work PdfJS pass; PdfJS scratch RSS is back to baseline.
  Full ECMA has one watchdog loss, with adjacent retained-image failure and
  candidate focused pass; that raw full run remains unaccepted. Post-fix
  native core/build identity/application checks also pass. Post-fix structural
  GC and all fifteen quick Octane groups pass; a stock PdfJS confirmation
  restores baseline RSS. No new ECMA passes or full-run parity acceptance is
  claimed for the marginal watchdog result. See
  guest_vm/ECMA_EXECUTION_THROUGHPUT.md.

2026-12-10, f202fa4 (native contract 154), full Linux executable:

- **3292/3292 pass**, zero failures/timeouts/unrun; exit zero. This is the
  complete imported manifest (chapters 06, 07, 09–13), not every ES5 built-in
  test ever published. Harness, corpus and variant policy are unchanged.
- **395.26 s / 303184 KiB**; harness 394649.726 ms, summed tests 369269.744 ms.
  The four heavy lexical tests take 69417.030, 75850.598, 78228.500 and
  76216.381 ms. This is slower than the earlier boundary candidate's 322.52 s;
  an adjacent retained-image control takes 66214.689 ms for S7.8.5_A1.1_T2
  versus checkpoint 64848.524 ms, both passing. That comparison does not
  reproduce a slowdown; whole-suite observations remain recorded rather than
  relabeled as a speedup or an isolated code regression.
- Full ECMA retains every previous per-file outcome; three-host snapshot
  identity and bounded structural GC checks pass. Application/Octane checks
  remain pending. See guest_vm/ECMA_EXECUTION_THROUGHPUT.md for exact scope.

2026-12-04, fresh cscript-produced Windows executable, handler packing:

- Full Wine run: **3292/3292 pass**, zero failures/timeouts/unrun; confirmed
  process exit zero. Actual guest-process peak RSS **307792 KiB**, zero swap,
  elapsed **370.701 s**, harness **369909.567 ms**, tests **343604.004 ms**.
- An earlier run also printed the complete 3292-pass summary before the
  interrupted supervisor lost its exit receipt. That log is retained, not
  treated as a failing test or as a complete memory measurement. One fresh
  full confirmation supplied the missing exit and memory receipts.
- Cscript/Node/js_min/genuine self-host snapshots are byte-identical;
  independently packaged cscript/Node Win32 executables are byte-identical.
  See [the cross-platform validation report](HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md).

2026-12-04, handler-local register packing (native contract 153 unchanged):

- Full source-absent executable: **3292/3292 pass**, zero failures, timeouts
  or unrun; exit zero. No Test262 harness, corpus or policy changes.
- **344.54 s / 303468 KiB**, harness 343879.675 ms, summed tests
  321324.167 ms; preceding observation 312.91 s / 303360 KiB.
  Do not describe the older/newer whole-suite difference as an isolated
  compiler slowdown or a speedup: a fresh retained-image control takes
  66764.884 ms for lexical S7.8.5_A1.1_T2 versus candidate 62964.116 ms
  and the older retained observation 57227.663 ms.
- Full ECMA preserves the accepted passing filenames after the separate
  Linux ECMA supervisor change; Test262 supervision is unchanged. Build and
  broader acceptance details: [work log](guest_vm/ECMA_HANDLER_REGISTER_PACKING.md).

2026-12-04, lazy compiler argument metadata (`05bead5`, contract 153):

- Full source-absent executable: **3292/3292 pass**, zero failures, timeouts
  or unrun tests. No corpus, harness, instruction-limit or variant-policy
  changes. Process exit zero was recorded.
- **312.91 s / 303360 KiB**, harness **312259.473 ms**, summed tests
  **292266.776 ms**. Previous accepted checkpoint: 359.77 s / 303388 KiB;
  this complete observation is **13.0% faster**, not a controlled universal
  interpreter speedup claim.
- Full ECMA retains every specific accepted outcome (1090 pass / 239 fail /
  four existing skips); Node and js_min core and cross-host/self-hosted
  snapshot identity pass. Full stock Mandreel passes, score 339 versus the
  recorded 311. Remaining Octane/application/Windows checks are in progress.
- See [the allocation/build work log](guest_vm/COMPILER_ARGUMENT_METADATA_2026-12-04.md).
  Receipts: ignored artifacts/lazy-arguments-test262-full.log and .time.

2026-12-04, allocator-authority checkpoint (contract 153):

- Full serial source-absent executable: **3292/3292 passed**, zero failures,
  timeouts or unrun; no corpus/harness/limit/variant-policy changes.
- Candidate: **359.77 s / 303388 KiB**, harness **359131.471 ms**, summed
  tests **339766.652 ms**. A nearby retained contract-150 full control also
  passes 3292/3292: **350.66 s / 303160 KiB**, harness **349998.704 ms**,
  summed tests **331177.121 ms**. This pair is 2.6% slower on the candidate;
  it does not establish performance neutrality. The earlier accepted 150 run
  was 330.73 s; that older timing difference is not attributed solely to code.
- Both specific ECMA watchdog losses are restored; all 1333 statuses match
  accepted 150. All eleven demo/server checks pass; corrected native GC
  checks 30 audits / 164190 edges / 254 property / 57 binding indexes.
- Node and js_min core each pass 15 programs / 324 assertions. Independent
  Node/js_min and genuine self-hosted snapshots are byte-identical. All
  fourteen non-RegExp Octane stock runs pass, and RegExp quick correctness
  passes. Both launchers pass all eleven demo/server gates; the normal
  snapshot loader passes all seven program gates. See
  [the complete checkpoint report](FULL_VALIDATION_CONTRACT153_2026-12-04.md)
  for exact scope and performance limitations.
- Receipts: artifacts/ecma-authority153b-test262.*, -baseline150-test262.*,
  -apps/, -gc.*, -jsmin-core.* and -self-*.

2026-12-04, unaccepted call-entry / Boolean candidate (contract 152):

- Complete serial source-absent executable: **3292/3292 passed**, zero failures,
  timeouts or unrun. Corpus, harness, variant selection and limits unchanged.
- Process **365.34 s / 303472 KiB**, harness **364645.112 ms**, summed tests
  **340348.849 ms**. Accepted contract 150 was 330.73 s / 303164 KiB: this
  candidate is 10.5% slower in the recorded full runs, not performance-neutral.
- Seven program gates and eleven demo/server gates also pass on that image.
  GC: 30 structural audits, 164190 checked edges, 254 property-index audits,
  57 binding-index audits, 86 embedding collections, 8 MiB cap. These are
  bounded structural/interaction checks, not long endurance runs.
- ECMA loses dictionary partitions 7/8 to its watchdog, so this is not an
  accepted replacement for 150. Its raw outcomes remain in the ECMA matrix.
  Receipts: artifacts/ecma-boolean152-test262.*, -programs/ and -apps/.
- A subsequent Boolean factoring source candidate uses a separate
  ecma-boolean-call152 image/receipt prefix; this completed run is not claimed
  as validation of that later image.

2026-12-03, shared direct-eval policy / validated slot hints (contract 150):

- Full serial source-absent executable: **3292/3292 passed**, zero failures,
  timeouts or unrun. No corpus, harness or limit changes.
- Process **330.73 s / 303164 KiB**, harness **330121.658 ms**, summed
  tests **312126.268 ms**. Previous contract 149: 373.26 s / 303344 KiB.
  These are unpaired complete-run measurements, not a universal speedup claim.
- Receipts: ignored artifacts/ecma-slot-hints-test262.log and .time.
  Full ECMA also gains three passes with none lost; remaining Octane and
  build verification is tracked separately.

2026-12-03, native reusable-space accounting (contract 149):

- Full serial Linux executable: **3292/3292 passed**, zero failures,
  timeouts or unrun. Corpus, harness and execution limits are unchanged.
- Process **373.26 s / 303344 KiB**, harness **371220.629 ms**, summed
  tests **333223.857 ms**. Contract 148: 364.82 s / 578864 KiB. Peak RSS
  decreases by 47.6%; elapsed process time is 2.3% higher in these unpaired
  observations, not represented as a speedup.
- Executable image SHA-256:
  `7cd8e25fe24a5658ac3c93798bb59cdd091b57a3703a28620532eafcb3460805`.
  Source snapshot moved aside during the run, before completion. Subsequent
  executable suites start with the source path already absent.
- Receipts: ignored artifacts/recheck149-test262.log and .time. Full ECMA,
  stock Octane, self-build and clean mishmashvm bootstraps are still pending;
  this checkpoint does not claim their completion.

2026-12-02, shared eval continuations / stateless record traversal (contract 148):

- Full serial source-absent executable: **3292/3292 passed**, zero failures,
  timeouts or unrun. No corpus, harness or limit changes.
- Process **364.82 s / 578864 KiB**, harness **364124.037 ms**, summed tests
  **342590.953 ms**. Previous complete process: 355.11 s / 578772 KiB.
  RSS is effectively unchanged; elapsed time is about 2.7% higher in these
  unpaired runs. Controlled Node GC/kernel comparisons are recorded in
  guest_vm/docs/ecma-parity-work.md rather than treating unpaired timings
  as proof of a particular code-level regression or improvement.
- Node/js_min core suites each pass 15 programs / 324 assertions. Expanded
  standalone eval integration passes normally and with 124 native collections;
  all seven program gates and eleven demo/server gates pass. Node, js_min and
  genuine self-hosted builds produce identical 8157976-byte snapshots, SHA-256
  `be1a2dc59aed6f141506424ee1eb1659478d7c9ae5891cb58332637e2bf3da6c`.
- Receipt: ignored artifacts/parity-visitor148-test262.log and .time.
  Octane correctness also passes, but its RegExp RSS increase remains under
  investigation; this Test262 result does not clear that memory concern.

2026-12-02, lazy private tails / balanced-block fast case (contract 145):

- Full serial source-absent executable: **3292/3292 passed**, zero failures,
  timeouts or unrun. No corpus, harness or limit changes.
- Process **355.11 s / 578772 KiB**, harness **354440.077 ms**, summed tests
  **336445.538 ms**. Contract 143: 374.09 s / 578724 KiB; preceding contract
  141: 393.82 s / 578568 KiB. About 9.8% less elapsed time than contract 141,
  with essentially unchanged RSS; these are unpaired measurements.
- Receipt: ignored `artifacts/parity-direct-test262.log` and `.time`.
  Node/js_min/genuine-self snapshots are bit-identical, SHA-256
  `b136b5bf2eccaa6a2fd11b02e472531f1284663626d51edb3a7e51114f5b4f79`.
  Full ECMA preserves the two replacement gains but loses the borderline
  dictionary partition 8 watchdog pass; see ECMA_TESTS_STATUS.md. That raw
  failure is not replaced by a retry or hidden by this Test262 result.

2026-12-02, immutable string blocks (contract 143):

- Full serial source-absent executable: **3292/3292 passed**, zero failures,
  timeouts or unrun. Corpus, harness and execution limits unchanged.
- Process **374.09 s / 578724 KiB**, harness **373419.341 ms**, summed tests
  **351315.136 ms**. Previous complete run: 393.82 s / 578568 KiB.
  About 5% less elapsed time and essentially unchanged RSS, unpaired runs.
- The four exhaustive lexical tests take **69.812 / 70.854 / 76.479 /
  71.437 seconds**, versus 73.39 / 76.62 / 79.08 / 74.49 previously.
- Receipt: ignored `artifacts/parity-forest-test262.log` and `.time`.
  Fresh final snapshot: 8104728 bytes, SHA-256
  `95db8708f89bfb52c0ab246915c5d0c03ac71d914ad6b7bc79410290b49cef1d`.
  Its kernel bytes match the full ECMA-tested image; intervening changes
  were comments only. Full ECMA: 1087 pass / 242 fail / four existing skips,
  three gains and zero lost passes. See ECMA_TESTS_STATUS.md.

2026-12-02, compiler/call correctness candidate (contract 141):

- Full serial UTC executable: **3292/3292 passed**, zero failures, timeouts
  or unrun. Corpus, harness and limits unchanged. Receipt:
  ignored artifacts/parity-free-names-test262.log/.time.
- Process **393.82 s / 578568 KiB**, summed tests **369946.060 ms**.
  This is slower than the preceding complete receipts; it is not recorded as
  a speedup. The four exhaustive lexical tests take 73.39/76.62/79.08/74.49 s.
- A fresh retained contract-140 executable repeats the first of those tests
  in **70.95 s**, versus candidate **73.39 s**, approximately 3.4% slower for
  the candidate. The earlier contract-137 receipt was 62.46 s for that test.
  Current host conditions account for much, but not proven all, of the old
  versus new difference. These are serial observations, not paired medians.
- Node/js_min core and all seven standalone program gates pass. Bounded GC:
  30 audits, 148537 edges, 254 property-index audits, 84 embedding collections,
  maximum observed bump 441664 under an 8 MiB cap. All eleven demo/server
  gates pass with the source snapshot pathname absent. All fifteen Octane
  quick correctness groups pass. Node/js_min/genuine-self snapshots are
  bit-identical; see the build receipts in guest_vm/docs/ecma-parity-work.md.
  The new full ECMA run is 1084 pass / 245 fail / four existing skips, nine
  gained Node-passing files and zero lost passes; see ECMA_TESTS_STATUS.md.

2026-12-01, with references / native named operations (contract 136):

- Full serial UTC packaged executable: **3292/3292 passed**, zero failures,
  timeouts or unrun, unchanged corpus/harness/limits.
- Process **327.74 s / 578756 KiB**, harness **327106.177 ms**, summed tests
  **310784.329 ms**. Preceding contract 134: 347.52 s / 578528 KiB.
  These are unpaired observations, not a general speedup claim.
- Raw receipt: ignored artifacts/with-final-test262.log/.time. Source snapshot
  pathname absent during execution. ECMA gains six semantic passes but retains
  a dictionary partition 8 watchdog loss; see ECMA_TESTS_STATUS.md.

2026-12-01, call setup / program-owned register images (`163fa22`, contract 134):

- Full serial UTC executable: **3292/3292 passed**, zero failures, timeouts,
  skips or unrun; corpus/harness/limits unchanged.
- Process **347.52 s / 578528 KiB**, harness **346851.305 ms**, summed tests
  **330130.197 ms**. Preceding 362.44 s / 578368 KiB: about 4% less elapsed
  time with essentially unchanged RSS, as unpaired observations.
- Exact full ECMA comparison gains two Node-passing files with no pass losses.
  Node and js_min core, bounded GC and all eleven application gates pass.
  Logs: ignored artifacts/call-setup-test262.*, call-setup-core.log,
  call-setup-jsmin-core.log, call-setup-programs* and call-setup-apps*.
- A later compiler statement-classification cleanup has identical native
  interpreter/collector code (731028 bytes), with fresh Node core and
  Node/js_min/genuine-self-build equality. Full native receipt remains from
  `163fa22`, not a claimed second full run of the final artifact. See the
  exact image/build provenance in ECMA_TESTS_STATUS.md.

2026-12-01, Math/JSON internal class tags (contract 133):

- Full serial UTC executable: **3292 executed / 3292 passed / zero failures,
  timeouts, skips or unrun**. No corpus, harness or limit changes.
- Process **362.44 s / 578368 KiB**, harness **361700.884 ms**, summed tests
  **344579.632 ms**. Previous full observation: 355.05 s / 578424 KiB.
  These are unpaired measurements, not a demonstrated CPU improvement.
- Raw receipts: ignored artifacts/class-tags-test262.log and .time.
  ECMA's raw full run and its fragile dictionary timeout/retry are recorded
  separately in ECMA_TESTS_STATUS.md and the appended per-file matrix.

2026-11-30, apply/context/free-index summary checkpoint (contract 132):

- Full serial `TZ=UTC` executable run: **3292 executed / 3292 passed /
  zero failures, timeouts, skips or unrun**. Corpus/harness/limits unchanged.
- Harness **354396.823 ms**, summed tests **337060.819 ms**; process
  **355.05 s / 578424 KiB**, preceding 407.90 s / 578372 KiB. This unpaired
  observation is faster with essentially unchanged peak RSS, not a paired
  attribution of the entire difference to this change.
- Full ECMA gains eleven passes with zero lost; Node core and bounded GC
  pass. This complete native receipt precedes portable bootstrap alignment;
  its snapshot SHA-256 is
  `1d1ac647f52fa1cb959539b008f29d02ae901a3e6461e86c9eab1ae35bcb79f3`.
- Final `4823783` portable-aligned image has byte-identical native instruction
  and collector code (729753 bytes). Node core, cross-host/self-build identity,
  seven program gates, eleven demo/server gates, selected JSON 12/12 and all
  fifteen Octane quick correctness groups pass on the follow-up. No new full
  native suite rerun is claimed after this adapter-only alignment.
- Receipt: ignored artifacts/apply-accept-test262.log and .time.

2026-11-30, register-local / compiled allocator-handoff candidate (after `a737b4a`, contract 131):

- Complete serial `TZ=UTC` Linux executable run: **3292 executed / 3292
  passed / zero failures, timeouts, skips or not-run tests**. External corpus,
  harness, selection and instruction limits unchanged.
- Harness **407139.960 ms**, summed tests **385220.962 ms**; process
  **407.90 s / 578372 KiB**. Preceding semantic checkpoint: 406.29 s /
  578316 KiB. This is essentially unchanged in these single-run observations,
  not a Test262 speedup claim or proof of historical performance parity.
- Snapshot SHA-256
  `a165c457da5211a1fe8ca887e046793e3b3f751df00988958e9a68a4b5abf729`,
  byte-identical across Node, js_min and both genuine self-build controls.
  Source snapshot present for this suite; executable independence and
  application gates are separate checks. The complete ECMA follow-up reports
  1054 passed / 275 failed / four existing skips, five gains and zero lost
  passes. Seven program gates and eleven demo/server gates pass with the
  source snapshot moved aside.
- Receipts: ignored artifacts/ecma-handoff-test262.log and .time.

2026-11-29, standard Error/conversion/label/eval-this correction (`ad19195`, contract 131):

- Full serial `TZ=UTC` Linux executable: **3292 passed / zero failed, timed
  out, skipped or not run**. Corpus, selection and limits unchanged. The
  source snapshot was present; independence is a separate application gate.
- Harness **405541.245 ms**, process **406.29 s / 578316 KiB**, preceding
  receipt 377.33 s / 578352 KiB. This unpaired time is higher; an adjacent
  control and register-local follow-up are pending, not claimed improvements.
- Receipt: ignored artifacts/ecma-batch-test262.log. No generated image or
  external corpus changes are included.

2026-11-29, private-inline return correction (`e7779fe`, contract 130):

- Full optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. Source snapshot
  pathname absent. Corpus, harness, exclusions and limits unchanged.
- Harness **376553.393 ms**, summed tests **355175.402 ms**; process
  **377.33 s / 578352 KiB**. Preceding compiler candidate: **389.89 s /
  578260 KiB**; first storage candidate: **380.20 s / 578308 KiB**; older
  accepted contract-124 receipt: **360.07 s / 512644 KiB**. The latest
  observation recovers time against both current-branch candidates, but
  remains above the older receipt and does not establish historical time/RSS
  parity. No measurement is hidden by changing limits or selection.
- All fifteen full stock Octane suites pass, including RegExp **2.82** and
  Mandreel **344**. Node/i386 core and Node/js_min/genuine self-build snapshot
  identity pass. Final ECMA preserves all 1333 per-file statuses, and all
  program/demo/server/GC/packaging gates pass on this candidate; see
  [the validation report](MANDREEL_VALIDATION_2026-11-29.md).
- Receipts: ignored `artifacts/mandreel-private-tail-test262.log` and `.time`.

2026-11-29, bounded accessor-chain inlining (`3136c32`, contract 130):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. Source snapshot
  pathname absent. Corpus, harness, exclusions and limits are unchanged.
- Harness **389152.161 ms**, summed tests **367920.472 ms**; process
  **389.89 s / 578260 KiB**. The preceding storage candidate was
  **380.20 s / 578308 KiB**; the previous accepted contract-124 receipt was
  **360.07 s / 512644 KiB**. These single-run observations show higher time,
  not a Test262 speedup. Matched-control investigation remains separate from
  the completed correctness gate.
- Node/i386 core and Node/js_min/genuine self-build snapshot identity pass.
  The self-hosted build remains **88.34 s / 512792 KiB**, versus preceding
  **88.09 s / 526664 KiB**. See
  [the validation report](MANDREEL_VALIDATION_2026-11-29.md) for scope and
  pending final-candidate Octane/application gates.
- Receipts: ignored `artifacts/mandreel-transitive-test262.log` and `.time`.

2026-11-29, restored large-program storage (contract 130):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. Corpus,
  harness, exclusions and limits are unchanged.
- Harness **379528.800 ms**, summed tests **359318.429 ms**; process
  **380.20 s / 578308 KiB**. The preceding recorded contract-124 run was
  **360.07 s / 512644 KiB**. These observations show higher elapsed time and
  RSS; they are not evidence of performance parity or an isolated attribution.
- This executable was packaged from the final small-page compiler candidate.
  Its source snapshot was still present during this corpus run; independent
  executable loading is checked separately with the snapshot moved aside.
- Receipts: ignored `artifacts/mandreel-smallpages-test262.log` and `.time`.

2026-11-23, profiled named-index lookup (`af3c405`, contract 124):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. Source snapshot
  absent; corpus, harness and limits unchanged.
- Harness **359431.241 ms**, summed tests **341090.155 ms**; process
  **360.07 s / 512644 KiB**. Contract 122 was 359.58 s / 513840 KiB;
  pre-batch contract 119 was 377.86 s / 512632 KiB. These individual timings
  do not demonstrate a controlled speedup; there is no material increase
  between the two array/number checkpoints.
- The lookup follow-up removes redundant named-descriptor scans and repeated
  numeric spelling work. Node/js_min/genuine self-build snapshots match;
  bounded structural GC and all standalone program/demo/server gates pass.
- Receipts: ignored `artifacts/ecma-arrays-accepted-test262.log` and `.time`.

2026-11-23, final bounded Array storage policy (`d5cac4c`, contract 122):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. Source snapshot
  absent; corpus, harness and limits unchanged.
- Harness **358893.160 ms**, summed tests **339635.847 ms**; process
  **359.58 s / 513840 KiB**. Pre-batch contract 119: 377.86 s / 512632 KiB.
  These are individual observations (4.8% shorter), not a controlled speedup.
- Full historical ECMA gains all 20 targeted Array/Number Node-passing files,
  with zero lost passes: **1041 pass / 288 fail / four existing skips**.
  Both large switch watchdog regressions from the intermediate image are
  fixed under the original limits.
- Receipts: ignored `artifacts/ecma-arrays-budget-test262.log` and `.time`.

2026-11-23, array/number family (`794a89d`, contract 121):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. No corpus,
  harness, limit or exclusion changes. Source snapshot moved aside.
- Harness **371003.426 ms**, summed tests **349322.603 ms**; process
  **371.68 s / 512740 KiB**. Preceding checkpoint: 377.86 s / 512632 KiB.
  This is a 1.6% shorter individual observation, not a controlled speedup.
- Focused historical Array/Number acceptance gains all 20 targeted
  Node-passing files. The full historical ECMA run is separate and is not
  implied by this Test262 result.
- Receipts: ignored `artifacts/ecma-arrays-accept-test262.log` and `.time`.

2026-11-23, shared RegExp/String family (`81d2238`, contract 119):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**. Corpus,
  harness and limits are unchanged.
- Harness **377202.398 ms**, summed tests **360566.317 ms**; process
  **377.86 s / 512632 KiB**. Previous checkpoint: 330.24 s / 512456 KiB.
  This is a **14.4% whole-run timing regression**, not unchanged performance.
  Eager RegExp literal validation now constructs/discards complete matcher
  syntax trees; a validation-only grammar sink is a candidate improvement,
  but it must share grammar decisions rather than become another parser.
- The first broad attempt exposed two escaped-code-unit regressions caused
  by rejecting legacy identity/control escapes at parse time. They were
  fixed in the shared grammar, not excluded or relabeled. Both exhaustive
  files pass separately and in this completed full rerun.
- Receipts: ignored `artifacts/ecma-groups-final-test262.log` and `.time`,
  plus `ecma-groups-final-escapes.log`. The separate two-file check takes
  167.53 seconds; it is not included in the whole-suite time above.

2026-11-22, standard enumeration checkpoint (`a80c661`, contract 118):

- Fresh optimized Linux executable, serial `TZ=UTC`: **3292 executed /
  3292 passed / zero failures / zero timeouts / zero unrun**, unchanged corpus,
  harness and default limits. Source snapshot moved aside during execution.
- Harness **329569.933 ms**, summed tests **311236.669 ms**; process **330.24 s /
  512456 KiB**, exit zero. Preceding observation 341.87 s / 512372 KiB;
  this is 3.4% shorter in individual observations, not a controlled estimate.
- Full ECMA gains three specific Node-passing files without lost passes.
  Core suites pass on Node and i386 js_min; cross-host/self-build identity,
  bounded structural GC and all program/demo/server gates also pass.
- Receipts: ignored `artifacts/ecma-parity-final-test262.log` and `.time`.

2026-11-22, property-probe/string-comparison follow-up (`e4d5098`, contract 117):

- Fresh optimized Linux executable: **3292 executed / 3292 passed / 0 failed /
  0 timed out / 0 not run**, unchanged corpus, harness and default limits.
- Harness **341178.131 ms**, summed tests **325138.282 ms**; process **341.87 s**,
  peak RSS **512372 KiB**, exit 0. Contract 116 took 365.42 s and contract 115
  took 357.06 s: this observation is respectively 6.4% and 4.3% shorter, not
  a controlled throughput estimate. Source snapshot moved aside, serial run.
- Node/js_min core, cross-host/self-build identity, seven standalone program
  gates and eleven demo/server gates also pass on the final image. The
  strengthened GC workload retains its full structural-audit totals.
- Receipts: ignored `artifacts/property-comparison-test262.log` and `.time`.

2026-11-22, ES5.1 reference/operation cutover (`d656ede`, contract 116):

- Fresh optimized Linux executable: **3292 executed / 3292 passed / 0 failed /
  0 timed out / 0 not run**, unchanged corpus, harness and default limits.
- Harness **364722.743 ms**, summed tests **345402.830 ms**; process **365.42 s**,
  peak RSS **512452 KiB**, exit 0. Previous contract-115 observation: 357.06 s /
  512396 KiB. This individual run is 2.3% longer; no timing-parity or speedup
  claim is made. The four long lexical cases remain dominant. Tests ran
  serially with the executable's source snapshot moved aside.
- Receipts: ignored `artifacts/property-accepted-test262.log` and `.time`.

2026-11-22, approximately 13:21 GMT, shared string hashing (contract 115):

- Fresh optimized Linux executable: **3292 executed / 3292 passed / 0 failed /
  0 timed out / 0 not run**, unchanged corpus, harness and default limits.
- Harness **356372.763 ms**, summed tests **336733.018 ms**; process **357.06 s**,
  peak RSS **512396 KiB**, exit 0. The earlier contract-111 run was 339.23 s;
  these are individual observations across multiple cleanup commits, not a
  controlled attribution to the hash consolidation. The four long lexical
  cases remain the dominant cost. Testing was serial, with the executable's
  source snapshot physically moved aside.
- Receipts: ignored `artifacts/hash-consolidated-test262.log` and `.time`.

2026-11-21, shared property ownership/lookup (`f82b7e5`, contract 111):

- Fresh optimized Linux executable: **3292 executed / 3292 passed / 0 failed /
  0 timed out / 0 not run**, unchanged corpus/harness/default limits.
- Harness **338610.357 ms**, summed tests **322931.698 ms**; process **339.23 s**,
  peak RSS **512532 KiB**, exit 0. The preceding contract-110 observation was
  365.85 s / 512660 KiB; this is a 7.3% shorter individual run, not a controlled
  attribution claim. No concurrency was used.
- Receipts: ignored `artifacts/cleanup-shared-lookup-test262.log` and `.time`.

2026-11-21, unmapped mishmashvm keyboard fix (`0ccc504`, contract 110):

- Fresh optimized Linux executable: **3292 executed / 3292 passed / 0 failed /
  0 timed out / 0 not run**, unchanged corpus, selectors and default limits.
- Harness **365144.783 ms**, summed test time **344454.346 ms**; process
  **365.85 s**, peak RSS **512660 KiB**, exit 0. This is one serial full run.
- Core suite also passes both native-JS operand modes: 12 programs / 321
  assertions. Unchanged mishmashvm `test(16)` survives repeated `i` key events
  and a clean close in optimized and -g -O0 ELF builds (about 31--33 FPS).
- Receipts: ignored `artifacts/mish-i-test262.log`, `.time`,
  `artifacts/mish-i-core3.log`, `artifacts/mish-i-fixed16.log` and
  `artifacts/mish-i-debug16.log`. These are keyboard/property-conversion
  validation results, not a new full ECMA or Octane measurement.

2026-11-16, Windows networking checkpoint (`832b4ae`):

- Full Wine executable run: **3292 executed / 3292 passed / 0 failed /
  0 timed out / 0 not run**, unchanged corpus/harness and default settings.
- Harness **346899.175 ms**, summed test time **324768.452 ms**; process
  **348.74 s**, peak RSS **518092 KiB**, exit 0.
- Subsequent deferred-Winsock-loading refinement is exercised by focused
  socket/HTTP/build acceptance; the guest language snapshot remains byte-for-byte
  identical. This was one full run, not repeated after the loader-only refinement.
- Receipt: ignored `artifacts/network-test262-wine.log`; see
  [Windows networking validation](guest_vm/docs/windows-networking.md#validation-2026-11-16).

2026-11-15, paged compiler source-location fix (`6b89c2a`):

- Full default Linux executable: **3292 passed / 0 failed / 0 timed out /
  0 not run**, harness **414010.437 ms**, summed test time **381092.047 ms**;
  process **414.79 s**, peak RSS **512332 KiB**. No harness/corpus changes.
- The full observation is slower than the preceding **366.85 s** run. A
  subsequent matched chapter-09 pair passes **128/128** on control and fixed
  images, process **17.66 / 17.05 s** and test sum **2977.177 / 2839.121 ms**.
  This narrower comparison does not explain the full-suite time difference.
- Mandreel now loads and passes with capture enabled and unchanged heap cap.
  Both source-map representations preserve the existing error-location test's
  filename/line/column expectations. See [follow-up receipts and scope](LINUX_ECMA_OCTANE_2026-11-15.md#post-fix-validation-6b89c2a).

2026-11-15, unified standalone shell/Node APIs and bounded kernel literals
(`5163ff6`):

- Linux executable: **3292 passed / 0 failed / 0 timed out / 0 not run**;
  elapsed **366851.853 ms**, summed test time **347369.199 ms**.
- Windows PE32/Wine, same snapshot: **3292 passed / 0 failed / 0 timed out /
  0 not run**; elapsed **362603.214 ms**, summed test time **343097.955 ms**.
- Corpus and harness unchanged; no added skips. These serial observations
  are slower than the preceding 337.164/356.477-second observations. They
  are not a paired attribution experiment or a performance-neutrality claim.
- Receipts: ignored `artifacts/mishmashvm-win32/regression-test262-{linux,win}.log`.
  The separately validated unmodified Windows mishmashvm bootstrap produces
  all eight expected hashes, and demos 0/1/2/16 pass; see
  [Windows mishmashvm acceptance](guest_vm/docs/windows-mishmashvm.md).

2026-11-15, final string-backing sharing disabled by default:

- Linux standalone executable: **3292 passed / 0 failed / 0 timed out /
  0 not run**, elapsed **337163.922 ms**, summed test time **318698.682 ms**.
- Windows PE32/Wine executable, same snapshot: **3292 passed / 0 failed /
  0 timed out / 0 not run**, elapsed **356477.489 ms**, summed test time
  **337824.009 ms**.
- No test/corpus/harness changes or additional skips. Snapshot is 7,519,832
  bytes with either backing-sharing setting; default and explicit-disable
  images match, as do Node and Linux-self-built default images.
- Raw logs: ignored `artifacts/no-sharing-test262-linux.log` and
  `artifacts/no-sharing-test262-win.log`. Windows results are Wine results;
  the user's separate Windows 11 smoke test was not a full Test262 run.

2026-11-15, Windows PE32 bring-up under the supplied 32-bit Wine prefix:

- Initial unchanged default snapshot with the Windows platform adapter:
  **3292 executed / 3261 passed / 31 failed / 0 timed out / 0 skipped /
  0 not run**. Harness **338.994 s**, process **340.96 s**, peak RSS
  **498296 KiB**, exit 1. Failures exposed CRT hex/Infinity parsing differences.
- Shared kernel numeric conversion fix `d2cdf53` (not a Windows-only parser):
  **3292 executed / 3292 passed / 0 failed / 0 timed out / 0 skipped /
  0 not run**. Harness **344.651 s**, process **345.37 s**, peak RSS
  **516784 KiB**, exit 0. The same snapshot bytes are used for PE and ELF.
- Existing corpus, selectors and instruction limits unchanged; external tests
  and demos are not modified. The subsequent Linux executable regression run
  of the **same snapshot** also passes **3292/3292**, zero failures/timeouts/
  skips/not run: harness **343.433 s**, process **344.07 s**, peak RSS
  **513840 KiB**, exit 0. This is slightly faster than the preceding 352.095-s
  observation, not an isolated performance attribution experiment.
  See [Windows implementation and validation](guest_vm/docs/windows-snapshot.md).

2026-11-14, approximately 20:17 UTC, Penguin coercion/property-name fix
(`3dd1363`, packaged default executable): **3292 executed / 3292 passed /
0 failed / 0 timed out / 0 skipped / 0 not run**; observed exit 0.
Harness elapsed **352.095 s**, summed tests **334.841 s**. Unchanged corpus,
selection and instruction limits. This is faster than the preceding
368.950-second observation, but is not a paired performance experiment.
An interrupted earlier attempt did not produce a result and is not counted
as a completed run. See [shell validation](guest_vm/docs/shell.md).

2026-11-13, approximately 20:35 UTC, typed native-boundary/allocator checkpoint
(`c826a33`, candidate image `artifacts/eval-transaction.snap`): **3292 executed /
3292 passed / 0 failed / 0 timed out / 0 skipped / 0 not run**, exit 0 under
js_runner. Runner **340.480 s**, process **341.09 s**, peak RSS **512176 KiB**;
21.5% less runner time than the unchanged snapshot audit below. The four heavy
lexical/eval cases total **254.590 s**. Selection, corpus and instruction limits
are unchanged. Final follow-up/other suite validation is tracked in
[the implementation log](guest_vm/EVAL_PERFORMANCE_IMPLEMENTATION_2026-11-13.md).

2026-11-13, full optimized VM audit at `75860af`: both launchers pass
**3292/3292 files and variants**, with **0 failed / timed out / skipped /
not run** and observed exit 0. Snapshot runner 433.644 s (process 434.347 s,
512404 KiB RSS); executable runner 412.023 s (process 412.645 s,
512400 KiB RSS). Exact file statuses agree. Source snapshot deleted before
the executable run; existing corpus, limits and selection unchanged. See
[full audit and other suite results](FULL_VALIDATION_2026-11-13.md).

2026-11-13: recovered completed November 12 inner-kernel policy comparison
on `de5e3f5` plus policy-forwarding changes:

- Optimized inner kernel: **3292 passed / 0 failed / 0 timed out / 0 skipped /
  0 not run**, all 3292 files and variants executed; runner **438.576678 s**,
  summed variants **419.183136 s**, observed successful process exit.
- -O0 inner kernel: **3292 passed / 0 failed / 0 timed out / 0 skipped /
  0 not run**, all 3292 files and variants executed; runner **439.218511 s**,
  summed variants **428.843015 s**, external exit status **0** and peak RSS
  **512136 KiB**. Optimized peak RSS was not captured by an external receipt.
- The exact same tests pass under both policies. Same optimized outer
  executable, unchanged corpus and limits; runs were serial, one per policy.
  -O0 total time is **0.15% higher**; summed variant time **2.30% higher**.
- See [full method, slow-test breakdown and caveats](guest_vm/docs/test262-kernel-optimization.md).
  The new `-O0` / `--kernel-optimization default|none` harness options select
  the inner runtime explicitly; default behavior remains optimized.

2026-11-12, approximately 08:25–08:32 UTC, clean executable-only acceptance
at `bfc122f` (native contract 103), with both snapshot inputs removed:

- **3292 files / 3292 variants / 3292 executed / 3292 passed**;
  **0 failed / 0 timed out / 0 skipped / 0 not run**; observed **exit status 0**.
- Runner **422.092762 seconds**; summed tests **405.971726 seconds**;
  process wall **422.82 seconds**, peak RSS **512044 KiB**.
- Exact per-file results match the complete November 11 snapshot run below.
- Command: `./artifacts/launcher-final.exe test262_runner.js`.
- An earlier resumed run also completed all 3292 passes, but its supervisor
  lost the exit receipt. Its 465.797257-second summary was explicitly
  recovered, not assigned a fabricated exit status. This final clean run
  closes that evidence gap. See [full acceptance](SNAPSHOT_EXE_ACCEPTANCE_2026-11-11.md).

2026-11-11, approximately 16:23–16:31 UTC, standalone snapshot acceptance
at `bfc122f` (native contract 103):

- Complete imported suite: **3292 files / 3292 variants / 3292 executed**.
- **3292 passed / 0 failed / 0 timed out / 0 not run / 0 skipped**.
- Runner elapsed **453.320431 seconds**, summed test time **434.960826
  seconds**; supervisor process wall **453.981 seconds**.
- Command: `./artifacts/js_runner.exe artifacts/launcher-final.snap test262_runner.js`.
- The executable-only repeat is now complete with identical per-file results;
  see the November 12 entry above and
  [the two-launcher acceptance record](SNAPSHOT_EXE_ACCEPTANCE_2026-11-11.md).
  This is slower than the older contract-99 observation below; it is not
  represented as a performance improvement or a controlled attribution of
  the difference to the small contract-103 handoff fixes.

2026-11-05, approximately 22:24–22:31 UTC, ordinary-semantics/root checkpoint
`4b24556` (native contract 99), complete imported suite under standalone
js_runner:

- Test files / variants / executed: **3292 / 3292 / 3292**.
- Passed **3292**; failed **0**; timed out **0**; not run **0**; skipped **0**.
- Runner elapsed **405.860864 seconds**; summed test time **389.599210 seconds**.
  Process wall **406.50 seconds**; peak RSS **511564 KiB**.
- Every pass is preserved, with unchanged corpus, harness and execution limits.
  The preceding observation was 426.882453 seconds / 524244 KiB: this run is
  4.9% faster with 2.4% lower peak RSS, without attributing all variation to code.
- Command: `./artifacts/js_runner.exe artifacts/semantics-final.snap test262_runner.js`.
  See [the semantic cleanup audit](SEMANTIC_CLEANUP_VALIDATION_2026-11-05.md)
  for the remaining ECMA/benchmark/GC/integration gates.

2026-11-05, approximately 17:27–17:35 UTC, property/root checkpoint `0937e5d`
(native contract 98), complete imported suite under standalone js_runner:

- Test files / variants / executed: **3292 / 3292 / 3292**.
- Passed: **3292**; failed: **0**; timed out: **0**; not run: **0**;
  skipped: **0**.
- Runner elapsed: **426.882453 seconds**; summed test time:
  **408.995028 seconds**. Process wall: **427.56 seconds**;
  peak RSS: **524244 KiB**.
- No corpus, harness, selection or instruction-limit changes. This preserves
  every passing file. Runner time is 9.5% lower than the preceding same-day
  observation, with effectively flat RSS; these are individual observations,
  not a controlled attribution of all the difference to the cleanup.
- Command: `./artifacts/js_runner.exe artifacts/property-final.snap test262_runner.js`.
  Remaining audit gates are tracked in
  [the property/root validation report](PROPERTY_CLEANUP_VALIDATION_2026-11-05.md).

2026-11-05, approximately 12:20–12:30 UTC, cleanup checkpoint `cdc4539`
(native contract 98), complete imported suite under standalone js_runner:

- Test files / variants / executed: **3292 / 3292 / 3292**.
- Passed: **3292**; failed: **0**; timed out: **0**; not run: **0**;
  skipped: **0**.
- Runner elapsed: **471.851133 seconds**; summed test time:
  **453.062347 seconds**. Process wall: **472.58 seconds**;
  peak RSS: **524532 KiB**.
- No corpus, harness, selection or instruction-limit changes. Command:
  `./artifacts/js_runner.exe artifacts/cleanup10-final.snap test262_runner.js`.
- Correctness is preserved. This is about 8.0% slower than the preceding
  cleanup repeat (436.840919 seconds); peak RSS is about 2.5% higher than
  that run's 511672 KiB. These are retained observations, not claimed as
  performance parity. An adjacent slow-case baseline is planned to check
  whether the difference is reproducible. The broader ECMA/Octane audit is
  still running; see [the cleanup report](CLEANUP_VALIDATION_2026-11-05.md).

2026-11-04, fresh validation of manually committed `fa54ddb` (native contract
98): **3292 / 3292 passed; 0 failed / 0 timed out / 0 not run**. Runner
elapsed **455.714562 seconds**; summed test time **439.551291 seconds**.
The current snapshot reproduces the November 2 final image byte for byte.
That image's preceding observation was 489.537720 seconds; the difference
between runs is not attributed to a VM code optimization. The corpus,
harness, selection and limits remain unchanged. Command:
`./artifacts/js_runner.exe artifacts/validation-current.snap test262_runner.js`.
See [VALIDATION_STATUS.md](VALIDATION_STATUS.md) for ECMA pass-set comparison,
GC/snapshot gates, live demos and benchmark validation.

2026-11-02, Math and property-semantics checkpoint (native contract 98):
the final cross-host-identical image completes **3292 / 3292 passed;
0 failed / 0 timed out / 0 not run**. Runner elapsed **489.537720 seconds**;
summed test time **468.463964 seconds**. An earlier same-batch Node-built
candidate completed in **429.199536 seconds** (410.997373 summed test seconds).
The preceding committed image completed in 449.266334 seconds. The slower
final elapsed observation is retained, not described as a performance gain
or dismissed without a controlled comparison. The final helper-source rewrite
fixes old-shell decompilation and snapshot identity; it does not add language
features. The Test262 harness, corpus, selection and instruction limits are
unchanged. Command:
`./artifacts/js_runner.exe artifacts/ecma-next-final.snap test262_runner.js`.
See [ECMA_TESTS_STATUS.md](ECMA_TESTS_STATUS.md) for ECMA filename parity and
the complete validation checkpoint.

2026-11-02, approximately 18:34 UTC, ECMA binding-name lifetime and
guest-builtin checkpoint (native contract 97): complete standalone run
**3292 / 3292 passed; 0 failed / 0 timed out / 0 not run**. Runner elapsed
**449.266334 seconds**; summed test time **433.777377 seconds**. The preceding
committed checkpoint took 470.868855 seconds; this single run does not show
a correctness or elapsed-time regression, but is not a controlled general
performance claim. The Test262 harness, corpus, selection and limits are
unchanged. Command:
`./artifacts/js_runner.exe artifacts/ecma-stable97-fixed.snap test262_runner.js`.
See [ECMA_TESTS_STATUS.md](ECMA_TESTS_STATUS.md) for the separate historical
ECMA pass-set comparison and [ECMA_HEAP_LIFETIME.md](ECMA_HEAP_LIFETIME.md)
for the collector lifetime defect and diagnostics.

2026-11-02, approximately 12:59 UTC, ECMA stabilisation checkpoint (native
contract 94): complete standalone run **3292 / 3292 passed; 0 failed /
0 timed out / 0 not run**. Runner elapsed **470.868855 seconds**; summed test
time **452.513295 seconds**. This is 5.8% slower than the preceding candidate's
445.004271 seconds, and must not be described as a measured performance gain.
Four long character-class tests account for 357.054773 seconds of this run.
The Test262 harness, corpus, skip policy and instruction limits are unchanged.
Command: `./artifacts/js_runner.exe artifacts/ecma-contract94.snap test262_runner.js`.
The same source checkpoint passes the Node/js_min project suite, bounded GC
audits on both hosts, standalone GC stress and the cross-host/self-hosted
byte-identical snapshot gate. See [ECMA_TESTS_STATUS.md](ECMA_TESTS_STATUS.md)
for the separate historical ECMA corpus and its approved limit-policy change.

2026-11-01, approximately 22:23 UTC, shared-library migration candidate:
the complete standalone run passes **3292 / 3292; 0 failed / 0 timed out /
0 not run**. Runner elapsed is **445.004271 seconds**, with 426.831618
seconds summed test time. The preceding initialization checkpoint below
takes 424.389549 seconds; this candidate observation is **4.9% slower**.
It preserves correctness but is not evidence of performance parity. The
library migration remains uncommitted pending the full ECMA comparison and
remaining regression/performance gates. No corpus files, skip policy or
instruction budgets changed. Command:
`./artifacts/js_runner.exe artifacts/ecma-phase2-final.snap test262_runner.js`.

2026-11-01, ECMA built-in initialization follow-up: the complete standalone
run passes **3292 / 3292; 0 failed / 0 timed out / 0 not run**, in
**424.389549 seconds** runner elapsed (407.089305 seconds summed test time).
This preserves the passing set after adding standard native function arity,
correct built-in descriptors and primitive prototype slots. The preceding
430.384625-second result below is a single-run control, not a statistical
speedup claim. No external corpus files or instruction limits changed.

Preceding completed whole-suite result (2026-11-01, guest-owned native call-policy
metadata, standalone contract 93):
**3,292 passed / 0 failed / 0 not run / 0 timed out**, out of 3,292 tests.
Runner elapsed 430.38 seconds (431.01 seconds externally), versus 442.94
runner seconds at the preceding contract-92 checkpoint.
The pre-Mandreel Typescript checkpoint
`6aadc41` recorded 491.30 seconds externally (490.72 runner seconds).
The preceding PdfJS/GC checkpoint
passed in 497.68 seconds. The preceding CodeLoad checkpoint
passed the same complete corpus in 490.09 seconds; these are comparable
single-run timings, not a significant speedup claim. The distinct
literal-definition opcode continues to preserve the two object-literal tests
which regressed in the historical contract-83 run retained below.
The preceding contract-82 source-loading run passed all 3,292 tests in 493.30
seconds. These are single timing observations, not statistical speedup claims.
See the history below for the exact
command, budget, memory use and historical comparisons.

This is the chronological ledger for ECMAScript 5.1 Test262 work. The corpus
is read from `../../js_tests/tests/test262` and is never modified. Counts in
completed full-suite results are recorded only after every selected variant
reaches a pass, failure, or timeout result; interrupted and focused runs appear
in the investigation log and are not used to claim progress.

Each current run reports `passed`, `failed`, and `not run` as mutually
exclusive outcomes, with their sum equal to the applicable variant total.
Timeouts are included in `failed` and also shown as a diagnostic subset. A
normal unfiltered complete run is valid only when `not run` is zero. There are
no conformance skips: unsupported ES5.1 behavior fails until implemented.

Negative-metadata correction (2026-10-28): previous notes describing the
strict `Math.PI` assignment test as a corpus erratum were mistaken. This
import's plain `@negative NotEarlyError` pattern expects that sentinel;
`@negative ^((?!NotEarlyError).)*$` excludes it. The wrapper had incorrectly
rejected the sentinel in both cases. The corrected interpretation preserves
ES5.1 semantics, executes the original tests unchanged and needs no corpus
exception. Historical counts below retain the old wrapper's results; new
results identify harness corrections separately from VM semantic fixes.

As of 2026-09-13 the runner follows this historical corpus's authored-program
model: every file runs once as written, except that `@onlyStrict` directs the
harness to prepend a strict prologue. Earlier 5,765-variant measurements below
were useful VM diagnostics, but synthesized strict copies of every unannotated
file and are therefore not Test262 conformance totals. They remain in the
chronological ledger rather than being rewritten or silently discarded.

## Result history

- 2026-11-01, approximately 12:05 UTC, native built-in minimum argument
  counts materialized once as guest-heap metadata, contract 93:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/call-policy.snap test262_runner.js`.
  Default budget/heap, unchanged complete corpus. Runner elapsed 430.384625 s;
  summed test time 415.968833 s; external wall 431.01 s, user CPU 427.83 s,
  peak RSS 511028 KiB. About 2.8% less runner time than contract 92 and
  12.3% less than the pre-Mandreel checkpoint, comparing these individual
  completed observations. No tests were skipped or weakened. Remaining
  build/demo/performance gates are recorded separately.

- 2026-11-01, approximately 11:31 UTC, nonmoving size-index allocator,
  shared owned frontend and direct flat/paged compiler-table access,
  contract 92: **3,292 passed / 0 failed / 0 timed out / 0 not run**.
  Command: `./artifacts/js_runner.exe artifacts/flat-fast.snap test262_runner.js`.
  Default budget/heap, unchanged complete corpus. Runner elapsed 442.941048 s;
  summed test time 425.934102 s. The four heavy cases took 89.002979,
  83.269284, 83.369422 and 80.444910 s. This is about 9.7% less runner
  time than the pre-Mandreel checkpoint's 490.724332 s, with no weakened
  expectations, skips or external-source changes. Both are single completed
  observations; broader performance/build/demo gates are tracked separately
  in `guest_vm/PERFORMANCE_RECOVERY.md`.

- 2026-10-31, approximately 11:35 UTC, Typescript checkpoint `6aadc41`,
  contract 87:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/typescript-final.snap test262_runner.js`.
  Default budget and heap configuration, unchanged corpus. External elapsed
  491.30 s, user CPU 483.88 s, peak RSS 576496 KiB. Runner elapsed
  490.724332 s; summed test time 469.944786 s. The four heavy cases took
  96.541555, 87.505601, 85.631652 and 92.991628 s. Signed ordinary-object
  property keys and locale-method/module installation introduce no failures,
  skips or weaker expectations. Prior run: 497.68 s; single observations
  do not establish a causal performance improvement.

- 2026-10-31, approximately 01:17 UTC, PdfJS/collector-ownership checkpoint
  `4e0745e`, contract 87:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/pdfjs-gc-fixed.snap test262_runner.js`.
  Default budget and heap configuration, unchanged corpus. External elapsed
  497.68 s, user CPU 494.82 s, peak RSS 576552 KiB. Runner elapsed
  497.095636 s; summed test time 480.131866 s. This rerun follows the explicit
  host-callback root-list correction: guest-created native callables are no
  longer permanent type-wide roots. All prior passes remain passing, with
  no skips or weaker expectations. Prior clean runs were 494.46 s and
  490.09 s; these observations do not demonstrate a speedup.

- 2026-10-31, approximately 00:37 UTC, PdfJS checkpoint `ead65d4`, contract 86:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/pdfjs-final.snap test262_runner.js`.
  Default budget and heap configuration, unchanged corpus. External elapsed
  494.46 s, user CPU 489.63 s, peak RSS 576524 KiB. Runner elapsed
  493.888339 s; summed test time 477.015331 s. The four heavy cases took
  89.792969, 85.882411, 95.409553 and 95.576881 s. No conformance skips,
  corpus edits or weaker assertions. Native lexical binding metadata, bound
  calls, primitive joins and the PdfJS library bring-up introduce no failures
  in this complete rerun. The previous clean run was 490.09 s.

- 2026-10-30, approximately 19:11 UTC, CodeLoad/literal-definition checkpoint `bd92dda`, contract 84:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/codeload-validated.snap test262_runner.js`.
  Default budget and heap configuration, unchanged corpus. External elapsed
  490.09 s, user CPU 486.00 s, peak RSS 576,304 KiB. Runner elapsed
  489.488803 s; summed test time 472.734539 s. Both intermediate regressions
  are fixed without weakening the assignment semantics or changing tests.
  The preceding clean contract-82 run took 493.30 s at 575,876 KiB peak RSS;
  this is comparable performance, not a statistically significant speedup.
  Heavy cases took 98.888612, 92.423162, 91.844876 and 84.497181 s; their
  individual variation is not hidden by reporting only the total.

- 2026-10-30, approximately 18:57 UTC, CodeLoad checkpoint `ae93c77`, contract 83:
  **3,290 passed / 2 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/codeload-final.snap test262_runner.js`.
  Default budget and heap configuration, unchanged corpus. External elapsed
  490.42 s, user CPU 487.05 s, peak RSS 576,400 KiB. Runner elapsed
  489.815259 s; summed test time 473.451463 s.
  Regressions: `ch11/11.1/11.1.5/11.1.5_3-3-1.js` and
  `ch11/11.1/11.1.5/11.1.5_4-5-1.js`. Both require object literals to
  define own data properties independently of inherited read-only properties.
  The shared assignment writer exposed the compiler's use of SET_PROPERTY
  for both Put and literal definition. The forward fix introduces explicit
  DEFINE_DATA_PROPERTY semantics in all execution paths. The unchanged
  39-test chapter passes 39/39 with contract 84; focused runner elapsed
  12.937022 s, summed test execution 1.563530 s. A focused pass does not
  replace the required whole-suite rerun.

- 2026-10-30, unchanged memory-boundary image, matched control after the
  source-loading follow-up: **3,292 passed / 0 failed / 0 timed out / 0 not run**.
  Command: `./artifacts/js_runner.exe artifacts/memory-boundary.snap test262_runner.js`.
  Default budget and heap configuration, unchanged corpus. External elapsed
  496.28 s, user CPU 493.62 s, peak RSS 575,816 KiB. Runner elapsed
  495.530972 s; summed test time 479.244476 s. Heavy cases took
  93.180198, 85.312775, 95.262245 and 90.235166 s, respectively.
  The changed image's 493.30 s total is 0.6% lower, within ordinary timing
  variation; individual cases vary in both directions. In particular, the
  earlier 467.46 s result cannot alone establish a compiler regression.

- 2026-10-30, source-loading scanner dispatch follow-up, contract 82:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/source-dispatch.snap test262_runner.js`.
  Default budget and heap configuration, unchanged external corpus.
  External elapsed 493.30 s, user CPU 489.09 s, peak RSS 575,876 KiB.
  Runner elapsed 492.686916 s; summed test time 476.816123 s.
  The adjacent unchanged-image control above took 496.28 s.

- 2026-10-30, source-loading checkpoint `4b1df40`, contract 82:
  **3,292 passed / 0 failed / 0 timed out / 0 not run**. Command:
  `./artifacts/js_runner.exe artifacts/source-analysis.snap test262_runner.js`.
  Default budget and heap configuration, unchanged external corpus.
  External elapsed 502.26 s, user CPU 495.34 s, peak RSS 575,872 KiB.
  Runner elapsed 501.673761 s; summed test time 479.477634 s.
  This is 7.4% slower than the preceding whole-suite run, despite faster
  build-source loading. A scanner dispatch follow-up and matched timing
  comparisons are being checked before accepting the performance result.
  Heavy cases `S7.8.5_A1.1_T2`, `S7.8.5_A1.4_T2`,
  `S7.8.5_A2.1_T2`, `S7.8.5_A2.4_T2` took respectively
  91.483372, 87.944490, 91.826511 and 89.457629 seconds.

- 2026-10-30, approximately 10:23 UTC, memory-boundary checkpoint `1335811`,
  contract 82: **3,292 passed / 0 failed / 0 timed out / 0 not run**, all
  3,292 authored variants executed. Command:
  `./artifacts/js_runner.exe artifacts/memory-boundary.snap test262_runner.js`.
  Default instruction budget and normal heap configuration; external corpus
  unchanged. External elapsed 467.46 s, user CPU 465.31 s, peak RSS
  576,000 KiB. Runner elapsed 466.825134 s; summed test time 450.742685 s.
  Previous run: 557.68 s external, 550.27 s CPU, 575,936 KiB peak RSS.
  Total elapsed is 16.2% lower at effectively unchanged peak RSS. These are
  single complete runs, not statistical confidence intervals.

  Four heavy Unicode/eval cases, test execution times:

  - `S7.8.5_A1.1_T2.js`: 88.695055 s, previously 108.164996 s.
  - `S7.8.5_A1.4_T2.js`: 85.942491 s, previously 106.896180 s.
  - `S7.8.5_A2.1_T2.js`: 89.034650 s, previously 99.070673 s.
  - `S7.8.5_A2.4_T2.js`: 85.479511 s, previously 97.836462 s.

  Combined heavy-case time: 349.151707 s versus 411.968311 s (15.2% lower).
  Remaining 3,288 tests: 101.590978 s versus 125.477195 s (19.0% lower).
  Raw log: `artifacts/memory-boundary-test262.log` (ignored). No test-specific
  cache, instruction-budget exception, thread or host language implementation
  was added. The new raw-memory primitive is compiled from kernel-dialect JS.

- 2026-10-30, approximately 09:15 UTC, canonical literal-int32 lowering and
  current native operand selection, contract 79: **3,292 passed / 0 failed /
  0 timed out / 0 not run**, all 3,292 authored variants executed. Command:
  `./artifacts/js_runner.exe artifacts/canonical-final.snap test262_runner.js`.
  Default instruction budget and unchanged external corpus. External elapsed
  557.68 s, user CPU 550.27 s, peak RSS 575,936 KiB. Runner elapsed
  556.993725 s; summed test time 537.445506 s. This is slower than the
  historical 498.23-second observation; a substantial performance improvement
  is not established. A fresh unchanged zlib control is also slower than its
  earlier measurement (33.99 versus 31.41 s), so historical whole-suite
  timings alone cannot isolate the cause. Raw log:
  `artifacts/canonical-test262.log` (ignored).

  Serial isolated follow-up for `S7.8.5_A1.1_T2.js`: earlier `homes-short`
  image passes in 103.929389 s test time / 116.17 s external / 274,928 KiB
  peak RSS; current image passes in 93.049536 s / 104.58 s / 529,644 KiB.
  This is 10.5% lower test time with substantially higher peak RSS, not a
  demonstrated whole-suite efficiency improvement. Equal-limit collection
  comparisons remain necessary before drawing an architectural conclusion.

  Follow-up with the current standalone control runtime capped at 256 MiB:
  **1 passed / 0 failed / 0 timed out / 0 not run**, 103.165570 s test time,
  115.41 s external, peak RSS 272,896 KiB. At comparable RSS this is within
  1% of the earlier image, not a meaningful execution-speed gain. The separate
  `--test-max-heap-bytes` option caps only the nested test runtime; it does
  not constrain the control VM's heap. No default policy was changed.

- 2026-10-30, native stack-home allocation and compact frame operands,
  revision `7f34bf0`, contract 79: **3,292 passed / 0 failed / 0 timed out /
  0 not run**, all 3,292 authored variants executed. Command:
  `./artifacts/js_runner.exe artifacts/homes-short.snap test262_runner.js`.
  Default budget; unchanged corpus. External elapsed 498.23 s, user CPU
  494.04 s, peak RSS 575,828 KiB. Runner elapsed 497.619949 s; summed test
  time 480.427640 s. Raw log: `artifacts/homes-short-test262.log` (ignored).
  This is a correctness checkpoint, not proof of a substantial speedup over
  the preceding 501.14-second observation. The next cursor change is not in
  this image.

- 2026-10-29, approximately 23:38 UTC, named value-cell writes, standalone
  contract 77: **3,292 passed / 0 failed / 0 timed out / 0 not run**, all
  3,292 authored variants executed. Command:
  `./artifacts/js_runner.exe artifacts/value-active.snap test262_runner.js`.
  Default instruction budget and unchanged external corpus. External elapsed
  501.14 s, user CPU 495.16 s, peak RSS 575,848 KiB; runner elapsed
  500.475408 s, summed test time 484.616817 s. This validates the native
  tagged-union setter lowering and 50 named-accessor replacements. It does
  not establish a speedup against a current-session matched full-suite
  control. The later constant-propagation experiment was not in this image
  and was removed after its zlib measurement showed no meaningful gain.
  Raw output: `artifacts/value-active-test262.log` (ignored).
  Follow-up: the active-word-only lowering was rejected after Node/js_min
  snapshot comparison differed in inactive payload words. Full-width setter
  stores are restored. The retained source cleanup's complete native code
  section is byte-identical to the unchanged contract-75 control (407,634
  bytes), and its bounded native GC workload passes 24 rounds / 47 collections.

- 2026-10-29, explicit dispatch-region basic blocks, standalone contract 75:
  **3,292 passed / 0 failed / 0 not run / 0 timed out**. Runner elapsed
  537.882 seconds; external elapsed 538.51 seconds, user CPU 535.97 seconds,
  peak RSS 576,032 KiB. The four long cases total 387.451 seconds; other
  tests total 135.002 seconds. Versus the recent unchanged control below:
  external elapsed 15.4% lower, long cases 19.5% lower, other tests 2.6%
  lower. These are single-run measurements, not a repeatable-speed guarantee;
  older historical baseline runs were also around 534--540 seconds. Budget,
  authored-test selection and external corpus are unchanged. Both hosts'
  project suites, bounded native GC, three-way bit-identical rebuilds and
  the ten supported Octane quick selections pass. Subsequent bounded live
  checks pass for demos 1--8 (including garage/autodrive), both HTTP servers'
  text/binary/listing paths, and both hosts' structural GC audits (27 audits /
  87,198 references each, 8 MiB cap). Matched build timings and
  architectural details are in `guest_vm/INTERPRETER_ARCHITECTURE_PERFORMANCE.md`.
  Raw full-suite log: `artifacts/flow-test262.log`.

- 2026-10-29, architectural investigation checkpoint: the approximately 3%
  local-refactor candidate is parked at the user's request, not retained as
  the performance solution. Production VM sources are unchanged. Its project
  suites passed under Node and js_min (12 programs / 270 assertions each),
  bounded GC audits passed under both hosts (27 audits each), and the native
  24-round / 47-collection GC workload passed. Queued build validation was
  deliberately stopped; no new three-way rebuild or live-demo claim is made.
  Native CPU findings and architectural acceptance criteria are in
  `guest_vm/INTERPRETER_ARCHITECTURE_PERFORMANCE.md`.

- 2026-10-29, approximately 19:02 UTC, iterative declaration-walker/base
  accessor candidate: **3,292 passed / 0 failed / 0 not run / 0 timed out**.
  Runner elapsed 614.576 seconds; external elapsed 615.29 seconds, user CPU
  611.41 seconds, peak RSS 575,956 KiB. Four long cases total 463.368 seconds;
  other tests total 135.237 seconds. Compared with the matched unchanged
  control below, external elapsed is 3.4% lower, the outliers 3.8% lower and
  other tests 2.5% lower. These single-run differences are modest; neither
  a major speedup nor a memory reduction is claimed. Default budget and
  unfiltered authored-test selection are unchanged. Raw log:
  `artifacts/eval-iterative-suite.log`. Project/GC/build gates are recorded
  in `guest_vm/EVAL_COMPILATION_PERFORMANCE.md` as they complete.

- 2026-10-29, approximately 18:48 UTC, matched unchanged-snapshot control:
  **3,292 passed / 0 failed / 0 not run / 0 timed out**. External elapsed
  636.82 seconds, user CPU 631.94 seconds, peak RSS 575,988 KiB; four long
  cases 481.531 seconds, remaining tests 138.635 seconds. The recursive-walker
  candidate below is faster overall but slower outside the outliers, so it
  is not accepted unchanged. The follow-up iterative walker passes the
  focused 87-test shift chapter, as does this control. Whole-suite iterative
  validation is pending. Raw control log:
  `artifacts/eval-current-baseline-suite.log`.

- 2026-10-29, approximately 18:36 UTC, experimental declaration-walker/base
  accessor candidate on `guestVM-cleanup`: **3,292 passed / 0 failed /
  0 not run / 0 timed out**. Runner elapsed 606.654 seconds; external elapsed
  607.31 seconds, user CPU 596.20 seconds, peak RSS 575,928 KiB. The four
  long cases total 437.972 seconds; other tests total 149.042 seconds. This
  confirms correctness, not a performance improvement: results exceed the
  older baseline; the subsequent matched control is recorded above. No
  conformance result is claimed for the earlier largest-first allocator run,
  which was interrupted by system instability. See
  `guest_vm/EVAL_COMPILATION_PERFORMANCE.md`; candidate raw log:
  `artifacts/eval-walker-suite.log`.

- 2026-10-29, performance investigation, rejected experimental image:
  complete unfiltered run **3,292 passed / 0 failed / 0 not run / 0 timed out**.
  Runner elapsed 554.764 seconds; external elapsed 555.41 seconds, user CPU
  552.16 seconds, peak RSS 575,752 KiB. The four slow cases total 400.054
  seconds versus 399.732 seconds in the user's baseline; other tests total
  138.000 seconds versus 125.615 seconds. Early low-budget probe gains did
  not translate into full-workload improvement. Experimental bulk metadata
  initialization and grouped allocation were removed; the retained VM has
  no implementation changes from this investigation. This is a historical
  experimental result, not a new shipped performance claim. Work is paused.
  Details and next-step notes: `guest_vm/EVAL_COMPILATION_PERFORMANCE.md`.
  Raw log: `artifacts/eval-storage-full.log`.

- 2026-10-29, direct Node comparison wrapper and default timing output:
  `test262_runner_node.js` supplies a Node-only execution backend to the
  existing manifest/metadata/reporting runner; it loads no guest VM. Both
  paths now time and report individual test calls by default, plus summed
  test time and overall runner time. Standalone validation selection `ch06
  ch10/10.6 ch11/11.1/11.1.5` passes **83/83, zero failures/timeouts/not run**
  with both default output and summary-only output. Hosted js_min `ch06`
  also passes with default timing output. This is a reporting/backend change,
  not a new full guest conformance measurement: the 3,292-pass result above
  remains the latest complete guest inventory. Two full direct Node v24.14.1
  runs execute all 3,292 files and report 3,253 passes / 39 failures / zero
  timeouts/not run in 29.59 and 30.10 seconds. Modern-engine differences and
  exact IDs are recorded separately in `TEST262_NODE_STATUS.md`; Node's
  failures are not folded into the guest VM's counts. No VM, demo or external
  test source changes are required for this comparison.

- 2026-10-29, approximately 13:03 UTC, all six previously timed-out cases
  complete unchanged on standalone contract 74: **6 executed / 6 passed /
  0 failed / 0 not run / 0 timed out**. This focused selection is not yet
  a whole-suite result. Command: `./artifacts/js_runner.exe
  artifacts/test262-shared-provider.snap test262_runner.js --verbose
  --test-heap-bytes 8388608 --test-max-heap-bytes 536870912` followed by
  the six exact IDs listed below. The normal 20,000,000-instruction budget
  is unchanged. Elapsed **417.91 seconds**, user CPU **413.91 seconds**,
  peak RSS **540,468 KiB**. Inner heap use stays around 3 MiB during the
  RegExp loops, instead of repeatedly handing off a mostly free domain.
  Raw log: `artifacts/test262-provider-six.log`.

- 2026-10-29, shared reservation follow-up (in progress, not a full-suite
  result): richer counters showed that the inner test runtime could have
  about 15 MiB free at a 16 MiB logical limit, yet spend progressively longer
  rebuilding allocator ownership on semantic calls. The previous growth
  synchronization remains valid, but native GC was not the main cause of
  these inner-runtime stalls: this embedding uses portable collection.
  Portable record reservation now calls the existing compiled allocator
  while native ownership is active; reservation itself never collects.
  The Node project suite passes. A bounded 500,000-instruction probe with
  an 8 MiB initial heap completes in 6.51 seconds of test execution, 17.04
  seconds total, 199,188 KiB peak RSS, correctly reporting its requested
  timeout rather than claiming a conformance pass. Six full-budget cases
  are being rerun unchanged. Log: `artifacts/test262-provider-bounded.log`.

- 2026-10-29, contract-73 growth synchronization checkpoint: an unfiltered
  default-budget run was interrupted while making slow progress in the
  second Unicode RegExp range case, after passing the two comment range
  files and the first RegExp range file. It is **not** a completed suite
  result. Logs showed repeated collection near a 64 MiB logical boundary.
  Native GC's increased tail/headroom limit was being overwritten by the
  portable wrapper on re-entry. Native return now synchronizes that growth
  and adaptive pressure bound within the existing maximum reservation.
  Allocation splits also update the priority root in place. The Node project
  suite and both bounded GC checks pass; the full default-budget inventory
  is being rerun from the beginning, not resumed with missing tests.
  Interrupted log: `artifacts/test262-complete-default.log`.

- 2026-10-29, approximately 09:49 UTC, first completed Unicode RegExp range
  result at the default budget: `ch07/7.8/7.8.5/S7.8.5_A1.1_T2.js` passes
  unchanged, **8,702,778 instructions**, measured variant time **104.80
  seconds**; complete one-file command **115.21 seconds**, user CPU 114.25
  seconds, peak RSS **551,336 KiB**. Selection totals: **1 passed / 0 failed /
  0 not run / 0 timed out**. This is a focused result, not a whole-suite total.
  The two comment range cases have also completed at the default allowance;
  three other RegExp range files remain to be completed. Program-record
  allocations now contribute to automatic GC pressure at existing safe
  points. The Node project suite and both bounded GC checks pass after that
  change. Raw log: `artifacts/test262-regexp-record-pressure.log`.

- 2026-10-29, approximately 09:42 UTC, completion investigation (focused,
  not a new full-suite total): the two Unicode comment tests pass unchanged
  at the existing default 20,000,000-instruction allowance. They use
  4,639,972 and 11,780,108 instructions respectively, so neither can complete
  within the historical 20,000-instruction diagnostic cap. The four Unicode
  RegExp range tests are still being investigated at their full bounds.
  No test-specific budget exceptions or source caches were added.
  A bounded 500,000-instruction RegExp probe exposed growing allocator work:
  179.44 seconds of measured variant execution before changes versus 6.86
  seconds after shared allocator ownership and incremental priority indexing.
  Both probes intentionally still time out at the same instruction count;
  they are performance diagnostics, not conformance passes.
  Node project checks (12 programs / 270 assertions), the bounded structural
  GC audit (27 audits / 87,198 checked edges / 76 embedding collections), and
  standalone GC stress (24 rounds / 47 native collections) pass at this
  intermediate checkpoint. Full-suite totals above/below are not replaced
  by this partial selection. The architecture is documented in
  `guest_vm/ALLOCATOR_HANDOFF.md`; verbose execution now reports instructions,
  elapsed time and periodic test-heap progress. Generated logs stay ignored.

- 2026-10-28, general frontend/property-lookup checkpoint: focused authored
  selection `ch09/9.5 ch11/11.6 ch11/11.7` completed all 165 tests with
  164 passed, 1 failed, 0 not run and 0 timed out. An isolated copy of starting
  revision `5327ff5` produced exactly the same counts and failure ID:
  `ch11/11.6/11.6.1/S11.6.1_A3.2_T2.3.js` (boxed String plus undefined).
  Current run: 47.78 seconds / 200,896 KiB peak RSS; starting revision:
  47.05 seconds / 201,648 KiB. This is a focused no-regression check, not a
  new full-suite conformance total or a claimed speedup. Commands used the
  documented `js_min.exe guest_runner.js --vm-native test262_runner.js
  --quiet` shape with the three selectors and the library path exported.
  Raw logs remain ignored under `artifacts/general-checkpoint-test262-baseline.log`
  and `artifacts/mandreel-batch-test262.log`.

- 2026-10-23, after precise register-use analysis/temporary coalescing
  (`b723791` plus named value-cell writer cleanup): focused selection
  `ch09/9.5 ch11/11.6 ch11/11.7`, 165 files/variants executed, 153 passed,
  12 failed, 0 not run, 0 timed out. Failure IDs and variants exactly match
  the preceding checkpoint. Elapsed 42.81 seconds; peak RSS 209,780 KiB.
  Run: `js_min.exe guest_runner.js --vm-native test262_runner.js --quiet
  ch09/9.5 ch11/11.6 ch11/11.7`, with the documented library path exported.
  Raw log: ignored `artifacts/zlib-final-test262.log`. This is a focused
  regression comparison, not a replacement for the whole-suite totals.

- 2026-10-22 evening, zlib/interpreter optimization checkpoint `c73aa0a`:
  focused authored selection `ch09/9.5 ch11/11.6 ch11/11.7` completed all
  165 tests: 153 passed, 12 failed, 0 not run, 0 timed out. These are the
  same counts as the earlier baseline for this selection; no full-suite
  conformance improvement is claimed. Run log is the ignored artifact
  `artifacts/zlib-loop-state-test262.log`. Both-host regression suites also
  passed (12 guest programs, 269 assertions per host).

Results are grouped by identical selection so that movement in the pass and
failure counts is directly comparable. The intended progression within each
group is toward zero failures; a smaller selection is never presented as an
improvement over a larger one.

### Standalone js_runner — 3,292 authored tests

- 2026-10-29, approximately 13:26 UTC, contract-74 regression gates after
  the complete pass below: both host project suites pass (12 guest programs /
  270 assertions each), both bounded structural GC audits pass, standalone
  stress passes 24 rounds / 47 native collections, ten supported Octane quick
  selections pass, live demos 1–8 render/exit (demo8 also garage/auto-drive),
  and both HTTP servers pass text/binary/directory checks. Requested demo
  settings are 320x240/20 FPS; those bounded checks are not sustained-FPS
  guarantees. Genuine Node/js_min/self-hosted builds compare byte-identical.
  The js_min build measures 85.16 seconds; self-hosted rebuild 114.94 seconds.
  See `ES51_SEMANTICS_PROGRESS.md` for costs and limitations. No additional
  Test262 run or altered conformance totals are implied by these workload
  gates; the complete 3,292/0/0 result below remains the latest full run.

- 2026-10-29, approximately 13:13 UTC, contract-74 shared-allocation image:
  **3,292 executed, 3,292 passed, 0 failed, 0 not run, 0 timed out**.
  Pass rate **100% for this imported corpus**. Command:
  `./artifacts/js_runner.exe artifacts/test262-final.snap test262_runner.js
  --verbose`, using the existing default 20,000,000-instruction allowance and
  default heap settings, with no per-file exceptions, skips, source edits or
  cached test results. Elapsed **534.16 seconds** (8 minutes 54.16 seconds),
  user CPU **527.98 seconds**, peak RSS **575,788 KiB**. All six historical
  diagnostic-budget timeouts complete in this single unfiltered run.
  The earlier 20,000-instruction runs are not directly comparable timings:
  they intentionally terminated those long loops early. Both the control
  runtime and test embedding execute within the standalone guest VM; no
  JavaScript host supplies language semantics. This is completion of the
  available import, not a claim that it exhaustively proves ES5.1 compliance.
  Raw log: `artifacts/test262-final-full.log`. Broader regression gates are
  recorded separately after completion.

- 2026-10-29, approximately 07:58 UTC, final contract-71 image after all
  workload/build gates:
  **3,292 executed, 3,286 passed, 6 failed, 0 not run; all 6 failures are
  instruction-limit timeouts**. Pass rate **99.82%**; **zero non-timeout
  failures**. Command: `./artifacts/js_runner.exe artifacts/es51-final.snap
  test262_runner.js --instruction-limit 20000`. Elapsed **336.51 seconds**
  (5 minutes 36.51 seconds), user CPU **334.19 seconds**, peak RSS **549,788
  KiB**; exit status 1 solely because timeouts remain failures. The six exact
  IDs/variants match the preceding complete run; no new failures. All files
  execute unchanged, with no skips or corpus exceptions. Both host project
  suites, bounded GC audits, ten supported Octane quick selections, live
  demos 1–8, HTTP text/binary/listing checks and genuine three-way snapshot
  identity also pass. See `ES51_SEMANTICS_PROGRESS.md` for measured build and
  runtime costs, including the build-time increase. Raw log:
  `artifacts/es51-final-full.log`.

- 2026-10-29, approximately 07:37 UTC, contract-71 lexical-scope and
  permanent arguments-detachment checkpoint:
  **3,292 executed, 3,286 passed, 6 failed, 0 not run; all 6 failures are
  instruction-limit timeouts**. Pass rate **99.82%**; **zero non-timeout
  failures remain**. Same command/20,000-instruction diagnostic limit as the
  preceding run, using `artifacts/es51-scopes.snap`. Elapsed **354.71 seconds**,
  user CPU **347.00 seconds**, peak RSS **549,676 KiB**; exit status 1 because
  the timeouts remain failures, not skips. Exact ID/variant comparison with
  contract 70 shows **9 new passes, zero new failures**. Every test is executed
  unchanged; no corpus exceptions or new wrapper reclassifications are used.
  Chapters 6 and 9–13 pass completely. The remaining six IDs are listed below.
  Raw log: `artifacts/es51-scopes-full.log`. Final-image regression gates are
  recorded separately after completion.

Historical diagnostic-budget timeouts (all pass at the normal budget above;
an explicitly requested 20,000-instruction cap still times them out):

- `ch07/7.4/S7.4_A5.js`
- `ch07/7.4/S7.4_A6.js`
- `ch07/7.8/7.8.5/S7.8.5_A1.1_T2.js`
- `ch07/7.8/7.8.5/S7.8.5_A1.4_T2.js`
- `ch07/7.8/7.8.5/S7.8.5_A2.1_T2.js`
- `ch07/7.8/7.8.5/S7.8.5_A2.4_T2.js`

Previous complete runs:

- 2026-10-29, approximately 00:27 UTC, contract-70 operator/prototype and
  inherited-enumeration checkpoint:
  **3,292 executed, 3,277 passed, 15 failed, 0 not run; 6 instruction-limit
  timeouts included in failures**. Pass rate **99.54%**; **9 non-timeout
  failures remain**. Command: `./artifacts/js_runner.exe
  artifacts/es51-enumeration.snap test262_runner.js --instruction-limit 20000`.
  Elapsed **335.34 seconds**, user CPU **328.94 seconds**, peak RSS **549,644
  KiB**; exit status 1. Exact failing-ID/variant comparison with contract 68
  shows **15 new passes and zero new failures**. The remaining semantic
  failures are eight catch-binding/scope cases and one permanent arguments
  parameter-map detachment case. Chapters 9–11 now pass completely.
  Remaining chapter totals: **7: 6; 9: 0; 10: 0; 11: 0; 12: 7; 13: 2**.
  Raw log: `artifacts/es51-enumeration-full.log`. Both Node project checks
  (12 programs / 270 assertions) and bounded GC stress pass. A system reboot
  occurred after the contract-68 run; the faster total is not by itself a
  controlled interpreter-throughput speedup claim. Focused checks of the
  original 24 non-timeout failures progressed through 8/16, 13/11 and 15/9
  pass/fail outcomes, each with zero not run/timeouts. No external source or
  negative metadata expectation changed in this batch.
- 2026-10-28, approximately 23:51 UTC, contract-68 restricted accessors and
  arguments instantiation:
  **3,292 executed, 3,262 passed, 30 failed, 0 not run; 6 instruction-limit
  timeouts included in failures**. Pass rate **99.09%**; **24 non-timeout
  failures remain**. Command: `./artifacts/js_runner.exe
  artifacts/es51-restricted-final.snap test262_runner.js --instruction-limit
  20000`. Elapsed **417.71 seconds**, user CPU **414.60 seconds**, peak RSS
  **549,752 KiB**; exit status 1. Exact failure-ID/variant comparison with
  contract 67 shows **35 new passes and zero new failures**, all VM changes
  with no wrapper reclassification in this run. Chapter 10 is now all passing.
  Remaining chapter totals: **7: 6; 9: 4; 10: 0; 11: 4; 12: 9; 13: 7**.
  Raw log: `artifacts/es51-restricted-full.log`. An earlier focused run of
  the 59 non-timeout failures passed 33 and failed 26; subsequent formal
  arguments-parameter fixes account for the other two new passes.
  The Node project suite passes all 12 programs / 270 assertions. The
  formatter module being prepared separately is not loaded by this image.
- 2026-10-28, approximately 23:31 UTC, contract-67 function descriptors,
  lexical-this/hoisting and negative-pattern checkpoint:
  **3,292 executed, 3,227 passed, 65 failed, 0 not run; 6 instruction-limit
  timeouts included in failures**. Pass rate **98.03%**; **59 non-timeout
  failures remain**. Command: `./artifacts/js_runner.exe
  artifacts/es51-checkpoint.snap test262_runner.js --instruction-limit 20000`.
  All original files execute unchanged. Exact failing-ID/variant comparison
  with the fresh baseline shows **48 new passes and zero new failures**:
  45 VM fixes and three positive `NotEarlyError` pattern classifications.
  Remaining chapter totals: **7: 6; 9: 4; 10: 10; 11: 4; 12: 9; 13: 32**.
  The six chapter-7 timeouts remain counted, not skipped or silently accepted.
  Elapsed approximately **460 seconds**, based on output-file creation and
  final-write timestamps; CPU time and peak RSS were not captured for this
  run. Do not present sampled RSS as a measured peak. The same-session fresh
  baseline completed **3,179 passed / 113 failed / 0 not run / 6 timeouts** in
  approximately **445 seconds**, measured the same way. Extra completed test
  bodies and measurement variability prevent these individual runs from
  establishing interpreter-throughput parity. Raw logs:
  `artifacts/es51-checkpoint-full.log`, `artifacts/es51-baseline-tests.log`.
  Earlier focused selections of the 107 non-timeout baseline failures
  progressed from **12 passed / 95 failed** to **42 passed / 65 failed**, both
  with zero not run/timeouts. Those selections are diagnostics, not separate
  whole-suite totals. Design: `ES51_SEMANTICS_PROGRESS.md`.
  Checkpoint revision `ec3347f` also passes both complete host project suites
  (270 guest assertions each), all ten prior standalone Octane quick
  selections, GC stress (24 rounds / 47 collections), live demos 1–8 with
  demo8 garage/auto-pilot, both HTTP servers, and three-way byte-identical
  Node/js_min/genuine self-hosted snapshots. The tests and demos are unchanged.
- 2026-10-28, approximately 21:51 UTC, protected-edge cleanup checkpoint:
  **3,292 executed, 3,179 passed, 113 failed, 0 not run; 6 timeouts included
  in failures**. Pass rate **96.57%**. Command:
  `./artifacts/js_runner.exe artifacts/unwind-recheck.snap test262_runner.js
  --instruction-limit 20000`. Elapsed **431.43 seconds**, user CPU **423.77
  seconds**, peak RSS **549,496 KiB**; exit status 1. Exact failing-ID/variant
  comparison against `ec5e517` shows **11 new passes and zero new failures**.
  The final optimized compiler has the same failure IDs as its initial
  protected-edge implementation (3179/113/0 in 414.29 seconds). The initial
  run was before a reboot; these times alone do not isolate throughput changes.
  Raw final log: `artifacts/unwind-final-test262.log`.
  All eleven new passes are chapter-12 try/finally abrupt-exit cases:
  `S12.14_A9_T2/T3/T5`, `A10_T2/T3/T5`, `A11_T2/T3`, `A12_T2/T3`, and `A15`.
  Cleanup is emitted by the shared compiler, not a test-specific runtime path.
  Remaining failures by chapter: **7: 6; 9: 7; 10: 10; 11: 8; 12: 42;
  13: 40**. Chapter 12 has 24 with-scope, eight loop/hoisting/enumeration,
  and ten try/catch/finally failures. Catch lexical environments remain work.
  The imported corpus is unchanged; no test is skipped or marked passing
  without execution. See `ES51_SEMANTICS_PROGRESS.md` for design/build gates.
- 2026-10-28, approximately 22:05 UTC, same-boot performance control using
  the unchanged `ec5e517` image:
  **3,292 executed, 3,168 passed, 124 failed, 0 not run; 6 timeouts included
  in failures**. Command: `./artifacts/js_runner.exe
  artifacts/completion-final-node.snap test262_runner.js --instruction-limit
  20000`. Elapsed **415.19 seconds**, user CPU **412.49 seconds**, peak RSS
  **549,608 KiB**; exit status 1. Failure IDs exactly match the original
  checkpoint; none of the changed image's eleven new passes is an incidental
  baseline change. Raw log: `artifacts/unwind-control-test262.log`.
  The changed image's 431.43-second run is 3.9% longer elapsed / 2.7% more
  user CPU in this single pair, with essentially unchanged peak RSS. Record
  this as a suite-time difference requiring further measurement, not a
  demonstrated speedup or proven performance parity. This control is an
  intentionally older image, not a regression in the checked-in source.
- 2026-10-28, approximately 16:37 UTC, efficient statement-completion/early-error
  checkpoint `ec5e517`:
  **3,292 executed, 3,168 passed, 124 failed, 0 not run; 6 timeouts included
  in failures**. Pass rate **96.23%**. Command:
  `./artifacts/js_runner.exe artifacts/completion-final-node.snap
  test262_runner.js --instruction-limit 20000`. Elapsed **396.74 seconds**,
  user CPU **394.80 seconds**, peak RSS **549,476 KiB**; exit status 1.
  The fresh serial baseline at `4ea036a` completed with **3,139 passed /
  153 failed / 0 not run / 6 timeouts**, in **403.81 seconds**, user CPU
  **401.31 seconds**, peak RSS **549,396 KiB**. Exact failing-ID/variant
  comparison shows **29 newly passing tests and zero new failures**.
  These single-run measurements show no throughput or RSS regression in this
  inventory; they do not establish a statistically significant speedup or
  parity with V8 jitless. Logs remain ignored under
  `artifacts/completion-baseline-test262.log` and
  `artifacts/completion-final-test262.log`.
  The 29 new passes are five switch cases, thirteen loop/enumeration/eval
  completion cases, one strict try/eval case, and all ten top-level-return
  negative tests. No tests were suppressed or changed. See
  `ES51_SEMANTICS_PROGRESS.md` for the shared frontend design and build gates.
  Remaining failures by chapter: **7: 6; 9: 7; 10: 10; 11: 8; 12: 53;
  13: 40**. Chapter 12 now has 24 with-scope, eight loop/hoisting/enumeration,
  and 21 try/catch/finally failures; no switch or top-level-return failures
  remain in this inventory.
  Build and workload gates also passed: three-way byte-identical snapshots;
  Node/js_min/self-hosted build times 6.35/90.40/111.39 seconds versus fresh
  baselines 6.57/95.01/120.72 seconds; both project suites (270 assertions
  each); all ten previously working standalone Octane quick runs; GC stress
  (24 rounds / 47 native collections); live demos 1–8, including demo8 garage
  and auto-pilot; and HTTP text/binary/directory-listing checks. No new
  language micro-test files, generated files or external corpus changes were
  needed. These single-run build timings are not statistical speedup claims.
- 2026-10-28, approximately 15:13 UTC, final contract-66 image, revision `572c2d6`:
  **3,292 executed, 3,139 passed, 153 failed, 0 not run; 6 timeouts included
  in failures**. Pass rate **95.35%**. Command:
  `./artifacts/js_runner.exe artifacts/test262-codeunit-node.snap
  test262_runner.js --instruction-limit 20000`. Elapsed **361.85 seconds**
  (6m 1.85s), user CPU **355.65 seconds**, peak RSS **549,516 KiB**
  (536.64 MiB). The process correctly returned **exit status 1** for the
  failing suite, after reporting every test and tearing down the test runtime.
  Sorted failing IDs and strict/sloppy variants exactly match both the prior
  standalone full run and the fresh hosted comparison below: **zero new
  failures, zero lost tests**. Elapsed time is essentially unchanged from the
  362.20-second standalone bring-up run; these are single-run observations,
  not a statistical speedup claim. Raw log: ignored
  `artifacts/test262-codeunit-full.log`.
- 2026-10-28, guest-executed embedding bring-up, executable contract 65:
  **3,292 executed, 3,139 passed, 153 failed, 0 not run; 6 timeouts included
  in failures**. Pass rate: **95.35%**. Command:
  `./artifacts/js_runner.exe artifacts/test262-errors.snap test262_runner.js
  --instruction-limit 20000`. Elapsed **362.20 seconds** (6m 2.20s), user CPU
  **359.23 seconds**, peak RSS **549,504 KiB** (536.625 MiB). This includes
  construction of the persistent guest-owned test runtime and final teardown.
  Both the control embedding and the test runtime execute inside the guest VM;
  no Node or SpiderMonkey engine is present in the process. Raw detailed log:
  ignored `artifacts/test262-js-runner-full3.log`.
- This is a bounded diagnostic inventory, not complete ES5.1 conformance.
  The six generated eval/lexer workloads exhaust the stated instruction
  allowance; they remain failures, not skips. This historical import covers
  chapters 6, 7, 9, 10, 11, 12 and 13, not every standard-library feature.
- The first complete inventory exposed a separate process-status bug: the
  standalone source entry returned zero after a caught `process.exit(1)`.
  Exit-status forwarding was corrected afterward; a one-file failing
  `--fail-fast` selection now returns 1, while an all-passing fresh-context
  chapter-6 selection returns 0. The recorded full-run summary was not inferred
  from that earlier exit code.
- A fresh hosted comparison completed with exactly the same 153 failing IDs
  and strict/sloppy variants, not merely matching totals. The serial hosted
  run took 471.31 seconds (468.43 seconds user CPU), peak RSS 305,280 KiB.
  These individual runs show lower standalone elapsed time but substantially
  higher memory usage; they are not a statistical performance comparison.

Initial bring-up failure inventory (the 153-failure baseline, retained for
comparison; current chapter totals appear above). Groups are source chapters,
not mutually exclusive root-cause diagnoses:

- Chapter 7: **6**, all instruction-cap timeouts (two comment/eval tests and
  four generated regexp-literal lexer tests).
- Chapter 9: **7**: empty-string Boolean conversion (1), ES5 canonical
  number-to-string formatting/exponent thresholds (4), and required TypeErrors
  for property access on null/undefined (2).
- Chapter 10: **10**, all in arguments-object semantics/property descriptors,
  including strict `arguments.callee` access that must throw.
- Chapter 11: **8**, including missing function `length`, boxed-string
  addition/compound assignment, deletion and `in` behavior, and the previously
  documented strict Math.PI corpus erratum. Do not change valid language
  semantics merely to accept its `NotEarlyError` expectation.
- Chapter 12: **82**: loops/hoisting/enumeration (21), dynamic `with` resolution
  (24), switch/fall-through (5), top-level return incorrectly accepted (10),
  and try/catch/finally behavior (22). The latter includes finally blocks
  skipped across break/continue and a catch-binding compilation limitation.
- Chapter 13: **40**: function/arguments bindings and function-object property
  metadata, including absent descriptors and enumerable `prototype.constructor`.
  One catch-binding case also fails during compilation.

Only two of the 153 failures are compile-phase failures, both reporting
`catch binding is not directly addressable`. Most remaining work is incomplete
or incorrect semantics of already accepted constructs, not wholesale absence
of their syntax. Merely adding parser productions would not resolve it.

Bring-up checkpoints, not full-suite results:

- 2026-10-28, native contract 66: the snapshot regression gate exposed a
  logical UTF-16 accessor returning neighboring storage bits. Numeric property
  lookup could fail even though the equivalent string-key lookup succeeded.
  Corrected both flat and indirect logical-accessor paths, without changing
  assembler lookups. Node, js_min and genuine self-hosted builds now produce
  byte-identical 6,005,936-byte images (SHA-256
  `778154be4aed4e20a296d909cb524f51a1d7411bb35de93f0451ca3c7f995e26`).
  The final complete inventory above uses this corrected image.
- Contract-66 regression gates: both complete project suites passed under
  js_min and Node (12 guest programs / 270 guest assertions each, plus heap,
  embedding and compiler checks). Live demos 1–8 opened at 320x240/20 FPS
  and exited cleanly; demo8 also entered garage and free-drive auto-pilot.
  These were short interaction checks, not long-duration soak tests or a
  sustained-FPS claim. Both HTTP servers served text, a byte-identical binary
  snapshot and a directory listing. The standalone GC workload passed 24
  rounds / 47 native collections. All ten previously working standalone
  Octane quick-correctness runs passed: Richards, DeltaBlue, Crypto, RayTrace,
  EarleyBoyer, Splay, NavierStokes, Box2D, Gameboy and zlib. No stock-score
  sweep or RegExp benchmark is implied by those quick runs.
- Initial standalone chapter 6: 1 executed / 1 passed / 0 failed.
- Chapter 9 after portable conversion fixes: 128 executed / 121 passed /
  7 failed / 0 not run / 0 timed out.
- Label/throw selections `ch12/12.12 ch12/12.13` after safe exception reporting:
  15 executed / 15 passed / 0 failed / 0 not run / 0 timed out.
- `--self-hosted-eval ch10/10.1` with the ordinary 20-million-instruction
  allowance: 43 executed / 40 passed / 3 failed / 0 not run / 0 timed out.
  These are Function/eval realm/global-binding cases. At the smaller 20,000
  allowance the same three cases time out because eval compilation is charged
  inside the test realm. This mode is not the default standalone inventory.
  A heap-adopted constant-register sentinel bug exposed by the mode was fixed:
  the portable frame initializer now skips negative unmapped-register entries,
  like the native frame initializer.
- Earlier full attempts stopped at native semantic exits, first while
  converting internal property-key strings and later while formatting a
  primitive thrown value. Neither partial attempt replaces the completed
  inventory above. VM inspection was extended to include frame parameters;
  temporary raw heap dumps and logs are not committed.

### Hosted native interpreter under js_min — 3,292 files

- Latest completed hosted authored-program checkpoint (2026-10-28, standalone
  bring-up comparison): **3,292 executed, 3,139 passed, 153 failed, 0 not run**; six
  instruction-budget timeouts are included in failures. See the dated
  packed-object entries below. Historical synthetic-variant results are
  retained separately and are not the current conformance totals.

- 2026-10-28: `js_min.exe guest_runner.js --vm-native test262_runner.js --quiet
  --instruction-limit 20000`: **3,139 passed, 153 failed, 0 not run; 6 timeouts**.
  Elapsed 471.31 seconds, user CPU 468.43 seconds, peak RSS 305,280 KiB.
  Sorted failing IDs and variants exactly match the completed standalone run
  above. Raw log: ignored `artifacts/test262-hosted-current-full.log`.

- 2026-10-27, approximately 09:53 UTC, revision `70ff17d`:
  `js_min.exe guest_runner.js --vm-native test262_runner.js --quiet
  --instruction-limit 20000`. All 3,292 authored variants executed:
  **3,139 passed, 153 failed, 0 not run; 6 timeouts included in failures**.
  Elapsed 415.93 s; user CPU 410.42 s; peak RSS 276,372 KiB. The totals
  match the preceding checkpoint. The fresh serial control run of `81d1545`
  completed around 10:02 UTC with the same totals, in 423.15 s (user CPU
  421.66 s; peak RSS 274,540 KiB). Sorted failing IDs and strict/sloppy
  variants compare byte-for-byte: **153 unchanged failures, zero new failures,
  zero newly passing cases**. These are single-run regression measurements,
  not a statistically established speedup. No corpus
  files or expectations were changed. JSON tests are a separate selected
  integration check, since this Test262 import has no chapter 15.12.

- 2026-10-27, approximately 17:31 UTC, loaded revision `e387dde`:
  the complete authored-program run with `--vm-native --quiet
  --instruction-limit 20000` again executes all 3,292 variants:
  **3,139 passed, 153 failed, 0 not run; 6 timeouts included in failures**.
  Elapsed 486.95 s; user CPU 480.00 s; peak RSS 281,356 KiB. This is the
  large-backing memory checkpoint, including the pending embedder-call
  synchronization correction. Totals match the previous complete checkpoint;
  the extra embedding buffer-access work prompted the next refinement.

- 2026-10-27, approximately 17:47 UTC, loaded revision `5e7b15c`:
  the same complete command executes all 3,292 authored variants:
  **3,139 passed, 153 failed, 0 not run; 6 timeouts included in failures**.
  Elapsed 454.49 s; user CPU 453.00 s; peak RSS 281,080 KiB. Native byte
  access now uses the authoritative backing pointer for inline and external
  storage. Failing IDs and strict/sloppy variants match the preceding
  `e387dde` run exactly: 153 unchanged failures, zero newly passing cases.
  These are serial single-run measurements, not statistical speedup claims.

- 2026-10-27, approximately 18:00 UTC, loaded revision `c918b07`:
  the same complete command executes all 3,292 authored variants:
  **3,139 passed, 153 failed, 0 not run; 6 timeouts included in failures**.
  Elapsed 428.99 s; user CPU 427.57 s; peak RSS 319,592 KiB. Context
  snapshots now retain their external-backing metadata rather than discovering
  it again at every restore. Failing IDs and strict/sloppy variants match
  both preceding memory-work runs exactly: 153 unchanged failures and no
  newly passing cases. Compared with the earlier 415.93/423.15 s checkpoints,
  timing is close, not a demonstrated speedup. This hosted suite's peak RSS
  is higher than the preceding runs; the standalone zlib memory reduction
  must not be generalized to all workloads. See [OCTANE_MEMORY.md](OCTANE_MEMORY.md).

- 2026-09-12, revision `381a345`, 20,000-instruction diagnostic allowance:
  all 3,292 files and 5,765 variants were executed; 4,856 passed, 909 failed,
  0 were not run, and 4 of the failures were timeouts. Elapsed: 275.50
  seconds. Peak RSS: 344,840 KiB. Against the directly comparable first
  baseline this is 4 more passes, 4 fewer failures, no hidden skips, and
  150.56 seconds less elapsed time.
- 2026-09-11, working tree after revision `e3c4f33`, 20,000-instruction
  diagnostic allowance: all 3,292 files and 5,765 variants reached a result;
  4,852 passed, 913 failed, 0 not run, and 4 of those failures were timeouts.
  Elapsed: 426.06 seconds. Peak RSS: 359,508 KiB. This is the first complete
  baseline; the allowance is deliberately recorded because a later unbounded
  conformance result is not directly comparable to it.

### Performance reference

- 2026-09-11, local Node.js 24.14.1 direct `vm`-context runner: all 3,292
  files and 5,765 selected variants completed in 41.52 seconds (41.78 seconds
  wall time), with peak RSS 1,198,568 KiB. This is a throughput reference, not
  a guest-VM conformance result: the helper counted completion versus throws
  but did not apply the authoritative runner's negative-test classification.
- The first complete bounded MMVM run took 426.06 seconds, approximately
  10.2 times the Node throughput reference. Context restoration is no longer
  the dominant cost; front-end compilation, semantic services, and
  accumulated program metadata remain the principal general targets.
  This comparison used the superseded 5,765 synthetic-variant selection and
  remains only a historical throughput reference.
- 2026-09-11, MMVM native guest with context snapshots, working tree after
  `2e70454`: `ch07/7.9`, 101 files and 202 variants, 202 passed and 0 failed in
  11.50 seconds; peak RSS 145,632 KiB. The previous completed measurement for
  the identical selection was 86.44 seconds.
- 2026-09-11, same working tree: `ch07/7.6`, 271 files and 503 variants,
  503 passed and 0 failed in 24.43 seconds; peak RSS 181,064 KiB. The previous
  completed measurement for the identical selection was 282.16 seconds.

### Chapter 9 — 128 files, 254 variants

- 2026-09-11 01:15 BST, revision `f801d9a`: 160 passed, 94 failed,
  0 timed out; 132.48 seconds; peak RSS 172,116 KiB.
- 2026-09-11 01:25 BST, revision `793da54`: 200 passed, 54 failed,
  0 timed out; 135.92 seconds; peak RSS 172,112 KiB.
- 2026-09-11 01:45 BST, working tree after `793da54`: 252 passed,
  2 failed, 0 timed out; 139.87 seconds; peak RSS 171,392 KiB.

### Chapter 7 focused selections

- `ch07/7.3`, 59 files, 118 variants, revision `e926acc`: 118 passed,
  0 failed, 0 timed out; 60.94 seconds.
- `ch07/7.2`, 45 files, 90 variants, revision `e8907b6`: 90 passed,
  0 failed, 0 timed out.
- `ch07/7.6`, 271 files, 503 variants, revision `1dd5005`: 503 passed,
  0 failed, 0 timed out; 282.16 seconds.
- `ch07/7.8/7.8.3`, 80 files, 150 variants, revision `5838573`:
  150 passed, 0 failed, 0 timed out; 72.87 seconds.
- `ch07/7.8/7.8.4`, 78 files, 120 variants, revision `7106d12`:
  120 passed, 0 failed, 0 timed out; 55.97 seconds.
- `ch07/7.9`, 101 files, 202 variants, revision `9e4ca43`: 202 passed,
  0 failed, 0 timed out; 86.44 seconds.

The failure count must decrease from one completed full run to the next.
A higher count blocks the corresponding change from being accepted, even if
individual new features pass. Existing VM tests, demos, and their established
performance are separate mandatory regression gates.

## Investigation log

### 2026-09-10 08:56 BST — initial complete-run attempt

- Revision: `8aaeea3`
- Command shape: `js_min.exe guest_runner.js --vm-native test262_runner.js --quiet`
- Outcome: interrupted after 66 reported variant failures because reparsing
  the root harness for every fresh context projected an impractically long
  run. This is not a full-suite count.
- Common failure: `ReferenceError: Function is not defined` at
  `shell.js:102:1` during harness evaluation.
- Action: retain fresh globals but cache and reuse the immutable compiled
  harness program within the one runtime.

### 2026-09-10 09:03 BST — Function constructor checkpoint

- Scope: both variants of `ch06/6.1.js` under Node-hosted and MMVM-native
  guest execution.
- Result before the change: 0 passed, 2 failed in the root harness because
  `Function` was absent.
- Result after the change: the `Function` failure is gone; both variants now
  reach `shell.js:430:5` and fail because
  `Date.prototype.getTimezoneOffset` is absent.
- Implementation: `Function` constructs source, runs it through the VM's own
  parser/compiler/verifier, and returns a guest-heap bytecode function. It
  does not call the host JavaScript `Function` constructor.
- Regression gates: Node and `js_min.exe` VM suites pass; the guest suite now
  contains 239 passing assertions. Networking, `node_web.js`, demo1, demo2,
  heap/GC/context tests, and the three-context demo remain passing.

### 2026-09-10 09:06 BST — host-call audit mode

- Added `guest_runner.js --vm-no-host-calls`.
- Any attempted embedder callback now becomes a source-located
  `HostCallError` before the callback executes, including in nested guest
  execution.
- A pure language test completes in this mode. `node_hello.js` currently
  identifies `require` as an existing bootstrap dependency.
- Test262 is not yet self-hosted: its bootstrap `Test262VM` service and
  filesystem operations still cross the embedding boundary. Conformance
  counts and self-hosting status remain separate until the suite completes
  with `--vm-no-host-calls`.

## Current failure groups

1. Runner bootstrap: isolated context execution and filesystem reads are
   still embedder services and must migrate behind guest/native runtime
   operations.
2. Broad test-level groups in the current failure inventory include RegExp,
   URI encode/decode functions, property/declaration attributes, strict
   `this` and eval behavior, `arguments` objects, update expressions, object
   literal accessors, and the remaining statement forms.
3. Four Unicode lexical variants exhaust the deliberately bounded diagnostic
   allowance. They remain failures, not skips, until their general execution
   path completes within the allowance.
4. The former cumulative Chapter 11 heap corruption is fixed. Complete
   Chapter 11 and whole-suite runs now finish, so stability and classification
   are no longer marked as pending.

### 2026-09-10 09:40 BST — runnable harness and chapter sample

- Root harness now completes under MMVM. `Function` and Date calendar
  construction are guest implementations; MMVM source-file decoding now
  converts UTF-8 to ES5.1 UTF-16 code units without host decoding.
- Added a reproducible manifest of all 3,292 applicable files and an initialized
  harness template. Each variant still receives a fresh global, cloned mutable
  harness state, and context-bound guest functions while sharing immutable
  bytecode.
- Complete `ch07/7.3` run under MMVM native: 59 files, 118 variants, 82 passed,
  36 failed, 0 timed out; 60.94 seconds. This is a subtree measurement, not a
  full-suite total.
- Observed groups in that subtree: eval completion/lexing, constructor
  prototype setup, Unicode line terminators, and identifier handling.
- A complete-run attempt reached the same test-level failures but was stopped
  after 67 files because pre-manifest discovery projected excessive startup
  time. It is not entered in the full-suite table.
- Regression gates: Node and `js_min.exe` suites pass with 249 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap/GC/context tests,
  and three-context scheduling remain passing.

### 2026-09-10 09:44 BST — unbounded-timeout run stopped

- Revision: `78fb446`.
- Selection: all 3,292 files; provisional 20,000,000-instruction limit.
- Outcome: deliberately terminated after 1,185.69 seconds. The run reported
  its 100-file checkpoint (160 passed, 40 failed) and then spent more than 15
  minutes in one small failing variant. This is not a completed-suite count.
- Peak RSS: 185,380 KiB.
- Action: use a bounded diagnostic allowance so a faulty infinite path cannot
  make the suite operationally unfinishable. A timeout remains a failure and
  therefore cannot inflate conformance.

### 2026-09-10 10:04 BST — lexical and Error-object checkpoint

- Revision: `e926acc`.
- Complete focused run: `ch07/7.3`, 59 files, 118 variants, 118 passed,
  0 failed, 0 timed out. The same selection previously had 36 failures.
- Fixed general guest behavior: U+2028/U+2029 token boundaries, guest-owned
  Error subtype prototypes, Error construction, inherited `instanceof`, and
  `Error.prototype.toString`.
- Regression gates: Node and `js_min.exe` suites pass with 252 guest
  assertions plus the existing networking, demo, heap, GC, and context checks.

### 2026-09-10 10:12 BST — eval completion checkpoint

- Revision: `e8907b6`.
- Complete focused run: `ch07/7.2`, 45 files, 90 variants, 90 passed,
  0 failed, 0 timed out.
- Eval now returns the value of a top-level expression completion rather than
  unconditionally returning `undefined`.
- Regression gates remain green on Node and `js_min.exe`.

### 2026-09-10 10:17 BST — bounded complete-run attempt exposed a crash

- Revision: `e926acc`; all 3,292 files; 20,000-instruction diagnostic limit.
- Outcome: the process received SIGSEGV after approximately 380 files, so no
  full-suite conformance count is claimed. Its last complete progress line was
  300 files / 600 variants: 532 passed and 68 failed. Later output reached
  `ch07/7.6/S7.6_A1.3_T3.js` before the crash.
- Elapsed at crash: 745.80 seconds. Peak RSS: 179,644 KiB.
- A five-file run spanning the apparent crash boundary subsequently completed
  all 10 variants, which points to accumulated runtime/context/GC state rather
  than one intrinsically crashing source file.

### 2026-09-10 17:10 BST — strict parsing and direct eval checkpoint

- Revision: `b7193b2`.
- Complete focused run: `ch07/7.6/7.6.1/7.6.1.2`, 62 files, 86 variants,
  86 passed, 0 failed, 0 timed out. Before direct strict eval, 18 strict
  variants in this selection failed.
- ES5.1 future-reserved words, strict directive prologues, function strictness,
  and reserved-word property names are handled by the guest tokenizer/parser.
- Syntactically direct eval no longer yields through an embedder host call. It
  inherits strict parsing and can address existing caller bindings through
  guest lexical-environment slots; indirect eval continues to use the global
  environment.
- Regression gates: Node and `js_min.exe` suites pass with 253 guest
  assertions plus networking, `node_web.js`, demo1, demo2, heap/GC/context,
  and three-context checks.

### 2026-09-10 18:01 BST — authoritative Unicode identifiers

- Revision: `1dd5005`.
- Complete focused native run: `ch07/7.6`, 271 files, 503 variants,
  503 passed, 0 failed, 0 timed out.
- Elapsed: 282.16 seconds. Peak RSS: 169,456 KiB.
- Replaced the permissive non-ASCII identifier fallback with a compact,
  host-independent BMP category lookup generated from the pinned Unicode
  3.0.0 `UnicodeData` source. The lookup covers ES5.1 identifier-start and
  identifier-part categories plus U+200C and U+200D without regular
  expressions, locale functions, host callbacks, or `Intl`.
- Byte-for-byte deterministic regeneration was verified with `js_min.exe`.
- Regression gates: Node and `js_min.exe` suites pass with 255 guest
  assertions. Existing networking, `node_web.js`, demo1, demo2, heap, GC,
  context, native-interpreter, and three-context checks remain green.

### 2026-09-10 18:25 BST — strict octal and native catch stability

- Pre-fix complete focused run at revision `8429e50`: `ch07/7.7`,
  `ch07/7.8`, and `ch07/7.9`, 326 files, 606 variants, 515 passed,
  91 failed, 0 timed out. Elapsed: 411.40 seconds. Peak RSS: 182,216 KiB.
  The failures cluster in strict octal string/numeric syntax, RegExp, and six
  automatic-semicolon-insertion cases.
- Intermediate numeric-literal run after strict lexical recognition:
  `ch07/7.8/7.8.3`, 80 files, 150 variants, 143 passed, 7 failed,
  0 timed out. Elapsed: 70.81 seconds. Peak RSS: 169,496 KiB. All seven
  remaining failures were dynamic strict-eval cases in the native engine.
- Post-fix complete native run: `ch07/7.8/7.8.3`, 80 files, 150 variants,
  150 passed, 0 failed, 0 timed out. Elapsed: 72.87 seconds. Peak RSS:
  169,484 KiB.
- Numeric tokens now distinguish and correctly evaluate the non-strict legacy
  octal extension, while the parser rejects it in strict programs, strict
  functions, direct eval, and numeric object-property names.
- Fixed a general native continuation bug: after a semantic exception entered
  a guest catch handler, the partially reloaded semantic register mirror was
  incorrectly spilled over authoritative native-heap registers. Catch
  continuations now retain heap authority, preventing stale constants and
  temporaries from corrupting subsequent operations.
- Regression gates: Node and `js_min.exe` suites pass with 258 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap, GC, context,
  native interpreter, and three-context checks remain green.

### 2026-09-11 00:52 BST — strict string literal grammar

- Complete focused native run: `ch07/7.8/7.8.4`, 78 files, 120 variants,
  120 passed, 0 failed, 0 timed out. The earlier combined lexical run had
  35 failures in this selection.
- Elapsed: 55.97 seconds. Peak RSS: 166,032 KiB.
- String tokens now retain lexical metadata for escape sequences and decode
  the non-strict legacy octal extension correctly. Strict code rejects decimal
  and octal escape forms while retaining the permitted `\\0` form when it is
  not followed by a decimal digit.
- Directive-prologue handling now rejects an octal escape in an earlier
  directive when a later exact `use strict` directive makes the whole body
  strict. Escaped spellings such as `use\\x20strict` remain ordinary string
  directives and do not enable strict mode.
- Regression gates: Node and `js_min.exe` suites pass with 262 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap, GC, context,
  native interpreter, and three-context checks remain green.

### 2026-09-11 01:00 BST — automatic semicolon insertion boundaries

- Complete focused native run: `ch07/7.9`, 101 files, 202 variants,
  202 passed, 0 failed, 0 timed out. The earlier combined lexical run had six
  failures in this selection.
- Elapsed: 86.44 seconds. Peak RSS: 178,284 KiB.
- Expression statements now enforce the ES5.1 semicolon/ASI boundary instead
  of accepting arbitrary adjacent same-line tokens. Insertion remains valid at
  a line terminator, closing brace, or end of input; malformed same-line block
  statements and `if` consequents before `else` are rejected during parsing.
- Regression gates: Node and `js_min.exe` suites pass with 264 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap, GC, context,
  native interpreter, and three-context checks remain green.

### 2026-09-11 01:15 BST — Chapter 9 baseline and intrinsic stability

- Complete focused native run: `ch09`, 128 files, 254 variants, 160 passed,
  94 failed, 0 timed out. Elapsed: 132.48 seconds. Peak RSS: 172,116 KiB.
- The first attempt crashed in the strict variant of
  `ch09/9.8/9.8.1/S9.8.1_A9_T1.js`. Native symbol-offset introspection traced
  the fault to the buffer intrinsic helper: its broad numeric-ID test treated
  later, unrelated intrinsic IDs as buffer accesses and dereferenced their
  operands using a buffer layout. Intrinsic dispatch now rejects IDs before
  reading operation-specific fields; the isolated strict variant and the
  complete chapter both finish without a native fault.
- The remaining failures primarily group into ToPrimitive for guest objects
  and boxed primitives, missing Number constructor constants, ES5.1 string to
  number whitespace/conversion rules, and the Boolean object interface.
- Regression gates: Node and `js_min.exe` suites pass with 264 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap, GC, context,
  native interpreter, and three-context checks remain green.

### 2026-09-11 01:25 BST — Number constructor constants

- Complete focused native run: `ch09`, 128 files, 254 variants, 200 passed,
  54 failed, 0 timed out. Elapsed: 135.92 seconds. Peak RSS: 172,112 KiB.
  This is 40 fewer failures than the directly preceding Chapter 9 baseline.
- Added the five ES5.1 Number constructor constants as guest-owned primitive
  properties. This removed secondary failures across Boolean conversion,
  signed-zero checks, infinity conversion, bitwise conversion, and number to
  string tests that had all observed missing properties as `undefined`.
- Regression gates: Node and `js_min.exe` suites pass with 267 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap, GC, context,
  native interpreter, and three-context checks remain green.

### 2026-09-11 01:45 BST — ES5.1 conversion model

- Complete focused native run: `ch09`, 128 files, 254 variants, 252 passed,
  2 failed, 0 timed out. Elapsed: 139.87 seconds. Peak RSS: 171,392 KiB.
  This is 52 fewer failures than the directly preceding Chapter 9 result and
  92 fewer than the initial Chapter 9 baseline.
- Added guest-owned primitive wrapper objects and the shared `ToObject` and
  `ToPrimitive` operations. Arithmetic, relational comparison, loose
  equality, bitwise operations, constructors, and standard prototype methods
  now consume those conversions consistently. Guest-defined `valueOf` and
  `toString` functions execute in the guest VM rather than being forwarded to
  the host language.
- String-to-number conversion now recognizes the complete ES5.1 whitespace
  set. The native interpreter trims guest strings itself and sends only the
  numeric span through its direct `strtod` FFI service.
- The two remaining failures are both `with (null/undefined) statement`
  cases. They require the general ES5.1 `with` statement and dynamic object
  environment records; they are not being special-cased as conversions.
- Regression gates: Node and `js_min.exe` suites pass with 264 guest
  assertions; networking, `node_web.js`, demo1, demo2, heap, GC, context,
  native interpreter, and three-context checks remain green.

### 2026-09-11 01:55 BST — interrupted full-run lifetime audit

- A complete-suite attempt at revision `2514f10` was externally interrupted,
  probably when the machine was shut down. Its last observation at 297.83
  seconds showed RSS at 342,492 KiB. It is inconclusive and therefore does not
  appear as a whole-suite baseline.
- Destroyed contexts made their guest program records unreachable, but the
  runtime's program-address and metadata indexes still retained every host
  parser/compiler object. The authoritative marker also treated that index as
  a root on the JavaScript collector path.
- Program metadata is now a weak address index in lifecycle terms: programs
  remain alive through context, frame, function, and program-record edges in
  the guest heap. After marking, metadata for an unmarked program is retired
  before its records are swept. This lets fresh-context teardown release both
  guest storage and transitional host representations without invalidating a
  genuinely reachable function.
- Regression gates remain green on Node and `js_min.exe`.

### 2026-09-11 — first complete suite and context snapshot checkpoint

- Revision `a789cda` introduced a general guest-heap context snapshot. The
  initialized harness is captured once, and each variant restores all mutable
  records reachable from the context while excluding the live scheduler's
  frames and engine state.
- The identical `ch07/7.9` selection improved from 86.44 to 11.50 seconds;
  all 202 variants still pass. The identical `ch07/7.6` selection improved
  from 282.16 to 24.43 seconds; all 503 variants still pass.
- Revision `e3c4f33` added `--summary-only`, which suppresses diagnostic text
  without skipping or reclassifying tests. The first complete bounded run
  produced the whole-suite count above.
- Profiling 473 Chapter 10 variants attributes roughly 0.8 seconds to context
  restoration, 3.5 seconds to compilation, and 3.1 seconds to execution.
  This rules out further snapshot micro-tuning as the major route to the
  41.52-second Node reference.

### 2026-09-11 — genuine fresh-context comparison

- Revision `2ebbc01` reduced actual `JSContext` create/destroy cost from about
  58 ms to about 0.3 ms per context under `js_min.exe`. It does this with a
  kernel-compiled global-property copier, bulk memory clearing, cached template
  metadata, and runtime-owned context-neutral `Function` and indirect `eval`
  intrinsics. It does not restore a context snapshot.
- Added a diagnostic `--fresh-contexts` Test262 mode while retaining the
  snapshot checkpoint as the default comparison path. It creates a new context
  for every variant and evaluates the already-compiled harness programs there.
- Complete focused native run: `ch07/7.9`, 101 files, 202 variants, 202 passed,
  0 failed, 0 timed out. Elapsed: 54.45 seconds. Peak RSS: 161,452 KiB.
- For 200 reported variants, context creation consumed only 67 ms in total;
  executing the Test262 harness in those fresh contexts consumed 42,178 ms.
  Thus fresh context allocation is already cheap. The end-to-end gap from the
  11.83-second snapshot run is repeated guest harness execution, especially its
  Date/DST initialization and host-transition overhead, not context creation.
- This diagnostic mode is not yet the default. A replacement for snapshot
  isolation must instantiate an independently mutable, initialized realm; it
  must not hide harness replay time inside the context-construction metric or
  reuse mutable state from the previous test.

### 2026-09-11 — fresh harness native operations

- Complete focused native runs of `ch07/7.9` continued to pass all 202
  variants with 0 failures and 0 timeouts as general operations moved across
  the native interpreter boundary. The elapsed progression was 54.45 seconds,
  46.83 seconds after native UTC timezone offsets, 26.82 seconds after native
  missing-global property allocation, and 25.93 seconds after native UTC Date
  getters and common numeric Date construction.
- The latest run peaked at 159,160 KiB. Its profile measured 99 ms creating
  200 contexts and 14,024 ms evaluating the harness. Semantic exits fell to
  933 across the complete command, including runner services; the earlier
  profile had 33,025 exits.
- The `Function` constructor now caches immutable verified programs by source
  at runtime scope. Each invocation still creates a distinct guest function
  with the requesting context as its home realm, so the optimization does not
  share mutable function objects between tests.
- Date values and results remain guest-heap value cells. The native path uses
  the kernel compiler and named heap accessors; non-numeric and deliberately
  bounded edge cases return to the existing semantic implementation rather
  than changing observable results.
- Follow-up complete focused native run: `ch07/7.9`, 101 files, 202 variants,
  202 passed, 0 failed, 0 timed out. Elapsed: 23.68 seconds. Peak RSS:
  158,732 KiB. A guest-heap program index now lets repeated single-argument
  `Function` construction allocate a distinct function directly in the native
  interpreter after the first real parse and compilation.
- Regression gates after the fresh-harness work: Node and `js_min.exe` suites
  pass with 264 guest assertions; networking, `node_web.js`, demo1, demo2,
  heap, GC, context, native interpreter, and three-context checks remain green.

### 2026-09-12 — complete Chapter 11 stability run and explicit outcomes

- Complete focused native run: `ch11`, 1,320 files and 2,476 variants;
  2,209 passed, 267 failed, 0 not run, and 0 timed out. Elapsed: 188.88
  seconds. Peak RSS: 282,556 KiB. This is a complete chapter measurement, not
  a replacement for the whole-suite baseline.
- A repeated single-argument `Function` construction had exposed a malformed
  guest prototype record. Firefox 1's source decompiler rewrote a kernel local
  named `prototype` when `prototypeProperty` was also present, so the compiler
  did not receive the source spelling visible in the repository. Distinct
  kernel-local names now survive `Function#toString`, and the native heap
  verifier completes the whole chapter without corruption.
- The runner now reports the complete applicable denominator as mutually
  exclusive passed, failed, and not-run counts. A normal unfiltered run has
  zero not-run variants. Diagnostic strict filters and `--fail-fast` account
  for every deliberately unexecuted variant instead of silently shrinking the
  denominator; timeouts remain failures.
- A native Date regression found by the broader gate was an eight-byte
  temporary written across two adjacent four-byte engine scratch fields. The
  temporary now uses dead space in the result value cell. The complete
  `ch07/7.9` selection again passes all 202 variants with 0 failed and 0 not
  run in 12.00 seconds, peak RSS 148,768 KiB.
- Regression gates pass on Node and `js_min.exe` with 264 guest assertions;
  networking, `node_web.js`, demo1, demo2, heap, GC, context, native
  interpreter, and three-context checks remain green.

### 2026-09-12 — first explicit whole-suite outcome improvement

- The first complete run after adding explicit not-run accounting executed all
  5,765 variants and reported 4,848 passed, 917 failed, 0 not run, and 4 timed
  out in 287.47 seconds, peak RSS 346,680 KiB. It was rejected as a progress
  result because it had four more failures than the accepted baseline.
- The regression was the native one-argument Date constructor copying its
  input without ES5.1 `TimeClip`. The native kernel now rejects non-finite and
  out-of-range values and truncates finite values toward zero. The shared
  kernel compiler gained a portable `truncateF64` operation: the i386 backend
  temporarily selects x87 round-toward-zero through macro-assembler calls,
  while the JavaScript backend emits the equivalent floor/ceiling operation.
  No host Date operation or test-name special case is used.
- Chapter 9 returned to 252 passed, 2 failed, 0 not run, and 0 timed out across
  all 254 variants. The two remaining failures are the previously documented
  unimplemented `with` statement.
- ES5.1 immutable own `length` properties were added for the Array constructor
  and String prototype using a general guest-heap data-property definition.
  Their focused four variants now all pass.
- The subsequent complete run at revision `381a345` produced the accepted
  4,856 passed / 909 failed / 0 not run result recorded above. Both Node and
  `js_min.exe` regression suites remained green before that run.

### 2026-09-13 — authored-mode accounting and chapter 11 operators

- The runner was corrected to execute this Mozilla-era corpus as authored:
  JavaScript is sloppy by default, `@onlyStrict` requests a prepended strict
  directive, and unannotated programs are no longer duplicated with an
  invented directive. `@noStrict` documents the default. This is not a skip;
  each of the 3,292 corpus files has exactly one applicable execution in a
  normal run. `TEST262.md` documents the selection contract.
- Before the operator work, a complete authored-mode Chapter 11 run executed
  all 1,320 files: 1,245 passed, 75 failed, 0 were not run, and 0 timed out.
  (The immediately preceding 1,397-variant diagnostic reported 1,245 passed
  and 152 failed; its 77 additional failures were synthesized strict copies.)
- After implementing sparse array literal length/hole semantics, strict object
  literal validation, strict setter/update targets, numeric update coercion,
  and strict/sloppy binding/property deletion, a complete authored-mode
  Chapter 11 run executed all 1,320 files: 1,280 passed, 40 failed, 0 were not
  run, and 0 timed out. Chapter 11.1 is 66 passed / 0 failed.

### 2026-09-13 — Chapter 11 shared semantic gaps reduced to one corpus erratum

- Complete native authored-source run: `ch11`, 1,320 files; 1,319 passed,
  1 failed, 0 not run, and 0 timed out. Elapsed: 88.23 seconds. Peak RSS:
  236,096 KiB.
- General ES5.1 behavior added in this step includes callable
  `Function.prototype`, function `length`, recursive `new` expressions,
  computed member access after construction, non-extensible ordinary objects,
  `Object.preventExtensions`, `Object.isExtensible`,
  `Object.getOwnPropertyNames`, `Array.isArray`, standard immutable Number and
  Math constants, sparse-array and array-length deletion behavior, invalid
  assignment references, and deterministic Date parsing/UTC operations.
- The regexp/division lexical-goal decision after a function expression is
  now made from the expression context, so a function expression can be the
  left operand of division without mis-tokenizing `/` as a regexp literal.
- The sole remaining Chapter 11 failure is
  `ch11/11.13/11.13.1/11.13.1-4-28gs.js`. Its source executes
  `throw NotEarlyError` before `Math.PI = 20`, while its metadata demands an
  early error. ES5.1 permits the member assignment syntactically and requires
  a runtime `TypeError` only if execution reaches the assignment, so making
  this file pass would require a deliberate language-semantic regression.
  It remains counted as a failure; it is neither skipped nor silently accepted.
- Node and `js_min.exe` regression gates pass with all 264 guest assertions,
  including networking, `node_web.js`, demo1, demo2, heap/GC/context checks,
  native interpreter checks, and the three-context demo.

### 2026-09-13 — interrupted whole-suite run and eval stress diagnosis

- A complete authored-source run was stopped externally after approximately
  85 minutes and the machine was subsequently rebooted. It produced no final
  summary, so it does not change the accepted whole-suite pass/fail/not-run
  baseline. Resident memory had grown gradually beyond 400 MiB. The generated
  log remained empty because `--quiet` reports only failures and the final
  summary; no outcome is inferred from that empty partial log.
- Bounded chapter runs localized the extreme delay to historical generated
  lexer tests. Chapter 7.2 passed 45/45 in 10.68 seconds (142,432 KiB peak),
  chapter 7.3 passed 59/59 in 10.86 seconds (142,228 KiB peak), and chapter
  7.6 passed 271/271 in 45.90 seconds (193,544 KiB peak). Chapter 7.8.3 passed
  80/80 in 11.21 seconds and 7.8.4 passed 78/78 in 11.39 seconds.
- `ch07/7.4/S7.4_A5.js` and `S7.4_A6.js` each perform 65,536 direct evals.
  The former initially took 77.45 seconds under native `js_min.exe`, versus
  7.63 seconds for the same guest VM hosted by Node. Successfully parsed empty
  eval programs now share one immutable retained program, avoiding tens of
  thousands of redundant program graphs. A kernel-compiled eval intrinsic
  recognizes sources consisting entirely of ES5 whitespace and comments and
  returns `undefined` without a native-to-host transition; all other string
  sources retain the real parser/compiler path. A5 now passes in 36.94 seconds;
  A6 passes in 10.48 seconds.
- Chapter 7.8.5 contains several further 65,536-iteration tests whose eval
  sources are non-empty regexp programs. They must be handled by wiring the
  existing guest-owned tokenizer/parser/compiler and program-adoption ABI into
  eval. No benchmark-specific regexp evaluator or cached parse is acceptable.
- Node and `js_min.exe` regression gates remain green with all 264 guest
  assertions and the existing networking/demo/integration checks.

### 2026-09-13 — long-run memory diagnosis and bounded regexp completion

- The reported 85-minute run exceeding 400 MiB was treated as a lifecycle
  regression. No second opaque whole-suite run was started. Reproducible,
  bounded selections show that the runtime atom table made every identifier,
  literal, and property spelling a permanent GC root, while the growable heap
  doubled its logical limit at collection pressure before attempting to
  reclaim dead records.
- Interning is now weak: live heap references preserve canonical atom
  addresses, while mark/sweep rebuilds the host lookup tables from marked
  entries and releases dead spellings. Native allocation requests collection
  at its pressure boundary and grows the logical heap only if reclamation
  cannot satisfy a later allocation. The stable maximum address reservation
  and growable-heap behavior are unchanged.
- High-churn address dictionaries are replaced by survivor-only maps during
  collection, released program-metadata slots are reused, and the transitional
  compiled-regexp accelerator is bounded to 256 entries. Host-VM collection
  is not coupled to guest collection: doing so caused long pauses in
  interactive workloads with a large persistent guest graph.
- Native `ch07/7.4` remains 14 passed / 0 failed / 0 not run in 39.11 seconds,
  with a 268,220 KiB peak. Its guest heap reported a 64 MiB logical limit, no
  growth, and four collections. The exact generated regexp test
  `ch07/7.8/7.8.5/S7.8.5_A1.1_T2.js` now has a completed bounded result:
  1 passed / 0 failed / 0 not run in approximately 165 seconds. Its sampled
  RSS still rose from 137,996 KiB at 15 seconds to 335,788 KiB at 165 seconds.
  Therefore weak atoms and bounded metadata remove genuine leaks but do not
  resolve the dominant cost: non-empty direct eval still constructs its
  tokenizer, AST, compiler, and program adapter in the host VM. Wiring the
  existing guest-owned frontend into general eval remains the next large
  memory and performance step; no regexp-specific evaluator or parse cache is
  used.
- Complete Node and `js_min.exe` regression gates pass after these changes
  with all 264 guest assertions, networking, `node_web.js`, demo1, demo2,
  heap/GC/context/native-interpreter checks, and the three-context demo green.

### 2026-09-13 — self-hosted eval checkpoint and GC performance correction

- The guest-owned frontend can now compile direct eval through the shared
  tokenizer, parser, compiler, verifier, and authoritative program-builder
  ABI. Sloppy eval uses dynamic caller-environment lookup; strict eval creates
  its own lexical environment and dynamically resolves outer bindings.
  Program strict/eval flags and sloppy eval declarations survive adoption.
- This path is selected explicitly with `--self-hosted-eval` while it is being
  optimized. Native `ch10/10.1` passes 43/43 in that mode in 14.10 seconds,
  peak RSS 135,220 KiB. The generated 65,536-regexp test remained incomplete
  at the 180-second cap, but peak RSS fell to 255,192 KiB from the prior
  host-frontend sample above 335 MiB. It is not yet the default because that
  would regress Test262 throughput.
- Profiling identified general string intrinsic gaps rather than a regexp-test
  special case. Native `String.charAt` now returns arbitrary UTF-16 code units,
  allocating a one-code-unit guest string above the prebuilt Latin-1 table,
  and single-argument `String.fromCharCode` reuses native ES number conversion
  for string arguments. The latter removes a host transition from generated
  lexical workloads.
- The initial collect-before-grow policy caused demo8 to exhaust its
  contiguous 64 MiB tail and cycle thousands of fragmented regions. It
  repeatedly collected a graph with only about 3.7 MiB live, dropping from
  roughly 4 FPS to 0.4--0.7 FPS. Logical growth is now permitted only after a
  collection proves high live occupancy, an unusable native region, or an
  exhausted contiguous tail. No demo code or workload-specific VM path was
  added.
- After the correction, a native guest demo8 run at 320x240 and a 20 FPS cap
  reported consecutive five-second samples of 15.2, 15.4, 16.6, 17.8, and
  15.4 FPS with no cliff. A second run reported 14.8, 12.3, and 18.2 FPS.
  Complete Node and `js_min.exe` regression gates pass with all 264 guest
  assertions and the existing integration checks.

### 2026-10-02 — GC stability regression check

- Revision `966169c`, native js_min host, authored `ch10/10.1` selection,
  20,000-instruction allowance: 43 files/variants executed, 43 passed,
  0 failed, 0 not run, and 0 timed out. This is a focused regression check
  after allocator ownership and collector preparation changes, not a new
  full-suite conformance result. Elapsed time and peak RSS were not captured.
  The existing corpus was not modified. Raw output remains an ignored
  artifact in `artifacts/gc-test262-contexts.log`.

### 2026-10-22, approximately 14:40 UTC — compiler/performance differential check

- Focused selection only: `ch09/9.5 ch11/11.6 ch11/11.7`, authored variants,
  native interpreter under js_min. Executed 165 of 165 files/variants:
  153 passed, 12 failed, 0 not run, 0 timed out.
- An isolated checkout of baseline `9ff16dd` ran the identical selection:
  153 passed, 12 failed, 0 not run/timeouts. The failing test IDs are identical.
  The working changes use compact literal ASTs at script/eval/Function entry
  points and retain balanced dispatch. Failures include existing boolean/null
  arithmetic and boxed-string conversion gaps. This comparison establishes no
  new failures in this selection, not complete ES5.1 conformance.
- Full dual-host project regression suite also passed: 12 guest programs,
  269 guest assertions per host, plus the existing GC, embedding, compiler,
  networking CLI and context checks. No corpus files were modified.
- Elapsed time and peak RSS were not captured for this focused check. Raw
  diagnostics remain ignored artifacts `zlib-compact-test262-details.log` and
  `zlib-baseline-test262-details.log` under `artifacts/`. The temporary baseline
  checkout was removed; logs were retained.
- No whole-suite rerun was performed here. The latest whole-suite totals above
  remain unchanged; these 165 tests are not substituted for those totals.
- Follow-up after bounded non-leaf inlining and typed-read/ToInt32 combination:
  the identical selection again executed all 165 variants, 153 passed,
  12 failed, 0 not run/timeouts; failing IDs still exactly match `9ff16dd`.
  Raw log: `artifacts/zlib-read-conversion-test262.log`. Elapsed/RSS were not
  captured. This remains a focused regression check, not a whole-suite run.

### 2026-10-23, approximately 15:55 BST — register initialization checkpoint

- Revision `45fd599`, focused selection `ch09/9.5 ch11/11.6 ch11/11.7`,
  authored variants under `js_min.exe guest_runner.js --vm-native`.
- Executed 165 of 165 variants: 153 passed, 12 failed, 0 not run,
  0 timed out. Failure IDs exactly match the preceding focused log
  `artifacts/zlib-final-test262.log`; no newly failing test in this selection.
- Raw log: ignored `artifacts/zlib-frame-init-js-min-test262.log`.
  Elapsed time and peak RSS were not captured. This was a correctness check,
  not a timed suite comparison; demo1 was also running for a stability check.
- Both-host project regressions passed. No corpus files were changed.
  No whole-suite run was performed; whole-suite totals above remain unchanged.
- Running this wrapper selection through standalone js_runner failed before
  test execution with unsupported opcode 35 / a non-callable value. The
  previous predecoded image reproduces the same failure. This standalone
  wrapper limitation remains outstanding; it is not counted as 165 passes.

### 2026-10-23, approximately 21:20 BST — self-hosted rebuild repair

- Revision `1d6bcd2`, focused selection `ch09/9.5 ch11/11.6 ch11/11.7`,
  authored variants under `js_min.exe guest_runner.js --vm-native`.
- Executed 165 of 165 variants: 153 passed, 12 failed, 0 not run,
  0 timed out. Totals match the previously recorded focused baseline. The
  existing boolean/null arithmetic and boxed-string failures remain. Exact
  failure-ID comparison was not repeated because the earlier raw log was no
  longer present; this entry does not claim such a comparison.
- Raw log: ignored `artifacts/self-build-bounded-test262.log`. Elapsed time
  and peak RSS were not captured for this correctness run.
- Native numeric-string array reads, primitive own-key enumeration and numeric
  string header initialization were repaired. An existing higher-level
  object/array traversal case now guards the compiler failure. Both-host
  project regressions pass (12 programs / 270 guest assertions per host), and
  a genuine self-hosted snapshot rebuild produces a byte-identical image.
- The standalone js_runner Test262 wrapper still exits before executing the
  selection with a non-callable value / unsupported opcode 35. Raw log:
  `artifacts/self-build-bounded-raw-test262.log`. That is an outstanding wrapper
  limitation, not a passing Test262 result. No whole-suite run was performed;
  whole-suite totals above remain unchanged. No external corpus files changed.

### 2026-10-23, approximately 23:15 BST — compact string storage

- Revision `9c591d8`, focused selection `ch09/9.5 ch11/11.6 ch11/11.7`,
  authored variants under `js_min.exe guest_runner.js --vm-native`.
- Executed 165 of 165 variants: 153 passed, 12 failed, 0 not run and
  0 timed out. The failing test IDs exactly match the pre-change log
  `artifacts/self-build-bounded-test262.log`; no new failure in this selection.
- Raw log: ignored `artifacts/latin1-test262.log`. Elapsed time and peak RSS
  were not captured for this correctness check. No whole-suite run was
  performed; the whole-suite totals above remain unchanged.
- Flat Latin-1 strings use one byte per code unit; wider strings retain exact
  UTF-16 storage. Source text and inspection metadata are retained. Both-host
  project regressions pass (12 programs / 270 assertions per host), including
  native execution, heap/GC and the string round-trip samples. A genuine
  self-hosted rebuild is byte-identical. No corpus files were changed.

### 2026-10-24, approximately midday BST — compact snapshot metadata

- Revision `e217d5b`; js_min-hosted native execution using the explicit
  `--with-snapshot artifacts/fruits-profitable1.snap` option. Focused authored
  variants: `ch09/9.5 ch11/11.6 ch11/11.7`.
- Executed 165 of 165 variants: 153 passed, 12 failed, 0 not run and
  0 timed out. The 12 failing IDs exactly match the earlier compact-string
  baseline, compared with cmp. Raw log: ignored
  `artifacts/fruits-profitable-test262-final.log`.
- This is a focused regression check, not a new whole-suite run. Whole-suite
  totals above remain unchanged. The final serial run took 41.51 seconds,
  with peak RSS 189,668 KiB (about 185 MiB). An earlier run with the same
  counts overlapped a demo stability check.
- Both-host project regressions pass (12 programs / 270 language assertions
  per host, plus embedding/GC/native-engine checks). Private immutable
  argument/register metadata is shared; explicit map edits use copy-on-write.
  Native integer joining no longer needs host semantics for metadata keys.
- The final dense snapshot occupies 8,326,112 bytes, and its genuine
  self-hosted rebuild is byte-identical. Large strings retain exact source
  text through backing views; tiny records remain inline when views would
  not save storage. No C, demo or external corpus files were modified.

### 2026-10-24, afternoon BST — scratch-layout corruption correction

- Working revision: scratch-layout fix accompanying `GC_STRESS.md`. Complete
  authored suite, native js_min execution with a fresh snapshot, using
  `--quiet --instruction-limit 20000` (verbose inventory retained separately).
- Executed **3,292 of 3,292 variants: 3,139 passed, 153 failed, 0 not run**.
  Six instruction-budget timeouts are included in the failures. This is a
  bounded diagnostic group, not an unbounded conformance result; do not merge
  its counts with other instruction limits or synthetic strict variants.
- Elapsed 353.26 seconds; peak RSS 249,208 KiB. Raw log:
  `artifacts/build-scratch-test262-full.log` (ignored).
- The pre-fix run crashed after recording 2,411 passes and 59 failures, so its
  incomplete failure count is not comparable to a whole-suite total. Comparing
  identifiers confirms **zero regressions among those 2,411 passing variants**.
  Comparison: ignored `artifacts/build-scratch-test262-comparison.json`.
- Both-host project tests pass (12 guest programs / 270 guest assertions per
  host, plus embedding/native checks). All eight previously working Octane
  suites pass quick correctness checks. The new bounded GC stress test passes
  under both embedding hosts and standalone automatic collection. No external
  corpus or demo sources were changed.

### 2026-10-24, afternoon BST — snapshot construction optimization

- Fresh native snapshot with canonical field-schema reuse and bounded backing
  search setup. Selection: `ch09/9.5 ch11/11.6 ch11/11.7`, authored variants,
  explicit `--instruction-limit 20000` diagnostic cap.
- **165 executed: 164 passed, 1 failed, 0 not run, 0 timed out**.
  Elapsed 51.38 seconds, peak RSS 191,708 KiB (overlapped project regressions;
  not a serial performance measurement).
- Failing ID exactly matches the same selection in the complete scratch-fixed
  baseline: `ch11/11.6/11.6.1/S11.6.1_A3.2_T2.3.js` (boxed-string addition).
  No focused regression. Raw log: ignored
  `artifacts/prepared-search-test262.log`. Whole-suite totals above unchanged.
- Both-host project suites, all eight previously working Octane quick suites
  and standalone bounded GC stress pass. Genuine self-build is byte-identical;
  no corpus or demo source was modified. See `BUILD_PERFORMANCE.md`.

### 2026-10-24, late afternoon BST — register packing and frontend reuse

- Complete authored suite, native js_min execution with the fresh
  `packed-registers.snap`, `--quiet --instruction-limit 20000`.
- **3,292 executed: 3,139 passed, 153 failed, 0 not run, 6 timed out**
  (timeouts included in failures). Elapsed 344.49 seconds; peak RSS
  270,516 KiB. Counts match the earlier scratch-fixed bounded full baseline.
  Raw log: ignored `artifacts/packed-registers-test262-full.log`.
- This validates the register-packing/frontend/prototype-lookup candidate,
  not the later canonical-hash/content-cache changes. Those later changes
  pass both-host project suites, eight previously working Octane quick suites
  and standalone bounded GC stress; their full-suite comparison remains due.
- Test/benchmark execution is now strictly serial to limit host memory.
  An overlapping profiling build was interrupted; no partial timing from it
  is treated as a benchmark result. No external corpus files were changed.

### 2026-10-24, about 22:10 BST — global lookup / ordered-storage foundation

- Complete authored suite, native js_min execution from the current source,
  `--quiet --instruction-limit 20000`, run serially.
- **3,292 executed: 3,139 passed, 153 failed, 0 not run, 6 timed out**
  (timeouts included in failures). The exact failing IDs and strict/sloppy
  variants match `packed-registers-test262-full.log`: no additions or removals.
- Elapsed **312.21 seconds**, versus 344.49 seconds in that baseline. Peak RSS
  **319,440 KiB**, versus 270,516 KiB: time improved, memory did not. Raw log:
  ignored `artifacts/ordered-storage-test262-full.log`. The explicit diagnostic
  instruction cap and remaining failures mean this is not a conformance claim.
- Direct standalone execution of the Test262 wrapper still fails before tests
  (`value is not callable`, opcode 35, PC 285). The preceding `lean-compiler`
  snapshot reproduces the same failure. This inventory uses the established
  js_min entry point, not an assertion that standalone Test262 works.
- Both-host project suites, all eight previously passing Octane quick suites,
  standalone bounded GC stress and byte-identical genuine self-build pass.
  Packed entry storage is a collector-tested component, not yet ordinary
  objects' default representation. No demo or external corpus was modified.

### 2026-10-24, about 23:10 BST — guarded owner/entry API stage

- Native js_min, authored selection `ch09/9.5 ch11/11.6 ch11/11.7`,
  `--quiet --instruction-limit 20000`, serial execution.
- **165 executed: 164 passed, 1 failed, 0 not run, 0 timed out**.
  Elapsed 46.01 seconds; peak RSS 196,832 KiB. The sole failing ID is the
  existing boxed-string addition case
  `ch11/11.6/11.6.1/S11.6.1_A3.2_T2.3.js` (non-strict).
- No focused regression. This is not a new whole-suite run; the most recent
  whole-suite inventory above remains 3,139 pass / 153 fail / zero not run.
  Raw log: ignored `artifacts/owner-entry-test262-focused.log`.
- Both-host project suites, eight previously working Octane quick suites,
  standalone language integration, bounded GC and short unchanged demos 1–8
  pass. Genuine self-build is byte-identical. Ordinary objects still use the
  legacy backing while owner/entry consumers are migrated; packed default
  storage is not claimed to be enabled at this checkpoint.

### 2026-10-25, morning GMT — packed-storage cutover validation

- Fresh exported pre-cutover reference: `bfec626`, native js_min,
  complete authored inventory, `--quiet --instruction-limit 20000`.
  **3,292 executed: 3,139 passed, 153 failed, 0 not run, 6 timed out**
  (timeouts are included in failures). Elapsed 317.86 seconds; peak RSS
  288,436 KiB. Raw log: ignored `artifacts/packed-baseline-test262-full.log`.
- The packed cutover exposed a context-snapshot lifetime defect: eager backing
  retirement could reuse a record still owned by a saved context. Snapshot
  pins now preserve those boundaries, while saved immutable targets remain GC
  roots even after the running context deletes their references. An initial
  aborted run is not counted as a complete-suite result.
- Intermediate diagnostic with backing lifetime corrected but restore-cache
  invalidation still missing: **3,292 executed: 3,099 passed, 193 failed,
  0 not run, 6 timed out**. Elapsed 565.52 seconds; peak RSS 271,856 KiB.
  This is not an accepted regression baseline. The exact failing set was the
  original 153 plus 40 cases; no original failure disappeared to mask them.
  Raw log: ignored `artifacts/packed-pins-test262-full.log`.
- Restoring old epochs cannot validate weak views from the abandoned execution
  timeline. Restore now clears native lookup caches, threaded property/array
  views and handle entry maps, including handles adopted after capture.
  The exact 40 added failures now all pass: **40 executed, 40 passed, 0 failed,
  0 not run, 0 timed out**. The both-snapshot dictionary/collection/restore
  lifecycle is also covered by the existing embedding-context test, rather
  than a new set of language micro-tests. The Node project suite passes.
  Raw log: ignored `artifacts/packed-restore-test262-40.log`.
- Corrected complete native inventory (`0deb997`): **3,292 executed:
  3,139 passed, 153 failed, 0 not run, 6 timed out**. The exact failing
  IDs/variants match the pre-cutover set. Elapsed 587.10 seconds; peak RSS
  285,212 KiB. Raw log: ignored `artifacts/packed-restore-test262-full.log`.
  Correctness is back to baseline, but this timing does not establish
  performance parity with the earlier 317.86-second run.
- A serial, same-machine repeat of the exported pre-cutover inventory confirms
  the same 3,139 pass / 153 fail / zero not-run / six-timeout set in **308.96
  seconds** (307.74 user, 0.85 system), peak RSS 288,336 KiB. The whole-suite
  slowdown is therefore real, not dismissed as timing noise. Raw log: ignored
  `artifacts/packed-baseline-test262-repeat.log`. A focused phase comparison of
  152 cases (`ch11/11.6 ch11/11.7`) has identical 151-pass/one-failure results:
  first-100 context creation/restore 375 versus 308 ms, compilation/registration
  5,874 versus 6,104 ms, execution 1,226 versus 828 ms (packed versus baseline).
  Native interpreter time for the complete selection is 94 versus 85 ms, with
  identical bytecode/exit counts. These instrumented figures do not explain
  the entire difference in the whole-suite wall times. No corpus was modified.
- An explicitly named resolved-entry descriptor/value-cell accessor now skips
  repeated slot bounds/key validation only after semantic lookup or guarded
  cache validation has established a live entry. The checked low-level API is
  unchanged; neither view may survive re-entry or structural mutation. The
  Node project suite passes, and the same 152-case selection remains 151 pass /
  one existing failure. First-100 compilation/registration is 5,309 ms and
  execution 1,110 ms. A complete instrumented run is in progress to identify
  the remaining whole-suite cost; performance parity is not claimed.

### 2026-10-26, morning GMT — span decoding and bounded property scans

- Complete native js_min run with string-span decoding and length/hash
  rejection before text comparison: **3,292 executed: 3,139 passed,
  153 failed, 0 not run, 6 timed out**. Exact failing IDs/variants unchanged.
  Elapsed 417.41 seconds (409.84 user, 2.49 system); peak RSS 299,376 KiB.
  Raw log: ignored `artifacts/packed-span-test262-full.log`.
- Follow-up with the packed linear-scan span validated once, using its named
  within-length key accessor: **3,292 executed: 3,139 passed, 153 failed,
  0 not run, 6 timed out**. Elapsed 412.72 seconds (410.74 user, 1.02 system);
  peak RSS 304,176 KiB. Raw log: ignored
  `artifacts/packed-scan-test262-full.log`. The exact failure-set comparison
  is retained separately from total-count checks.
- Both totals match the pre-cutover set. The earlier 40 added failures and
  harness-restore crash are fixed. This is not full ES5.1 conformance: the
  original 153 failures, including six diagnostic-cap timeouts, remain.
- The former 587.10-second cutover run is substantially improved, but whole
  inventory performance is still below the 308.96-second baseline repeat.
  No performance-parity claim is made. Both-host project/CLI/context checks
  and bounded GC checks pass at the span-reader checkpoint. Fresh snapshot
  generation and genuine self-hosted generation produce bit-identical dense
  images. Unchanged demos 1–8 subsequently passed actual standalone X11
  rendering/input/exit checks, including garage and free-driving autopilot.
  These are short smoke checks, not long soaks. The eight previously working
  Octane quick correctness selections also pass; no stock-score claim is made.

### 2026-10-26, final packed-object integration checks

- The complete inventory result above remains **3,139 pass / 153 fail /
  0 not run**, with six bounded timeouts included in failures. The subsequent
  platform timer fix did not change the language interpreter or compiler.
- Real Node-hosted X11 execution exposed a host Timeout object escaping into
  a guest return value. The environment now keeps timer handles private and
  returns numeric guest IDs, with callback roots released on every lifecycle
  path. Actual demo1 passes on Node and js_min; Node threaded demos 4–7 pass.
  The Node project suite passes all 12 guest programs and 270 assertions,
  embedding/compiler checks and the 100-call three-context example.
- Final snapshot generation: 77.12 seconds under js_min, 79.26 seconds for a
  genuine self-hosted rebuild; both dense 8,201,744-byte images are identical.
  This is not faster than the pre-cutover build reference. Raw logs are
  `artifacts/packed-final-build.log` and `artifacts/packed-final-self.log`.
- Both `net.js` and `node_web.js` pass loopback HTTP checks from that final
  image: text and binary byte comparisons, generated directory listings and
  default `index.html`. Temporary fixtures remain ignored under artifacts;
  neither demo source nor the external test corpus was changed.
- The final image also passes all eight previously working Octane quick
  correctness selections, including zlib. Independent tracing reports
  33,192 reachable records and zero missing GC marks. Logs use the ignored
  `artifacts/packed-final-` prefix. RegExp remains outside this checkpoint.
- All eight actual X11 demo checks were repeated with that final image:
  320x240, 20 FPS cap, input and clean exit. Demo8 additionally enters garage
  and free-driving autopilot before exit. These remain bounded smoke checks,
  not a sustained-throughput measurement.

### 2026-10-26, morning GMT — Node cross-build regression inventory

- Revision `5a2fd3c` runtime, same complete authored-program inventory and
  20,000-instruction diagnostic allowance: **3,292 executed, 3,139 passed,
  153 failed, 0 not run; 6 timeouts included in failures**. Totals match the
  preceding packed-object checkpoint. Elapsed 429.33 seconds (423.67 user,
  2.22 system), peak RSS 303,780 KiB. Raw log:
  `artifacts/cross-test262-full.log`. Earlier temporary failure-ID logs had
  been cleared, so this entry claims matching totals, not a fresh exact-ID
  comparison against those deleted logs. The known failures remain real
  conformance work, not skips.
- Command: `js_min.exe guest_runner.js --vm-native test262_runner.js --quiet
  --instruction-limit 20000`, with the documented library path exported.
  The external corpus was not modified. No interpreter opcode or language
  semantic implementation was changed for Node snapshot construction.
- Both-host project suites, actual standalone demos 1–8, both HTTP servers,
  all eight previously supported Octane quick selections and bounded GC
  checks passed at the cross-build checkpoint. Complete suite time is close
  to but above the preceding 412.72-second run; no throughput speedup is
  claimed. Node construction is faster; guest interpreter optimization is
  a separate task.
- The subsequent Node-only deferred-token isolation fix passes the complete
  three-host snapshot regression again. All eight actual demos, both HTTP
  servers, the supported Octane quick selections, native compiler dependency
  graph and standalone GC/audit checks pass with its final image. The native
  interpreter code section and kernel fingerprint exactly match a freshly
  built pre-change `5883e86` image. Zlib quick correctness took 47.34 seconds
  versus 47.35 seconds for that fresh reference; no language changes were
  introduced by the guard fix.

### 2026-11-04 20:15--20:23 UTC: full cleanup validation

- Implementation `430cad1`, standalone js_runner image, complete unchanged
  default imported selection: 3292 files / 3292 variants / 3292 executed.
- **Passed 3292; failed 0; timed out 0; not run 0.** No exclusions added and no
  external test changes. Harness elapsed 501932.639 ms; summed test time
  480969.830 ms; process wall 502.65 seconds; peak RSS 517576 KiB.
- The four exhaustive Unicode/regexp-literal tests remain executed and pass.
  A full pre-cleanup control run is scheduled. Timing comparison is pending;
  do not label a difference from an older run as an implementation effect.
- Raw output stays in ignored `artifacts/cleanup-full.j9oRH8/test262.log` and
  `.time`; the overall [cleanup audit](CLEANUP_VALIDATION_2026-11-04.md) is still
  in progress.

### 2026-11-04 20:45--20:53 UTC: archived pre-cleanup control

- `fa54ddb`, fresh standalone image from its own archived sources, unchanged
  full selection: **3292 executed / 3292 passed / 0 failed / 0 timed out /
  0 not run**. Every current correctness pass is preserved.
- Harness elapsed 451377.470 ms; summed test time 435002.697 ms; process wall
  452.04 seconds; peak RSS 527488 KiB. Current's earlier 501932.639 ms is
  approximately 11.2% slower. The exhaustive-case samples also favor baseline;
  this is not dismissed because native interpreter code matches byte for byte.
- A complete current repeat is queued after the other serial validation jobs.
  Timing attribution remains pending. Logs: ignored
  `artifacts/cleanup-full.j9oRH8/test262-baseline.log` and `.time`.

### 2026-11-04 21:58--22:06 UTC: completed cleanup timing follow-up

- Full current repeat, same frozen `430cad1` implementation and selection:
  **3292 executed / 3292 passed / 0 failed / 0 timed out / 0 not run**.
  Harness elapsed 436840.919 ms, test sum 418677.428 ms, process wall
  437.49 seconds, peak RSS 511672 KiB. The first 11.2% slowdown does not
  reproduce: this run is 3.2% faster than the 451377.470-ms baseline.
  Neither observation alone establishes a stable code-speed difference.
- Direct Node completes 3292 variants: **3253 passed / 39 failed / 0 timed
  out / 0 not run**, with exactly the same 39 failure IDs as its existing
  reference inventory. Harness elapsed 30477.862 ms, test sum 29744.572 ms,
  process wall 30.61 seconds, peak RSS 760960 KiB.
- The [full cleanup audit](CLEANUP_VALIDATION_2026-11-04.md) is complete.
  This extra full current repeat was broader than a focused timing follow-up
  needed to be; future small refactors should not trigger repeated full sweeps.

### 2026-11-14 afternoon: full-bootstrap compatibility regression check

- Revision `8767315`, fresh packaged default standalone executable, full
  unchanged selection: **3292 executed / 3292 passed / 0 failed / 0 timed
  out / 0 not run** (3292 files and variants).
- Invocation: `artifacts/bootstrap-regression.exe test262_runner.js
  --summary-only`. Harness elapsed **340626.683 ms**; test sum
  **323453.905 ms**. Peak RSS was not collected for this run; an in-run process
  sample showed 512532 KiB RSS. Do not treat that sample as a peak measurement.
- Previous same-day shell bring-up checkpoint: 340013.538 ms harness elapsed,
  also 3292/3292 passing. The 0.18% timing difference does not establish a
  performance regression. No corpus or harness changes, skipped tests or
  host-backed language implementations were added.
- Raw log: ignored `artifacts/bootstrap-test262.log`. Node and js_min core
  suites also pass; the unchanged mishmashvm full bootstrap produces the same
  eight object files as jsshell. See `guest_vm/MISHMASHVM_BOOTSTRAP.md`.

### 2026-11-14 afternoon: shell eval and clamped-array regression check

- Contract 107 interpreter checkpoint `cedc3de`: **3292 executed / 3292 passed /
  0 failed / 0 timed out / 0 not run**, full unchanged selection, 3292 variants.
- `artifacts/eval-default.exe test262_runner.js --summary-only`: harness
  **368949.880 ms**, test sum **349000.818 ms**. Peak RSS was not collected;
  an in-run RSS sample was 512756 KiB, not a measured peak.
- This observation is about 8.3% slower than the preceding 340626.683-ms run.
  No freshly paired control was captured, so attribution remains open. Do not
  claim performance neutrality. No tests, limits or skip policy were changed.
- The subsequent diagnostic-only CLI follow-up was checked with focused
  negative CLI cases, all bounded demo/server/supplementary checks, and final
  Node/js_min/self-host snapshot identity, without repeating the full corpus.
- Core suites pass 12 programs / 310 assertions; the unchanged mishmashvm
  SDL demo runs. See [shell implementation and validation](guest_vm/docs/shell.md).
  Raw full-suite log: ignored `artifacts/eval-test262.log`.

## Rules for subsequent entries

- Record local date/time, revision, exact selection, variant totals, failure
  count, timeout count, elapsed time, and peak RSS for every complete run.
- Keep raw logs as ignored temporary artifacts, not committed corpus output.
- Record focused and interrupted runs explicitly as such.
- Never convert an unsupported feature into an unexplained skip.
- Never implement an ES5.1 operation by forwarding it to SpiderMonkey or
  Node. Guest-visible semantics belong to the guest heap/runtime/interpreter.
- Do not make no-host-calls mode the default until existing platform services
  have migrated and the pre-existing regression suite passes in that mode.
