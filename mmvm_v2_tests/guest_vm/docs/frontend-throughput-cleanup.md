# Frontend throughput cleanup, 12 December 2026

Follow-up: the [compiler scratch-pool cleanup](compiler-scratch-ownership.md)
has completed its full corpus, Octane, cscript and mishmashvm gates. It
preserves the baseline and reduces the reproduced Test262/self-build peaks
in those observations. This page retains earlier experiments and measurements;
its final outstanding-memory notes describe the preceding checkpoint.

## Scope and acceptance

This follows the validated native-contract-165 execution checkpoint. Native
record layouts and generated interpreter code are unchanged; the work is in
the ordinary ES3-compatible parser/compiler and its compiler-owned buffers.
The `batch166` artifact stems are experiment identifiers, not a claim that
the native contract has changed. Baseline ECMA is 1102 pass, 227 fail (19
timeouts), four configured skips and zero unrun. Compare exact filenames,
not only totals. Date/Unicode, external tests and demos remain unchanged.

The first goal is the remaining ordinary execution-timeout cases. A completed
diagnostic without a watchdog is not a passing default suite test. Broader
regression gates, including build performance, are required before acceptance.

## Measurements and architectural changes

The initial dictionary sample still shows frame entry/call setup as material
costs. [Scoped statement ownership](scoped-compiler-temporaries.md) reduces
raw scratch slots in an initial bounded-bootstrap experiment, but later paired
controls show higher final-frame/retention costs on other programs. The current
root-scope refinement rejects aggressive nested recycling. The embedding's
distinct-definition policy remains unchanged because it packs that workload better.

The large-switch test `ecma_3/Statements/regress-444979.js` contains a generated
case with 64000 update statements. Inner-engine CPU sampling misses most of
its cost: the self-hosted embedding compiles eval through the outer guest VM.
Outer guest-stack sampling identifies parser, emitter and register-packing
frames. No host Node language engine executes the test. Threading is unused.

Completed retained-control diagnostic: **13615.205 ms**. The early parser/
scoped-temporary candidate takes 13034.063 ms. Detailed phase measurements
then locate about 3.17 s in parsing, 7.85 s in lowering/optimization, 1.10 s
in verification and 0.19 s in registration. Child phase measurements are
inclusive: do not add optimizer time to lowering time.

The resulting changes are:

- Parser dispatch selects the current token's lexical class before testing
  statement keywords or member/call suffixes. Identifier-led statements no
  longer call every keyword predicate. Grammar/strictness/regexp decisions
  are unchanged; there is no test-pattern recognizer.
- `Compiler.emit` uses fixed operands and the shared opcode width schema.
  It emits directly into its owned word buffer, adjacent to source-location
  recording and patching. It does not instantiate a variadic Arguments
  object and send it through TypedArray.set per instruction. WordBuffer still
  owns growth and general bulk appends/copying; there is no duplicate fixed-
  instruction write implementation. Packed and ordinary-array output share
  the producer path. Compiler.emit is an internal compiler operation, not
  the embedding execution API.
- The shared basic-block layout supplies sorted starts as well as its
  deduplicated map. Sequential analyses use a boundary cursor, while integer
  block construction iterates starts directly. The handler/with boundary
  policy remains shared; no exceptional-edge proof is relaxed. This change
  alone has only a small measured effect and is not advertised as a large win.
- Variable/local/function declaration collection shares one statement-only
  walker instead of three duplicated traversals. Script compilation requests
  both outputs together. Strict/sloppy eval supplies a private declaration
  summary as compile's third argument, avoiding a rescan after scope setup.
  With bodies contribute variable names but do not hoist their function
  objects out of the live object environment. Nested function bodies retain
  their own declaration environments; ordering and name deduplication stay
  unchanged. The summary is not stored in the executable program or guest
  heap format. Public compile callers need not supply it.
- The existing optional eval phase diagnostic now reports bytecode optimizer
  and register-packer child times. It adds no normal execution instrumentation.

## Candidate diagnostic results

The final candidate's instrumented diagnostic completes in **11596.904 ms**,
14.8% below the uninstrumented retained diagnostic. This is not an adjacent
instrumentation-matched throughput claim; confirm with normal corpus runs.
The unchanged instruction count is **706252**; compiled word count **1024095**,
constants **14**, registers **16** across the two evals. Phases:

- Parsing: 3197.114 ms.
- Lowering (including optimizer): 6278.057 ms.
- Bytecode optimizer (child): 3581.509 ms.
- Register packing (optimizer child): 3193.740 ms.
- Verification: 1082.097 ms.
- Registration: 192.642 ms.

The core Node suite passes, including all 15 guest programs / 324 guest
assertions and existing memory, embedding and native/backend fixtures. Node
source build: **5.48 s / 316280 KiB**, versus prior 5.63 s / 317312 KiB.
The full corpus and broader gates are pending; no new ECMA pass is claimed.

## Remaining work

The large eval still exceeds ten seconds. Register analysis is now a major
remaining cost; any further change should preserve its conservative
exception/lifetime proofs rather than skip packing or increase timeouts.
Porting the analysis's bounded integer workspace to the shared kernel dialect
is a possible next architectural step, not implemented in this checkpoint.
First finish the full current regression gates and record actual gains/losses.

## Recovery and completed corpus receipts, 13 December 2026

After system instability, the fresh checkout was missing six commits from
87b56fc through 02ecb55. Local object-integrity checks and a strict-object
local Git transfer recovered that ancestry by fast-forward, preserving the
original commit hashes. The backup had no uncommitted source changes.
No generated artifacts were added to Git.

The saved pre-crash runs had completed, rather than merely producing partial
logs:

- Full ECMA: **1102 pass / 227 fail (19 timeouts) / four configured skips /
  zero unrun**, 1333 selected, 1329 executed. Exact filename comparison:
  zero gained passes, zero lost passes, zero missing files. **478.07 s /
  250196 KiB** peak RSS; harness 477730.214 ms.
- Test262: **3292/3292 pass**, zero failures/timeouts/unrun. **315.05 s /
  230684 KiB**, harness 314554.194 ms. The preceding checkpoint was
  320.46 s / 214304 KiB: the small time improvement is accompanied by a
  **16380 KiB higher peak**, not a claim of universal memory improvement.
- Genuine self-hosted rebuild: **81.45 s / 257056 KiB**, completed and
  byte-identical to its Node-built input. This is a completed pre-crash
  measurement, not a post-reboot repeat.

A new Node source build in the recovered checkout reproduces the saved image
byte for byte: **8300744 bytes**, SHA-256
`c23257430593cac9f28f4bd0d461e4dbfd8f6d5e854f45e96238e6aeabedc30c`.
Post-reboot Node measurement: **6.56 s / 326832 KiB**. Do not compare this
cold/reboot measurement as though it were an adjacent source-change control
against the pre-crash 5.48-second run. Native i386 js_min and the newly packaged
executable's hello.js smoke check work. The interrupted js_min source build,
core/application/GC/debug gates and stock Octane validation are being resumed
serially. The completed corpus runs are not needlessly repeated.

### Completed fresh recovery gates

- The resumed js_min source build completes in **107.22 s / 301596 KiB**
  and reproduces the same snapshot hash. This is a post-reboot measurement;
  adjacent retained-source build controls are queued, not assumed.
- Both complete core host suites pass, including actual i386 execution in
  both operand modes and the runner/CommonJS/FFI/context command-line checks.
- Optimized and -O0 debug/non-debug equivalence checks pass. Generated
  interpreter code remains 835765 / 566147 bytes respectively, unchanged
  from the preceding checkpoint; canonical DWARF checks pass too.
- All **22 application outcomes** pass through C snapshot and executable
  launchers, including demos 1–8 and all three HTTP examples.
- All **14 program outcomes** pass through both launchers. Structural GC
  performs 24 rounds and 30 audits, visits 167613 edges, and checks 254
  property indexes / 57 binding indexes. It reports 86 embedding collections
  separately from zero native-counter collections, with maximum observed
  bump 521168 bytes and an 8 MiB guest cap. No long graphical soak is claimed.
- The supplied source snapshots are removed before executable phases, and
  the original executable packaging input is absent as well.

Full stock Octane is in progress. Early scores are consistently lower than
pre-reboot records, so fresh retained-image benchmark controls and adjacent
old/new source-build controls are queued serially. No attribution to source
changes or universal performance/memory claim is made before those controls.

## Parked for requested reboot, 13 December 2026

The active RegExp benchmark and the waiting validation/control shell were
terminated at the user's request. No validation process is intentionally left
running. No VM source was changed during recovery validation. Recovered source
ends at 02ecb55; e9247c0 and 4940387 record completed recovery checks.

Fourteen fresh full-stock Octane groups completed successfully. RegExp was
interrupted after about three minutes and **has no accepted result**. This is
not a full fifteen-group pass. Scores are overall group scores (including
latency components where applicable):

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 87.7 | 3.43 | 23552 |
| DeltaBlue | 93.1 | 4.56 | 58880 |
| Crypto | 167 | 27.78 | 38016 |
| RayTrace | 213 | 12.98 | 58880 |
| EarleyBoyer | 411 | 30.30 | 58880 |
| Splay | 617 | 4.21 | 383104 |
| NavierStokes | 234 | 11.74 | 27392 |
| PdfJS | 910 | 19.84 | 103416 |
| Mandreel | 314 | 129.68 | 448008 |
| Gameboy | 819 | 16.81 | 75520 |
| CodeLoad | 93.5 | 32.00 | 59008 |
| Box2D | 380 | 15.20 | 58880 |
| zlib | 523 | 292.61 | 60288 |
| Typescript | 1299 | 109.71 | 327260 |

These post-reboot measurements are not adjacent source-change controls against
the earlier report. In particular, Typescript's peak is higher and early scores
are consistently lower. Do not declare those differences either a confirmed
source regression or harmless environmental noise without controls.

### Resume order

1. Check native i386 execution with the existing js_min binary and correct
   LD_LIBRARY_PATH. Do not rebuild js_min or use emulation if it stops working.
2. Finish only the incomplete stock RegExp group first; preserve its terminated
   log separately. The other fourteen groups, core/debug/application/program
   gates, and recovered complete ECMA/Test262 runs need not be repeated just
   because the machine rebooted, provided source/image identity still holds.
3. Run fresh retained-image Richards, DeltaBlue, Crypto and Mandreel controls.
   The verified contract-165 control image is artifacts/control165.snap, hash
   `47bf8dea8ae8c5fa08208ff2fa62d8fe7da8e9a6f50633b21f722e373b533d52`.
   **None of these queued controls started before this pause.** Add a focused
   Typescript control if its higher memory remains material.
4. Complete adjacent old/new Node and js_min source-build controls. A source
   control from commit a63c226 was mechanically exported to the ignored
   artifacts/control165-src directory; it is not a second development checkout
   and contains no edits. No control build started. Verify its generated image
   against control165.snap. Compare new builds against the recovered candidate
   hash above. Existing completed genuine self-build identity remains recorded.
5. Resolve any reproduced regression, then update the acceptance summary and
   commit. Keep heavy runs serial. No fresh Windows/cscript/mishmashvm results
   are claimed by this batch.

Candidate receipts use artifacts/recovery166-*; completed pre-crash corpus logs
are preserved under artifacts/recovered-bak12. Images and logs remain ignored,
not checked into Git. The candidate packaging input recovery166.snap is absent;
the comparison copy is recovery166-retained.snap. The executable is
artifacts/recovery166.exe. Native contract remains 165; file format remains 2.

## Resumed controls and memory refinement, 13 December 2026

The previously interrupted RegExp stock group completes: **3.32 / 495.60 s /
59008 KiB**. Together with the fourteen completed groups above, that completes
all fifteen stock groups for the c2325743 image, not yet for the refinement.

Fresh same-session stock pairs (retained / nested-recycling candidate):

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | --- | --- | --- |
| Richards | 99.3 / 98.0 | 3.34 / 3.29 | 23808 / 23296 |
| DeltaBlue | 104 / 104 | 3.39 / 3.40 | 54528 / 53632 |
| Crypto | 186 / 184 | 25.05 / 25.13 | 39552 / 37760 |
| Mandreel | 344 / 347 | 120.89 / 117.21 | 492856 / 447852 |
| Typescript | 1472 / 1504 | 97.24 / 94.81 | 308328 / 326848 |

These do not reproduce the earlier broad throughput drop, but **do reproduce
the Typescript memory concern**. It is not dismissed as environmental noise.
Adjacent source builds all reproduce their expected image hashes. Retained
Node **5.89 s / 328660 KiB**, candidate **5.61 s / 314580 KiB**; retained
js_min **99.32 s / 396784 KiB**, candidate **97.40 s / 301512 KiB**. These
are measurements of the experimental nested-recycling compiler, not promised
memory/time results for the root-scope refinement.

The [root-scope refinement](scoped-compiler-temporaries.md#root-scope-refinement-13-december-2026)
restores Typescript to **1472 / 96.98 s / 308808 KiB** while preserving the
declaration/emission/parser cleanup. It also reproduces retained Richards
bytecode and frame dimensions exactly. This identifies a real trade-off in the
initial scratch-reuse experiment; fewer raw virtual slots was not a sufficient
acceptance criterion. Corrected image hash:
`d07be2d5d36900177aea1fdc995ffce3e2043567507b7c4a64a3ed33d5e8a86d`.
Its Node core suite passes; full corrected-checkpoint validation is pending.

### Corrected full-corpus checkpoint (ac0df2d)

Full ECMA again retains all 1333 filename statuses: **1102 pass / 227 fail
(19 timeouts) / four configured skips / zero unrun**, with no gains, losses
or missing files. Wall **485.22 s**, harness 483202.668 ms, peak **250068 KiB**.
Full Test262 passes **3292/3292**, zero failures/timeouts/unrun, in **329.38 s /
230800 KiB**; harness 328808.159 ms, individual-test sum 307864.098 ms.
The older contract-165 report's lower 214304-KiB peak is not reproduced here;
a fresh retained-image suite control is queued to distinguish that difference
from a source-change regression. The earlier 315.05-second experimental run
is not relabelled as this corrected run.

Genuine self-build completes in **85.48 s / 257008 KiB** and reproduces the
corrected Node-built image byte for byte. Other corrected-image gates remain
in progress; this is not yet a claim that the corrected image passed all
fifteen stock benchmark groups.

### Completed root-scope gates and remaining memory issue

All root-scope (d07be2d5) Linux correctness gates complete successfully:
both host core suites, actual i386 operand modes, optimized/-O0 debug code
identity, structural GC, 22 application outcomes and 14 program outcomes
through both launchers, and all fifteen full-stock Octane groups. Actual
packaging inputs are absent during executable application phases. Native
code is unchanged. No new ECMA pass is claimed.

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 94.1 | 3.29 | 23680 |
| DeltaBlue | 96.9 | 4.42 | 58880 |
| Crypto | 175 | 26.54 | 38144 |
| RayTrace | 220 | 12.60 | 58880 |
| EarleyBoyer | 429 | 29.08 | 58880 |
| Splay | 641 | 4.06 | 382976 |
| NavierStokes | 242 | 11.34 | 27520 |
| PdfJS | 941 | 18.98 | 103224 |
| Mandreel | 323 | 125.65 | 509484 |
| Gameboy | 844 | 16.48 | 75520 |
| CodeLoad | 93.0 | 31.80 | 59008 |
| Box2D | 386 | 15.01 | 59008 |
| zlib | 541 | 283.10 | 60160 |
| Typescript | 1346 | 105.77 | 308876 |
| RegExp | 3.22 | 510.47 | 59008 |

These stock scores are not simultaneous paired controls. Typescript's RSS
fix persists, but this table does not imply universally reduced memory:
Mandreel's full-run peak is higher than the earlier retained run. Its
calibration/collection timing was not isolated by this comparison.

Fresh retained-image Test262 passes 3292/3292 in **346.94 s / 214028 KiB**,
versus corrected **329.38 s / 230800 KiB**. The corrected run is about 5.1%
faster, but its additional **16772 KiB peak RSS is reproduced**, not dismissed
as reboot noise. No universal no-memory-regression claim is made.

Adjacent retained/new js_min source builds: **103.27 s / 396768 KiB** versus
**104.65 s / 301312 KiB**, both reproducing their respective expected image
hashes. This is about 1.3% more wall time with 24.1% less peak memory, not the
larger apparent time regression from comparing unrelated runs. An old-seed
runtime builds the same corrected source in **84.28 s / 239132 KiB** versus
the corrected runtime's **85.48 s / 257008 KiB**. Both outputs match Node and
js_min byte for byte. This confirms genuine rebuilding and isolates a second
roughly 16-MiB peak increase in guest-executed frontend work.

All five corrected images (Node, self-build, first js_min, repeated js_min,
old-seed same-source build) share the d07be2d5 hash above; image size is
**8300880 bytes**. No Windows/cscript/mishmashvm retest is claimed.

### Stateless declaration-walker experiment

The combined declaration traversal currently creates add/visit-list/visit
closures on every invocation, even when it only needs function declarations.
That introduces per-invocation function/prototype/environment allocations
that the former function-only scan did not need. This is a concrete allocation
source, **not yet proof that it explains the entire peak-RSS difference**.

The next candidate moves traversal helpers to module scope and passes a fresh
explicit state object (variable output, function output, seen-name map). State
is per call, so recursion/reentrancy and with-scope flags remain independent;
there is no global mutable accumulator, program cache, new compiler flag or
host semantic callback. A function-only scan no longer creates a seen-name
map. Validate the full Test262 run first before attributing an RSS improvement
to this change or starting broader acceptance runs. Root-scope receipts remain
valid evidence for d07be2d5, not automatic validation of this new experiment.

#### 2026-12-13: shared traversal helpers, initial result

The candidate now uses module-scope `addDeclarationName`,
`collectDeclarationList`, and `collectDeclarationStatement`, with explicit
per-invocation state. The Node core suite passes (15 guest tests / 324
assertions plus its embedding and compiler fixtures). Its complete Test262
run passes **3292/3292**, with no failures, timeouts or unrun tests, in
**334.25 s / 230600 KiB**. Harness elapsed time is 333715.755 ms.

This does **not** explain or remove the peak-memory increase: root-scope
Test262 used 230800 KiB and the retained control used 214028 KiB. Retain this
change as a reentrant, allocation-simplifying traversal, not a demonstrated
RSS fix. Source traversal order, with-scope function filtering and declaration
deduplication are unchanged. Full ECMA and self-build checks follow; the
earlier root-scope broad gates must not be presented as this candidate's
results.

Node build: **5.94 s / 325384 KiB**. Candidate snapshot SHA-256:
`d425eaa9b804622319a9c980baff03bf3e5c23270dfd3899a1b73918b4360494`.
Native contract remains 165; no kernel instruction or layout change is made.

Full UTC ECMA subsequently preserves **all 1333 baseline filename statuses**:
**1102 pass / 227 fail (19 timeouts) / four configured skips / zero unrun**.
Comparison against `function_arguments162_2026_12_11` finds zero lost passes,
gained passes, missing files or changed statuses. Runtime is **503.30 s /
250196 KiB** (harness 502984.900 ms), versus root-scope 485.22 s / 250068 KiB.
This single serial comparison is 3.7% slower; there is no demonstrated
throughput gain and no budget/timeout adjustment to conceal the result.
Node parity remains 1068 common / 150 Node-only / 34 guest-only passes.

#### Shared-walker build and application receipts

All three fresh source builds produce the same 8302568-byte image with the
`d425eaa9` SHA-256 above:

- Node: **5.94 s / 325384 KiB**.
- Genuine self-build: **86.59 s / 256956 KiB**.
- js_min: **105.34 s / 301136 KiB**.

These remain close to root-scope's 5.34 / 85.48 / 105.47 seconds respectively;
no universal speedup or memory fix is inferred. The self-build compiles the
current sources, not a copy of its input snapshot. `cmp` passes for both
self-build and js_min against Node.

The bounded GC workload passes all 24 rounds and 30 structural audits:
167613 inspected edges, 254 property-index audits, 57 binding-index audits,
86 embedding collections, maximum observed bump 521168 bytes and an 8-MiB
guest-heap cap. The native-counter collection count is separately zero,
not substituted for embedding collections.

All **22 application outcomes** and **14 program outcomes** pass through
both snapshot and executable launchers. These cover demos 1--8 (including
demo8 garage/free-drive transitions), HTTP/binary/HEAD handling, raw FFI,
self-hosted frontend/file compilation, native dependency compilation,
demo8 runner I/O, GC structure and multiplexed contexts. Packaging inputs
are removed before each executable phase. These are bounded acceptance
checks, not long graphical soaks. Receipts are `artifacts/stateless-apps/`
and `artifacts/stateless-programs/`.

The preceding full-stock fifteen-group Octane matrix and both-host core/debug
gates remain recorded above for the root-scope image, **not relabeled as
fresh shared-walker runs**. This follow-up has fresh Node core, both complete
language corpora, all three source builds and application/program receipts.
No fresh Windows/cscript/mishmashvm result is claimed.

The next investigation is still the reproduced guest-frontend memory peak.
Before another allocation-policy change, compare emitted program frame
dimensions and retained heap ownership for the complete frontend, not merely
Richards. Shared traversal closures were a real avoidable allocation source,
but the measurements disprove treating them as the explanation for the peak.
