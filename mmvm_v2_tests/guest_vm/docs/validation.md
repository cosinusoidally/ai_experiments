# Validation scope and current limitations

The [contract 201 cycle](full-cycle-201.md) is complete. Both Linux paths
agree on 1235 ECMA passes, five failures and 93 skips. The supervisor rejected
the ECMA comparison against a pre-exclusion control. Comparing filenames
under the approved exclusions shows one gain and no losses. Both Linux paths
passed all 15 stock Octane groups; Linux and Wine passed Test262 3292/3292.
See the ledger for builds, memory, application and integration checks.

## Historical contract 200

Its full executable ECMA preflight is
**1228 pass / 20 known fail (14 watchdog timeouts) / 85 configured skips /
zero unrun**, with all 1333 verdicts exactly matching accepted 186. Process
cost is **426.68 s / 264968 KiB**. Node core, real-i386 kernel integration and
bounded structural GC pass. Both Linux Test262 runs pass 3292/3292. The full
snapshot and remaining executable selections accept all gates, including all
fifteen stock Octane groups, bounded applications and byte-identical source
rebuilds. Fourteen supplementary outcomes pass across both launchers, and
fresh js_min builds the identical snapshot. Microsoft cscript and Windows
self-builds match; Node/cscript PE outputs match. Wine Test262, shell/network,
raw CRT, clean Linux/Wine mishmashvm bootstrap/SDL, packaging/debug consumers
and JS-Interpreter checks pass. The [completed contract-200 ledger](full-cycle-200.md)
records receipts, scope and resource tradeoffs. Adjacent same-source builds
show a 2.9% current-engine slowdown in one pair, not a build speedup; slower
historical bootstrap comparisons and higher Typescript/Mandreel RSS are retained.

## Intermediate cleanup candidates 191--199 (historical)

The changes retain the metadata-ownership
cleanup with bounded classification workspace and
[compound raised-error/catch allocation](exception-entry-transactions.md).
The workspace now uses paged integer membership rather than a dictionary.
The complete 194 snapshot phase passes, but its executable dictionary
partition 6 loses a pass to the watchdog. Candidates 195/196 defer native frame
reflection at budget yields; portable core and fourteen supplementary outcomes
including bounded structural GC pass. 196 also has a byte-identical genuine
source rebuild. The failed 196 preflight loses two watchdog passes; 197's
[native return ownership](native-return-continuations.md) recovers the Function
case. 198/199 still lose dictionary partition 6. 200 combines
[prepared activation layout](activation-layout.md) with
[common call-entry commit and dependency-checked kernel tail transfer](call-entry-handoff.md)
to restore the full executable passing set. All unsuccessful runs remain
recorded separately; no watchdog or scope changes.
The complete 193 executable queue restores all accepted-186 passes, including
Test262 and all fifteen stock Octane groups, but still has a Mandreel loading
cliff. The preceding 191 queue is rejected for four lost ECMA watchdog
passes and resource regressions. The complete 192 ECMA run recovers those
four files but loses another descriptor test: **1227 pass / 21 fail / 85
skips**, zero unrun. Its Test262 passes **3292/3292** and fourteen stock
Octane groups finish, but Mandreel loading is interrupted after 324 seconds.
These failed results remain recorded; no focused pass overrides them.

The preceding completed accepted batch is contract **186**. Its
[general VM/parity report](ecma-general-recovery.md) records full Linux
snapshot and executable ECMA runs, each with 1228 passes, 20 known failures,
85 configured exclusions and no unrun: two gains and no lost contract-184
passes. Both Linux queues
accept all stated gates, including all stock Octane groups and Test262.
Five-host source-build identity, Microsoft cscript packaging, Wine Test262,
debug consumers and clean Linux/Windows application bootstraps also complete
for 186. Contract 200 is independently validated above; those historical
results were not inherited by the intermediate candidates.

## Earlier completed cross-platform cycle, contract 184

Its
[completed recovery cycle](full-cycle-184.md) records both Linux launchers,
all fifteen stock Octane groups, imported Test262 **3292/3292** on Linux/Wine,
core/GC, bounded demos/servers, supplementary programs, debug consumers,
five-host source-build identity and clean Linux/Windows mishmashvm bootstraps
and SDL inputs. Node/cscript PE outputs match. No previous image's acceptance
is inherited.

Confirmed full ECMA is **1226 pass / 22 fail (14 timeouts) / 85 configured
skips / zero unrun**, one restored historical pass and no lost baseline
passes. An initial executable run has two extra timeouts; it remains recorded
with the original supervisor's `accepted=false`, followed by a separate
complete confirmation. The recovered watchdog margins remain small.

The [performance correction](performance-regression-recovery.md) reduces
js_min build RSS 26.8%. Adjacent CPU controls are neutral; higher historical
core RSS and slower unpaired Windows/build/stock samples are not hidden.
Cscript's measured source peak is 1131700 KiB with zero target swap, not a
simultaneous helper aggregate. The report documents the initial guard stop,
corrected packaging-group measurement and system-wide background paging.
This is neither full ES5.1 compliance nor a universal CPU/RSS improvement.
The [Date design](date-basic-bringup.md) describes the UTC implementation and
its remaining timezone/parser limitations.

## Earlier completed cycle, contract 182 (historical)

Its
[complete fresh validation cycle](full-cycle-182.md) covers both Linux
launchers, all fifteen stock Octane groups on both deployment paths, all 3292
imported Test262 cases on Linux/Wine, and exact ECMA passing-set comparison.
ECMA is **1154 pass / 175 fail (18 timeouts) / four configured skips**: one
gained Node-passing test, zero lost contract-178 passes. This is not full
ECMA compliance; Date/Unicode and the other documented gaps remain.

Five source-build hosts produce bit-identical snapshots; cscript/Node PE
packaging also matches. Structural GC, bounded demos/servers, supplementary
programs, shell/I/O/networking, ELF/PE publication, real debugger consumers,
clean Linux/Windows mishmashvm bootstraps and bounded SDL inputs pass. The
executable-only gates remove their source snapshots. The report preserves
per-launcher receipts and the immutable baseline used for this cycle.

Resource claims are qualified: matched guest-seed source-build performance is
flat, not a material speedup; the paired stock scores are mostly higher but
not universally so. Mandreel peak RSS is roughly 4.4% higher than its old
control, historical core peak is higher, and unpaired build/Typescript timings
vary. See the report rather than inferring universal performance parity from
correctness acceptance. No heavy test/build process remains at handoff.
The [property compatibility batch](property-compatibility-batch.md)
records its implementation and intermediate checks. The final contract-178
report below records independent full-suite/platform validation, without
inheriting a previous image's acceptance.
The [contract-176 cycle report](full-cycle-176.md) records its five-host identity
and the direct-accessor failure which stopped full validation. The
[contract-177 report](full-cycle-177.md) tracks the corrected entry and new
validation. Neither inherits previous-image full acceptance.
The [contract-178 report](full-cycle-178.md) records the cache-first correction
after contract 177's Test262 performance concern and the completed current-image
correctness gates: both Linux launchers, all fifteen stock Octane groups,
Test262 on Linux/Wine, exact ECMA passing-set comparison, five-host source-build
identity, cscript packaging, GC, applications, clean Linux/Windows mishmashvm
bootstraps and bounded SDL input. Adjacent CPU controls and historical debugger
checks are distinguished explicitly; there is no suite-wide parity claim.

The preceding section retains contract 182; current contract 184 is above.
The earlier broad checkpoint (including debugger consumers) on
**27 December 2026** uses native
contract **172**, standalone file format **2**. The completed
[contract-172 full-cycle report](full-cycle-172.md) records both Linux launcher
passes, Wine, cscript, source-build identity, stock Octane, applications,
bootstraps and real debug consumers. Normal execution image `f7d3893` remains
byte-identical after the optional debug-location correction `5c583e1`.
The [caller implementation](legacy-function-caller.md) describes the semantic
change; the older [contract-171 full-cycle report](isfinite-full-validation.md)
preserves its separate diagnosis and measurements after the
[program-adoption correction](program-adoption-transactions.md).
The [isFinite report](global-isfinite.md) records focused acceptance;
contract 169 below is the historical comparison baseline. Historical
platform/debugger results are not new acceptance.

## Completed cycle, 2026-12-27

Imported Test262 passes **3292/3292** on both Linux launchers and Wine. All
15 stock Octane groups pass on both Linux launchers. Core, GC, 22 bounded
application and 14 program outcomes, file/socket/HTTP checks, all five normal
source-build hosts, Windows packaging, both original-tree mishmashvm bootstraps
and bounded SDL/input checks complete. Real GDB and our debugger pass after
fixing overly conservative optimized local availability; normal snapshot bytes
and all executable instructions remain unchanged.

Full ECMA is **1148 pass / 181 fail / four configured skips**, with zero unrun,
not full compliance. The strict snapshot comparison remains `accepted=false`
for one constructor watchdog outcome; equal totals do not conceal its different
passing set. The complete report retains that difference and optional debug
build costs rather than asserting universal performance parity.

Cscript's completed source-process peak **RSS-plus-swap is 1102420 KiB**,
**0.55%** above the earlier successful sample; target swap is zero. The earlier
strict zero-swap interruption is retained. An adjacent Windows first-TCC control
finds **1.17%** higher combined memory, effectively identical compile time and
identical object bytes, not the larger unpaired historical difference.
These are Wine and bounded functional/stress checks, not fresh physical-XP/
Win11 tests or indefinite demo stability/FPS guarantees. See
[full measurements, scope and receipts](full-cycle-172.md).

## Full corrected-image validation, 2026-12-20

Both full Linux launcher passes complete with the actual suite snapshot
deleted before executable tests. Test262 **3292/3292** on each, as on Wine;
ECMA **1145/184/four skips** snapshot and **1146/183/four skips** executable,
no unrun or lost baseline passes. The sole difference is the borderline
Function/eval watchdog; the strict validator's `accepted=false` is retained.
Both core hosts pass 372 assertions; all 15 stock Octane groups on each
launcher, 22 application and 14 program outcomes, GC audits/workload,
shell/ctypes, file/network/HTTP and both kernel debugger hosts pass.

Node/js_min/Linux-self/Windows-self/WSH source snapshots match, as do Node/WSH
PE outputs. Successful WSH build: **619.829 s / 1096384 KiB** actual process
VmHWM, zero observed process/mapped swap; an earlier guard-stopped attempt
remains recorded. Both clean mishmashvm bootstraps preserve all eight hashes;
bounded Linux test(0)/(16), Windows test(2)/(16), input/continued-rendering/
normal-close and direct numeric positive/negative controls pass. Wine is not
a fresh physical-XP/Win11 result. The report preserves whole-sweep performance
losses and smaller adjacent old/new control differences instead of asserting
universal performance equivalence. See the
[complete measurements and qualifications](isfinite-full-validation.md).

## JS-Interpreter integration, 2026-12-21

The new shared harness loads unchanged `acorn.js` followed by `interpreter.js`
from the external local copy. All **four end-to-end cases pass** in the
freestanding Linux executable, the hosted js_min/native guest with a compatible
code image, direct Node and Node `--jitless`. The guest repeat run passes 12/12.
Negative controls verify failure, nonzero exit, continuation and fail-fast on
both outer engines. Per-case setup/execution and total/load timing are reported.

No VM code is changed: the newly built snapshot is byte-identical to the
contract-171 image above. Both runners use the library's documented synchronous
RegExp mode, not Workers or an inner Node `vm` service. The external sources
are not patched, minimized or compiled with Closure Compiler. This initial
suite is not full JS-Interpreter, Date/Unicode or asynchronous coverage, and
does not claim a new complete VM regression cycle. See
[setup, results and comparison limits](../../JS_INTERPRETER.md).

## Historical checkpoints

The following sections describe their stated source versions and dates, not
additional current results. In particular, the language/Octane/build tables
under the December-4 checkpoint belong to that checkpoint. Use the contract-171
summary above and its full-cycle report for the latest completed scope.

### Guest-owned isFinite, 2026-12-20

Contract 170: both core hosts pass 15 programs / 372 assertions. Direct Linux
executable numeric-globals coverage passes 29 assertions, with a deliberately
wrong implementation rejected. Full imported Test262 passes 3292/3292,
331.20 s / 213144 KiB; focused ECMA preserves two passes and one existing
Date-related failure. Node/js_min/self-hosted snapshots are byte-identical.
The preceding full ECMA, Octane, application and Windows/cscript/mishmashvm
results below remain historical, not fresh runs for contract 170. See the
[implementation report](global-isfinite.md) for remaining direct-root gaps.

### Post-GC allocation budget, 2026-12-19--20

Contract 169 corrects the allocation-budget growth exposed by the prototype
batch's Typescript memory control. Full ECMA preserves all 1333 contract-168
statuses: 1145 pass / 184 fail (20 timeouts) / four skips / zero unrun,
505.08 s / 244276 KiB. Full imported Test262 passes 3292/3292,
358.64 s / 230020 KiB. Both core hosts pass 347 assertions; all 22 application
and 14 program outcomes pass. All 15 stock Octane groups pass, total wall
1228.99 s, with Typescript peak 290012 KiB, Mandreel 376596 KiB, Splay
294656 KiB and Gameboy 57216 KiB. Timings and remaining losses are not hidden.
Node/js_min/self/cscript snapshots and Node/cscript PE outputs are identical;
all 36 prototype files also pass under Wine. Clean Linux/Windows mishmashvm
bootstraps match eight reference objects; Linux test(0)/(16) and Windows SDL
test(2)/(16) pass input/continued-rendering/normal-close checks including `i`.
These are fresh gates, not inherited from contract 168. See
[policy, precise comparisons and remaining gates](post-gc-allocation-budget.md).

### Legacy prototype accessor, 2026-12-19

All 36 targeted Node/SpiderMonkey-passing prototype files now pass. Full ECMA:
**1145 pass / 184 fail (20 timeouts) / four skips / zero unrun**, 505.35 s /
250184 KiB. Two lost historical passes remain explicit: an old extension
expectation also rejected by Node/SpiderMonkey, and the borderline 2000-argument
Function/eval watchdog. Do not infer a zero-loss matrix from the focused gains.
Full Test262: **3292/3292**, 344.32 s / 230756 KiB. Both core hosts pass
15 programs / 347 assertions. All 22 application and 14 program outcomes pass
under snapshot and executable paths, including structural GC audits. Build
identity/performance checks are in progress; platform results below remain
dated contract-167 evidence until refreshed. See the
[implementation, measurements and caveats](legacy-prototype-accessor.md).

### Receiver validation and guest coercion, 2026-12-19

Full default ECMA: **1111 pass / 218 fail (19 timeouts included) / four skips /
zero unrun**. All 1333 file statuses compared: **nine gained Node-passing
files, zero lost baseline passes**. Node overlap is 1077 common / 141 Node-only /
34 guest-only passes. Full imported Test262: **3292/3292**, no failures,
timeouts or unrun tests. No external test, harness or budget changes.

Both core hosts pass 15 programs / 332 assertions; actual i386 fixtures cover
both operand modes. Structural GC audit drivers pass, and the standalone
workload separately passes 24 rounds / 69 automatic native-counter collections.
All 22 application and 14 program outcomes pass through snapshot/executable
launchers, packaging inputs absent before executable matrix phases. Ten Node
debug build/packaging checks pass. Fresh Node/js_min/self-hosted snapshots
compare byte for byte. js_min source build: **105.58 s / 300716 KiB**;
self-build: **87.65 s / 257108 KiB**. No significant build regression observed.

Microsoft cscript source build and Win32 packaging now pass byte identity
against Node (snapshot also matches js_min/self-build): **598.097 s / 1092432
KiB** actual source-process peak; packaging **49.216 s / 58392 KiB**. Zero
cscript process/mapped swap, but host-wide other-page swapping occurred.
Input-free Win32 hello passes. Full stock Octane now passes **15/15 groups**;
retained Typescript/DeltaBlue controls do not reproduce a substantial CPU/RSS
regression. All nine gained ECMA files also pass under Wine, unchanged limits.
Clean Linux mishmashvm reference/guest bootstraps match the eight goldens at
default maximum. Windows reference/guest bootstraps also match all eight
objects; guest wall time is 273.256 s and monitored peak is 234864 KiB.
Linux test(0)/(16) and Windows SDL test(2)/(16) pass, including `i` and normal
close. These are bounded checks, not long soaks or fresh physical-Windows runs.
Use the report's scope rather than silently applying
the older platform/benchmark receipts to contract 167. See
[design, exact gains, timings and coverage](ecma-receiver-coercion.md).

### Native call instruction selection, 2026-12-14

Effect-free optimized native call arguments use direct constant/register
PUSHes; one shared frame-argument-base constant removes duplicated offsets.
Optimized function entries have uniform 16-byte alignment using original
i386 NOPs. Evaluation order, cdecl, heap layouts and -O0 remain unchanged.
Kernel code shrinks 10781 bytes (1.29%); total snapshot shrinks 264 bytes.

- Full ECMA: **1102 pass / 227 fail (19 timeouts included) / four configured
  skips / zero unrun**. All 1333 filename statuses match the baseline exactly;
  no gained or lost passes. Node parity remains 1068 common / 150 Node-only /
  34 guest-only. **502.69 s / 250056 KiB**; fresh old control 506.84 s.
- Full imported Test262: **3292/3292**, zero failures/timeouts/unrun;
  **351.55 s / 230628 KiB**, fresh old control 354.81 s / 230724 KiB.
- Both Node/js_min core suites (15 programs / 324 assertions each), native
  i386 fixtures in both operand modes, bounded GC (24 rounds / 69 native
  counter collections), all 22 application and 14 program outcomes, and all
  **15/15 full-stock Octane groups** pass. Executable phases remove actual
  packaging inputs. Ten existing Node debug build/packaging checks pass;
  this does not claim a fresh debugger or all-host debug run.
- Node/js_min/genuine Linux self-build/Microsoft cscript source snapshots
  compare byte for byte. Node/cscript Win32 executables match. Actual cscript
  build peak **1090168 KiB**, zero process/mapped swap; the host swapped some
  other pages. Packaging peak **58580 KiB**. Do not claim host-wide no swap.
- Clean Linux and Windows/Wine guest mishmashvm bootstraps, both at default
  maximum, match all eight golden outputs and fresh genuine SpiderMonkey
  reference outputs byte for byte. Linux test(0), bounded Linux test(16) and
  Windows tests(2)/(16), including i and normal close, pass. External shell
  restored exactly; no application edits.

No significant throughput gain is established: ECMA/Test262 differences are
under 1%, self-build is 1.8% slower in one pair with equal peak, and suspect
Octane scores require the controls/repeats recorded in the report. Typescript
adjacent differences range from -5.1% to +1.1%. Cscript is slower than the
preceding historical measurement. No fresh full Windows corpus, Windows
self-build or physical XP/Win11 run is claimed. See
[complete design, scores, memory, image identities and limits](call-entry-throughput.md).

### Compiler scratch pool, 2026-12-13

45cd37b simplifies root scratch ownership and replaces allocated/free stacks
with one register-number pool/cursor. Native contract stays 165. Full ECMA
preserves every baseline filename: **1102 pass / 227 fail (19 timeouts) /
four configured skips / zero unrun**. No gains or losses; Node parity remains
1068 common / 150 Node-only / 34 guest-only passes. Full imported Test262:
**3292/3292**, no failures/timeouts/unrun, 335.22 s / 214428 KiB (16172 KiB
less peak than the preceding run, essentially unchanged time).

Both Node/js_min core hosts, actual i386 fixtures, optimized/-O0 debug identity,
all 22 application and 14 program outcomes, and **all fifteen full-stock
Octane groups** pass. Executable phases run without their actual packaging
inputs. Node/js_min/genuine Linux self-host/Microsoft cscript source builds
produce bit-identical snapshots; Node/cscript PE outputs also match. Actual
cscript peak is 1088096 KiB with zero selected-process swap, but desktop
pages were swapped on the host; the report preserves that distinction.

Clean Linux and Windows/Wine mishmashvm guest bootstraps pass at the default
maximum, all eight objects bit-identical to fresh genuine SpiderMonkey
references and the established goldens. Bounded test(16) movement/reset/i
and normal close pass on both platforms; Windows also repeats test(2), Linux
test(0). Original external shell restored and worktree clean. No fresh
physical Windows run or exhaustive mishmashvm demo claim.

See [design, full measurements, Octane scores and caveats](compiler-scratch-ownership.md).
That report also corrects a historical labeling issue: pre-existing Windows
shell hash 3222fb8b is an older guest, not SM. The genuine reference is taken
from the already supplied ZIP, separately identified and tested.

### Earlier checkpoints

Everything below is dated history. Its measurements, missing gates and
performance comparisons belong to those revisions; use the native-call
section above and its report for current coverage.

### Frontend cleanup, 2026-12-13

The root-scope refinement (ac0df2d, native contract still 165) preserves all
1333 ECMA baseline filename statuses: **1102 pass / 227 fail (19 timeouts) /
four configured skips / zero unrun**. There are no gained passes; Node parity
remains 1068 common, 150 Node-only and 34 guest-only passes. Full imported
Test262 passes **3292/3292**, zero failures/timeouts/unrun.

Both core host suites, actual native fixtures, debug machine-code identity,
22 application and 14 program outcomes, and all fifteen full-stock Octane
groups pass. Executable application/program phases run with packaging inputs
absent. Node, js_min and genuine self-build snapshots are byte-identical.
No fresh Windows/cscript/mishmashvm validation is claimed.

This is not a universal performance/memory acceptance: fresh controls
reproduce roughly 16 MiB additional peak RSS in Test262 and guest-executed
frontend work. Moving declaration helpers to module scope (de7473b) passes
the Node core suite, full ECMA/Test262, all 22 application and 14 program
outcomes, and Node/js_min/genuine self-build identity checks, but does not
remove that peak. Its full ECMA per-file outcomes are unchanged. The fifteen
Octane and both-host core/debug gates above belong to the preceding
root-scope image, not fresh runs of this small follow-up. Timings, exact image identities,
Octane scores and remaining investigation are recorded in
[the frontend worklog](frontend-throughput-cleanup.md).

### Conditional lowering, 2026-12-12

Native contract 165 preserves every ECMA baseline filename status: **1102
pass / 227 fail (19 timeouts) / four skips / zero unrun**, 482.04 s and
266196 KiB peak RSS. There are no additional passes. Node parity remains
1068 common, 150 Node-only and 34 guest-only passes. Test262 passes
**3292/3292**, zero failures/timeouts/unrun, in **320.46 s / 214304 KiB**,
versus fresh retained control 350.63 s / 230844 KiB (8.6% less wall time).

Node/js_min/genuine self-build snapshots are byte-identical. Both full host
core suites, actual native fixtures, bounded structural GC and optimized/-O0
debug code identity checks pass. All 22 application and 14 program outcomes
pass through snapshot and executable launchers with packaging inputs absent
for executable phases. All fifteen full-stock Octane groups pass; fresh
Mandreel control reproduces the higher RSS than the historical report.
Richards retains a small short-run slowdown, not a universal speedup claim.
See [measurements and implementation history](ecma-execution-batch164.md).
No fresh Windows/cscript/mishmashvm validation is claimed for this batch.

### Allocation-driven growth, 2026-12-12

Native contract 163 (d081a7f) separates request-sized no-progress allocation
growth from mostly-live proportional growth, using the same minimum/clamping
transaction. No record-layout, array-growth-factor, placement or language
semantics change. See [implementation and full receipts](allocation-driven-heap-growth.md).

- Full ECMA retains exactly all 1333 baseline file statuses: 1102 pass /
  227 fail (19 timeouts) / four existing skips / zero unrun; 266192 KiB peak.
- Test262 passes 3292/3292, zero failures/timeouts/unrun; 230848 KiB peak.
- Core, structural/native GC, object and JSON checks pass; original large
  JSON array remains within its unchanged watchdog and worker maximum.
- All 22 application and 14 program outcomes pass through snapshot/executable
  launchers, with actual packaging inputs removed for executable phases.
- All 15 full-stock Octane groups pass. Typescript 292288 KiB, Mandreel
  448116 KiB. The paired nondiagnostic Typescript result has 42.2% lower
  RSS with a small 2.3% higher wall time; retain that caveat.
- Node/js_min/genuine self-build/old-seed builds produce identical snapshots.
  The new runtime builds the same source faster with less peak memory than
  the retained runtime in an adjacent control (83.79 s / 239272 KiB versus
  87.12 s / 275312 KiB). Fresh Microsoft cscript 5.7 source build and Win32
  packaging also pass and compare byte for byte with Node. Actual cscript
  peak 1180088 KiB with zero swap. Clean full mishmashvm bootstraps pass on
  Linux and Wine, all eight objects bit-identical to the reference goldens.
  Linux peak 229712 KiB; adjacent Wine controls 284932 KiB / 272.233 s old
  versus 229932 KiB / 269.131 s new. Original Windows shell restored. No
  physical Windows retest or fresh interactive mishmashvm SDL soak is claimed.

### Cross-host and full-stock follow-up, 2026-12-11–12

[Fresh cscript, clean bootstraps and full-stock Octane](../../FULL_VALIDATION_CONTRACT162_2026-12-11.md)
validate the same contract-162 source, without a VM implementation change.
Microsoft cscript 5.7 builds a snapshot byte-identical to Node, js_min and
the genuine self-build; its packaged Win32 executable also matches Node.
Actual cscript peak RSS is 1179688 KiB, with zero process/mapped swap.
Fresh clean Linux and Win32 guest mishmashvm bootstraps pass and reproduce
all eight reference objects byte for byte. All fifteen full-stock Octane
groups pass, including RegExp and Mandreel. The report retains per-group
scores, wall time, RSS and comparison controls, including Typescript's
higher peak than the older contract-153 run. This does not rerun or claim
to explain the historical intermittent Windows SDL failure.

The [Typescript RSS diagnosis](typescript-rss-investigation.md) subsequently
isolates the backing growth-factor change in b5772ec using reciprocal
single-line diagnostic builds. It records the resident/free-heap breakdown;
no working VM fix has been applied.

The subsequent [exact expansion trace](heap-growth-tracing.md) records a
655464-byte Scanner.lineMap backing request failing immediately after GC
despite 240003784 indexed free bytes (largest span 294760). That selects
retry growth from 364.5 to 512 MiB, rather than live-pressure growth. The
optional external debugger-based tool adds no normal VM instrumentation.

### Function.arguments compatibility, 2026-12-11

[Design and detailed receipts](function-arguments-compatibility.md), native
contract 162 (56a6250): **1102 pass / 227 fail (19 timeouts) / four existing
skips / zero unrun** in complete ECMA, eight gains and zero lost pre-feature
passes. Matrix function_arguments162_2026_12_11. The final run is 481.67 s /
381360 KiB versus retained 469.94 s / 381356 KiB; no blanket speedup is claimed.
All 3292 imported Test262 variants pass, zero failures/timeouts/unrun, at
356.32 s / 303344 KiB. Its higher raw full time is recorded alongside an
adjacent retained-image heavy-case control (68.48 s versus current 66.61 s),
not assumed to be either a universal regression or proof of universal parity.
Core, focused integration and GC gates pass. Fresh Node/js_min/self-builds
and an adjacent old-seed build of current sources are bit identical,
8288304 nonsparse bytes. New/old-seed source builds take 90.33/89.44 seconds
and 275312/275116 KiB. js_min host-build peak RSS is higher than its retained
receipt (395940 versus 321672 KiB); this caveat is recorded, not called a
memory improvement. All 22 application and 14 standalone program outcomes
pass through both launchers, with actual packaging snapshots deleted before
executable phases. All fifteen Octane quick correctness groups pass; the
later full-stock and Windows/cscript/mishmashvm receipts are linked above. The direct
Node reference passes 19/19 focused files, and the expanded integration passes
the C loader and existing js_min as well as the executable and JS backend.

### JSON fixes, 2026-12-11

[Implementation and scope](json-bringup.md): **1094 pass / 235 fail (19
timeouts) / four existing skips / zero unrun** in the complete UTC ECMA run,
exactly two new passes and no lost baseline passes. Matrix column:
json157_2026_12_11 (bcfc9fc, native contract 157). The gains are JSON/stringify.js and
JSON/parse-mega-huge-array.js. JSON is 36/36 under the unchanged ten-second
watchdog and 128 MiB worker maximum; Date and Unicode code are unchanged.

The final complete run includes the private linked-parser-stack safeguard,
headroom recovery, numeric lookahead and separated capacity guard. All its
per-file statuses match the first JSON checkpoint. Node core and standalone
object integration pass, and JSON matches the fresh direct-Node result.
Test elapsed is 469.64 s versus 496.80 s; maximum reported RSS is 381356
versus 341284 KiB. More of the
large-array workload now completes, so do not advertise the whole-suite
peak as a like-for-like memory reduction. Further gate receipts are recorded
in the implementation report rather than assuming older broad receipts apply.

Full final Test262 remains 3292/3292, zero failures/timeouts/unrun, at
315.21 s / 303488 KiB, preserving the retained 314.95 s / 303140 KiB envelope.
Node, js_min and genuine self-build snapshots are bit identical and nonsparse,
8245200 bytes. Build times are 5.60 / 99.07 / 81.46 seconds. Final structural
GC passes 30 audits / 164187 edges within its 8-MiB cap; bounded application
checks pass 22/22 through both launchers, including demo8 garage/free-drive
and all three servers. Packaging snapshots are deleted before executable
phases. All 14 standalone program outcomes and all fifteen Octane quick
correctness groups pass. Native-root GC passes 24 rounds / 65 collections
under a 64-MiB maximum. The C loader passes the full JSON directory; js_min
passes object integration and 908 selected JSON assertions with explicitly
loaded matching native code. These are not fresh stock Octane scores or
Windows/cscript/mishmashvm receipts; exact scope is in the implementation report.

### Legacy with declarations, 2026-12-11

[Implementation and validation](../LEGACY_WITH_DECLARATIONS.md): exactly two
new passes, no lost baseline passes, in the full UTC ECMA run: **1092 pass /
237 fail (20 timeouts) / four skips / zero unrun**. The requested files are
ecma_3/Function/scope-001.js and ecma_5/Function/10.2.1.1.6.js. Node overlap is
1058 common, 160 Node-only, 34 guest-only and 77 common failures. Date and
Unicode implementations remain postponed and unchanged.

Full Test262 passes 3292/3292. Native validation then exposed a predecoded
dynamic-scope operand-addressing bug, fixed with schema-aware accessors under
contract **155**. Default-mode native code remains byte-identical to the
full-suite image, rather than relabeling its earlier run as contract 155.
Final Node/js_min core, three-host snapshot identity, 22/22 bounded demo/server
outcomes, structural GC and all fifteen quick Octane groups pass. Both target
files additionally pass in the final Win32 executable under Wine. Fresh full
stock Octane/cscript/mishmashvm checks below belong to the preceding source
checkpoint; they were not repeated for this compatibility change.

### Linux throughput follow-up, 2026-12-10

Native contract 154, implementation f202fa4 and compiler-scratch follow-up
5dcb43b: [current measurements and controls](../ECMA_EXECUTION_THROUGHPUT.md).
The f202fa4 full run preserves all 1090 ECMA passes and all fifteen stock
Octane groups pass. The follow-up restores baseline PdfJS memory after an
analysis-storage regression; Node/js_min core, 3292/3292 Test262, cross-host
and genuine self-build byte identity, and 22/22 bounded application outcomes
pass. Its fresh full ECMA run has one watchdog loss (dictionary partition 8),
also seen in an adjacent retained-image control; the fixed image then passes
the focused ordinary-watchdog run. That full run remains **unaccepted**, not
silently substituted for the 1090-pass matrix. No new ECMA pass is claimed.
Post-fix structural GC and all fifteen quick Octane groups pass; stock PdfJS
confirms restored RSS (123772 KiB, score 998). The preceding complete stock
timings belong to f202fa4, not the follow-up's quick correctness runs. Build
memory falls substantially; js_min elapsed is higher than the older unpaired
observation, while an adjacent retained-image control shows no self-hosted
build slowdown. See the work log rather than treating this as a universal
performance or complete ECMA parity claim.

The requested fresh follow-up is now complete in
[FULL_VALIDATION_2026-12-10.md](../../FULL_VALIDATION_2026-12-10.md): all fifteen
full-stock Octane groups pass on 5dcb43b, a fresh Microsoft cscript snapshot
matches Node/js_min/genuine self-hosting byte for byte, independently packaged
Win32 executables match, and clean Linux/Win32 mishmashvm bootstraps match all
eight reference objects. The original Windows shell is restored/hash-verified.
The Wine Test262/ECMA/SDL gates below remain the earlier completed checkpoint;
they were not repeated in this follow-up and must not be relabeled as fresh.

### Completed cross-platform checkpoint, 2026-12-04

This is the reading guide to the **completed 2026-12-04 checkpoint**, not a new
test run performed for this documentation update. Implementation: `0ca023f`,
native contract 153; final report: `729f6c5`. Full receipts, timing caveats and
commands are in [HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md](../../HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md).
Older measurements in topic histories must not replace this checkpoint.
The Linux language/core/build receipts are detailed in
[the handler-packing checkpoint](../ECMA_HANDLER_REGISTER_PACKING.md);
the final report adds the completed Windows, application and full-Octane gates.

#### Language suites

- Linux imported Test262: **3292 pass, 0 fail, 0 timeout, 0 skip, 0 unrun**;
  344.54 seconds, 303468 KiB peak RSS. The selected imported manifest covers
  chapters 06, 07, 09, 10, 11, 12 and 13. It is not a complete ES5.1 built-in
  conformance suite. See [the Test262 history](../../TEST262_STATUS.md).
- Linux ECMA: **1333 selected, 1329 executed, 1090 pass, 239 fail**, including
  **20 timeouts**, plus **4 existing default skips**, 0 unrun. Elapsed 506.55
  seconds; peak RSS 341412 KiB. The exact pass/fail filenames match the accepted
  contract-150 set, not merely its total. See [ECMA history](../../ECMA_TESTS_STATUS.md)
  and the `handler_packing_blocking_2026_12_04` column of
  [the outcome matrix](../../ECMA_TEST_RESULTS.tsv).
- The comparison Node baseline has 1218 passes, 111 failures and 4 skips.
  Intersection: **1056 common passes, 162 Node-only passes, 34 guest-only
  passes, 77 common failures**. The goal is the specific Node pass set, not
  numerical equality. Neither every corpus expectation nor every Node behavior
  is an ES5.1 requirement.
- Windows/Wine imported Test262: **3292/3292**, exit 0 confirmed; 370.701
  seconds, 307792 KiB peak RSS. Windows ECMA validation executes **all 1090
  Linux-passing files**, with no additional failure/timeout/abort, in four
  serial batches. The other 239 Linux failures and four exclusions were not
  selected by that parity gate; do not count them as Windows passes.

Date and Unicode/locale work remain postponed, not silently implemented. The
remaining ECMA set also includes extensions and legacy expectations outside
standard ES5.1. No Intl, Proxy, destructuring or SpiderMonkey extension should
be added just to turn a corpus counter green. Eight Node-passing standard
workload files currently time out: six dictionary-redefinition partitions,
the very large JSON array and the long switch workload. The timeout is an
observed outcome, not evidence that their semantics are wrong. The complete
feature grouping and qualifications live in
[ECMA_FEATURE_GROUPS.md](../../ECMA_FEATURE_GROUPS.md).

The four default ECMA exclusions are:

- `ecma_3/Array/regress-322135-03.js`
- `ecma_3/Array/regress-322135-04.js`
- `ecma_3/RegExp/regress-307456.js`
- `ecma_3/RegExp/regress-330684.js`

#### Full stock Octane under the standalone Linux VM

All fifteen groups complete in separate serial processes with stock timing
and the default heap, not just quick correctness. Scores are Octane scores,
not direct ratios of total process wall time. Total time is 1325.93 seconds;
RegExp and zlib account for 895.93 seconds (67.6%).

| Group | Score | Process seconds | Peak RSS, KiB |
| --- | ---: | ---: | ---: |
| Richards | 87.4 | 3.40 | 23936 |
| DeltaBlue | 86.1 | 4.69 | 58880 |
| Crypto | 157 | 28.55 | 41984 |
| RayTrace | 215 | 12.60 | 58880 |
| EarleyBoyer | 408 | 30.26 | 58752 |
| Splay | 608 | 4.27 | 382976 |
| NavierStokes | 246 | 11.24 | 28032 |
| PdfJS | 862 | 20.29 | 125272 |
| Mandreel | 304 | 135.09 | 575032 |
| Gameboy | 785 | 17.79 | 83584 |
| CodeLoad | 91.2 | 32.27 | 83584 |
| Box2D | 370 | 15.93 | 58880 |
| zlib | 511 | 299.63 | 60288 |
| Typescript | 1259 | 113.62 | 383032 |
| RegExp | 2.75 | 596.30 | 59008 |

These December-4 runs establish completion/correctness checks for that checkpoint, not universal
performance parity. Some raw scores/build times are slower than earlier
observations and are retained in the report. Targeted retained/candidate
controls did not establish a consistent universal slowdown; they do not prove
no regression on every workload. See [Octane documentation](../../OCTANE_GUEST_VM.md)
and the final report for comparisons rather than mixing scores from unrelated
images or host conditions.

#### Heap, applications and build identity

- Node core: 15 programs / 324 assertions, plus the existing integration
  checks. Seven standalone program gates run through each launch path (14
  checks total), including structural GC, raw FFI, guest compilation,
  multiplexed contexts and demo8 dependencies/I/O. The native structural run
  checks 164187 edges in 30 audits under an 8 MiB guest cap.
- Eleven bounded application gates (demos 1–8 and three servers) pass through
  each launch path: 22 checks. The source snapshot is removed during executable
  application tests. Demo8 checks include the garage and free-driving paths.
  This is not a claim of seven-minute runs, an endurance proof or a newly
  measured sustained FPS floor.
- Fresh snapshots from Node, js_min, genuine Linux self-build, Microsoft
  cscript and genuine Windows/Wine self-build are byte-identical. The final
  snapshot is **8207232 bytes**, SHA-256
  `09530ff820a9e2bf4b5a2f829ff95debafe7c5bd12cda1ab480c2bcdeba014ea`.
  Native code is 820779 bytes. This describes this build policy, not an ABI
  guarantee that all option combinations have the same size/hash.
- Linux source-build observations: Node 5.50 seconds / 325728 KiB, js_min
  103.64 seconds / 398464 KiB, genuine self-build 84.04 seconds / 400380 KiB.
  They are complete source builds, not snapshot-copy timings.
- Microsoft cscript 5.7: 623.913 seconds, actual process `VmHWM` **1187128 KiB**,
  zero observed swap. PE packaging separately: 50.160 seconds / 58912 KiB.
  Node and cscript PE output is byte-identical, 8249344 bytes. Windows genuine
  self-build: 99.837 seconds / 397000 KiB, identical snapshot.
- Clean, unmodified mishmashvm bootstrap: Linux 281.171 seconds / 337444 KiB;
  Wine 290.869 seconds. All eight golden object hashes match. Tests 0/1/2/16,
  rendering/input (including `i`) and normal close pass on both platforms.
  The original Windows jsshell is restored after substitution.

The earlier isolated Windows Penguin stack-overflow report remains
**unexplained and parked**, not fixed by the later successful repeats. See
[the investigation](../WINDOWS_PENGUIN_INVESTIGATION_2026-12-04.md). Wine
acceptance is not a fresh physical Windows XP run; the earlier bounded XP
network smoke test is separately recorded in [windows-xp-smoke.md](windows-xp-smoke.md).

## How to use this evidence

This documentation review does not rerun the full suites or source builds.
Reports and matrices are committed evidence; paths beneath ignored `artifacts/`
identify temporary receipts, not files guaranteed to survive cleanup or a
fresh checkout. Reproduce a measurement with matching sources/options rather
than assuming an old artifact exists. Full-cycle completion also does not
mean every ECMA expectation passed. Remaining Date/Unicode work stays parked.


Run memory-heavy jobs serially. Compare exact filenames and matching source
trees/images; timeouts close to the watchdog are sensitive to load. Preserve
raw failures and slower runs rather than replacing them with favorable focused
retries. A code change needs fresh relevant gates; a documentation-only update
does not rerun or strengthen these measurements. Use
[maintenance.md](maintenance.md) for commands and
[documentation-map.md](documentation-map.md) for the remaining architecture work.
