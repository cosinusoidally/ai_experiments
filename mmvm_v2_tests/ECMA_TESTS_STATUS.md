# Historical ECMA test bring-up

## 2 January 2027 — contract 201, full Linux snapshot and executable ECMA

Source `d7ccd6c`, 15-second guest watchdog. **1235 pass / 5 fail /
0 timeouts / 93 skipped / 0 unrun** on both paths. Snapshot: 331.51 s,
250984 KiB peak RSS. Executable without its input snapshot: 325.25 s,
250768 KiB. Matrix columns `snapshot201_2027_01_02` and
`exe201_2027_01_02` match exactly. Against the prior 15-second run
with the eight approved DST exclusions applied, the only changed result is
`ecma_3/Exceptions/15.11.5.js` (FAIL to PASS). All 1333 filenames checked.
The original supervisor control mistakenly retained the prior DST results;
the separate comparison uses the shared exclusion list. No test was retried.

## Contract 201 — focused constructor checks

The Linux executable passes all 17 ecma/FunctionObjects files and
ecma_3/Exceptions/15.11.5.js (18/18). The latter previously failed on
diagnostic wording. Direct shell concatenation of the caught TypeError
also succeeds. This is one focused recovery, not a new full matrix run.

## 2 January 2027 — default scope excludes eight DST cache stress tests

Both runners' default lists match the preceding matrix minus exactly the
eight DST partitions: 1240 runnable, 93 skipped. All eight remain selectable
with `--include-slow`. Removing five passes and three timeouts from the
previous guest run gives **1234 pass / 6 fail / 93 skipped** on the new
scope. This is a projection, not a rerun or a VM fix. Historical columns
retain their original results.

## 2 January 2027 — Linux executable, 15-second guest watchdog

VM source `4eac329`, matrix column `standalone_4eac329_15s_2027_01_02`.
Full ECMA: **1239 pass / 9 fail (3 timeouts) / 85 skipped / zero unrun**.
Process 464.80 s, user 435.27 s, system 23.96 s, peak RSS 265240 KiB.
All 1333 filename verdicts compared against `standalone200_2027_01_01`:
11 gains, no losses, no exclusion changes. Against the retained Node control:
1205 common passes, 9 Node-only, 34 guest-only.

All eleven gains exceeded the old deadline in this run: DST partitions 4–8
(11.118–11.258 s), generated switch regress-444979 (10.790 s), dictionary
partitions 1–5 (10.901–11.505 s). The earlier focused 10-second run passed
dictionary 1, 2 and 4, but that margin did not hold here. This is a policy
change, not evidence of eleven language fixes. DST partitions 1–3 still
time out. Six other failures remain: legacy Date parsing, three casing
tests, one Unicode identifier and constructor error wording. This receipt
covers ECMA only; use `--timeout-ms 10000` for the previous policy.

## Candidate 200 snapshot, 2 January 2027 — identical passing set

Full snapshot ECMA: **1228 pass / 20 known fail (14 watchdog timeouts) /
85 configured skips / zero unrun**, **417.49 s / 264980 KiB**; harness
417174 ms. Column `snapshot200_2027_01_02` records all 1333 filename
verdicts, identical to accepted 186 and the separately completed executable
200 run. No watchdog, corpus or exclusion change. The full snapshot queue
accepts all its selected gates; separate platform/application/debug validation
also completes on the same source.
See the [contract-200 ledger](guest_vm/docs/full-cycle-200.md).

## Candidate 200 executable, 1 January 2027 — accepted filename parity restored

Full executable ECMA: **1228 pass / 20 known fail (14 watchdog timeouts) /
85 configured skips / zero unrun**, **426.68 s / 264968 KiB**; harness elapsed
426342 ms. User/system CPU is 401.43/22.50 s. All 1333 verdicts in
`standalone200_2027_01_01` exactly match accepted 186: zero lost passes and
zero incidental gains. FunctionObjects passes in 8128 ms, dictionary
partition 6 in 9734 ms and the large JSON array in 8176 ms. The actual
packaging input snapshot is absent throughout this executable preflight.

Node parity is again 1194 common / 20 Node-only / 34 guest-only passes. This
is passing-set recovery, not complete language compliance. The separate full
suite/platform cycle subsequently completes on source through `75a43a2`;
see the [contract-200 ledger](guest_vm/docs/full-cycle-200.md).

## Candidate 199 executable, 1 January 2027 — activation layout, one timeout remains

Full executable ECMA: **1227 pass / 21 fail (15 watchdog timeouts) /
85 configured skips / zero unrun**, **436.39 s / 243104 KiB**; harness elapsed
436020 ms. All 1333 verdicts in `standalone199_2027_01_01` match 198.
FunctionObjects passes at 8812 ms; dictionary partition 6 still times out
at 10025 ms. Partition 8 passes in 8094 ms, redefinition partition 2 in
5073 ms. The higher process peak is retained, not called memory parity.
Broader acceptance is pending; the next correction reduces call-entry
marshalling without changing the watchdog or scope.

## Candidate 198 executable, 1 January 2027 — descriptor cleanup, same passing set

Full executable ECMA: **1227 pass / 21 fail (15 watchdog timeouts) /
85 configured skips / zero unrun**, **438.27 s / 219844 KiB**; harness elapsed
437911 ms. All 1333 filename verdicts in `standalone198_2027_01_01` match
197. FunctionObjects passes at 8015 ms; dictionary partition 6 still times
out at 10023 ms. Resolving physical descriptors once within mutation-free
phases is not sufficient to recover the remaining watchdog loss. No timeout
or corpus-scope changes. The next candidate prepares immutable activation
layout before entry instead of repeatedly resolving parameter destinations.

## Candidate 197 executable, 1 January 2027 — one recovered pass, one timeout remains

Full executable ECMA: **1227 pass / 21 fail (15 watchdog timeouts) /
85 configured skips / zero unrun**, **431.54 s / 221092 KiB**; harness elapsed
429993 ms. Column `standalone197_2027_01_01` retains all 1333 filename results.
Native return ownership recovers FunctionObjects/15.3.1.1-3 (7889 ms), with
no other changed filename verdicts versus 196. Dictionary redefinition
partition 6 still times out (10026 ms); accepted-186 parity is not restored.
Partition 8 passes in 8355 ms and the large JSON array passes in 7905 ms.
No watchdog or scope change. Further native-heavy performance work precedes
the remaining broad acceptance gates.

## Candidate 196 executable, 1 January 2027 — two watchdog losses, not accepted

Full executable ECMA: **1226 pass / 22 fail (16 watchdog timeouts) /
85 configured skips / zero unrun**, harness elapsed **445983 ms**. Column
`standalone196_2027_01_01` retains all 1333 filename results. Compared with
accepted 186 there are zero gains and two lost passes:
`ecma/FunctionObjects/15.3.1.1-3.js` (10023 ms) and
`ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js` (10025 ms).
Partition 8 passes in 7986 ms. No peak RSS was measured for this direct run.

The heap-owned continuation cleanup and scalar budget handoff pass focused
core/GC/self-build checks, but have not restored the full passing set. This
preflight stops further broad acceptance runs until the timeout regressions
are addressed. Corpus scope and watchdog limits are unchanged.

## Candidate 194 executable, 1 January 2027 — one watchdog loss, not accepted

Full executable ECMA: **1227 pass / 21 fail (15 watchdog timeouts) /
85 configured skips / zero unrun**, **425.93 s / 220740 KiB**. Column
`standalone194_2027_01_01` retains every filename. There are zero gains and
one lost accepted-186 pass: dictionary redefinition partition 6, 10022 ms.
It passes in the same candidate's snapshot-loaded full run at 9719 ms;
partition 8 and the earlier redefinition-partition-2 regression pass on both.
The watchdog and configured scope remain unchanged.

Both complete Test262 runs pass 3292/3292. The snapshot phase completes
all gates, including all fifteen stock Octane groups and a byte-identical
genuine self-build. The remaining duplicate executable benchmark queue is
stopped after this known ECMA regression (during RegExp); those unfinished
groups are not claimed as executable passes. The next work targets redundant
native frame-mirror work at budget boundaries, not the watchdog or corpus.

## Paged-metadata candidate 194, 1 January 2027 — complete snapshot pass set

Snapshot-loaded full ECMA: **1228 pass / 20 fail (14 watchdog timeouts) /
85 configured skips / zero unrun**, **421.23 s / 220876 KiB**. Column
`snapshot194_2027_01_01` records all 1333 filename results. There are **zero
gains and zero lost passes against accepted 186**. Dictionary partitions
6/8 pass in 9719/8109 ms; redefinition partition 2 passes in 5189 ms.
Node parity remains **1194 common / 20 Node-only / 34 guest-only passes**.

Snapshot core, all eleven bounded demo/server outcomes and Test262 3292/3292
also pass. The full snapshot Octane/self-build and executable/platform gates
are still running or pending; this is not their completed acceptance.

## Cleanup candidate 193, 1 January 2027 — complete executable passing set restored

Full executable run: **1228 pass / 20 fail (14 watchdog timeouts) / 85
configured skips / zero unrun**, **425.36 s / 220060 KiB**. Column
`standalone193_2027_01_01` records every filename. There are **zero gains
and zero lost passes against accepted 186**: the 192 descriptor regression
is fixed, and all four earlier 191 losses remain recovered. Redefinition
partition 2 passes in 5333 ms; dictionary partitions 6/8 pass in
9752/7721 ms. The earlier five-file partition-6 timeout remains recorded
as a separate focused run, not silently replaced.

The full executable supervisor reports `accepted=true`: core/GC/JSON,
all eleven bounded demo/server outcomes, Test262 3292/3292, all fifteen
stock Octane groups and a genuine byte-identical self-build complete.
Self-build is **90.02 s / 209304 KiB**. This is functional gate acceptance,
not completed cross-platform/resource acceptance: Mandreel scores normally
but its full process takes 572 seconds, revealing a remaining loading cliff.
See [the full measurements](guest_vm/docs/ecma-general-recovery.md).

## Follow-on candidate 192, 1 January 2027 — regression still outstanding

Complete executable ECMA run, 10:27--10:34 UTC: **1227 pass / 21 fail
(15 watchdog timeouts) / 85 configured skips / zero unrun**,
**434.64 s / 220760 KiB**. Column `standalone192_2027_01_01` preserves all
1333 filename results. The four contract-191 losses below recover, but
`ecma_5/Object/15.2.3.6-redefinition-2-of-4.js` newly times out against
the accepted 186 baseline. Thus there are zero new gains and one lost pass
against that baseline, not acceptance. Its earlier 186 observations were
5309 ms (executable) and 5025 ms (snapshot); this is not dismissed as noise.
Dictionary partition 6 passes at 9948 ms, close to the unchanged watchdog.
Test262 is 3292/3292; the remaining full queue and investigation continue.

## Follow-on candidate 191, 1 January 2027 — not accepted

Complete executable run: **1224 pass / 24 fail (18 watchdog timeouts) /
85 configured skips / zero unrun**, **497.78 s / 265020 KiB**. Matrix column
`standalone191_2027_01_01` preserves every filename result. Compared with the
accepted contract-186 result below, there are **zero gains and four lost
passes**, all watchdog timeouts:

- `ecma/FunctionObjects/15.3.1.1-3.js`.
- `ecma_5/JSON/parse-mega-huge-array.js`.
- `ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js`.
- `ecma_5/Object/15.2.3.6-dictionary-redefinition-8-of-8.js`.

The full supervisor correctly reports **accepted=false**. Test262 3292/3292
and all fifteen stock Octane groups pass, but this does not excuse the ECMA
or resource regressions. The last accepted passing set remains **1228/20/85**,
with 20 Node-only files; the failed candidate has 24 Node-only files. No
watchdog, scope or exclusion changes. A forward metadata-ownership fix is in
progress; focused retests are not substituted for full acceptance. See
[the batch report](guest_vm/docs/ecma-general-recovery.md) and
[argument ownership](guest_vm/docs/argument-register-ownership.md).

## General VM batch, 31 December 2026, contract 186

Complete Linux executable ECMA result: **1228 pass / 20 fail (14 watchdog
timeouts) / 85 configured skips / zero unrun**, **429.45 s / 260028 KiB**.
Exact comparison with the completed contract-184 confirmation finds **two
gains and zero lost passes**:

- `ecma_5/Date/timeclip.js`: binary64 addition double-rounding corrected at
  native kernel entries; no Date-specific output exception.
- `ecma_3/extensions/regress-430740.js`: URI functions convert guest values
  through Runtime.toString rather than stringifying an embedding facade.

Matrix column: `standalone186_2026_12_31`. Direct Node's recorded control is
unchanged: 1214 pass / 34 fail / 85 skip. Current exact overlap is
**1194 common / 20 Node-only / 34 guest-only passes**. The 20 outstanding
Node-parity files comprise the same 14 timeouts plus three casing tests,
one Unicode identifier test, one legacy Date parser case and one constructor
diagnostic wording case. No exclusion or watchdog changes.

The full executable validation queue also completes all fifteen stock Octane
groups, core/GC/JSON/demos/servers, Test262 3292/3292 and a genuine byte-identical
self-build. Its exact-baseline verdict is `accepted=true`. Snapshot/platform
and additional build checks are still in progress; this is not their acceptance.
See [the batch design and receipts](guest_vm/docs/ecma-general-recovery.md).

## Performance recovery, 31 December 2026, contract 184

Latest complete confirmed Linux result: **1226 pass / 22 fail (14 watchdog
timeouts) / 85 configured skips / zero unrun**. Direct Node's unchanged
31 December control is **1214 pass / 34 fail / 85 skip / zero unrun**.
Exact overlap is **1192 common passes / 22 Node-only / 34 guest-only**.
No default-scope test fails in both. This is one restored timing-sensitive
pass, not an additional language feature or a skip-policy change.

Both launchers completed full ECMA runs. The initial snapshot run is
1226/22, 417.66 s / 248688 KiB. The initial executable run is 1224/24,
446.25 s / 248548 KiB: FunctionObjects `15.3.1.1-3.js` and dictionary
partition 6 exceeded the watchdog, so that original broad supervisor correctly
reports `accepted=false`. Those outcomes remain recorded, not overwritten.

A fresh **complete executable** confirmation gives 1226/22, **435.57 s /
259304 KiB**. Its exact statuses equal the snapshot run, with zero lost
baseline passes. The two disputed tests pass at 9913/9865 ms respectively;
the ten-second watchdog is unchanged and their margins remain small.
The verbose log audit confirms all 1248 expected files execute exactly once,
the 85 exclusions are exact, and there are no missing or unexpected records.

Three new matrix columns preserve the whole sequence:

- `snapshot184_recovery_2026_12_31`.
- `standalone184_recovery_2026_12_31` (including both initial timeouts).
- `standalone184_confirmation_2026_12_31` (latest complete confirmation).

The remaining Node-only list below still applies except that dictionary
partition 6 now passes. Thus the timeout group is eight DST tests, dictionary
partitions 1--5 and the large generated switch: 14, not 15. The eight
non-timeout cases are unchanged. See the [full recovery report](
guest_vm/docs/full-cycle-184.md) for CPU/RSS qualifications and other suites.
Receipt: `artifacts/recovery184-exe-ecma-confirm.{log,time}`, its audit JSON,
and `artifacts/recovery184-cycle/`.

## Common-failure scope update, 31 December 2026

The user approved excluding exactly the 77 files marked FAIL in both recorded
Node and guest columns. These are frozen in `ecma_tests_exclusions.js`, not
inferred dynamically; `--include-common-failures` restores them. The existing
four slow and four post-ES5.1 exclusions remain independent. Default discovery
now gives **1248 runnable / 85 skipped / 1333 selected**. Node and guest lists
match exactly, and the new list matches the approved 77 matrix filenames.

### Fresh complete runs and log review

Both runs completed serially on 31 December, with `TZ=UTC` and `--verbose`:

- **Guest executable, 11:57--12:04 UTC:** 1225 pass / **23 fail**, including
  **15 watchdog timeouts** / 85 skips / zero unrun. Harness 429373 ms;
  process **429.74 s / 265232 KiB peak RSS**, exit 1 for the recorded failures.
  Image is the existing contract-183 executable, SHA-256
  `32accc2d328885b26736c38e56d113949212ff17116a40863c0e1ecc2fa25b46`.
- **Direct Node v24.14.1, 12:05--12:07 UTC:** 1214 pass / **34 fail** /
  zero timeouts / 85 skips / zero unrun. Harness 119266.966 ms;
  process **119.37 s / 182540 KiB peak RSS**, exit 1 for recorded failures.
  Node retains its uncapped per-test default; the guest keeps its ten-second
  watchdog and finite execution slices with no total-instruction cap.

Commands from `mmvm_v2_tests` (process time/RSS measured separately):

```sh
TZ=UTC artifacts/date183-private.exe ecma_tests_runner.js --verbose
TZ=UTC node ecma_tests_runner_node.js --verbose
```

The shared discovery lists are identical. The read-only log audit verifies
**1248 RUN records in expected order, 1248 unique PASS/FAIL records, and exactly
85 expected SKIPs** for each engine, covering all 1333 selected filenames.
There are zero missing, unexpected or duplicate results. The three exclusion
groups are disjoint; the new 77 entries match the approved baseline list
exactly. Restoring only that group lists 1325 runnable / eight skipped;
restoring all three groups lists all 1333 with no skips. A negative audit
control correctly rejects a skip where execution was expected.

Exact retained filename statuses match the previous recorded guest and Node
baselines: **zero gained or lost passes on either engine**. This is a harness
scope change, not 77 VM fixes or a VM throughput improvement. Fresh overlap
is **1191 common passes / 23 Node-only passes / 34 guest-only passes**; there
are no remaining FAIL/FAIL files within the default selection. The 34 Node
failures all pass in the guest and are not additional Node-parity gaps.

Fresh matrix columns are `node_scope77_2026_12_31` and
`standalone183_scope77_2026_12_31`. Earlier columns retain their original scope.
Receipts are `artifacts/ecma-scope77-{guest,node}.{log,time}`, their
`-audit.json` files, `ecma-scope77-comparison.json`, and the discovery `.list`
files. See [the runner guide](ECMA_TESTS.md) for repeatable audit commands.

### Outstanding guest failures: 23, all passing in the fresh Node control

- **15 watchdog failures:**
  - `ecma/Date/dst-offset-caching-1-of-8.js` through `8-of-8.js` (eight).
  - `ecma_5/Object/15.2.3.6-dictionary-redefinition-1-of-8.js` through
    `6-of-8.js` (six). Parts 7 and 8 pass at 6869/8705 ms in this run.
  - `ecma_3/Statements/regress-444979.js` (large generated switch).
- **Three non-ASCII casing files:** `ecma/String/15.5.4.11-3.js`,
  `15.5.4.11-4.js`, `15.5.4.11-6.js`. Each currently reports native worker
  exit 70, not a successful test or a timeout. Diagnose that unsupported path
  before attributing the entire failure to a particular mapping table.
- **Unicode identifier:** `ecma_5/misc/unicode-identifier-1d17.js`, which
  catches rejection of the escaped U+1D17 identifier.
- **String/URI conversion regression:**
  `ecma_3/extensions/regress-430740.js`. The U+FFFE fixture expects an encoded
  array string but receives `%5Bobject%20Object%5D`. This is not established
  as merely missing Unicode case/identifier data; inspect eval result,
  Array-to-string and URI conversion separately.
- **Numeric boundary:** `ecma_5/Date/timeclip.js` fails its arithmetic assertion
  before invoking Date. Fix numeric semantics, not Date-specific output.
- **Historical Date parser:** `ecma/Date/15.9.4.2-1.js` rejects slash-separated
  AM/PM input. Both AM and PM fixtures are reported as Invalid Date.
- **Diagnostic wording:** `ecma_3/Exceptions/15.11.5.js`. The guest throws
  TypeError, but its message differs from the expected constructor diagnostic.

Next priorities are general VM allocation/execution profiling to restore the
dictionary-6 watchdog pass and reduce the other performance failures, plus
targeted diagnosis of the numeric and string/URI correctness gaps. Keep
Unicode-table work separate from that conversion bug. Historical parsing and
general constructor diagnostics are the remaining compatibility work.
The prior js_min snapshot-build RSS regression remains open; this run neither
rebuilds the VM nor claims to fix it. No VM, demo, Test262 or corpus source is
modified, and no broad VM/platform test cycle is relabeled as this ECMA run.

## Default scope update, 31 December 2026

At the user's request, the four Node-passing post-ES5.1 Proxy/destructuring
files listed in [the runner guide](ECMA_TESTS.md) are excluded by default.
Both runners use the same explicit file list. `--include-post-es5` restores
them independently of `--include-slow`. There are now eight default skips:
four resource-heavy regressions and these four post-ES5.1 files.

This is a harness-scope change, not four VM fixes. Filtering the last complete
recorded results gives guest **1225 pass / 100 fail / eight skips**, and Node
**1214 pass / 111 fail / eight skips**. The corresponding Node-only gap is
**23**, with 1191 common and 34 guest-only passes. These are derived counts,
not a new full execution; historical logs and matrix columns are unchanged.
The dictionary watchdog regression and js_min build-RSS regression remain open.

Focused policy validation passes: Node and the existing Linux guest executable
produce identical runnable lists for all four combinations of the two include
flags (1325/1329/1329/1333 runnable files). The default-list difference is
exactly the four approved filenames. Both report four skips when selecting
only those files; Node passes all four with `--include-post-es5`. A mixed
guest selection passes standard strict test `10.4.2.js` while skipping
`12.14.1.js`, with zero unrun. Help includes the new option on both paths.
Receipts: `artifacts/ecma-policy-*.log`. No VM, corpus or Test262 code changes;
no full-suite rerun is claimed for this harness-only policy change.

## Final private-Date image, first full run, 30 December 2026

- Complete executable run with snapshot input absent: **1225 pass / 104
  fail (19 watchdog timeouts) / four configured skips / zero unrun**.
- **72 gains and one lost baseline pass**, checked by filename, not totals.
  The loss is `ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js`,
  which exhausts the unchanged ten-second watchdog. No new semantic failure
  is identified. The earlier Date candidate's 1226/103 result is not relabeled.
- Node comparison: **1191 common / 27 Node-only / 34 guest-only passes**.
  Ten Date-related Node gaps remain; the extra gap relative to the earlier
  Date result is the dictionary watchdog, not a lost Date feature.
- Harness **483256 ms**; process metrics and adjacent controls are tracked in
  [contract 183](guest_vm/docs/full-cycle-183.md). Subsequent serial controls
  reproduce the loss: old passes in 9712.911 ms, current times out at
  10026 ms. This run does not satisfy strict zero-lost-pass acceptance.
- Matrix: `standalone183_private_2026_12_30`, all 1333 statuses. Corpus,
  instruction limits, watchdogs and the four default skips are unchanged.

## Basic Date bring-up, 30 December 2026, contract 183

- Complete executable ECMA conformance run: **1226 pass / 103 fail (18
  watchdog timeouts) / four configured skips / zero unrun**, all 1333 files.
- **72 gained passes, zero lost contract-182 passes**, checked by filename.
  Of these, 71 close Node-parity gaps; one is an additional guest-only pass.
- Node comparison: **1192 common / 26 Node-only / 34 guest-only passes**,
  down from 97 Node-only failures. The ten remaining Date-related Node gaps
  are one slash/AM-PM parser case, eight offset-cache watchdog partitions and
  `timeclip.js`, whose arithmetic assertion fails before Date is called.
  Other outstanding Node gaps are unchanged.
- Harness 483128 ms; process wall 483.49 s; peak RSS 264884 KiB, zero swap.
  The previous complete executable run was 467.32 s / 264500 KiB. This is
  a 3.5% wall-time increase and 0.15% RSS increase, not a speedup claim;
  the new Date algorithms execute additional formerly unsupported work.
- Matrix column: `standalone183_2026_12_30`. Source snapshot was present in
  this initial full conformance run, so it is not source-absent packaging
  acceptance. Broader current-image regression/build validation is pending;
  contract-182 platform/Octane receipts are not relabeled as contract 183.
- Design, intermediate checks and follow-up validation:
  [basic Date bring-up](guest_vm/docs/date-basic-bringup.md).

## Completed contract-182 cycle, 29 December 2026

- Both full Linux deployment paths: **1154 pass / 175 fail (18 timeouts) /
  four configured skips / zero unrun**. All 1333 filename statuses match.
- Exactly **one gain and zero lost contract-178 passes**. The gained
  dictionary partition 6 passes in 9787.774 ms under the snapshot loader and
  9358.786 ms under the source-absent executable, with the same ten-second
  watchdog. Matrix columns below retain the independent per-file results.
- Node parity: **1121 common / 97 Node-only / 33 guest-only passes**. Date and
  Unicode remain parked; six performance-limited Node-passing files remain.
- The full stated cycle, including platform/application/build/Octane/debugger
  gates, is complete. This does not make the 175 remaining failures compliant
  or promise universal performance parity. See
  [contract 182](guest_vm/docs/full-cycle-182.md).

## Contract 182 executable confirmation, 29 December 2026, 12:30 UTC

Full executable ECMA: **1154 pass / 175 fail (18 timeouts) / four configured
skips / zero unrun**. Harness 467031.264 ms, process wall 467.32 s, peak RSS
264500 KiB. All 1333 filename statuses match the snapshot-loader run below:
**one gained Node-passing test, zero lost contract-178 passes**. The source
snapshot is absent throughout executable testing. Node overlap is 1121 common /
97 Node-only / 33 guest-only. Matrix columns `snapshot182_2026_12_29` and
`standalone182_2026_12_29` now preserve both complete receipts.

The serial Linux launcher queue finishes with `accepted=true`, including both
source-build identity checks. This does not claim completion of the separate
executable Octane or Windows/cscript/application gates. The recorded queue's
unchanged baseline is archived at `artifacts/cycle182-baseline.tsv`; use that
file for reanalysis, not the subsequently extended matrix's different hash.
See [contract 182](guest_vm/docs/full-cycle-182.md).

## Contract 182 snapshot-loader run, 29 December 2026, 12:11 UTC

Full ECMA: **1154 pass / 175 fail (18 watchdog timeouts included) / four
configured skips / zero unrun**. Harness 481672.753 ms, process wall 483.00 s,
peak RSS 264640 KiB. Every one of 1333 filenames is compared against the
maintained `snapshot178_2026_12_27` column: **one gained pass, zero lost passes**.
The gain is `ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js`, which
passes in 9787.774 ms under the unchanged ten-second watchdog. Its margin is
small; this is not a promise that timeout-sensitive results cannot vary.

Node comparison is **1121 common / 97 Node-only / 33 guest-only passes**.
Date/Unicode remain parked; no external tests, default skips or limits changed.
Receipt: `artifacts/cycle182/snapshot-ecma.{log,time.json}`. The baseline matrix
file is kept immutable while the serial supervisor uses its recorded hash;
new result columns will be added after the executable half completes. This
does not promote the pending executable/platform gates to acceptance. See
[contract 182](guest_vm/docs/full-cycle-182.md).

## Contract 178 executable confirmation, 27 December 2026

Full executable ECMA: **1153 pass / 176 fail (19 timeouts) / four configured
skips / zero unrun**, 523.558 seconds. All 1333 filename statuses exactly match
the snapshot-loader column below: **five intended gains, zero lost baseline
passes**. Disposable snapshot absent throughout execution. Matrix column:
`standalone178_2026_12_27`. Both launchers have 1120 common Node passes,
98 Node-only passes and 33 guest-only passes. The subsequent full stock,
Wine Test262, build identity and application gates also complete; see
[contract 178](guest_vm/docs/full-cycle-178.md) for scope and separate
performance qualifications. All five intended gains also pass under Wine.

## Contract 178 snapshot-loader run, 27 December 2026

Full ECMA: **1153 pass / 176 fail (19 watchdog timeouts included) / four
configured skips / zero unrun**, 505.617 seconds. Every one of 1333 filenames
is compared with `caller172_stable_2026_12_26`: **five intended gains, zero
lost passes**. Matrix column: `snapshot178_2026_12_27`.

The five gains are conditional function initialization (`ecma_3/FunExpr/fe-001.js`),
RegExp.lastMatch (`ecma_3/Statements/regress-642975.js`), capture properties
(`ecma_3/extensions/regress-220367-002.js`), in-place recompilation
(`ecma_3/extensions/regress-327170.js`) and legacy accessor definitions
(`ecma_5/extensions/es5ish-defineGetter-defineSetter.js`). The descriptor file
lost to a watchdog in the contract-174 candidate passes here in 4295.484 ms.

Node overlap: **1120 common / 98 Node-only / 33 guest-only**. The 98 are
81 Date files, five Unicode files, seven watchdog workloads, four post-ES5
Proxy/destructuring files and one unspecified Error-message comparison.
No parked group or corpus expectation is changed. This is snapshot-loader
acceptance, not yet a completed executable/platform/stock-score cycle; see
[contract 178](guest_vm/docs/full-cycle-178.md).

## Candidate compatibility batch, 27 December 2026, contract 174

Full Linux executable run: **1151 pass / 178 fail (19 watchdog timeouts
included) / four configured skips / zero unrun**, 497.412 seconds. Exact
filename comparison with the maintained contract-172 column finds three
intended compatibility gains (legacy accessor definitions, RegExp.lastMatch,
RegExp captures), an incidental dictionary partition 6 pass and a descriptor
redefinition pass lost to the unchanged watchdog. The latter passes isolated
control/current reruns in 4032.133 / 4124.045 ms; that does not erase its
full-run failure or establish full-suite performance parity. The matrix adds
`regexp174_candidate_2026_12_27` without changing any prior column; contract
172 remains the completed full-cycle baseline pending batch completion. See the
[batch report](guest_vm/docs/property-compatibility-batch.md) for exact files,
receipts and outstanding gates.
Candidate Node overlap is **1118 common / 100 Node-only / 33 guest-only**;
guest-only passes do not cancel missing Node passes.

## Full-cycle completion, 27 December 2026, native contract 172

The corrected executable checkpoint below remains the maintained matrix:
**1148 pass / 181 fail (19 timeouts included) / four skips / zero unrun**,
**1115 common / 103 Node-only / 33 guest-only**. No new language-feature gain
is claimed beyond its two caller files. Full snapshot-launcher ECMA also
finishes at **1148/181/four skips**, in **488.97 s / 246812 KiB**, but the
passing sets differ: Function-constructor `15.3.1.1-3.js` times out while
dictionary-redefinition-6 passes. The strict comparator retains
`accepted=false`. The unchanged constructor test passes a separate control
at 9304.338 ms; neither limits nor corpus expectations are relaxed.

The broader cycle now completes: imported Test262 on both Linux launchers
and Wine, all 15 stock Octane groups on both Linux launchers, 22 bounded
applications, 14 additional programs, core/GC/I/O/network/debug gates,
five-host source-build identity, genuine cscript source/PE builds, and both
clean original-tree mishmashvm bootstraps/interactive SDL. Wine also passes
all 51 selected prototype/caller/isFinite files. An optimized debug-location
consumer failure is fixed without changing normal snapshot bytes. Known
failures and timing/memory qualifications remain explicit in the
[completed full-cycle report](guest_vm/docs/full-cycle-172.md).

## Corrected caller checkpoint, 26 December 2026, native contract 172

Final-image full ECMA: **1148 pass / 181 fail (19 timeouts) / four existing
skips / zero unrun**, **538.53 s / 241812 KiB**. Every one of 1333 filenames
is compared with contract 171: **two gains, zero lost passes, zero missing
files**. The two gains are `function-properties.js` and
`function-caller-skips-eval-frames.js`, both under `ecma_5/extensions/`.
Matrix column: `caller172_stable_2026_12_26`.

Current Node overlap: **1115 common / 103 Node-only / 33 guest-only**.
The remaining 103 comprise 81 Date-related files, five Unicode-related files,
seven large watchdog workloads, six other compatibility/diagnostic cases and
four post-ES5.1 Proxy/destructuring cases. Thus **17** remain outside the
parked Date/Unicode groups, not all standard-ES5.1 semantic defects.
The first candidate's incidental Date and dictionary-6 passes did not repeat;
that run remains below and in its separate matrix column. The actual semantic
progress is **two additional Node-passing files**, not four.

The corrected image preserves the shared null caller template on accepted
SameValue redefinitions. Node and js_min core each pass 15 programs / 376
assertions. Final-image Test262 passes 3292/3292; Node/native structural GC,
all 15 serial Octane quick-correctness groups and all 11 bounded executable
demo/server outcomes pass. Node/js_min/genuine-self snapshots are bit-identical.
No new Windows/WSH, mishmashvm or all-suite full-stock Octane acceptance is
claimed. The full ECMA wall observation is slower than the preceding 499.19 s
sample; initial/corrected CPU times are essentially flat. Two matched stock
controls are approximately flat (Richards 98.4/99.4, Box2D 418/416). See
[implementation, timings and exact gates](guest_vm/docs/legacy-function-caller.md).
Receipts: `artifacts/ecma172-stable-ecma.log` / `.time`.

## Caller compatibility, 26 December 2026, native contract 172

These are the initial candidate's completed counts. A subsequent source audit
added a no-write guard for accepted SameValue caller redefinitions, plus a
shared-template GC invariant. Final-image regression runs are in progress;
the initial results are retained rather than relabeled as final acceptance.

Full Linux executable run: **1150 pass / 179 fail (18 timeouts included) /
four configured skips / zero unrun**, **490.19 s / 245008 KiB**. Every one
of 1333 filenames was compared with `standalone171_2026_12_20`: **four gained
passes, zero lost passes, zero missing files**. Matrix column:
`caller172_2026_12_26`.

Two gains are the implemented caller semantics:

- `ecma_5/extensions/function-properties.js`
- `ecma_5/extensions/function-caller-skips-eval-frames.js`

Two additional gains are not claimed as new semantic implementations:

- `ecma/Date/15.9.5.4-1.js`: no Date source was changed. The old-image control
  fails when `TIME_NOW` contains fractional milliseconds and the constructor
  clips them. This is clock-value-sensitive, not a Date feature gain.
- `ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js`: passes inside
  the unchanged ten-second watchdog. This is timing-dependent headroom, not
  proof of a general execution-throughput improvement.

Observed Node overlap is **1117 common / 101 Node-only / 33 guest-only**.
If the two incidental gains change on another run, the two caller fixes alone
would leave 103 Node-only files. Date/Unicode remain parked, and guest-only
passes do not cancel missing Node passes. The borderline Function/eval file
also retains its pass, in 9169.199 ms.

The Node-hosted core passes 15 programs / 376 assertions. Full Test262 and
broader gates are in progress; this is not a fresh all-platform full-cycle
claim. See [implementation, precise scope and backend limitation](guest_vm/docs/legacy-function-caller.md).
Receipts: `artifacts/ecma172-full.log` / `.time`.

## Preceding contract-171 target classification (20 December)

### Full two-launcher validation, 2026-12-20, native contract 171

Snapshot launcher: **1145 pass / 184 fail (20 timeouts included) / four
configured skips / zero unrun**, **525.22 s / 244764 KiB**. All 1333 filename
statuses exactly match `proto168_2026_12_19` and the contract-169 baseline.

Freestanding executable, suite snapshot deleted: **1146 pass / 183 fail
(19 timeouts included) / four skips / zero unrun**, **499.19 s / 244884 KiB**.
No lost baseline passes. The sole changed filename is
`ecma/FunctionObjects/15.3.1.1-3.js`, passing in **9244.150 ms** under the
unchanged ten-second watchdog. This is a timing-dependent outcome, not a new
language-feature gain. Node overlap for this run is **1113 common / 105
Node-only / 33 guest-only**, versus snapshot **1112 / 106 / 33**.
Matrix column `standalone171_2026_12_20` records that exact executable run;
older columns are unchanged. Snapshot status equality needs no duplicate column.

Both full imported Test262 runs pass 3292/3292, as does Wine. Both full stock
Octane sweeps, platform/build identity, GC/debug/application checks and clean
Linux/Wine mishmashvm bootstraps/SDL tests complete. The strict validator's
raw `accepted=false` reflects only the one timing-dependent launcher status
difference above, not a lost baseline pass. See the
[full-cycle report](guest_vm/docs/isfinite-full-validation.md).
Receipts: `artifacts/cycle171-suites/{snapshot,exe}-ecma.{log,time.json}`.

### Contract-171 Node-parity gap: 105 files, Date/Unicode work parked

The direct Node reference passes 1218 files. The latest executable shares
1113 of those passes, leaving **105 specific Node-passing files** to fix;
its 33 guest-only passes do not cancel any of that gap. The snapshot run
leaves 106 because the borderline Function/eval file above times out there.

Content-based grouping of the executable's outstanding filenames:

- **81 Date-related files:** 77 in Date directories, two Date exception files,
  the built-in property inventory and the extension-directory Date.parse test.
- **Five Unicode-related files:** three case-conversion files, one identifier
  file and one format-control/string-literal file. Date and remaining Unicode
  work are explicitly parked, not silently skipped or being implemented.
- **Seven large watchdog workloads:** dictionary-redefinition partitions
  1 through 6 and `ecma_3/Statements/regress-444979.js` (generated 64000-statement
  switch/eval). Prior triage identifies execution/compilation cost; these are
  not seven independently established missing semantic features.
- **Eight other files:** one conditional-function declaration case, one
  Error-construction/exact-message case, three legacy RegExp cases, two
  function-introspection cases and one legacy getter/setter case. The Error
  test needs a focused rerun to distinguish a semantic defect from diagnostic
  wording; the grouping is not a new root-cause proof.
- **Four post-ES5.1 files:** two Proxy cases and two strictness tests that also
  require destructuring. They count in literal Node pass-set parity but are
  not evidence that Proxy/destructuring belong in the ES5.1 implementation.

This leaves **19 files outside the parked Date/Unicode groups**. No source,
corpus, matrix result, watchdog or skip policy changes accompany this
documentation classification. Counts use `standalone171_2026_12_20`; these
are the latest completed run, not a new suite invocation. The imported
Test262 subset passing in full does not erase these broader coverage gaps.

### Standalone isFinite, 2026-12-20, native contract 170

Focused run: **two pass / one existing fail**, matching each filename in the
current matrix. `ecma/GlobalObject/15.1.2.7.js` and
`ecma/Statements/12.10-1.js` pass; `ecma/Expressions/11.2.1-1.js` retains its
legacy Date-method failures. No new full-ECMA run, matrix column or file gain
is claimed: nested corpus execution already serviced the old callback, while
direct standalone calls failed. The latter now execute guest bytecode and
pass 29 direct numeric-globals assertions, with an incorrect-implementation
negative control correctly rejected. Both core hosts pass 372 assertions;
full Test262 passes 3292/3292. See
[implementation and scope](guest_vm/docs/global-isfinite.md).

### Post-GC allocation budget, 2026-12-19, approximately 23:50 UTC

Contract 169 full ECMA: **1145 pass / 184 fail (20 timeouts included) /
four configured skips / zero unrun**, **505.08 s / 244276 KiB**. Every one of
1333 filename statuses matches `proto168_2026_12_19`: zero gains/losses, no
duplicate matrix column. All 36 prototype gains remain intact; the conflicting
old extension expectation and borderline Function/eval timeout remain counted
as failures. Overlap stays **1112 common / 106 Node-only / 33 guest-only**.

Both core hosts pass 347 assertions. The general allocation-budget correction
reduces stock Typescript peak RSS to 290012 KiB and Mandreel to 376596 KiB;
Node/js_min/self-hosted/cscript snapshots match byte for byte; Node/cscript PE
outputs match. Full Test262, all 15 stock Octane groups, application/program
matrices and Wine's 36 focused prototype files pass. Clean Linux/Windows
mishmashvm bootstraps match eight reference objects; bounded Linux test(0)/(16)
and Windows test(2)/(16) pass including `i` and normal close. See
[policy and exact scope](guest_vm/docs/post-gc-allocation-budget.md).

### Legacy prototype accessor, 2026-12-19, approximately 20:10 UTC

Contract 168 full ECMA: **1145 pass / 184 fail (20 timeouts included) /
four configured skips / zero unrun**, 505.35 s / 250184 KiB. All **36**
targeted Node/SpiderMonkey-passing `__proto__` files now pass. Matrix column:
`proto168_2026_12_19`; overlap **1112 common / 106 Node-only / 33 guest-only**.

There are two lost historical passes, not silently omitted: the old test
requiring `__proto__` to be hidden from own-property names now fails just as
it does in fresh Node and SpiderMonkey, and the 2000-parameter Function/eval
test hits the unchanged ten-second watchdog. A serial 30-second diagnostic
passes in 9845.301 ms old / 9759.923 ms new, but a new default-limit repeat
times out. The full-run matrix retains its failure. Net pass count is **+34**,
with **36 newly passing Node files** and the one borderline Node-pass timeout.
Node/js_min core both pass 347 assertions. Other acceptance gates are still
running; see [implementation and exact scope](guest_vm/docs/legacy-prototype-accessor.md).

### Receiver validation and guest constructor coercion, 2026-12-19

Native contract 167 completes the default UTC ECMA corpus with **1111 pass /
218 fail (19 timeouts included) / four configured skips / zero unrun**.
**Nine gained passes and zero lost baseline passes**, all 1333 filenames
compared with `function_arguments162_2026_12_11`. All nine gains are Node
passes: overlap **1077 common / 141 Node-only / 34 guest-only**. The matrix
column is `receiver_coercion167_2026_12_19`.

Fresh direct Node v24.14.1 UTC control: **1218 pass / 111 fail / four skips /
zero timeouts/unrun**, 126.26 s / 162792 KiB. All 1333 statuses exactly match
the existing `node_utc_2026_11_22` reference; no duplicate Node column needed.

The fixes validate native Date receivers and convert guest constructor
arguments through the VM before primitive calendar arithmetic. The initial
three targets pass, plus six existing Date cases incidentally. This is not
a broad Date, Unicode or extension implementation. **507.33 s / 250060 KiB**;
full imported Test262 **3292/3292**, **355.00 s / 214416 KiB**. Node core
passes 15 programs / 332 assertions; the actual js_min suite, Node/js_min/self
build identity, native/structural GC, application/program matrices and debug
checks also pass. Microsoft cscript snapshot and Win32 packaging match Node
byte for byte; source process peak 1092432 KiB, zero process swap. Refreshed
full Octane passes all 15 groups, and the nine new files also pass under Wine.
Linux/Windows clean reference and guest bootstraps match all eight objects.
Linux test(0)/(16) and Windows SDL test(2)/(16) pass, including `i` and normal
close; these are bounded checks, not long soaks. See
[design, exact gained filenames and receipts](guest_vm/docs/ecma-receiver-coercion.md).

### Native call instruction selection, 2026-12-14

Contract 166 retains **all 1333 baseline filename statuses**: **1102 pass /
227 fail (19 timeouts included) / four configured skips / zero unrun**.
Zero gained/lost passes, changed statuses or missing files against
`function_arguments162_2026_12_11`; the matrix therefore needs no duplicate
result column. Node parity remains **1068 common / 150 Node-only / 34
guest-only passes**. Full run **502.69 s / 250056 KiB**; adjacent retained
control **506.84 s / 250068 KiB**, with identical outcomes.
Imported Test262 passes **3292/3292**. This is compiler instruction selection,
not an ES feature implementation or a large demonstrated speedup. See
[full validation and performance controls](guest_vm/docs/call-entry-throughput.md).

### Compiler scratch pool, 2026-12-13

45cd37b preserves **all 1333 baseline filename statuses**: **1102 pass /
227 fail (19 timeouts) / four configured skips / zero unrun**. No gains,
losses, changed statuses or missing files against
`function_arguments162_2026_12_11`. Runtime **498.12 s / 250196 KiB**.
Node parity remains **1068 common / 150 Node-only / 34 guest-only passes**.
Full imported Test262 passes **3292/3292**, **335.22 s / 214428 KiB**.
Fresh Node/js_min/self-host/cscript snapshots and Node/cscript Win32
executables compare byte for byte. Both core hosts, debug checks, all 22
application and 14 program outcomes, all fifteen full-stock Octane groups,
and clean Linux/Wine mishmashvm bootstraps and bounded test(16) checks pass;
see [scratch-pool design and measurements](guest_vm/docs/compiler-scratch-ownership.md).

### Shared declaration traversal, 2026-12-13

de7473b retains **all 1333 per-file baseline statuses**, verified against
`function_arguments162_2026_12_11`: **1102 pass / 227 fail (19 timeouts) /
four configured skips / zero unrun**. No gained or lost passes, missing files
or changed failure statuses. **503.30 s / 250196 KiB**; harness elapsed
502984.900 ms. Node parity remains **1068 common / 150 Node-only /
34 guest-only passes**. Full imported Test262 passes **3292/3292**.
This is a traversal simplification, not a demonstrated throughput or RSS
improvement; see [measurements and remaining checks](guest_vm/docs/frontend-throughput-cleanup.md).

### Root-scope refinement, 2026-12-13

ac0df2d corrects the experimental nested-temporary policy after paired
Typescript controls reproduced higher RSS. Its full ECMA run retains all
1333 baseline statuses: **1102 pass / 227 fail (19 timeouts) / four configured
skips / zero unrun**, no gained/lost passes or missing files. **485.22 s /
250068 KiB**. Node parity is unchanged: **1068 common / 150 Node-only /
34 guest-only passes**. Full Test262 passes **3292/3292** in **329.38 s /
230800 KiB**. Corrected-image Node/js_min/self-build identity, both core host
suites, debug identity, 22 application and 14 program outcomes, and all fifteen
full-stock Octane groups subsequently passed. The frontend still has a
reproduced Test262/self-build peak-memory increase against the retained
control; see [the frontend worklog](guest_vm/docs/frontend-throughput-cleanup.md).

### Frontend cleanup: completed corpus runs recovered, 2026-12-13

The 02ecb55 compiler cleanup retains all 1333 baseline filename outcomes:
**1102 pass / 227 fail (19 timeouts) / four configured skips / zero unrun**.
Zero gains, zero losses, zero missing files; Node parity remains **1068 common
passes / 150 Node-only passes / 34 guest-only passes**. Full ECMA takes
**478.07 s / 250196 KiB**. Full Test262 passes **3292/3292** in
**315.05 s / 230684 KiB**. These are completed pre-crash receipts recovered
after object-integrity checks; a fresh source build reproduces their snapshot
byte for byte. Broader unfinished regression gates are resuming, not claimed
as passed. In particular, Test262 peak RSS is higher than the preceding run.
See [the frontend worklog](guest_vm/docs/frontend-throughput-cleanup.md).

### In-progress conditional lowering, 2026-12-12

Contract 165's full run preserves all 1333 baseline file statuses:
**1102 pass / 227 fail (19 timeouts) / four skips / zero unrun**, with zero
gains/losses. Runtime is **482.04 s**, peak RSS **266196 KiB**. Node parity
remains **1068 common passes / 150 Node-only passes / 34 guest-only passes**.
A focused partition-6 pass did not survive the full run and is not counted
as a gain. Test262 passes **3292/3292**, zero failures/timeouts/unrun, in
**320.46 s / 214304 KiB**, versus a fresh retained control's
350.63 s / 230844 KiB (8.6% less wall time). The preceding contract-164
candidate was rejected for its Test262 performance regression; contract 165
fixes forward through general conditional lowering. Linux build identity,
both host core suites, structural GC, all 22 application and 14 program
outcomes, and all 15 full-stock Octane groups pass. This is performance
progress, not additional ECMA passes. Details and trial history are recorded
in [the execution worklog](guest_vm/docs/ecma-execution-batch164.md).

### Allocation-driven growth validation, 2026-12-12

Contract 163 (d081a7f) full UTC run: **1102 pass / 227 fail (19 timeouts) /
four existing skips / zero unrun**. All 1333 statuses match the existing
function_arguments162_2026_12_11 matrix column exactly; no lost or gained
passes. Process **494.03 seconds / 266192 KiB**, versus recorded 481.67 /
381360. A brief accidental Test262 overlap was stopped and its incomplete
log excluded; the timing is not advertised as a controlled speed comparison.
Dictionary partitions 7 and 8 retain their passes (8010.899 / 8841.375 ms).
The focused JSON selection also passes 36/36; the large-array case remains
inside the original watchdog and worker maximum. Other regression gates
are tracked in [allocation-driven heap growth](guest_vm/docs/allocation-driven-heap-growth.md).

### Function.arguments working checkpoint, 2026-12-11

- **Final contract-162 full repeat (56a6250):** the same **1102 pass / 227
  fail (19 timeouts) / four existing skips / zero unrun**, with identical
  per-file outcomes to the first complete checkpoint. Eight gains and zero
  lost pre-feature passes. Matrix column function_arguments162_2026_12_11.
  **481.67 s / 381360 KiB**, harness 481366.970 ms. This is 6.0% faster than
  the first implementation's 512.40 s and 2.5% above the retained pre-feature
  469.94 s. Peak RSS is essentially unchanged. Final Test262 passes 3292/3292;
  build identity holds across Node/js_min/self-host/old-seed builds. All 22
  application and 14 program outcomes and fifteen Octane quick groups pass.

- Complete native-contract-161c run: **1102 pass / 227 fail (19 timeouts) /
  four existing skips / zero unrun**, 1333 selected / 1329 executed.
- **Eight new passes, zero lost baseline passes** versus json157: the six
  inactive FunctionObjects cases, ecma_3/Function/regress-85880.js and
  ecma_5/extensions/arguments-property-access-in-function.js.
- Matrix column function_arguments_2026_12_11. Node overlap is 1068 common /
  150 Node-only / 34 guest-only / 77 common failures.
- **512.40 s / 381360 KiB**, versus retained 469.94 s / 381356 KiB. The CPU
  increase is not accepted as parity; call-entry ownership classification,
  standalone strict-setter handling and broader gates remain in progress.
- [Design, caught failures and validation scope](guest_vm/docs/function-arguments-compatibility.md).

### JSON fixes, 2026-12-11

- **Final contract-157 repeat (bcfc9fc):** the same **1094 pass / 235 fail
  (19 timeouts) / four existing skips / zero unrun**, with identical per-file
  outcomes to the first JSON checkpoint. Matrix column json157_2026_12_11.
  Test elapsed **469643.123 ms**, process **469.94 s / 381356 KiB**.
  JSON large array: **7169.841 ms**; dictionary partitions 7/8 remain passes
  at **6784.042 / 7974.814 ms**. Final Test262 remains **3292/3292** at
  **315212.607 ms / 303488 KiB**. All three build hosts produce an identical
  snapshot; see the implementation report for complete resource receipts.

- **Two new passes, zero lost baseline passes** in the full UTC run:
  ecma_5/JSON/stringify.js and ecma_5/JSON/parse-mega-huge-array.js.
- **1094 pass / 235 fail (19 timeouts) / four existing skips / zero unrun**;
  1333 selected / 1329 executed. Earlier checkpoint outcomes are in matrix
  column json_headroom_2026_12_11; the final column is identified above.
  No tests, watchdog limits, or external corpus
  files were changed.
- Node overlap: **1060 common / 158 Node-only / 34 guest-only / 77 common
  failures**. The improvement is in the specific Node-passing files, not just
  a numerically equal pass count. Date and Unicode remain unchanged.
- Full-run test elapsed **491.44 s** versus **496.80 s** previously; process
  wall time **491.76 s**, maximum reported RSS **381480 KiB** versus
  **341284 KiB** previously. This is not a blanket memory improvement claim;
  the previously timed-out large-array test now runs to completion.
- JSON is **36/36, zero skips/timeouts** in the full-run image. The large
  array takes **7443.960 ms**. Final linked private parser frames, avoiding
  user-replaceable Array methods, repeat **36/36** in the focused directory
  run (**8824.427 ms** for the large array) and pass Node core and standalone
  object integration. The fresh direct-Node JSON reference also passes
  **36/36**, **2826.859 ms** for its complete focused run.
- [Implementation, profiling evidence, and validation scope](guest_vm/docs/json-bringup.md).
  Remaining broad validation is recorded there as it completes; older
  Windows/cscript/Octane receipts are not relabeled as fresh runs.

### Legacy with declarations, 2026-12-11 (7a8b882)

- **Two new passes, zero lost baseline passes** in the full UTC run:
  ecma_3/Function/scope-001.js and ecma_5/Function/10.2.1.1.6.js. Both also
  pass a fresh direct-Node reference. Compatibility is explicitly requested;
  Date and Unicode implementations remain unchanged.
- **1092 pass / 237 fail (20 timeouts) / four skips / zero unrun**;
  1333 selected / 1329 executed, **497.09 s / 341284 KiB**. Every other
  per-file status matches the accepted 1090-pass baseline. Dictionary 7/8
  remain passes at 7764.235/9527.487 ms.
- Node overlap: **1058 common / 160 Node-only / 34 guest-only / 77 common
  failures**. Exact outcomes are in matrix column with_declarations_2026_12_11.
- Node and native js_min core, expanded standalone object integration and
  full Test262 (3292/3292, zero failures/timeouts) pass. The new integration
  exposed a predecode operand-addressing bug, fixed with schema-aware accessors
  and cache contract 155. All 820597 default native code bytes remain identical
  to the full-suite image; those earlier receipts are not relabeled.
- Node/js_min/genuine self-build snapshots are byte-identical; 22/22 bounded
  demo/server outcomes, structural GC and all fifteen quick Octane groups pass.
  Both target files additionally pass under the final Win32 executable in Wine.
  This is not a new full-stock/cscript/mishmashvm acceptance sweep. See
  [implementation and receipts](guest_vm/LEGACY_WITH_DECLARATIONS.md).

### Packed-analysis working point, 2026-12-10 (5dcb43b, acceptance pending)

- Fixes the PdfJS compiler-scratch RSS regression found during the sweep:
  fixed work peaks at **125068 KiB**, versus retained baseline **125120 KiB**
  and preceding candidate **180772 KiB**. Node core passes 15 programs /
  324 assertions. Source Node build is 5.35 s / 320592 KiB.
- Fresh full UTC ECMA: **1089 pass / 240 fail (21 timeouts) / four skips /
  zero unrun**, **524.46 s / 335400 KiB**. Sole changed filename:
  ecma_5/Object/15.2.3.6-dictionary-redefinition-8-of-8.js times out.
  This run is **not accepted as pass-set parity**. An adjacent retained-image
  control also times out, then the fixed image passes in 9830.711 ms under
  the ordinary watchdog. Keep all observations, not just the passing rerun.
- No new ECMA pass is claimed. The accepted matrix remains the complete
  f202fa4 result below. Post-fix Test262 passes 3292/3292, zero failures or
  timeouts, 355.57 s / 303352 KiB. Native js_min core, four-way snapshot byte
  identity and 22/22 bounded demo/server outcomes also pass. Post-fix structural
  GC and all fifteen quick Octane groups pass. A stock PdfJS confirmation
  scores 998 at 123772 KiB RSS, restoring baseline memory. The complete stock
  table in the throughput work log belongs to f202fa4, not these quick runs.
  A subsequent **fresh 15/15 full-stock sweep on 5dcb43b**, cscript build identity
  and Linux/Win32 mishmashvm bootstrap passes are recorded separately in
  [FULL_VALIDATION_2026-12-10.md](FULL_VALIDATION_2026-12-10.md). See those logs for
  timing/RSS comparisons and the unchanged accepted matrix. The ECMA throughput
  objective is not complete.

### Throughput working point, 2026-12-10 (contract 154)

- Shared basic-block layout, compact intrinsic call-policy metadata, direct
  String-handler dispatch and separate character access are implemented.
  JSON parsing avoids unnecessary keyword slices and exact-integer token
  conversion allocations. See [the work log](guest_vm/ECMA_EXECUTION_THROUGHPUT.md).
- Node and native js_min core both pass 15 programs / 324 assertions, and
  standalone language plus 12-file/908-assertion JSON integration pass.
- Full UTC executable run: **1090 pass / 239 fail (20 timeouts) / four skips /
  zero unrun**, **490.85 s / 381348 KiB**. Every filename retains its previous
  status; the existing handler_packing_blocking_2026_12_04 matrix column also
  represents this checkpoint. **No new ECMA passes are claimed.** Dictionary
  7/8 remain passes at 8055.160/9643.671 ms; 1–6 and huge JSON still time out.
- Node, js_min and genuine self-hosted snapshot builds are byte-identical.
  Full Test262 passes 3292/3292. Structural GC passes, as do 14/14 integration
  and 22/22 bounded demo/server outcomes across loader/executable paths.
  Packaging snapshots are absent during the executable phases. All fifteen
  full-stock Octane groups pass. This is not a long demo soak; see the work
  log for individual scores and performance/memory comparison limitations.

### Handler-local packing and blocking supervisor, 2026-12-04

- Full source-absent executable: **1090 pass / 239 fail (20 timeouts) /
  four existing skips / zero unrun**. Exact per-file results are retained
  in `handler_packing_blocking_2026_12_04`; no accepted passes lost or gained.
  Node overlap stays **1056 common / 162 Node-only / 34 guest-only**.
- **506.55 s / 341412 KiB** versus preceding 497.46 s / 381476 KiB:
  about 1.8% more elapsed time and 10.5% lower observed peak RSS. These are
  not controlled universal speed/memory claims. No watchdog or skip changes.
- Dictionary 7/8 pass in **8225.341 / 9575.575 ms**. The large-formal test
  FunctionObjects/15.3.1.1-3.js passes in **8750.042 ms**. Partitions 1--6
  still time out: no new standard-language passes are claimed.
- The earlier complete candidate with the old polling supervisor records
  **1088 pass / 241 fail / four skips**, 534.18 s / 335268 KiB. Its two
  watchdog losses remain in raw column `handler_packing_polling_2026_12_04`;
  the subsequent full result is not a replacement of selected failures.
- Test262 passes **3292/3292**; core passes 15 programs / 324 assertions.
  Node/js_min/genuine self-build snapshots are byte-identical; bounded GC,
  FFI, frontend, context, demo/server and all fifteen Octane quick groups pass.
  Full stock Mandreel remains 339; CodeLoad remains 101. Alternating Splay
  measurements and build/RSS observations are retained in the work log.
  No new full-stock all-group sweep or fresh Windows acceptance is claimed.
  See [the design and measurement log](guest_vm/ECMA_HANDLER_REGISTER_PACKING.md).

### Lazy compiler argument metadata, 2026-12-04

- Full source-absent executable, implementation `05bead5`, native contract
  153: **1090 pass / 239 fail (20 timeouts included) / four existing skips /
  zero unrun**, **497.46 s / 381476 KiB**. All 1333 outcomes are retained
  in matrix column `lazy_arguments_2026_12_04`.
- Exact comparison with the preceding accepted checkpoint: **zero lost,
  zero gained, zero other status changes**. Node overlap remains **1056
  common / 162 Node-only / 34 guest-only**; no new language coverage claimed.
- Previous full run: 518.74 s. This observation is about **4.1% faster**;
  dictionary partitions 7/8 pass in **8385.417 / 9077.491 ms**, previously
  9118.118 / 9812.516 ms. FunctionObjects/15.3.1.1-3.js passes in
  **8920.836 ms**, previously 9911.885 ms. Watchdog/skip/limit policies and
  all corpus/harness sources are unchanged. These are unpaired full-run
  timings, not a universal speedup claim.
- Node and js_min core and Node/js_min/self-hosted snapshot identity pass.
  Full Test262, Octane, applications and Windows compatibility validation
  subsequently completed. See the
  [allocation/build work log](guest_vm/COMPILER_ARGUMENT_METADATA_2026-12-04.md).

### Allocator-authority checkpoint restores pass parity, 2026-12-04

- Full serial contract-153 executable: **1090 pass / 239 fail (20 timeouts
  included) / four existing skips / zero unrun**, 518.74 s / 381604 KiB.
  Matrix column `allocator_authority_2026_12_04` retains all 1333 outcomes.
- Exact file comparison to accepted 150: **zero lost, zero gained, zero other
  status changes**. The two watchdog regressions of the earlier 152 candidate
  are restored: dictionary partitions 7/8 pass in 9118.118 / 9812.516 ms.
  FunctionObjects/15.3.1.1-3.js passes in 9911.885 ms; it remains marginal.
- Node overlap remains **1056 common / 162 Node-only / 34 guest-only**. This
  is restoration and architectural cleanup, not additional language coverage.
- Accepted 150 took 512.61 s / 381344 KiB. The current complete measurement
  is 1.2% slower; do not describe it as a whole-suite speedup. No retry replaces
  a raw full-run outcome; the failed earlier candidate column stays visible.
- Full Test262 passes 3292/3292; all eleven demo/server gates pass on both
  launchers, and seven program gates pass through the normal snapshot loader.
  Native structural GC passes. Fourteen non-RegExp groups complete stock
  Octane, RegExp passes quick correctness, and independent/self-hosted builds
  are byte-identical. See [complete scope and performance notes](FULL_VALIDATION_CONTRACT153_2026-12-04.md),
  including the 2.6% nearby Test262 slowdown; no universal performance-neutral
  claim. Receipts:
  artifacts/ecma-authority153b-ecma-full.*, -gc.* and -stock-Mandreel.*.

### Unaccepted contract-152 candidate, 2026-12-04

- Complete executable run: **1088 pass / 241 fail (22 timeouts included) /
  four existing skips / zero unrun**, 533.24 s / 381352 KiB. All 1333 raw
  statuses are retained in matrix column `candidate152_2026_12_04`.
- No gains; the only lost accepted passes are dictionary-redefinition
  partitions 7 and 8, both watchdog timeouts. Node overlap is 1054 common /
  164 Node-only / 34 guest-only. Contract 150 remains the accepted matrix;
  the prototype is not presented as a no-regression implementation.
- FunctionObjects/15.3.1.1-3.js passes in 9839.646 ms. Constructor variant
  15.3.2.1-3.js passes in 5333.045 ms. Nearby full-harness diagnostic controls
  for dictionary 7 complete in 9099.786 ms on retained 150 versus 10710.384
  ms on the candidate, with 98929341 instructions on each. The diagnostic's
  20-second measurement limit does not replace default-watchdog results.
- Receipts: artifacts/ecma-boolean152-full.* and
  artifacts/ecma-followup-{slot-hints,boolean152}-dictionary7.*. No corpus,
  production harness, watchdog, instruction-limit or skip-policy changes.

### Shared direct-eval policy and validated slot hints, 2026-12-03

- Contract 150, full serial UTC executable: **1090 pass / 239 fail
  (20 timeouts included) / four existing skips / zero unrun**. Three gained
  passes, zero lost passes against contract 149. Exact per-file outcomes:
  `eval_completion_hints_2026_12_03` in ECMA_TEST_RESULTS.tsv.
- Node overlap: **1056 common / 162 Node-only / 34 guest-only**. Gains:
  ecma/FunctionObjects/15.3.1.1-3.js, 15.3.2.1-3.js and 15.3.5-1.js.
- Process **512.61 s / 381344 KiB**, harness **512335.958 ms**.
  Dictionary partition 8 passes in 9960.735 ms, still marginal against the
  unchanged 10-second watchdog. No retries substituted for full-run results.
- Full Test262: 3292/3292. Seven program gates and eleven demo/server gates
  pass. Stock Octane and cross-host build gates are still running; their
  completion is not implied by this checkpoint. Executable checks use an
  absent source snapshot pathname. Corpus and harness policy are unchanged.
- Receipts: ignored artifacts/ecma-slot-hints-ecma-full.log and .time.

### Reusable-space accounting, complete run, 2026-12-03

- Contract 149, full serial UTC executable: **1087 pass / 242 fail
  (23 timeouts included) / four existing skips / zero unrun**. All 1333
  per-file outcomes are recorded in `growth_accounting_2026_12_03` in
  ECMA_TEST_RESULTS.tsv. Compared with contract 148: one gained pass,
  **zero lost passes**. Node overlap: **1053 common / 165 Node-only /
  34 guest-only**; parity is not yet complete.
- Gain: `ecma_5/Object/15.2.3.6-dictionary-redefinition-8-of-8.js`,
  **9897.973 ms**. Partition 7 passes in **8478.609 ms**. Partition 8
  remains close to the unchanged 10-second watchdog; no retry replaced
  the first-run result.
- Harness **513833.230 ms**; process **515.59 s / 381348 KiB**. Previous
  full run: 541.44 s / 529620 KiB. These unpaired observations show lower
  elapsed time and resident peak, not proof of a universal speedup.
- Full Test262 passes 3292/3292. The seven program gates and eleven
  demo/server gates also pass on this exact executable image. Stock Octane
  and clean Linux/Windows mishmashvm bootstraps remain in progress.
- Receipts: ignored artifacts/recheck149-ecma.log and .time. Source snapshot
  pathname absent before this suite started; no corpus, harness, timeout,
  instruction limit or skip-policy changes.

### Shared eval / stateless traversal, complete run, 2026-12-02

- Contract 148, full serial UTC source-absent executable: **1086 pass /
  243 fail (24 timeouts included) / four existing skips / zero unrun**.
  All 1333 individual statuses match contract 147: zero gained or lost passes.
  Raw column: `stateless_visitor_2026_12_02`. Node overlap remains
  **1052 common / 166 Node-only / 34 guest-only**.
- Harness **541157.436 ms**; process **541.44 s / 529620 KiB**. Intermediate
  contract 147: 563.84 s / 529600 KiB; earlier contract 145: 528.82 s /
  529568 KiB. The intermediate slowdown is largely recovered, not described
  as a new suite-wide speedup over contract 145. The dictionary-8 raw watchdog
  failure remains; dictionary-7 passes in 8979.579 ms.
- Full Test262 remains 3292/3292. All 15 Octane quick groups, seven program
  gates and eleven demo/server gates pass. Source snapshot pathname is absent
  for executable checks, and the normal js_runner loader also passes expanded
  language integration. RegExp quick RSS is an open controlled investigation;
  correctness results do not clear that memory concern. No corpus, harness,
  skip policy or timeout changed.
- Receipts: artifacts/parity-visitor148-ecma-full.log and .time; see
  guest_vm/docs/ecma-parity-work.md for paired performance controls and build
  identities. No generated binaries or source snapshots are checked in.

### Native eval and environment storage checkpoint, 2026-12-02

- Complete contract-147 UTC run: **1086 pass / 243 fail (24 timeouts
  included) / four existing skips / zero unrun**. Every individual status
  matches contract 145; zero gained or lost passes. Raw column:
  `native_eval_2026_12_02`. Node overlap remains 1052 common / 166 Node-only /
  34 guest-only. No corpus, harness, skip or timeout changes.
- Harness 563482.416 ms; process **563.84 s / 529600 KiB**. Previous full
  process: 528.82 s / 529568 KiB. The higher timings, including heavy descriptor
  cases, are not dismissed as noise; a controlled performance comparison is
  pending. Receipts: artifacts/parity-native-eval147-ecma-full.log and .time.
- Review after the run confirmed that bound eval resolved through with can
  inherit the direct-call marker incorrectly. This standard-language forwarding
  edge needs correction before final acceptance; it is not hidden by this
  unchanged corpus pass set.

- Contract 147 implements standalone direct eval through the installed guest
  compiler and native bytecode continuations. No host parser or source cache
  is introduced. Strict/sloppy scope, declarations, escaping closures, with/
  catch and compiler/runtime exception unwinding pass normal integration and
  the same integration under 124 native stress collections.
- Fixed a separate storage alias between eval bindings and detached arguments.
  The bitmap now has its own traced environment field. Both operation orders
  remain live through the bounded GC workload; both hosts pass 30 structural
  audits under an 8 MiB guest heap cap.
- Focused unchanged ECMA selection: 34 pass / one existing newGlobal failure /
  zero timeouts over 35 files, 20034.242 ms. No new corpus pass is claimed.
  Node core passes 15 programs / 324 assertions. Broader regression and build
  checks are in progress; the complete contract-147 denominator is recorded
  above. The focused integration is not itself an extra corpus pass.

### Eval declaration storage checkpoint, 2026-12-02

- Fixed declarative overlays inheriting Object.prototype. Expression-only
  eval and redeclarations of existing slots no longer allocate an overlay;
  native-created environments recover their slots from their program layout.
- Node and js_min core suites each pass 15 programs / 324 assertions. A
  controlled run with the preceding declaration helper fails the new existing
  integration assertion: expected the global toString, got `[object Undefined]`.
- Fresh standalone executable, source snapshot absent: 34 pass / one existing
  failure / zero timeouts over all 35 selected eval/global/strict-arguments
  files. Every file matches its last complete-run status. The existing failure
  requires SpiderMonkey's `newGlobal`, not a new ES5.1 regression. No external
  test, skip policy or timeout changed.
- This is a focused check, not a new whole-suite denominator. The complete
  1086 / 243 / four-skip result below remains the latest full measurement.
  At this earlier checkpoint, standalone direct eval inside functions was
  still an implementation gap; the contract-147 continuation above addresses
  it. The plan and chronological receipts are in guest_vm/docs/ecma-parity-work.md.
- Receipts: artifacts/parity-eval-scope-{core,jsmin,ecma,old-control}.log.

### Private append tails, complete run, 2026-12-02

- Contract 145, full serial UTC source-absent executable: **1086 pass /
  243 fail (24 timeouts included) / four existing skips / zero unrun**.
  Raw column: `private_tails_2026_12_02`. All 1333 selected files retain
  individual statuses; no retries replace raw outcomes.
- Versus contract 143: **one lost watchdog pass, no other pass changes**.
  `ecma_5/Object/15.2.3.6-dictionary-redefinition-8-of-8.js`, previously
  9924.806 ms, now reaches the 10-second watchdog. Partition 7 still passes
  in 8387.206 ms. This is not hidden as a successful retry; more performance
  margin is needed before calling that resource case resolved.
- Both replacement resource gains remain passing. Versus contract 141,
  that is two gained passes and no lost passes. Exact Node overlap:
  **1052 common / 166 Node-only / 34 guest-only**.
- Harness **528528.392 ms**; process **528.82 s / 529568 KiB peak RSS**.
  Preceding full run: 529.55 s / 530204 KiB, effectively unchanged.
  Corpus, skips and watchdog remain unchanged. Receipts:
  `artifacts/parity-direct-ecma.log` and `.time`.
- Lazy, geometrically grown private tails fix the intermediate RegExp memory
  regression while preserving immutable old versions. RegExp quick passes in
  **64.19 s / 185856 KiB**, fresh retained control **68.86 s / 187392 KiB**.
  Node/self/js_min snapshots are bit-identical. Node build **5.45 s /
  328528 KiB**; js_min **97.30 s / 316684 KiB**; genuine self **80.10 s /
  485872 KiB**. See the implementation work log for control provenance and
  the intermediate 6.5% self-build regression fixed by the balanced-block case.
- Both-backend bounded GC passes; contract-144 both-host core and contract-145
  Node core pass. Final Test262 **3292/3292**, all fifteen Octane quick groups,
  all seven program gates and all eleven demo/server gates pass. The actual
  source snapshot pathname was absent for those executable checks. Those
  checks do not erase the dictionary watchdog result or imply stock Octane
  scores. Receipts: `artifacts/parity-direct-{test262,octane-*,programs,apps}*`;
  RegExp's separate memory-gate receipt is `parity-direct-RegExp.*`.

### Immutable string blocks, complete run, 2026-12-02

- Contract 143, full serial UTC executable run: **1087 pass / 242 fail
  (23 timeouts included) / four existing skips / zero unrun**. All 1333
  selected files have raw statuses in `string_forest_2026_12_02` in
  ECMA_TEST_RESULTS.tsv. The executable's actual source snapshot pathname
  was absent throughout the run.
- Exact comparison against `compiler_policy_2026_12_02`: **three gained
  passes, zero lost passes**. Gains: `ecma_5/RegExp/regress-617935.js`,
  `ecma_5/String/replace-math.js`, and
  `ecma_5/Object/15.2.3.6-dictionary-redefinition-8-of-8.js`.
  The first two were already passing in the intervening focused follow-up;
  dictionary partition 8 is the additional gain in this full run.
  Its **9924.806 ms** result is close to the 10-second watchdog, so it is
  recorded as a raw pass, not as a robustly resolved performance problem.
- Exact Node overlap: **1053 common / 165 Node-only / 34 guest-only**.
  Date and Unicode remain postponed. This does not complete the requested
  parity task; legacy extensions and resource-limit failures are distinguished
  from missing standard ES5.1 semantics in the implementation work log.
- Harness **528128.695 ms**; process **529.55 s / 530204 KiB peak RSS**,
  versus **562.97 s / 529716 KiB** for the preceding complete run. About
  5.9% less elapsed time, essentially unchanged peak RSS, single observations.
  Neither watchdog nor skip policy changed. Receipts:
  `artifacts/parity-forest-ecma.log` and `.time`.
- Proper AVL block joining replaces the old unbounded-depth rotation scheme.
  Rank-ordered immutable block forests avoid copying a search path on every
  append; a bounded short tail coalesces small additions. The expanded 8 MiB
  GC stress run and both host core suites pass. Broader follow-up validation
  and cross-host snapshot identity checks are still in progress.

### Further focused String gains, 2026-12-02

- Two additional Node-passing resource files now pass under the unchanged
  ten-second watchdog: `ecma_5/RegExp/regress-617935.js` (**1016.912 ms**) and
  `ecma_5/String/replace-math.js` (**985.077 ms**).
- The 145-file String/RegExp selection reports **130 pass / 13 fail / two
  existing skips / zero unrun**, one timeout included in failures, **51608.645
  ms** overall. Exact comparison with the last full matrix: **two gained
  passes / zero lost passes**. The actual source snapshot pathname was absent
  for this final focused executable run and the following Octane checks.
- This is a focused follow-up, **not a new complete-suite total**. The raw full
  matrix column below stays unchanged at 1084/245; no retry results are mixed
  into it. A complete follow-up run will be recorded as a separate column.
- Replacement strings are normalized once and literal templates shared across
  matches. Checked builders throw a catchable RangeError for unrepresentable
  expansion, without flattening a large representable shared rope. The
  structured compiler now shares realm/receiver resolution instead of using
  destroyed cached embedding handles. See guest_vm/docs/regexp-and-string.md
  and guest_vm/docs/ecma-parity-work.md for implementation and test provenance.
- Both core hosts pass after the context repair; the final checked-builder
  follow-up passes Node core and fresh js_min observable conversion checks.
  All fifteen Octane quick groups pass on the final byte-identical image;
  the five relevant groups were not unnecessarily rerun. The native
  interpreter machine-code section is byte-identical to the complete-suite
  checkpoint; this is not a new native interpreter dispatch optimization.
- Fresh Node/js_min/genuine-self snapshots are bit-identical, **8078504 bytes**,
  SHA-256 `c2413acd721d568cc08b260c8eb00958b9188f5be8f2edb185e39cda076af716`.
  Builds: **5.84 s / 316184 KiB**, **96.87 s / 305252 KiB**, **84.90 s /
  485712 KiB** respectively. Final bounded GC, all seven program gates and
  all eleven demo/server gates pass with the source snapshot pathname absent.
  See the work log for exact scope and unpaired performance caveats.

### Global/eval ownership and shared execution compilation, 2026-12-02

- Contract 141, full serial UTC executable: **1084 passed / 245 failed
  (26 timeouts included) / four existing skips / zero unrun**. All 1333
  selected files have raw statuses in `compiler_policy_2026_12_02` in
  ECMA_TEST_RESULTS.tsv. No retries replace full-run outcomes.
- **Nine gained Node-passing files, zero lost passes** versus the retained
  contract-136 `with_native_2026_12_01` column: octal-001,
  adding-global-var-nonextensible-error, eval-01,
  proto-property-change-writability-set, both exhaustive global indirect-eval
  files, function-definition-eval, regress-bug632003 and assign-to-callee-name.
  The matrix contains their full corpus-relative names.
- Exact Node overlap: **1050 common / 168 Node-only / 34 guest-only**.
  Node-only includes 81 Date-directory files, 46 extension-directory files
  and 41 other files. The latter still includes Date assertions outside Date
  directories and four Unicode files; directory filtering is not feature
  classification. See guest_vm/docs/ecma-parity-work.md for scope and remaining
  resource/legacy issues. The requested non-Date/non-Unicode parity work is
  not complete.
- Process **562.97 s / 529716 KiB**, harness **559522.520 ms**, versus
  554.55 s / 529660 KiB at contract 136. Approximately 1.5% longer elapsed
  with essentially unchanged peak RSS and nine more successful files.
  This is an unpaired observation, not a claimed performance improvement.
- Full Test262: **3292/3292 passed**, zero failures/timeouts/unrun;
  **393.82 s / 578568 KiB**. See TEST262_STATUS.md for the slower timing and
  retained-image lexical control. All fifteen Octane quick correctness groups
  pass, including Mandreel; these are not fresh stock-duration scores.
- Node/js_min core, all seven standalone program gates and all eleven
  demo/server gates pass. Source snapshot pathname was absent for executable
  application/program gates. Bounded GC: 30 audits / 148537 edges / 254
  property-index audits / 84 embedding collections, maximum bump 441664
  under an 8 MiB cap, no detected corruption.
- Node/js_min/genuine-self snapshots are bit-identical, **8074024 bytes**,
  SHA-256 `59a62d218f2a6e66ac2b6e59830ac9ec8e120dbf00c294e46df80c3642f65c5d`.
  Build timing/RSS and code/heap size tradeoffs are recorded in
  guest_vm/docs/ecma-parity-work.md. In particular, js_min build peak RSS
  falls about 26%, but its observed elapsed time increases about 6.6%.
  Final source builds include an equivalent WORD_BYTES spelling cleanup after
  the broad candidate gates; the final executable performed this full ECMA run.
  No new Wine/WSH/mishmashvm or stock-score run is claimed.

### With references and native named operations, 2026-12-01

- Contract 136, full serial UTC executable repeat: **1075 passed / 254 failed
  (26 timeouts included) / four existing skips / zero unrun**. Process
  **554.55 s / 529660 KiB**, versus 555.44 s / 529564 KiB at contract 134.
  The exact raw column is `with_native_2026_12_01`.
- Six gained files: `ecma/ExecutionContexts/10.1.4-10.js`,
  `ecma/ExecutionContexts/10.2.2-2.js`, `ecma/GlobalObject/15.1.2.1-2.js`,
  `ecma/Statements/12.10-1.js`, `ecma/Statements/12.10.js`, and
  `ecma_2/Statements/try-006.js`. All six pass the retained Node reference.
- One lost full-run pass: dictionary-redefinition partition 8 hit the unchanged
  ten-second watchdog. The first candidate also timed out; both raw columns
  retain the failure. Focused candidate partitions 7/8 pass in 8237.638 /
  9540.832 ms. A fresh focused pre-change baseline partition 8 passes in
  **9995.389 ms**. These observations show fragile watchdog headroom, not proof
  that the full-run failure is resolved; retries do not replace matrix results.
- Exact Node parity: **1041 common / 177 Node-only / 34 guest-only**.
  Node-only includes 46 extension-directory files, 81 Date-directory files,
  and **50 other files**. Unicode and extensions were not implemented here.
- The architecture, scope ownership fix, native continuation widths and remaining
  native-only direct-eval limitation are documented in
  guest_vm/docs/with-references.md. Full Test262 passes **3292/3292** in
  **327.74 s / 578756 KiB**, all fifteen Octane quick correctness groups pass,
  and all seven standalone program plus eleven demo/server gates pass with
  the source snapshot pathname absent. Node core passes 15 programs / 321
  assertions. Bounded GC: 30 audits, 145271 edges, 254 property-index audits,
  84 embedding collections, maximum bump 460168 under an 8 MiB cap, no
  corruption detected. js_min core also passes 15 programs / 321 assertions,
  shell command-line checks and context multiplexing.
- Node/js_min/genuine-self-build snapshots are bit-identical: **8104496
  bytes**, SHA-256
  `544ef7210ba256a4008b04420f21dcae44f28aabdb4afcf0238f6a973371df1c`.
  Growth: 43064 bytes (0.53%). Build observations: Node **5.29 s / 328888
  KiB**, js_min **100.42 s / 388456 KiB**, self-hosted **82.91 s / 508968
  KiB**, versus 5.36/97.20/83.80 s previously. The js_min observation is about
  3.3% slower; Node/self-build are not slower. These are unpaired measurements,
  not evidence of a general performance improvement. No fresh Wine, WSH,
  mishmashvm or full-stock Octane run is claimed.

### Call setup and program-owned register images, 2026-12-01

- Contract 134, full serial UTC executable run: **1070 passed / 259 failed
  (25 timeouts included) / four existing skips / zero unrun**.
  Process **555.44 s / 529564 KiB**, harness **555131.712 ms**, versus
  586.39 s / 529584 KiB at the preceding checkpoint. Roughly 5% less total
  elapsed time, with essentially unchanged RSS; unpaired full-run observations.
- **Two gained Node-passing files / zero lost passes**: dictionary-redefinition
  partitions 7 and 8. Full-run times **8588.391 / 9866.139 ms**. Partition 8
  remains close to the unchanged ten-second watchdog. The raw per-file column
  is `call_setup_2026_12_01`; no retries substituted for failures.
- Node parity: **1036 common / 182 Node-only / 34 guest-only**. Excluding
  extension directories leaves **136 Node-only**, including 81 Date-directory
  and **55 outside-Date** files. Exact filenames, not numeric pass equality,
  remain the target.
- Sample-guided design and ownership/invalidation rules are documented in
  guest_vm/docs/call-setup-refactor.md. No test-specific shortcut or extra
  threads. Node core passes 15 guest programs / 321 assertions, including the
  existing program-edit/GC check. Seven standalone program gates pass with
  the snapshot pathname absent. Bounded GC: 30 audits / 144401 edges / 254
  property-index audits / 84 embedding collections, 8 MiB cap, maximum bump
  458960; no corruption detected (previous maximum bump 432840).
- Raw receipts: ignored artifacts/call-setup-ecma.*, call-setup-core.log and
  call-setup-programs*. Follow-up full Test262 **3292/3292**, zero failures or
  timeouts, **347.52 s / 578528 KiB** versus 362.44 s / 578368 KiB. Both Node
  and js_min core pass. All eleven demo/server gates and fifteen Octane quick
  correctness groups pass. Stock Richards **99.6** versus nearby control 97.0;
  this is not a new full-stock all-Octane score run.
- Final Node/js_min/genuine-self-build snapshots are bit-identical:
  **8061432 bytes**, SHA-256
  `87578792d37cfb07f6ba17c1fa7aa04633e122a1331adab497c26fc7272917ce`.
  Snapshot growth **111616 bytes (1.40%)**. Final Node build **5.36 s /
  336316 KiB** versus 5.37 s / 330920 KiB; js_min **97.20 s / 383728 KiB**
  versus 97.04 s / 379904 KiB; self-build **83.80 s / 502844 KiB** versus
  90.30 s / 500860 KiB. These are unpaired timing/RSS observations.
- Intermediate js_min builds were slower: **101.92 / 100.70 s**, both
  384576 KiB. A further compiler cleanup classifies statement calls once,
  rather than repeatedly traversing the same callee/type/arity AST fields;
  it removes thirty net source lines and restores the observed source-build
  time. The final native interpreter/collector code is **731028 byte-identical
  bytes** to the full-suite-tested `163fa22` image (SHA-256 `31f9b091...ce289`).
  Final Node core, hello/JSON and all three build paths pass; the complete
  native suites were not needlessly repeated after that compiler-only change.
  Final executable hello/JSON run with its source snapshot pathname absent.
  No fresh Wine/WSH/mishmashvm run is claimed for this checkpoint.

### Builtin singleton class identity, 2026-12-01

- Contract 133, complete serial UTC executable run: **1068 passed / 261
  failed (27 timeouts included) / four existing skips / zero unrun**.
  Process **586.39 s / 529584 KiB**, harness 586064.421 ms. Previous full
  run: 565.31 s / 529560 KiB. These are unpaired observations.
- Four gained files: `ecma/ObjectObjects/15.2.4.2.js` and
  `ecma/String/15.5.4.7-2.js`, `15.5.4.8-1.js`, `15.5.4.9-1.js`.
  Only the first passes the retained Node reference; the other three still
  fail that control. This is not four Node-parity gains.
- One full-run timeout loss: dictionary-redefinition-7-of-8. Serial focused
  control/candidate repeats both pass: **9635.540 / 9734.271 ms** under the
  unchanged ten-second watchdog. The old accepted observation was 8966.388
  ms. Headroom remains fragile; the full-run failure is retained, not replaced
  with the retry. Full matrix: **1034 common / 184 Node-only / 34 guest-only**.
- Math and JSON now carry internal class flags, read by both portable and
  native Object.prototype.toString. No inference from public names,
  prototypes or constructors, no added per-object payload and no host
  language callback. The string-support inventory reserves its size from
  the shared class-name table. Date is unchanged; the Math assertions in
  `15.5.4.6-2.js` pass but its existing Date-format assertion still fails.
- `class_tags_2026_12_01` in ECMA_TEST_RESULTS.tsv preserves all 1333 raw
  outcomes. Raw receipts: ignored artifacts/class-tags-ecma.*, plus
  class-tags-control-dict7.log and class-tags-repeat-dict7.log.
- Node core: 15 guest programs / 321 assertions, context and demo-path gates
  pass. Seven standalone program gates (including bounded GC corruption
  checks, frontend, raw FFI and demo8 I/O) pass with the source snapshot
  pathname absent. All eleven demo/server gates also pass, including demo8
  garage/free-drive paths, as do JSON 12/12 files (908 assertions).
- Full Test262: **3292/3292**, zero fail/timeout/unrun; process **362.44 s /
  578368 KiB**, harness 361700.884 ms. Previous 355.05 s / 578424 KiB.
  Logs: ignored artifacts/class-tags-test262.*, class-tags-programs* and
  class-tags-apps*. No C, demo or external corpus modifications.
- Final Node/js_min/genuine-self-build snapshots are bit-identical:
  **7949816 bytes**, SHA-256
  `58e6c051ddd227f763faa6d0bdf780bb8c5b64c20e13b97aa5dd7a5641624608`.
  Node **5.37 s / 330920 KiB**, js_min **97.04 s / 379904 KiB**,
  self-build **90.30 s / 500860 KiB**. Previous observations were 5.81 s /
  319588 KiB, 96.55 s / 383412 KiB, 87.73 s / 500900 KiB respectively.
  The only source difference between the suite-tested image and final build
  is comment wrapping; all **729821 native-code bytes** compare identical.
  Follow-up serial Octane quick correctness: **15/15 groups pass**, including
  RegExp, Mandreel/latency, PdfJS, Gameboy, zlib and Typescript. Logs use
  artifacts/class-tags-octane-*.log. These are not fresh stock scores.

### Apply, calling contexts and free-index summaries, 2026-11-30

- Contract 132, complete serial `TZ=UTC` executable run: **1065 passed /
  264 failed (26 timeouts included) / four existing skips / zero unrun**.
  All 1333 selected filenames are accounted for; no corpus or limit changes.
- Against `handoff_2026_11_30`: **eleven gained passes / zero lost passes**.
  All eleven gains pass Node: the two Function.apply files,
  `eval-native-callback-is-indirect.js`, dictionary-redefinition-7-of-8,
  middle-redefinition-1 through 6-of-8, and redefinition-2-of-4. The appended
  `apply_2026_11_30` column retains every per-file outcome.
- Node overlap: **1034 common / 184 Node-only / 31 guest-only**. Excluding
  extension directories leaves **138 Node-only**: 81 Date-directory and
  **57 outside-Date** gaps. Directory filters are not semantic classifications.
- Harness **565018.434 ms**; process **565.31 s / 529560 KiB**, preceding
  607.63 s / 529576 KiB. Full Test262 passes 3292/3292, process **355.05 s /
  578424 KiB**, preceding 407.90 s / 578372 KiB. These are unpaired observations,
  not a claim that all timing differences come from this feature batch.
- Node core and bounded GC audit pass. Follow-up `4823783` aligns portable
  scratch publication and restores Node/js_min/self-build snapshot identity.
  Final core, seven program gates, eleven demo/server gates, JSON 12/12 and
  all fifteen Octane quick correctness groups pass. Native-code bytes remain
  identical after alignment; the full suite receipt above is from the earlier
  `33943d1` image, not a claimed repeat of the final artifact. Detailed design, the
  rejected candidate and its resolved regressions are in
  guest_vm/docs/apply-bringup-notes.md. Raw receipts use ignored
  artifacts/apply-accept-*.

Final image: 7947408 bytes, SHA-256
`ce479fed6762374542956bd3dfab0882858c9c509d8b061196f5742a7fa262f7`.
Native instruction/collector code: 729753 unchanged bytes. Source builds:
Node **5.81 s / 319588 KiB**, js_min **96.55 s / 383412 KiB**, genuine
self-build **87.73 s / 500900 KiB** (previous self-build 94.46 s / 499340 KiB).
These are recorded observations, not paired pre-feature build comparisons.
Final stock CodeLoad **89.2 / 31.79 s / 287616 KiB**, previous 88.6 /
32.10 s / 287104 KiB. This is not a fresh full-stock all-Octane score run.

### Register locals and compiled free-index handoff, 2026-11-30

- Complete serial `TZ=UTC` Linux executable: **1054 passed / 275 failed
  (34 timeouts included) / four existing skips / zero not run**; all 1333
  selected files accounted for. No corpus, harness or limit changes.
- Exact comparison against `ad19195`: **five gained passes / zero lost**.
  `15.2.3.6-middle-redefinition-{7,8}-of-8.js` and
  `15.2.3.6-redefinition-{1,3,4}-of-4.js` now finish under the unchanged
  ten-second watchdog. The last two near-threshold observations (9.91 and
  9.80 seconds for redefinition 1 and 3) still need more headroom; these
  receipts do not establish reliable timing on every machine.
- All five gains pass Node. Node overlap is **1023 common / 195 Node-only /
  31 guest-only**. Excluding extension directories leaves **149 Node-only**,
  including 81 Date-directory and **68 outside-Date** gaps. These directory
  filters do not classify every remaining test as standard ES5.1.
- Harness **605935.166 ms**; process **607.63 s / 529576 KiB**, versus
  631.06 s / 529524 KiB at the preceding semantic checkpoint. The appended
  `handoff_2026_11_30` TSV column preserves all 1333 per-file outcomes.
- Full Test262 remains **3292/3292**. Node/js_min core checks passed before
  the handoff follow-up, and final Node core checks pass. All seven standalone
  program gates and eleven graphical/HTTP gates pass with the source snapshot
  moved aside. Node,
  js_min and genuine self-build snapshots are byte-identical, SHA-256
  `a165c457da5211a1fe8ca887e046793e3b3f751df00988958e9a68a4b5abf729`.
- Receipts: ignored artifacts/ecma-handoff-full.log and .time. Design and
  narrower diagnostic measurements are in
  guest_vm/docs/ecma-node-parity-cleanup.md.

### Standard Error/conversion/label/eval-this batch, 2026-11-29

- Guest `ad19195` / contract 131, full serial `TZ=UTC`: **1049 passed / 280
  failed (39 timeouts included) / four existing skips / zero not run**;
  1333 selected / 1329 executed. Corpus, harness and limits are unchanged.
- Against `af3c405`: **eight gained passes / zero lost passes**, no missing
  or extra files. All eight gains also pass Node. Seven are outside extensions
  directories; the eighth is an incidental standard String receiver fix.
  The appended `ad19195` TSV column records every filename.
- Node overlap: **1018 common / 200 Node-only / 31 guest-only**. Date gap
  remains 81. Excluding extensions directories leaves **154 Node-only**, with
  **73 outside Date**, down from 161/80. Directory filters are not proof that
  every remaining case requires only standard ES5.1 features.
- Harness **630737.369 ms**, process **631.06 s / 529524 KiB**, preceding
  receipt 604.33 s / 529544 KiB. The unpaired time is higher; an adjacent
  control is needed before a performance-parity claim.
- Test262 **3292/3292**. Application/build gates and the separate register-local
  follow-up are pending. Receipts: ignored artifacts/ecma-batch-full.log and
  ecma-batch-test262.log. See guest_vm/docs/ecma-node-parity-cleanup.md.

Gained files:

- ecma/Expressions/11.1.1.js
- ecma_3/Exceptions/15.11.4.4-1.js
- ecma_5/Exceptions/error-property-enumerability.js
- ecma_5/extensions/extension-methods-reject-null-undefined-this.js
- ecma_5/misc/error-undefined-message.js
- ecma_5/misc/explicit-undefined-optional-argument.js
- ecma_5/misc/future-reserved-words.js
- ecma_5/strict/10.4.2.js

### Private-inline return acceptance, 2026-11-29

- Guest `e7779fe` / contract 130, full serial `TZ=UTC`: **1041 passed /
  288 failed (39 timeouts included) / four configured skips / zero not run**;
  1333 selected / 1329 executed. **All 1333 per-file statuses match `af3c405`**,
  with zero gained/lost passes and zero missing/extra files.
- Exact Node overlap remains **1010 common / 208 Node-only / 31 guest-only**;
  outside-Date coverage **917/1044**, gap **127**; Date gap **81**. No corpus,
  harness, instruction limit, timeout or exclusion changes.
- Harness **602516.365 ms**, process **604.33 s / 529544 KiB**; preceding
  compiler candidate **612.30 s / 529472 KiB**, accepted contract-124 receipt
  **609.94 s / 464040 KiB**. Time is lower in these observations, but the
  higher RSS remains explicit; no historical memory-parity claim.
- Original source snapshot pathname absent. Receipts: ignored
  `artifacts/mandreel-private-tail-ecma.log` and `.time`. The retained
  `af3c405` TSV column still describes every current result.

### Bounded accessor-chain acceptance, 2026-11-29

- Guest `3136c32` / contract 130, full serial `TZ=UTC`: **1041 passed /
  288 failed (39 timeouts included) / four configured skips / zero not run**;
  1333 selected / 1329 executed. **Every per-file status matches `af3c405`**;
  zero lost passes, gained passes, missing files or extra files.
- Exact Node overlap remains **1010 common / 208 Node-only / 31 guest-only**;
  outside-Date coverage **917/1044**, gap **127**; Date gap **81**.
- Harness **610521.616 ms**, process **612.30 s / 529472 KiB**. The preceding
  storage candidate was **621.27 s / 529604 KiB**, and the accepted
  contract-124 receipt was **609.94 s / 464040 KiB**. Execution time is close
  to that older receipt, but peak RSS is higher; this is not a memory-parity
  claim. No corpus, harness, limits or exclusions changed.
- Source snapshot pathname absent during executable execution. Receipts:
  ignored `artifacts/mandreel-transitive-ecma.log` and `.time`.
  The retained `af3c405` TSV column still describes every current status.

### Mandreel storage restoration acceptance, 2026-11-29

- Fresh optimized contract-130 executable, serial `TZ=UTC`: **1041 passed /
  288 failed (39 watchdog timeouts included) / four configured skips / zero
  not run**; 1333 selected / 1329 executed. **Every per-file status matches
  `af3c405`**, with no extra or missing files and no gained or lost passes.
- Node parity therefore remains **1010 common / 208 Node-only / 31 guest-only**;
  outside-Date coverage **917/1044**, gap **127**, with **81** Date gaps.
  No corpus, harness, limits or exclusions were changed.
- Harness **619650.090 ms**, process **621.27 s / 529604 KiB**; previous
  recorded run **609.94 s / 464040 KiB**. These individual receipts show
  higher elapsed time and RSS, not a performance improvement claim.
- The executable ran with its source snapshot moved aside. Receipts:
  ignored `artifacts/mandreel-smallpages-ecma.log` and `.time`. The retained
  `af3c405` TSV column describes every current result without alteration.

### Final profiled array/number acceptance, 2026-11-23

- Guest `af3c405` / contract 124, full serial `TZ=UTC`: **1041 passed /
  288 failed (39 timeouts included) / four configured skips / zero not run**;
  1333 selected / 1329 executed. **Every per-file status matches `d5cac4c`**.
  The full batch retains **20 gained passes and zero lost passes** against
  `81d2238`, with no missing or extra files. No corpus/harness/limit changes.
- Exact Node overlap stays **1010 common / 208 Node-only / 31 guest-only**;
  outside-Date coverage **917/1044**, gap **127**. Date gap remains **81**.
- Harness **609644.801 ms**, process **609.94 s / 464040 KiB**. Contract 122:
  607.13 s / 464160 KiB; pre-batch: 619.50 s / 463748 KiB. These are
  individual observations, not a controlled throughput estimate.
- The profile-driven follow-up avoids redundant linked-descriptor scans and
  repeated numeric spelling work without changing formatting or semantics.
  Initial stock PdfJS fell from 830 to 167; the shared lookup fix restores
  808 in the initial final-code probe. The final-code native kernel matches
  that probe byte-for-byte. No benchmark-specific path or demo edit is used.
- Final-image Test262 **3292/3292**, Node/js_min/genuine self-build snapshots
  identical, bounded structural GC and all seven program/eleven demo-server
  gates pass. See [the complete family log](ECMA_FEATURE_GROUPS.md) for scope,
  follow-up host-core validation and selected scored observations.
- Per-file history appends `af3c405` in [ECMA_TEST_RESULTS.tsv](ECMA_TEST_RESULTS.tsv).
  Receipts: ignored `artifacts/ecma-arrays-accepted-ecma.log` and `.time`.

### Array/number feature-family batch, 2026-11-23

- Guest `d5cac4c` / contract 122, full serial `TZ=UTC`: **1041 passed /
  288 failed (39 timeouts included) / four configured skips / zero not run**;
  1333 selected / 1329 executed. Exact comparison with `81d2238`: **20 gained
  passes / zero lost passes / zero missing or extra files**. Every gain also
  passes the retained Node UTC reference; no guest-only gain offsets a gap.
- Exact Node overlap: **1010 common passes / 208 Node-only passes / 31
  guest-only passes**. Date-directory gap remains **81**; outside Date the
  gap falls **147 -> 127**, matching **917/1044** specific non-Date Node passes.
  Corpus, harness, limits and exclusions are unchanged.
- All eleven targeted Array and nine Number/conversion gaps are fixed. Shared
  changes separate uint32 logical array length from dense storage, preserve
  sparse descriptor/truncation semantics, and unify parsing/decimal rounding.
  See [feature inventory and acceptance](ECMA_FEATURE_GROUPS.md),
  [array storage](guest_vm/docs/data-structures.md#arrays-and-arguments), and
  [number conversion](guest_vm/docs/number-conversion.md).
- Per-tree pass/fail: ecma **488/132**, ecma_2 **153/19**,
  ecma_3 **190/35**, ecma_5 **210/102**; timeouts **11/0/1/27**. Harness
  **605263.755 ms**, process **607.13 s / 464160 KiB**; preceding 619.50 s /
  463748 KiB. This is a 2.0% shorter individual observation, not a controlled
  throughput estimate.
- An intermediate density-only write policy caused two large switch tests
  to time out. The initial whole run was stopped, the common storage policy
  was fixed forward, and both pass in this completed rerun (**2.28/2.15 s**).
  No timeout, skip or expected result was changed to recover the passes.
- Per-file history appends `d5cac4c` in [ECMA_TEST_RESULTS.tsv](ECMA_TEST_RESULTS.tsv).
  Receipts: ignored `artifacts/ecma-arrays-budget-ecma.log` and `.time`.
  Broader final-image acceptance is recorded separately as it completes.

### RegExp/String feature-family batch, 2026-11-23

- Guest `81d2238` / contract 119, full serial `TZ=UTC`: **1021 passed /
  308 failed (39 timeouts included) / four configured skips / zero not run**;
  1333 selected / 1329 executed. Exact comparison with `a80c661`: **21 gained
  passes / zero lost passes / zero missing or extra files**.
- **20 gains pass the retained Node UTC reference**; one additional guest-only
  pass is `ecma/String/15.5.4.10-1.js`. Exact parity is now **990 common passes /
  228 Node-only passes / 31 guest-only passes**, versus 970/248/30. The
  Date-directory gap stays **81**; outside Date the gap falls **167 -> 147**,
  matching **897/1044** specific non-Date Node passes. Guest-only passes do
  not offset Node gaps. Corpus, harness, limits and exclusions are unchanged.
- Shared fixes cover repeated-capture reset, split boundaries/separator
  state, replacement references, speculative quantifier parsing, constructor
  and literal validation, and callback-capable String conversion. See the
  [feature inventory and acceptance](ECMA_FEATURE_GROUPS.md) and
  [implementation reference](guest_vm/docs/regexp-and-string.md).
- Per-tree pass/fail: ecma **477/143**, ecma_2 **153/19**,
  ecma_3 **186/39**, ecma_5 **205/107**; timeouts **11/0/1/27**. Harness
  **619193.775 ms**, process **619.50 s / 463748 KiB**; preceding 608.84 s /
  463944 KiB. No overall ECMA speedup is claimed.
- Test262 remains **3292/3292**, but takes **377.86 s** versus 330.24 s:
  eager literal validation introduces a documented timing regression. The
  first broad attempt found two escape-grammar regressions; the shared fix
  passes both exhaustive files and the complete rerun. See
  [Test262 status](TEST262_STATUS.md).
- Cross-host and genuine self-build snapshot identity, all seven standalone
  program gates, all eleven demo/server gates and bounded structural GC pass.
  Self-build **82.27 s**, js_min build **93.28 s**. Selected Octane comparisons
  are mixed, not an all-suite performance-parity claim. Full receipts and
  exact image identity are in the feature inventory.
- The [per-file matrix](ECMA_TEST_RESULTS.tsv) appends `81d2238` and preserves
  every historical column. Ignored logs: `artifacts/ecma-groups-final-ecma.*`.

### Standard enumeration and Node filename-parity checkpoint, 2026-11-22

- Guest `a80c661` / contract 118, full serial `TZ=UTC` run: **1000 passed /
  329 failed (39 timeouts included) / four configured skips / zero not run**;
  1333 selected / 1329 executed. **Three gained passes / zero lost passes /
  zero missing or extra files** versus the contract-117-equivalent retained
  filename matrix. Gains: `ecma/Statements/12.6.3-1.js`,
  `ecma_2/Statements/forin-001.js`, and
  `ecma_5/Array/splice-suppresses-unvisited-indexes.js`.
- Fresh direct Node UTC control: **1218 passed / 111 failed / four skips /
  zero timeouts / zero unrun**, 132.43 s / 162664 KiB. Default Node timeout
  remains uncapped; all corpus and skip policies are unchanged.
- All three guest gains pass Node. Exact parity: **970 common passes /
  248 Node-only passes / 30 guest-only passes**. Date-directory gap remains
  **81**; non-Date gap decreases **170 -> 167**, matching **877/1044**
  specific non-Date Node passes. Guest-only passes do not offset Node gaps.
- Updated [the per-file matrix](ECMA_TEST_RESULTS.tsv) with both fresh Node
  and guest columns, preserving all historical columns. Implementation targets
  are Node-passing standard behavior, not SpiderMonkey-specific extensions.
- Per-tree guest pass/fail: ecma **474/146**, ecma_2 **150/22**,
  ecma_3 **177/48**, ecma_5 **199/113**; timeouts **11/0/1/27**.
  Harness **608536.996 ms**, process **608.84 s / 463944 KiB**. Preceding
  observation 609.64 s / 463792 KiB; overall ECMA runtime is similar.
- Full Test262 remains **3292/3292 passed**; Node/js_min core, cross-host and
  genuine self-build identity, structural GC, seven program gates and eleven
  demo/server gates pass. Paired stock Box2D **380 -> 411**, CodeLoad
  **90.2 -> 92.6**; no full new Octane sweep is claimed.
- See [design and validation](guest_vm/docs/ecma-node-parity-cleanup.md),
  including slower js_min build observations (97.79 s and 101.22 s, versus
  preceding 92.06 s). This build-time concern is not claimed resolved; the
  self-hosted build and selected throughput measurements improve.
  Ignored receipts: `artifacts/ecma-parity-*`, `artifacts/ecma-node-parity-utc.*`.

### Final property/string comparison audit, 2026-11-22

- Default optimized Linux executable `e4d5098` / contract 117: **997 passed /
  332 failed (39 timeouts included) / 4 configured skips / 0 not run**;
  all 1333 selected files have final statuses, 1329 executed.
- Exact filename comparison with contract 116: **1333 identical statuses /
  zero lost passes / zero gained passes / zero missing or extra files**.
  The established watchdog-boundary middle-redefinition file still times out;
  the difference from contract 111 remains only that documented unstable file.
  No corpus, harness, limits or skip-policy changes.
- Per-tree pass/fail: ecma **473/147**, ecma_2 **149/23**, ecma_3 **177/48**,
  ecma_5 **198/114**; timeouts **11/0/1/27**.
- Harness **609323.428 ms**, process **609.64 s**, peak RSS **463792 KiB**;
  exit 1 reports the known failures. Contract 116: 603.69 s / 463860 KiB;
  contract 111: 604.57 s / 463968 KiB. These individual observations show
  similar overall runtime, not a demonstrated ECMA speedup.
- Tests ran serially with the source snapshot moved aside. Receipts: ignored
  `artifacts/property-comparison-ecma.log` and `.time`.

### ES5.1 property-reference cutover audit, 2026-11-22

- Default optimized Linux executable `d656ede` / contract 116: **997 passed /
  332 failed (39 timeouts included) / 4 configured skips / 0 not run**;
  all 1333 selected files have final statuses, 1329 executed.
- Exact filename comparison against the contract-111 full run finds one
  changed status: `ecma_5/Object/15.2.3.6-middle-redefinition-7-of-8.js`
  times out at **10026.789 ms**, instead of passing at **9524.281 ms**.
  Previous isolated repeats already timed out with the older executable;
  this is an established watchdog-boundary instability, not a confirmed
  semantic regression. Do not describe the current full run as 998 passes.
  All other 1332 statuses match; no missing or extra files.
- Per-tree pass/fail: ecma **473/147**, ecma_2 **149/23**, ecma_3 **177/48**,
  ecma_5 **198/114**; timeouts **11/0/1/27**. Corpus, harness and policy unchanged.
- Harness **602080.395 ms**, process **603.69 s**, peak RSS **463860 KiB**,
  exit 1 for existing failures. Contract-111 observation: 604.57 s / 463968 KiB.
  Tests ran serially with the executable's source snapshot moved aside.
- Receipts: ignored `artifacts/property-accepted-ecma.log` and `.time`.

### Shared property cleanup audit, 2026-11-21

- Default optimized Linux executable `f82b7e5` / contract 111: **998 passed /
  331 failed (38 timeouts included) / 4 configured skips / 0 not run**;
  all 1333 selected files have final statuses, 1329 executed.
- Every one of the 1333 statuses matches the preceding contract-110 full run:
  **0 changed / 0 missing / 0 extra statuses / 0 lost passes**. Relative to
  the retained `5163ff6` matrix, the only delta remains the watchdog-boundary
  middle-redefinition file documented below; it passes here in **9524.281 ms**.
  This is not a new semantic compliance claim.
- Per-tree pass/fail: ecma **473/147**, ecma_2 **149/23**, ecma_3 **177/48**,
  ecma_5 **199/113**; timeouts **11/0/1/26**. No corpus/harness/policy changes.
- Harness **604277.030 ms**, process **604.57 s**, peak RSS **463968 KiB**,
  exit 1 for existing failures. Previous observation: 608.40 s / 464080 KiB.
- Receipts: ignored `artifacts/cleanup-shared-lookup-ecma.log` and `.time`.

### Keyboard/property-name fix audit, 2026-11-21

- Fresh default optimized Linux executable, VM fix `0ccc504` / contract 110:
  **998 passed / 331 failed (38 timeouts included) / 4 configured skips /
  0 not run**. All 1333 selected files have a final status; 1329 executed.
  No harness, corpus, watchdog, instruction-limit or skip-policy changes.
- Exact filename comparison with the retained `5163ff6` column in
  [ECMA_TEST_RESULTS.tsv](ECMA_TEST_RESULTS.tsv): **997 old passes preserved /
  1 FAIL-to-PASS / 0 lost passes / 0 missing or extra statuses**. All other
  1332 statuses match that column, so the following single delta completely
  specifies the new full-run results without duplicating the unchanged matrix.
- The sole gain is
  `ecma_5/Object/15.2.3.6-middle-redefinition-7-of-8.js`, PASS in **10006.130 ms**
  (per-test timing includes worker overhead). An immediate isolated repeat
  **timed out in 10025.354 ms**, with the same executable and default settings.
  This is an unstable watchdog-boundary pass, **not evidence that the keyboard
  fix repaired an additional ECMA feature**. There are no confirmed stable new
  passes in this audit. Keep the repeat outcome separate from the completed
  full-run totals; do not silently turn the measured full-run PASS into FAIL.
- Per-tree full-run pass/fail: ecma **473/147**, ecma_2 **149/23**,
  ecma_3 **177/48**, ecma_5 **199/113**. Timeouts **11/0/1/26** respectively.
- Harness **606738.125 ms**, process **608.40 s**, peak RSS **464080 KiB**;
  exit 1 reports existing corpus failures. The previous full Linux process
  was 609.77 s / 463900 KiB; these observations show similar overall cost,
  not an isolated performance attribution experiment.
- Command: `./artifacts/mish-i-final.exe ecma_tests_runner.js`, run serially.
  Executable SHA-256:
  `ec86c053eafa80121419e7cc72fb8d854896457535a5d1848fc48b3c06dd09ac`.
  Ignored receipts: `artifacts/ecma-keyboard-2026-11-21.log`, `.time`,
  `artifacts/ecma-keyboard-gain-repeat.log` and `.time`.

### Existing Linux harness versus Win32 harness, 2026-11-16

- Fresh full Linux fork-supervised run: **997 passed / 332 failed (39 timeouts
  included) / 4 configured skips / 0 not run**; all 1333 filename statuses
  exactly match the tracked baseline. Process **609.77 s**, peak **463900 KiB**.
- Every one of those **997 passing files passes under the Windows in-process
  harness** with the identical snapshot: **0 additional Windows failures /
  0 timeouts / 0 aborted files / 0 unfinished comparisons** in that pass set.
- This is not a full Windows-suite pass: Linux-failing files were outside this
  targeted comparison. See [scope and receipts](ECMA_LINUX_WIN32_COMPARISON_2026-11-16.md).

### Win32/Wine initial bring-up, 2026-11-16 — incomplete

- The shared Test262-style guest backend now runs in-process on Windows;
  Linux process isolation and the direct Node runner are unchanged.
- Whole-suite attempt: **435 passed / 100 failed (11 timeouts included) /
  4 configured skips / 794 unfinished**. Of the unfinished files, one started
  and aborted the VM and 793 were not started. All 535 completed statuses
  exactly match the recorded Linux results for those filenames.
- Fatal `STRING_SUBSTRING` operation at `ecma/String/15.5.4.10-1.js` stops
  the run; a fresh-process isolated run reproduces it. This is an existing
  Linux-failing file, not a newly introduced passing-test regression.
- Attempt duration **223.53 s**, peak RSS **497672 KiB**. Boolean smoke runs
  pass **19/19** on Wine, Linux guest and direct Node.
- See [Windows receipts, timeout limitations and next blocker](ECMA_WIN32_STATUS.md).
  This does not supersede the completed Linux audit below.

### Full Linux audit, 2026-11-15, approximately 16:19--16:29 UTC

- Latest VM sources `5163ff6`, checkout `ae0e709`, fresh default optimized
  standalone executable: **997 passed / 332 failed (including 39 timeouts) /
  4 configured skips / 0 not run**. All 1333 filenames have a final status;
  1329 executed. Harness/corpus/timeout policy unchanged.
- Exact comparison with every tracked `fa4b98f` filename: **996 passes
  preserved / 1 gained / 0 lost / 0 missing statuses**. The only change is
  `ecma_5/Number/tonumber-string-hex.js`, FAIL to PASS, consistent with the
  shared hexadecimal number conversion added during Windows bring-up.
- Process **608.69 s** versus **609.22 s** previously; harness **606922.158 ms**;
  peak RSS **463788 KiB** versus **463836 KiB**. Single observations, not a
  statistically established performance improvement.
- Per-directory pass/fail: ecma **473/147**, ecma_2 **149/23**, ecma_3
  **177/48**, ecma_5 **198/114**. Timeouts **11/0/1/27**, respectively.
- Updated [per-file records](ECMA_TEST_RESULTS.tsv) retain the historical
  columns. See [this audit](LINUX_ECMA_OCTANE_2026-11-15.md) for image identity,
  commands/policy and the associated full Octane run.

### Penguin follow-up audit, 2026-11-14, approximately 21:25 UTC

- Current implementation `fa4b98f` (VM fix `3dd1363`), freshly built default
  executable: **996 passed / 333 failed**, including **39 timeouts**;
  **4 configured skips / 0 not run**. All 1333 selected files have a status;
  1329 executed. Process exit 1 reports the existing corpus failures.
- Harness **607564.339 ms**, process **609.22 s**, peak RSS **463836 KiB**.
  The preceding 996-pass run took 618.73 s; this observation is 1.54% shorter,
  not a paired attribution experiment. Harness policy and corpus are unchanged.
- One additional non-Date test now passes:
  `ecma_3/Regress/regress-419152.js`, exercising negative numeric array/string
  properties. The latest documented total remains 996 because the previously
  current-time-sensitive `ecma/Date/15.9.5.23-6.js` fails again: its fractional
  millisecond expectations differ from the VM's integer result. Its earlier
  pass was explicitly not attributed to a Date implementation fix.
- Recovered historical **test log only**, from the backup checkout, matches
  the documented `bfc122f` run's totals/subtotals and 665285.013-ms elapsed
  time. No backup code or executable was used. Log SHA-256:
  `60e138b23460b4672a744bc5b9b30412a0ea26429aa105b5ed814ec9e1beb8c5`.
  Exact comparison against that 994-pass record: **994 preserved / 2 gained /
  0 lost passes / 0 missing statuses**. Gains are `ecma_2/String/split-002.js`
  (already documented) and `ecma_3/Regress/regress-419152.js` (new).
- [Tracked per-file statuses](ECMA_TEST_RESULTS.tsv) preserve both this full
  run and the recovered historical run, sorted by filename. This closes the
  previous recordkeeping gap: complete per-file results must not live only in
  disposable artifacts. The latest old 996-pass raw log was not recovered;
  comparison with it uses its documented two changes, not a claimed raw-log
  comparison. Future updates should report filename-level gains/losses before
  replacing the current column, rather than only comparing totals.

### Full bootstrap compatibility audit, 2026-11-14

- Implementation `8767315`, fresh packaged default executable: **996 passed /
  333 failed**, including **39 timeouts**, **4 configured skips / 0 not run**.
  All 1333 selected filenames have a final status; 1329 executed.
- Exact archived baseline comparison: **all 994 old passes preserved**, zero
  lost passes, exactly two FAIL-to-PASS changes and no missing results:
  `ecma/Date/15.9.5.23-6.js` and `ecma_2/String/split-002.js`. The Date file uses
  current-time input; its archived failure expected fractional milliseconds.
  Do not attribute that change to a new Date implementation fix.
- Harness 617095.672 ms; process 618.73 seconds; peak RSS 463860 KiB.
  Existing corpus failures and timeout/skip policy remain unchanged.
- See [full validation](FULL_VALIDATION_2026-11-14.md); raw logs and the full
  archived baseline are ignored under `artifacts/bootstrap-final-suites/`.

### Full regression audit, 2026-11-13

- Both standalone launchers: **994 passed / 335 failed**, including
  **39 timeouts**, **4 pre-existing configured skips / 0 not run**.
- All **1333 filename statuses exactly match** the November 12 baseline
  and each other: **zero lost passes / zero changed statuses**.
- Snapshot runner 666.361 s (process 667.716 s, peak 463836 KiB RSS);
  executable runner 654.192 s (process 654.485 s, peak 463832 KiB RSS).
- No harness/corpus/VM changes or relaxed limits. Existing failures remain
  failures. See [complete validation and performance report](FULL_VALIDATION_2026-11-13.md).

### Snapshot/executable acceptance, 2026-11-11–12 — both corpus passes complete

- Frozen `bfc122f`, native contract 103, complete default standalone snapshot
  run with TZ=UTC: **1333 selected / 1329 executed / 994 passed / 335 failed**,
  including **39 timeouts**, **4 configured skips / 0 not run**.
- Exact filename comparison with the archived complete 990-pass baseline:
  **990 preserved / 4 gained / 0 lost passes**. The gained files are:
  ecma/GlobalObject/15.1.2.7.js, ecma_3/Array/regress-387501.js,
  ecma_5/Object/15.2.3.7-01.js, and ecma_5/Object/propertyIsEnumerable.js.
- Subtotals (pass/fail): ecma **473/147**, ecma_2 **148/24**, ecma_3
  **176/49**, ecma_5 **197/115**. Timeout/skip policy and corpus unchanged.
- Runner **665.285013 seconds**, process wall **666.74 seconds**, peak RSS
  **463724 KiB**. Failures remain failures, not reclassified passes.
- Executable-only repeat on 2026-11-12, with the input snapshot still absent:
  **994 passed / 335 failed / 39 timeouts / 4 configured skips / 0 not run**.
  The exact statuses of **all 1333 selected filenames** match the snapshot run:
  **zero differences / zero lost passes**.
- Executable runner **661.512067 seconds**, process wall **663.26 seconds**,
  peak RSS **463720 KiB**. These observations do not establish a significant
  performance difference between launchers.
- See [the full acceptance record](SNAPSHOT_EXE_ACCEPTANCE_2026-11-11.md).

### Property-operation cutover, 2026-11-06 — focused progress

- Current standalone protected-Call checkpoint: **13 selected files passed /
  0 failed / 0 timed out / 0 skipped**, runner 26.102780 seconds.
- Two confirmed fixes from the previous failure set:
  ecma_5/Object/15.2.3.7-01.js and ecma_5/Object/propertyIsEnumerable.js.
  Both fail on fe35c1b with its matching archived source tree and pass now.
- Other selected files cover ordinary descriptor changes and array-length
  definition/conversion/truncation. No external corpus or harness changed.
- **Whole-suite total has not yet been remeasured.** The last complete result
  remains 990 passed / 339 failed (39 timeouts), four configured skips. Do not
  infer a new full total or zero lost passes by adding the two focused gains.

See [the current cutover audit](OBJECT_OPERATIONS_VALIDATION_2026-11-06.md).

### Ordinary semantics cleanup audit, 2026-11-05

Standalone 4b24556, complete default corpus with TZ=UTC:

- 1333 selected / 1329 executed / **990 passed / 339 failed**, including
  39 watchdog timeouts; 4 configured skips / 0 not run.
- Exact passing and failing filename sets are unchanged from the preceding
  baseline: 0 gained passes / 0 lost passes / 0 new failures / 0 missing results.
- Subtotals remain ecma 472/148, ecma_2 148/24, ecma_3 175/50,
  ecma_5 195/117 (pass/fail); timeouts 11/0/1/27.
- Runner 657.017358 seconds; process wall 657.29 seconds; peak RSS 463540 KiB.
  Previous observation: 675.626443 seconds / 463484 KiB. These are unpaired
  observations; the architectural cleanup has not yet gained corpus passes.

See [the semantic cleanup audit](SEMANTIC_CLEANUP_VALIDATION_2026-11-05.md).

### Property/root cleanup audit, 2026-11-05

Standalone `0937e5d`, full default corpus with `TZ=UTC`:

- **990 passed / 339 failed**, including **39** watchdog timeouts;
  **4 configured skips / 0 not run**. All **1329** executable files ran.
- The exact 990 passing and 339 failing filename sets match `cdc4539`:
  **0 lost passes / 0 gained passes / 0 new failures / 0 missing results**.
- Subtotals remain ecma **472/148**, ecma_2 **148/24**, ecma_3 **175/50**,
  ecma_5 **195/117** (pass/fail), with timeout distribution 11/0/1/27.
- Runner elapsed **675.626443 seconds**; process wall **677.15 seconds**;
  peak RSS **463484 KiB**. Previous same-day observation **675.248083 seconds /
  463636 KiB**: effectively flat CPU time and peak memory.
- No corpus, harness, selection or limit changes. Node filename-parity gaps
  remain unchanged. The separate portable JSON sequence GC defect is fixed,
  but this is not counted as a new ECMA corpus pass.

Command: `TZ=UTC ./artifacts/js_runner.exe artifacts/property-final.snap ecma_tests_runner.js`.
See [the property/root audit](PROPERTY_CLEANUP_VALIDATION_2026-11-05.md).

### Cleanup regression audit, 2026-11-05

Standalone `cdc4539`, complete default corpus with `TZ=UTC`:

- Selected: **1333**; executed: **1329**; passed: **990**; failed: **339**,
  including **39** watchdog timeouts; configured skips: **4**; not run: **0**.
- Passing filename sets: **990 preserved / 0 gained / 0 lost** against the
  previous complete cleanup audit. All 339 failing filenames also match;
  no new failure is hidden by an equal total.
- Subtotals: ecma **472/148**, ecma_2 **148/24**, ecma_3 **175/50**,
  ecma_5 **195/117** (pass/fail). Timeout distribution remains 11/0/1/27.
- Runner elapsed: **675.248083 seconds**; process wall: **676.71 seconds**;
  peak RSS: **463636 KiB**. Previous complete cleanup observation:
  **685.095617 seconds / 463576 KiB**. The approximately 1.4% lower time
  is a single observation, not an established speedup; peak memory is flat.
- No corpus, harness, selection, watchdog or instruction-cap changes. No
  semantic feature was added by these architecture cleanups, and the Node
  filename-parity gap below is unchanged.

Command: `TZ=UTC ./artifacts/js_runner.exe artifacts/cleanup10-final.snap ecma_tests_runner.js`.
See [the cleanup audit](CLEANUP_VALIDATION_2026-11-05.md). Raw failures are
temporary logs, not checked-in copies of the external tests.

### Fresh post-check-in validation, 2026-11-04

Rebuilt `fa54ddb` and its predecessor `28b131f`, then ran the complete default
corpus sequentially with `TZ=UTC`. The current image again reports **990
passed / 339 failed**, including **39 watchdog timeouts**, with the same
**4 skips / 0 not run**. It takes **666.732540 seconds**. The predecessor
reports **963 passed / 366 failed / 39 timeouts / 4 skips / 0 not run** in
**670.498398 seconds**.

Specific-file comparison confirms **963 preserved / 27 gained / 0 lost**.
The four suite subtotals and all 27 gained filenames reproduce the November
2 checkpoint below. The approximately 0.6% elapsed difference is not evidence
of a meaningful performance improvement. Both revisions run from their own
source tree so embedding initialization cannot mix library versions.
See [the validation checkpoint](VALIDATION_STATUS.md) for the broader sweep.

Fresh direct Node: **1218 passed / 111 failed / 0 timed out / 4 skipped /
0 not run**, **127.018057 seconds**. Filename parity remains **961 / 1218
(78.90%)**, with **257** Node-passing files outstanding: **81** in `/Date/`
directories and **176** outside them. Using that literal directory rule,
non-Date parity is **868 / 1044 (83.14%)**; the November 2 prose's 867/1043
denominator was a reporting discrepancy, not a new test result. There are
still **29 guest-only passes**. No failure line reports a freed/invalid heap
reference or heap corruption; this does not establish universal GC safety.

### Math and authoritative property semantics, 2026-11-02

Complete default standalone run (native interpreter contract 98):

- Selected: 1333 files; executed: 1329; not run: 0.
- Passed: **990**; failed: **339**, including **39 watchdog timeouts**.
- Skipped: the same four documented slow cases; no new exclusions.
- Elapsed: **654.715865 seconds**. The fresh contract-97 control reproduces
  963 passes / 366 failures / 39 timeouts in **659.500597 seconds**.
- `ecma`: 472 passed / 148 failed / 11 timed out.
- `ecma_2`: 148 passed / 24 failed / 0 timed out.
- `ecma_3`: 175 passed / 50 failed / 1 timed out / 4 skipped.
- `ecma_5`: 195 passed / 117 failed / 27 timed out.
- Specific-file comparison: **963 preserved / 27 gained / 0 lost**.

Command: `TZ=UTC ./artifacts/js_runner.exe artifacts/ecma-next-candidate2.snap ecma_tests_runner.js --verbose`.
The full Test262 run on this candidate also passes **3292 / 3292**, with zero
failures, timeouts or not-run tests, in **429.199536 seconds**. Summed test time
is **410.997373 seconds**. The corpus, Test262 harness and limits are unchanged.

Fresh direct-Node UTC control: **1218 passed / 111 failed / 0 timed out /
4 skipped / 0 not run**, **124.292810 seconds** elapsed. An earlier control
without explicit UTC had different historical Date results; it is not used
for this parity comparison. The comparison uses specific filenames:

- **961 / 1218 Node passes matched (78.90%)**, previously 934 / 1218.
- **257 Node-passing files remain failing**, previously 284.
- **176** of that gap are outside Date directories, previously 200.
- **81** are in Date directories, previously 84.
- Outside Date directories: **867 / 1043 matched (83.13%)**.
- The same **29 guest-only passes** do not offset any Node-only failure.

The gains come from shared operations, not corpus-specific exceptions:

- All 38 `ecma/Math` files pass, gaining the 12 previously failing files.
  Guest-owned argument conversion and special-value rules retain existing
  numeric intrinsics as the common path. Private primitive callables avoid
  recursive public fallbacks. Power rejects negative/nonfinite inputs from
  its positive-finite native approximation; rounding preserves signed zero.
- Prototype lookup no longer resurrects deleted methods from old method
  tables. This fixes JSON boxed-primitive conversion and other shared cases.
- JSON replacer names use ToString on the original wrapper, not premature
  Number unboxing; both boxed-primitive/replacer failures now pass.
- Numeric ordinary-object writes check descriptor flags, inherited
  restrictions and extensibility. Accessor reads are not treated as raw data.
  Indexed Array deletion checks explicit descriptors before dense storage.
  Four strict Array reverse/shift/splice files now pass.
- Primitive String length/index deletion respects immutable own properties;
  both strict String deletion files now pass, without allocating per-character
  descriptors. Out-of-range portable String reads no longer manufacture an
  empty character.
- `Object.defineProperties` snapshots all own names and rechecks enumerability
  as descriptor getters run. Its larger corpus file still fails on missing
  boxed-String indexed properties; this is not counted as a new pass.

Three Date-directory passes improve incidentally through shared operations;
there is no new Date implementation in this batch. Remaining descriptor
stress watchdog failures are still failures, not waived or skipped tests.

Cross-host validation initially caught an old-shell `Function.toString()`
defect in the new numeric-property creation helper: its `prototype` and
`type` locals were merged in the compiler input. Node's candidate remained
correct, but js_min generated a four-byte-different function. The helper now
uses distinct ancestor bindings, with the type local declared before the
loop. This is ordinary equivalent JavaScript, not extra kernel semantics.
The build diagnostic can show function offsets on both hosts and inspect an
individual function's input source without serializing an image:

```sh
node guest_vm/tools/build_profile_image.js --kernel-source numericPropertyCanCreateKernel
js_min.exe guest_vm/tools/build_profile_image.js --kernel-source numericPropertyCanCreateKernel
```

The portable ECMA diagnostic additionally supports bounded exception call
chains and debug-only single-step comparisons for `in`/`instanceof`, without
rewriting the corpus. See `guest_vm/tools/run_ecma_diagnostic.js` for options.
These are introspection tools, not additional language micro-tests.

The corrected helper passes the complete snapshot gate: independent js_min
builds with different programs/environment values, Node/js_min byte identity,
arbitrary program execution and a genuine self-hosted byte-identical fixed
point. No environment/program copying or generated-file check-in is involved.

The final renamed-helper image repeats a broader 155-file Math, JSON, strict,
Array, Function and selected Object run: **138 passed / 17 failed**, including
one existing timeout, zero skipped and zero not run, in **62.826594 seconds**.
Every selected file that passed in the complete 990-pass run remains passing.
This is a selected regression check, not a replacement whole-suite metric.

The final cross-host-identical image repeats full Test262: **3292 passed /
0 failed / 0 timed out / 0 not run**, **489.537720 seconds** elapsed and
468.463964 summed test seconds. This is slower than both the earlier
429.199536-second candidate and the preceding committed 449.266334-second
image. The variation is recorded honestly; no general speedup or restored
performance parity is claimed from these runs. The harness and limits remain
unchanged.

Other completed gates on the final image/source:

- Project suite on both Node and js_min: 12 guest programs / 270 assertions
  per host, plus CLI and three-context checks; all pass.
- Bounded structural GC stress on both hosts: 27 audits, 111888 checked
  edges, 221 property-index audits and 74 collections each. Maximum observed
  bumps remain 3531120 / 3531472 bytes under the 8388608-byte cap.
- Standalone GC workload: 24 rounds / 48 native collections; passes.
- Final image: 7082992 bytes; SHA-256
  `64797ec1df9d1373589759f032c8d0a7fcc9328b57d691052c00678868651a5c`.

### Binding-name lifetime and library checkpoint, 2026-11-02

Complete default standalone run (native interpreter contract 97):

- Selected: 1333 files; executed: 1329; not run: 0.
- Passed: **963**; failed: **366**, including **39 watchdog timeouts**.
- Skipped: the same four documented cases; no new exclusions.
- Elapsed: **664.163363 seconds**. A fresh contract-94 control took
  **661.972992 seconds**, with 906 passes / 423 failures / 38 timeouts.
- `ecma`: 458 passed / 162 failed / 11 timed out.
- `ecma_2`: 148 passed / 24 failed / 0 timed out.
- `ecma_3`: 173 passed / 52 failed / 1 timed out / 4 skipped.
- `ecma_5`: 184 passed / 128 failed / 27 timed out.
- Specific-file comparison: **906 preserved / 57 gained / 0 lost**.

Summed test time for those same 906 passing files is **177.274921 seconds
before / 172.081522 seconds after**. This single pair is a small observation,
not evidence of a general speedup. Full elapsed time remains dominated by
watchdog waits and is essentially unchanged; the additional timeout is not
hidden by the higher pass count.

Command: `TZ=UTC ./artifacts/js_runner.exe artifacts/ecma-stable97.snap ecma_tests_runner.js --verbose`.
Timeouts are included in failures, not an additional category. The ten-second
watchdog and the existing four default skips are unchanged; Test262's harness
has not been modified.

The fresh direct-Node control completed in **140.469850 seconds**, with
1218 passes / 111 failures / zero timeouts / four skips / zero not run.
Comparing the **specific filenames** that pass:

- **934 / 1218 Node passes matched (76.68%)**, previously 884 / 1218.
- **284 Node-passing files remain failing**, previously 334.
- Of that gap, **84** are in Date directories and **200** are outside them.
- Outside Date directories: **843 / 1043 matched (80.82%)**, previously
  793 / 1043 (76.03%). Date implementation work remains deferred.
- **29 guest-only passes** do not compensate for any Node-only failure.

The batch therefore gains 57 guest passes and closes 50 specific Node-parity
gaps, not 100. Work was frozen for the requested stabilisation and check-in.
Directory classification is provisional: files outside Date may exercise Date.

The control has one explicit heap-reference-error file. An intermediate,
unaccepted candidate had 27 and lost seven previously passing files. The
completed fixed run has **zero explicit heap/reference-error files** and
restores all seven. The shared defect was an unpublished live length on the
program binding-name vector, allowing its strings to be reclaimed; subsequent
frame cleanup masked that first error. See [the lifetime investigation](ECMA_HEAP_LIFETIME.md)
for the evidence, diagnostics and structural invariant checks. This is not a
claim that every remaining failure has been proved free of memory defects.

Feature changes use guest bytecode for composite Object, Array and JSON
operations, behind native-shaped public builtins and retained fast paths.
They also fix prototype-sensitive Array reads and wrapper coercions. The
algorithms execute inside the guest; they are not delegated to host JavaScript.

Completed regression gates for this batch:

- Project suite on Node and js_min: 12 programs / 270 guest assertions on
  each host, runner/HTTP CLI checks and the three-context demo; all pass.
- Bounded structural GC stress on both hosts: 27 audits, 111888 checked
  edges, 221 property-index audits and 74 embedding collections each.
  Maximum observed bumps: 3531120 / 3531472 bytes, under the 8388608-byte cap.
  The binding-name vector invariant is included in those existing audits.
- Standalone GC workload: 24 rounds / 48 native collections; passes.
- Full unchanged Test262: **3292 passed / 0 failed / 0 timed out / 0 not run**,
  **449.266334 seconds** elapsed, versus 470.868855 seconds at the preceding
  committed checkpoint. This is a single-run observation, not a general
  speedup claim.
- Snapshot gate: program/environment-independent builds, Node/js_min byte
  identity, arbitrary-program execution, live launch-environment reads and a
  genuine self-hosted byte-identical fixed point; all pass.

The portable js_min CLI gate initially exposed a host call-object cleanup
crash and then incorrect compiled `typeof` behaviour for undeclared names.
Centralising builtin callback installation and using the existing lexical
`typeOfBinding` operation fixes both. The final project suite above includes
the previously crashing unchanged `hello.js`, with exactly its expected stdout.

Octane correctness coverage for contract 97:

- All 14 non-deferred suites pass separate-process quick correctness runs:
  Richards, DeltaBlue, Crypto, RayTrace, EarleyBoyer, Splay, NavierStokes,
  PdfJS, Mandreel, Gameboy, CodeLoad, Box2D, zlib and Typescript.
- These are explicitly quick correctness results, **not stock scores**.
  The expensive standalone RegExp performance benchmark remains deferred;
  ECMA and Test262 RegExp correctness tests are not excluded.
- Eight suites also complete paired **stock** runs on contract 94 and 97:
  all 16 runs pass. Scores below are **contract 94 / contract 97**:
  - Richards: 92.5 / 92.7.
  - RayTrace: 237 / 231.
  - Splay: 649 / 661.
  - NavierStokes: 275 / 256.
  - Box2D: 364 / 358.
  - Gameboy: 1033 / 1040.
  - CodeLoad: 99.3 / 92.3.
  - PdfJS: 864 / 824.

Command:
`node octane_compare.js --reference-snapshot artifacts/ecma-start.snap --snapshot artifacts/ecma-stable97-fixed.snap --include Richards,RayTrace,Splay,NavierStokes,Box2D,Gameboy,CodeLoad,PdfJS --output artifacts/ecma-stable97-octane-paired --timeout 600`.
This is a selected performance comparison, not a new full stock sweep.
Reverse-order stock repeats also pass, but confirm a modest performance cost:

- NavierStokes: current 267 / control 284 (10.38 / 9.70 seconds elapsed).
- CodeLoad: current 95 / control 101 (30.42 / 27.78 seconds elapsed).

Command:
`node octane_compare.js --reference-snapshot artifacts/ecma-stable97-fixed.snap --snapshot artifacts/ecma-start.snap --include NavierStokes,CodeLoad --output artifacts/ecma-stable97-octane-reverse --timeout 600`.
These repeats leave both current scores about 6% lower. That is an outstanding
performance regression in this correctness/stabilisation checkpoint, not
noise to discard and not a claim of restored performance parity. The broader
Array/property semantics and their fast-path guard costs need a subsequent
controlled investigation; no benchmark-specific workaround was added.

Live standalone checks, serial at 320x240 with a 20-FPS cap:

- Demos 1--7 render live framebuffers and exit cleanly through Escape.
  The older JS rasterizers remain slow, consistent with the previous
  checkpoint; the requested cap is not a claim of 20 FPS for those demos.
- Demo8 runs attract, garage, mouse camera drag, manual free drive,
  acceleration/steering, then auto drive and a clean menu/Q exit.
  Samples span 19.4--20.2 FPS in steady state, with a 16.2-FPS transition
  sample. Inspected captures show the garage floor/car and free-drive track,
  sky, vehicle and skid marks. This is a bounded live check, complemented
  by structural GC stress, not a long-duration stability proof.
- No demo source was changed.
- Live `net.js` and `node_web.js`: directory listings, exact text and binary
  responses, default `index.html`, HEAD and missing-file 404 checks pass on
  both unchanged servers. Fixtures and captures remain ignored artifacts.

The tested fixed image is 7036912 bytes, SHA-256
`a1a83f6fe84bd25e0b1ddc6bd88c06ed9f6e4d0a5d18c0b9e28bcfba0160b334`.
The fresh contract-94 control is 6822592 bytes, SHA-256
`fe33774feb8122adb701d02d27899c05c9ebe3c55c453043196aa81aec57460b`.
An earlier contract-97 image supplied the complete ECMA run above. The final
callback-factory/portable-`typeof` corrections were then validated by the
project, GC, Test262, snapshot, Octane and live application gates. They do not
change the native interpreter kernel used for that ECMA pass-set comparison.

### Stabilisation checkpoint, 2026-11-02, approximately 12:48 UTC

Complete default standalone run (native interpreter contract 94):

- Selected: 1333 files; executed: 1329; not run: 0.
- Passed: **906**; failed: **423**, including **38 watchdog timeouts**.
- Skipped: 4, the same previously documented slow cases; no new exclusions.
- Runner elapsed: **661.264714 seconds**.
- `ecma`: 456 passed / 164 failed / 11 timed out.
- `ecma_2`: 148 passed / 24 failed / 0 timed out.
- `ecma_3`: 167 passed / 58 failed / 1 timed out / 4 skipped.
- `ecma_5`: 135 passed / 177 failed / 26 timed out.

Command: `TZ=UTC ./artifacts/js_runner.exe artifacts/ecma-contract94.snap ecma_tests_runner.js --verbose`.
As explicitly approved, the ECMA default no longer imposes a total instruction
cap. Finite execution slices and the 10-second worker watchdog remain;
`--instruction-limit COUNT` still allows an explicit total cap. Test262's
policy and harness are unchanged. Earlier capped runs below remain historical
measurements, not equivalent-policy performance controls.

Filename-set comparison with the preceding complete 890-pass guest run:
**890 preserved / 16 gained / 0 lost**. The gained files include decimal
parsing, Array length conversion and descriptor handling, sparse-array sort,
function-length definitions and RegExp instance-property introspection.
Two Date files also now pass; Date implementation work remains deferred.
The summed elapsed time of the 890 common passing files is 163.527321 seconds
versus 301.301653 seconds previously. This is a single-run observation that
also includes the separately committed harness-preparation improvement,
not a controlled VM-only speedup claim.

Specific-file parity against the completed direct-Node control (1218 passes):

- **884** files pass on both engines: **72.58%** of Node's passing set.
- **334** Node-passing files remain failing in the guest (previously 346).
- **84** of those files are in Date directories (previously 86).
- **250** are outside Date directories (previously 260).
- Outside Date directories: **793 / 1043 Node passes matched (76.03%)**.
- **22** additional guest-only passes do not offset any Node-only failures.

Directory names are only a provisional feature classification: some files
outside Date also exercise Date. The remaining non-Date-directory gaps
include extensions (49), Object (33), Array (25), strict (20), JSON (16),
String (16), RegExp (13), Math (12), FunctionObjects (9), and other smaller
groups. No claim of non-Date parity is made. The authoritative comparison is
the individual filename pass set, not the difference between total passes.

This checkpoint adds guest-owned shared-library installation, retained-context
recovery, precise collector failure diagnostics, rooted descriptor conversion,
ordinary native descriptor operations, Array-length fixes and RegExp matcher
improvements. Dense/sparse Array descriptor semantics, object integrity,
legacy Function behaviour, coercions and Math edge cases remain incomplete.
Completed regression gates at this checkpoint:

- Project suite on Node and js_min: 12 programs / 270 guest assertions on
  each host, plus the runner/HTTP CLI and three-context checks; all pass.
- Bounded structural GC stress on both hosts: 27 audits, 110585 checked
  edges, 221 property-index audits and 74 embedding collections each;
  maximum observed bumps 3530632 / 3531072 bytes under the 8388608-byte cap.
- Standalone GC workload: 24 rounds / 48 native collections; passes.
- Full Test262: 3292 passed / 0 failed / 0 timed out / 0 not run;
  470.868855 seconds elapsed. The preceding candidate took 445.004271
  seconds; this run is 5.8% slower, not evidence of a performance gain.
- Snapshot gate: program/environment independence, Node/js_min byte identity
  and a genuine self-hosted byte-identical fixed point; passes.

The core working point is committed as `3a4b8f7`. The remaining gates below
completed afterwards on the same VM source; no VM implementation changed
during validation.

### Completed final validation, 2026-11-02, approximately 13:36 UTC

All 28 stock Octane runs pass: 14 suites on the preceding stable image and
14 on contract 94. RegExp's expensive standalone stock benchmark remains
explicitly excluded under the existing deferred priority; the full ECMA and
Test262 RegExp correctness coverage above is still executed. Each engine/suite
runs serially in a fresh process, with the unchanged external workloads and
their stock correctness checks. No quick-mode scores are substituted.

Command:
`node octane_compare.js --reference-snapshot artifacts/ecma-final.snap --snapshot artifacts/ecma-contract94.snap --exclude RegExp --output artifacts/ecma-stable-octane --timeout 600`.
The sweep ran approximately 13:05--13:27 UTC. Scores below are
**preceding stable image / current image**, higher is better:

- Richards: 95 / 88.
- DeltaBlue: 71 / 80.2.
- Crypto: 178 / 185.
- RayTrace: 240 / 234.
- EarleyBoyer: 425 / 423.
- Splay: 641 / 648.
- NavierStokes: 266 / 269.
- PdfJS: 867 / 855.
- Mandreel: 481 / 486 (110.20 / 109.22 seconds process elapsed).
- Gameboy: 1002 / 1006.
- CodeLoad: 93.8 / 96.2.
- Box2D: 352 / 350.
- zlib: 562 / 574 (272.56 / 266.59 seconds process elapsed).
- Typescript: 1362 / 1266 (104.84 / 112.36 seconds process elapsed).

Richards and Typescript were repeated in reverse image order to investigate
the larger downward observations. All four additional stock runs pass:

- Richards: current 101 / preceding 104; process elapsed 3.28 / 3.27 seconds.
- Typescript: current 1314 / preceding 1331; elapsed 107.56 / 107.07 seconds.

Reverse command:
`node octane_compare.js --reference-snapshot artifacts/ecma-contract94.snap --snapshot artifacts/ecma-final.snap --include Richards,Typescript --output artifacts/ecma-stable-octane-reverse --timeout 600`.
These repeats do not reproduce the original roughly 7% score gaps. They
support broadly similar performance, not a statistically established speedup
or proof that every path has identical cost. The slower full-Test262 elapsed
observation above is retained rather than hidden by the Octane results.

Snapshot identities (raw images/results remain ignored build artifacts):

- Preceding: 6719976 bytes, SHA-256
  `1178e462645ce2596a15e4762303df66c32feddd7c219236cbc8c6d1b685770a`.
- Current: 6822592 bytes, SHA-256
  `fe33774feb8122adb701d02d27899c05c9ebe3c55c453043196aa81aec57460b`.

Live standalone checks, sequential at 320x240 with a 20-FPS cap:

- Demos 1--7: live windows/framebuffers captured and inspected; all exit
  cleanly through Escape. The older JS rasterizers remain slow, consistent
  with preceding logs; the cap is not a claim of 20 FPS achieved by each demo.
- Demo8: attract, garage, mouse camera drag, manual free drive, acceleration
  and steering/powerslide, then auto drive; clean menu/Q exit. Steady-state
  log samples approximately 19.5--20.1 FPS, with one 16.4-FPS garage-transition
  sample. Captures show the garage floor, vehicle, sky and field rendering.
  This is a short interactive check, complemented by the separate bounded
  structural GC stress, not a claim of a long-duration soak test.
- `net.js` and `node_web.js`: directory listing, text body, byte-identical
  binary PNG, default index, HEAD and 404 all pass using ignored fixtures.
- Native-exit introspection: the standalone diagnostic reports the known
  unsupported Math CALL with filename, bytecode PC, callable, receiver and
  argument values, then deliberately stops before semantic reconciliation.

No demos, external corpus files, C implementation or Test262 harness files
were modified. No concurrent heavy workloads, downloads or emulation were
used. Work pauses here; the 250 non-Date-directory Node-only passes remain
the next parity target, not completed work.

### Preceding complete comparison

2026-11-02: parity is a filename-set requirement, not a matching pass total.
The last complete comparison has 1218 Node passes and 890 guest passes:
872 common passes, 18 guest-only passes and **346 Node-only passes**. Of
those Node-only files, **86 are under Date directories and 260 are outside
them**. Date implementation work is deferred until the other features work.
Some files outside Date directories also exercise Date; those require source
review rather than silently treating the directory count as a feature count.
Date tests remain in full-suite reports, and existing Date passes must not
regress. No new exclusion or corpus modification accompanies this priority.

Current focused work, not yet a new full-suite result:

- The guest `parseFloat` fast path now recognizes the ES decimal prefix
  before calling libc for binary64 conversion. Boolean/null inputs no longer
  use numeric coercion; hexadecimal, libc-only spellings and incomplete
  exponents follow the JS grammar. Signed zero and Unicode leading whitespace
  are handled on the guest side. Both historical GlobalObject parseFloat
  tests and `ecma_5/Global/parseFloat-01.js` pass; the second historical test
  previously reported 44 failing cases.
- Ordinary property descriptors now read inherited fields in the ES5.1
  order, preserve absent attributes, validate getters/setters and enforce
  non-configurable properties using SameValue (including NaN and signed zero).
  Descriptor getter results are rooted across subsequent guest callbacks.
- Valid/rejected ordinary definitions and ordinary/function descriptor reads
  have native kernel paths. Descriptor result objects are ordinary guest-heap
  objects with normal property attributes, not benchmark-specific objects.
  Exotic/dense indexed properties still need their separate semantic work.
- `15.2.3.6-function-length.js` and `15.2.3.6-new-definition.js` now pass
  focused checks under the normal limits. Dictionary redefinition part 1
  progresses to the instruction limit in about 5.7 seconds rather than
  exhausting the wall-clock watchdog; it is still counted as outstanding.
- The portable array own-property check no longer reports holes as present
  or detaches argument mappings merely by reading ownership. Property-key
  conversion now uses guest ToString instead of stringifying a VM facade.

The project/regression gates for these additions are in progress. The
Test262 harness is not being changed for this work. The separately committed
ECMA preparation optimization and its measurements are described in
[ECMA_HARNESS_PERFORMANCE.md](ECMA_HARNESS_PERFORMANCE.md).

## VM parity work: built-in initialization

2026-11-01: the repeated uncapped Node control remains **1218 passed / 111
failed / 0 timed out / 4 skipped / 0 not run**, in **130.489515 seconds**.
The parity target is the set of Node-passing files, not merely the same total
pass count. ES5.1 semantics take precedence over modern Node differences and
historical SpiderMonkey extensions; the external corpus remains unchanged.

The first runtime changes address shared initialization rather than adding
test-specific execution paths:

- Standard native function formal lengths have explicit ES5.1 metadata,
  separate from the native interpreter's minimum supported argument counts
  and the embedding callback's implementation signature.
- Built-in constructor `prototype` properties are immutable and
  non-enumerable. Prototype `constructor` properties and static methods use
  the ordinary writable/configurable, non-enumerable built-in attributes.
- String, Number and Boolean prototypes carry the same internal primitive
  value slot as their respective wrappers. Date.prototype carries NaN.
- Date, Math, Object, JSON and Error method installation consistently uses
  built-in property attributes instead of ordinary assignment attributes.

These changes leave dispatch, object lookup, allocation and GC algorithms
unchanged. Frozen before/after images are compared serially with identical
default limits (10-second watchdog, 20 million instructions):

- Before: **811 passed / 518 failed / 10 timed out / 4 skipped / 0 not run**,
  569.218517 seconds; 1333 selected, 1329 executed.
- Initialization candidate: **868 passed / 461 failed / 32 timed out / 4
  skipped / 0 not run**, 767.432632 seconds; the same selection.
- **57 new passes, zero lost passes**, checked by filename. Node-only passes
  decrease from **417 to 366**; the candidate passes 852 files also passed by
  Node and 16 files failed by Node. This is progress, not parity.
- For the **811 files passing in both guest images**, summed per-file time
  is **279.830 seconds before / 272.572 seconds after**. One pair is not
  statistically conclusive, but does not show a common-work slowdown.
- The 22 additional timeouts are all descriptor-combination tests under
  `ecma_5/Object/15.2.3.6`: eight dictionary-redefinition, eight
  middle-redefinition, four redefinition, function-length and new-definition.
  They formerly stopped at an early assertion (whose error formatting then
  referenced missing `uneval`); they now get farther and reach the unchanged
  watchdog. Their failure classifications and total runtime increase are
  retained, not hidden by a timeout/skip-policy change.

The first project regression gate also caught portable Date construction
writing an internal slot through ordinary assignment. The slot now uses the
internal-value accessor for construction and setters. The small internal
two-runtime isolation fixture uses fixed 64 KiB heaps instead of 32 KiB to
fit the new standard descriptors; its isolation checks and fixed-capacity
behavior are unchanged. No production or benchmark heap ceiling is raised.
The full candidate counts above precede that portable Date-write follow-up;
subsequent regression gates are recorded separately.

Follow-up checks on the Date-write correction:

- Node and js_min project runners pass: 12 guest programs / 270 assertions
  each, compiler/embedding checks, unchanged server/demo CLI entry points,
  and three-context multiplexing.
- Structural GC stress passes on both hosts: 27 audits, 110018 checked edges,
  221 property-index audits and 74 embedding collections each. Maximum
  observed bumps are 3530056 / 3530496 bytes under the unchanged 8 MiB cap.
- The final standalone image passes 24 GC workload rounds / 48 native
  collections. Node construction of that image takes 8.00 seconds wall.
- Full standalone Test262 passes **3292 / 3292**, with zero failures,
  timeouts or not-run files: **424.389549 seconds** runner elapsed versus
  430.384625 seconds at the preceding checkpoint. These are single runs.
- Cross-host snapshot gate passes: program/environment-independent js_min
  images, identical Node output and a genuine self-hosted byte-identical
  rebuild. The complete serial gate takes 289.90 seconds; this includes
  multiple builds and is not an individual build-time measurement.
- Eight paired stock Octane workloads pass on both frozen images, serially.
  Scores before / after: Richards **101 / 102**, DeltaBlue **95.4 / 96.1**,
  RayTrace **248 / 252**, NavierStokes **273 / 271**, Box2D **364 / 367**,
  Gameboy **1061 / 1063**, TypeScript **1315 / 1309**, Mandreel **492 / 491**.
  TypeScript wall time is 108.23 / 108.46 seconds; Mandreel 107.38 / 107.60.
  These matched observations show no clear regression, not proof of a
  speedup or a new measurement of the remaining Octane suites. Command:
  `node octane_compare.js --reference-snapshot artifacts/ecma-before.snap --snapshot artifacts/ecma-final.snap --include Richards,DeltaBlue,RayTrace,NavierStokes,Box2D,Gameboy,Typescript,Mandreel --output artifacts/ecma-initialization-octane --timeout 600`.
  Snapshot bytes increase from 6686024 to 6719976 (33952 bytes, about 0.51%).
- Live unchanged demos1--7 render at 320x240, emit multiple FPS samples,
  have their window captures inspected and close cleanly through X11 input.
  Demo8 passes attract, garage, mouse dragging, free-drive auto pilot and
  manual acceleration/steering, then menu quit. Steady sampled rates are
  19.8--20.0 FPS in the garage and 19.5--20.1 in free drive; a transition
  sample is 16.9. These are bounded smoke checks, not long GC soaks.
- Both unchanged HTTP programs pass localhost directory listing, exact text
  and PNG binary comparisons, automatic index.html selection, HEAD length
  and missing-file 404 checks. All demo/server processes exit or are stopped.
  Captures, fixtures and raw logs remain ignored artifacts, not tracked data.

Next architectural step: separate guest-written standard-library bootstrap
from the Node-compatible embedding. Currently `GuestNodeEnvironment` installs
the owned Array/RegExp/String/Number algorithms, whereas a bare embedded VM
does not. Provide one VM installation API with an explicit source-reader
callback, use it from both embeddings, and install once before preparing
isolated test contexts. This must not introduce a Node dependency into the VM
or a second implementation of the algorithms. Then use the new corpus to
drive generic descriptor, coercion and sparse-array support, preserving the
existing native fast paths rather than replacing them with test-specific
behavior. Per-file pass preservation remains a regression gate.

## Shared guest-library migration (in progress)

2026-11-01, approximately 22:15 UTC:

- The next complete candidate run executes the same 1329 files: **888
  passed / 441 failed / 40 timed out / 4 skipped / 0 not run**, in
  **832.469084 seconds**. Compared by filename with the initialization
  checkpoint, this is 21 new passes and one lost pass, not yet a stable
  parity checkpoint. No corpus source, limit or default skip was changed.
- The candidate exposes the existing guest-written Array, String, Number
  and RegExp libraries through one runtime installation API, rather than
  making their availability depend on the Node-compatible embedding.
  Bootstrap bindings live in a private runtime-owned context.
- The lost pass is `ecma_3/extensions/regress-103087.js`. Running the
  owned matcher, rather than an outer interpreter's regex callback, made
  its work visible to the unchanged instruction limit. A diagnostic run
  completes correctly with a larger explicit budget; that is not counted
  as a default-budget pass.
- Follow-up matcher work removes impossible backtracking choices when a
  greedy character repeat and its following mandatory literal are proven
  disjoint in both case modes. It does not cross captures or assertions.
  The lost file now passes a focused default-budget run in **457.253 ms /
  2904106 instructions**. The HTML replacement regression and RegExp exec
  tests also pass. A fresh full run is still required before replacing
  the whole-suite counts above.
- Project suites pass on both Node and js_min: 12 programs / 270 assertions
  each, plus compiler, CLI and three-context checks. The consuming compiler
  fix is checked in separately as `da624af`: replayed finally subtrees
  retain nested function ASTs until their owning statement is released.
- New optional native-frame sampling reads published heap frames at normal
  budget yields. It is diagnostic-only, uses no threads, and is excluded
  from clean timing runs. The default runner reports remain unchanged
  except that `--verbose` also reports guest instruction counts.

Follow-up complete run, approximately 22:37 UTC:

- **890 passed / 439 failed / 38 timed out / 4 skipped / 0 not run**;
  1333 selected / 1329 executed, **835.356120 seconds** elapsed.
- Compared by filename with the 868-pass initialization checkpoint:
  **22 new passes and zero lost passes**. The summed per-file time for
  all 868 common passes is **293.988 seconds before / 295.617 seconds
  after** (about 0.6% higher in this pair). The overall run includes
  additional progress into previously failing expensive combinations;
  total elapsed time alone is not a common-work throughput comparison.
- Full Test262 passes **3292 / 3292**, with no failures, timeouts or
  not-run files, in **445.004271 seconds**. This is 4.9% above the
  preceding single 424.389549-second run and is retained as a performance
  follow-up, not called a speedup or silently discarded.
- Three previously failing descriptor-combination files now report the
  portable collector's generic marker error instead of timing out. That
  error label also covers invalid-edge/layout statuses, so it must not
  yet be classified as proven workspace exhaustion. The collector now
  distinguishes these statuses and reports the stored bad-edge details;
  focused diagnosis is in progress.

The uncommitted library migration is not yet claimed regression-free:
collector diagnosis and the remaining periodic gates are still pending.

2026-11-02 collector follow-up: the marker status was an **invalid reference**,
not actual workspace exhaustion: a context's active-frame edge pointed at a
reclaimed frame. A loaded script can export functions and then close its
embedding context handle. Frame synchronization formerly substituted the
caller's context when the original handle was absent from the registry,
publishing a foreign frame into the wrong context. It now reconstructs a
borrowed facade from the retained heap context; function invocation does the
same for cached handles that have since been destroyed. Reused frames refresh
their context metadata as well as their environment and PC. Borrowed facades
are not registered as permanent roots. The reproducer gets past its former
invalid edge and reaches the ordinary test limit instead. Bounded structural
GC stress passes on both hosts: 27 audits / 110423 checked edges / 221
property-index audits / 74 embedding collections, with maximum bumps
3530328 and 3530768 bytes under the unchanged 8 MiB cap. These stress results
precede the subsequent descriptor kernel additions; their gates are pending.

## Default-policy update

The four pathological Array/RegExp cases from the initial Node timeout list
are now skipped by default on both engines. `--include-slow` restores them.
Default full runs select 1333 files, execute 1329, and report four skips
separately from failures and not-run files. Node now has no timeout by default;
positive `--timeout-ms` enables its optional cap, and zero disables it.
The guest's existing watchdog and instruction budgets remain unchanged.

Default PASS/FAIL/elapsed output remains enabled. Node now writes these lines
synchronously so redirected/pipe output does not wait for event-loop callbacks
while the supervisor is blocked in a worker. `--quiet` and `--summary-only`
remain explicit opt-outs. Historical full-corpus results below retain their
original all-tests/no-skips policy and bounded-run settings; they have not
been silently reclassified as new default-run measurements.

### Completed uncapped Node default run

2026-11-01, approximately 16:59 UTC:
`TZ=UTC node ecma_tests_runner_node.js` (no timeout option).
**1218 passed / 111 failed / 0 timed out / 4 skipped / 0 not run**;
1333 selected files, 1329 executed; runner elapsed **139.106478 seconds**.
Default per-file PASS/FAIL/timing lines were emitted during execution.

- `ecma`: 598 passed / 22 failed / 0 skipped.
- `ecma_2`: 163 passed / 9 failed / 0 skipped.
- `ecma_3`: 203 passed / 22 failed / 4 skipped.
- `ecma_5`: 254 passed / 58 failed / 0 skipped.

The four fewer failures than the original five-second run are exactly the
four configured skips, not fixes to test expectations or VM language support.
The original failure review retains its four timeout entries as historical
results. A new full guest baseline has not been substituted for the earlier
one; guest default selection and mixed skipped/positive/negative behavior are
checked separately.

Policy validation: default Node/guest `--list` output agrees (1329 runnable,
1333 selected, four skipped); `--include-slow --list` restores 1333 runnable.
A guest mixed selection executes its positive and negative tests successfully
and reports all four skips. Explicit Node `--timeout-ms 0` passes the same
positive/negative pair. Re-enabling the four slow cases with a 50 ms explicit
Node cap reports four timeouts and zero skips, demonstrating that optional
limits still work. Fail-fast accounting keeps four configured skips separate
from one executed failure and one not-run file. No corpus or VM code changed.

## Original all-tests bounded baselines

2026-11-01, approximately 16:22--16:25 UTC. Both engines execute all
**1333 files, zero not run and zero skipped**. Timeout counts below are
subsets of failures, not additional outcomes. All source files are unchanged.

- **Standalone guest: 800 passed / 533 failed / 28 timed out / 0 not run**.
  Pass rate 60.02%; runner elapsed **552.318344 seconds**. Command:
  `TZ=UTC ./artifacts/js_runner.exe artifacts/ecma.snap ecma_tests_runner.js --verbose --timeout-ms 5000 --instruction-limit 2000000`.
  - `ecma`: 392 passed / 228 failed / 17 timed out, 620 files.
  - `ecma_2`: 146 passed / 26 failed / 0 timed out, 172 files.
  - `ecma_3`: 144 passed / 85 failed / 5 timed out, 229 files.
  - `ecma_5`: 118 passed / 194 failed / 6 timed out, 312 files.
- **Direct Node: 1218 passed / 115 failed / 4 timed out / 0 not run**.
  Pass rate 91.37%; runner elapsed **161.120027 seconds**. Command:
  `TZ=UTC node ecma_tests_runner_node.js --timeout-ms 5000`.
  Node v24.14.1 with an ordinary, non-contextified global realm.
  - `ecma`: 598 passed / 22 failed / 0 timed out, 620 files.
  - `ecma_2`: 163 passed / 9 failed / 0 timed out, 172 files.
  - `ecma_3`: 203 passed / 26 failed / 4 timed out, 229 files.
  - `ecma_5`: 254 passed / 58 failed / 0 timed out, 312 files.

The runs are serial. They have the same watchdog setting but different
resource models: the guest additionally has an instruction budget and an
inner guest-heap cap; Node has a V8 old-space limit and worker startup grace.
These are bounded bring-up observations, not unbounded compliance scores or
an interpreter speed comparison. Defaults and resource details are in
[ECMA_TESTS.md](ECMA_TESTS.md).

Cross-engine outcomes: **790 pass both**, **428 pass Node but fail guest**,
**10 pass guest but fail Node**, and **105 fail both**. Node-passing cases
give useful next targets, but source review is still required before treating
every difference as a standard ES5.1 defect. See the complete
[Node failure review](ECMA_NODE_FAILURE_REVIEW.md); no failure is waived.

## Guest gaps exposed by the new coverage

Of 533 failed files, the initial diagnostic breakdown is:

- 459 structured JavaScript/assertion failures, including standard-library
  gaps, legacy expectations and missing proprietary facilities.
- 10 failures explicitly reporting heap/storage limits (notably huge sparse
  arrays); these are not automatically proof of incorrect scalar semantics.
- 28 timeouts: 13 instruction-budget and 15 wall-clock watchdog limits.
- 36 worker terminations: **33 native exit-70 unsupported paths**, **one
  SIGSEGV**, and **two explicit early exit-0 cases with no result**. Early
  quits are not treated as passes. Some are authored shell skips, not crashes.

The SIGSEGV is `ecma_5/RegExp/exec.js`. Representative exit-70 cases include
`ecma/Date/15.9.5.2-1.js`, several Math coercion/edge-case tests,
`ecma/String/15.5.4.11-1.js`, `ecma_3/Statements/switch-001.js`, and
`ecma_5/Number/toString-radix-handling.js`. These are missing/unsupported
execution forms or stability defects, not failures of every CALL opcode.
The supervising i386 process remains working and continues the suite.

Some useful standard-library coverage subsets within `ecma_5`:

- JSON: 20 passed / 16 failed.
- Object: 10 passed / 38 failed.
- Array: 8 passed / 15 failed.
- Function: 4 passed / 8 failed.
- Strict: 19 passed / 24 failed.

This materially extends the earlier Test262 chapter selection: it exercises
Date/Math/String coercions, built-in descriptors, array algorithms, JSON,
Object operations and additional strict behavior. The initial task establishes
the baseline; it does not implement those missing VM features or proprietary
SpiderMonkey APIs.

## Scope

The original baseline executed all 1333 standalone test files in the unchanged
external `ecma`, `ecma_2`, `ecma_3` and `ecma_5` directories. Infrastructure/helper files are
handled as described in [ECMA_TESTS.md](ECMA_TESTS.md). Current defaults exclude
only the four explicitly reported cases above; `--include-slow` restores
all-test execution. This ledger measures raw coverage
for the ES1--ES5.1 VM project, not a claim that every historical expectation
is standard ES5.1 behavior. No VM, C, demo or external-test source changes
are part of this bring-up.

## Initial complete control run

- 2026-11-01, approximately 15:54 UTC, Node v24.14.1, `TZ=UTC`,
  `node ecma_tests_runner_node.js --timeout-ms 1000`:
  **1184 passed / 149 failed / 0 not run**; 35 failures were timeouts.
  All 1333 files executed; runner elapsed 131.966976 seconds. Node used
  serial bounded workers, but this first run used the default contextifying
  global proxy. The subsequent baseline uses Node's ordinary realm global
  where available and a larger five-second limit; do not combine the two as
  if they were one run.
  - `ecma`: 588 passed / 32 failed / 10 timed out.
  - `ecma_2`: 163 passed / 9 failed / 0 timed out.
  - `ecma_3`: 203 passed / 26 failed / 4 timed out.
  - `ecma_5`: 230 passed / 82 failed / 21 timed out.

## 2026-11-04 20:23--20:35 UTC: full cleanup audit

- Frozen implementation `430cad1`, standalone js_runner, complete configured
  selection: **1333 selected / 1329 executed / 990 passed / 339 failed /
  39 timed out / 4 configured skips / 0 not run**. Timeouts are included in
  failures. No test or exclusion was changed.
- Harness elapsed 685095.617 ms; process wall 686.53 seconds; peak RSS
  463576 KiB. `ecma`: 472/148 (11 timeouts); `ecma_2`: 148/24;
  `ecma_3`: 175/50 (1 timeout, 4 skips); `ecma_5`: 195/117 (27 timeouts).
- Completed control: archived `fa54ddb` reports the same 990 passes / 339
  failures, including 39 timeouts, 4 configured skips and 0 not run, in
  685452.750 ms harness elapsed / 685.78 seconds wall, peak RSS 463568 KiB.
  Specific filename comparison gives **990 preserved / 0 gained / 0 lost**.
- Direct Node reports 1218 passes / 111 failures / 0 timeouts / 4 skips /
  0 not run, in 125631.019 ms / 125.78 seconds wall, peak RSS 149556 KiB.
  The guest preserves 961/1218 specific Node passes; 257 gaps remain,
  unchanged. See the [full cleanup audit](CLEANUP_VALIDATION_2026-11-04.md).
- Raw output stays in ignored `artifacts/cleanup-full.j9oRH8/ecma-current.log`
  and `.time`; stderr failure lines are in `.time`, alongside process metrics.

## Investigation notes

- The first nonisolated Node attempt hung inside native `Array.splice` on a
  length-4294967295 sparse array, despite a VM-script timeout. An external
  process watchdog now records the failure and continues. No test was removed.
- An early guest attempt created contexts without restoring intrinsics;
  an Array.prototype mutation contaminated later tests. That run was discarded.
- The guest currently has a native exit in `ecma/Date/15.9.5.2-1.js`.
  Serial fork workers now contain such failures and preserve a complete
  denominator instead of stopping at the first native exit. The known-good
  `ecma/Array/15.4.4.1.js` passes in the same smoke run; the Date native exit
  counts as failed, not as a passing negative test.
- The rebuilt generic image has SHA-256
  `5aa7f3a8f837676eaac5073e736b5e1f68c0c74b95ced3ba613e6f0419668cf0`,
  identical to the preceding performance checkpoint. The interpreter has not
  been changed to make these tests pass.
- The complete five-second baselines are recorded above. Increasing Node's
  timeout resolved 31 earlier timeouts. Using an ordinary global fixed three
  harness artifacts: `ecma_5/Global/adding-global-var-nonextensible-error.js`,
  `ecma_5/Object/proto-property-change-writability-set.js`, and
  `ecma_5/misc/function-definition-eval.js`. These must not be mislabeled as
  Node language defects or fixed by weakening the tests. Interrupted and
  contaminated attempts are not pass-rate baselines.
- Final runner checks: Node and guest `--list` output are byte-identical for
  1333 files; a known positive plus a `-n.js` expected-exception test pass on
  both engines; `--fail-fast` on two failing files reports one executed failure
  and one not run on both. Control characters in failure messages are escaped
  for single-line readable logs. The review inventory was cross-checked against
  every one of the 115 Node failures. All workers have exited or been reaped.
