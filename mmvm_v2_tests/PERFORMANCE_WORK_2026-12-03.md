# Performance work and unaccepted candidate measurements, 2026-12-03

The accepted implementation at the start of this work is contract 150,
documented in FULL_VALIDATION_CONTRACT150_2026-12-03.md. Measurements below
include experiments, **not an assertion that their implementations have
passed acceptance**. The accepted ECMA matrix is not overwritten with a
focused retry. External tests, demos, watchdogs and skip policies are unchanged.
Heavy jobs run serially.

## Full stock Mandreel: priority run

After the in-progress full ECMA run finished, full stock Mandreel was the
next job, before any other suite. No quick/deterministic-iteration override:

- Candidate: program-owned binding index, shared dynamic-scope marker and
  inline single-row source-location storage; existing inlining policy.
- Exit status **0**, aggregate stock score **343**.
- Mandreel subscore **145**, MandreelLatency **815**.
- Stock benchmark mean **11628535.034179688 microseconds**.
- Whole-process **125.12 seconds**, peak RSS **575020 KiB**.
- Nearby earlier controls: contract-149 baseline aggregate **324**,
  contract-150 implementation **310**. Historical recorded score **351** is
  retained separately; do not treat it as a nearby paired control.
- Receipts: ignored artifacts/ecma-inline-locations-priority-stock-Mandreel.log
  and .time. The executable's source snapshot pathname was absent.

This candidate is not yet accepted: its complete ECMA run has **1088 pass /
241 fail (22 timeouts included) / four existing skips / zero unrun**,
535.43 seconds / 381480 KiB. It loses two watchdog-sensitive passes versus
contract 150: ecma/FunctionObjects/15.3.1.1-3.js and
ecma_5/Object/15.2.3.6-dictionary-redefinition-8-of-8.js. No gains.
Focused Function results of 9085.632 / 4847.792 / 4814.925 ms do not replace
that full-run result. The lost-pass guard stopped subsequent suites.

## Rejected dependency-ordered inlining experiment

Preparing small callees before their wrappers, charging expanded rather
than original body size, and preserving recursive calls passes Node core.
Its snapshot shrinks to **8114776 bytes** from 8209712 bytes; Node source
build takes **5.45 seconds / 311420 KiB**. Nevertheless, the full stock
Mandreel run regresses to aggregate **313**, subscore **133**, latency **740**,
**137.59 seconds / 575004 KiB**, exit zero. Dictionary partition 8 still
times out in the focused checks. This compiler-policy experiment is removed;
smaller generated code is not accepted as a substitute for runtime performance.
Receipts: ignored artifacts/ecma-callee-first-*.

## Earlier binding-index-only candidate

The shared kernel lookup index removes linear declarative-name scans without
caching activation cells or values. The existing bounded GC stress workload
is extended to retain/mutate a larger lexical environment, and the program
auditor validates integer-index capacity/slots. Core, seven program gates and
standalone integration pass. Complete ECMA before inline source-location
storage: **1089 pass / 240 fail (21 timeouts) / four skips / zero unrun**,
521.68 seconds / 381352 KiB. Only the marginal Function watchdog pass is lost.
This is also not accepted as a replacement for contract 150.

## Current investigation

Ordinary register-backed calls with a reusable frame currently pass through
allocation planning even when they need no environment, arguments object or
boxed receiver. The next candidate separates frame acquisition from a shared
entry operation, so both reused and allocated frames retain one implementation
of parameter transfer, receiver handling and frame publication. Argument-bank
identity is explicit: builtin/apply calls can use synthetic banks, not the
caller frame's inline registers. Existing integration tests caught and guided
correction of that distinction before native performance testing.

Implementation and documentation remain under investigation in the working
tree. No candidate is accepted merely because Mandreel improves. Required
gates include exact ECMA pass-set retention, full Test262, bounded GC and
demo/server checks, Octane correctness, and byte-identical independent/self
builds with source-build timing/RSS measurements.

## 2026-12-04: shared call-entry candidate and matched preparation controls

The shared-entry candidate passes Node core, expanded standalone integration
and all seven program gates. The bounded GC workload reports 30 audits,
164190 checked edges, 254 property-index audits and **57 binding-index audits**,
with 86 embedding collections and an 8 MiB cap. Full stock Mandreel passes
at aggregate **333**, subscore **142**, latency **782**; **128.54 seconds /
575052 KiB**, exit zero. Receipt: artifacts/ecma-call-entry-type-stock-Mandreel.*.
This is a different candidate from the earlier 343 run, not an overwritten
measurement. All five focused Function/dictionary files pass; see the call
setup design document for exact times and remaining narrow watchdog margin.

The existing profile_ecma_entry tool now supports --run --fork --suite-list.
The list is ordinary ecma_tests_runner.js --list output. It reproduces the
complete selected suite's **67 support programs for 1329 runnable files**,
but executes one selected file using the same worker backend. Its 20-second
diagnostic limit permits measuring completion, not claiming default-watchdog
acceptance. No corpus, production harness, skip policy or instruction cap changes.

Nearby serial prepared-suite controls (old contract-150/current candidate):

- FunctionObjects/15.3.1.1-3.js: **10414.903 / 9561.224 ms**, both complete,
  253218 guest instructions on both.
- dictionary-redefinition-8-of-8.js: **10739.646 / 9951.472 ms**, both complete,
  117387680 / 117387608 instructions. The small instruction difference is
  not described as a language-feature shortcut.
- Receipts: artifacts/ecma-prepared2-{slot-hints,boolean152}-{function,dictionary}.log.

The diagnostic initially exposed a separate pre-existing standalone language
gap: JSON.stringify({x:true}) fails even on contract 150, because Boolean
prototype methods have only host callback implementations. Contract-152
candidate methods execute in the kernel, validate primitive/wrapper brands,
return canonical boolean/string values and throw guest TypeError for invalid
receivers. Boolean construction reuses the existing primitive-boxing kernel.
Nested JSON booleans, wrappers and invalid borrowed receivers pass the
expanded existing standalone integration workload. No host semantic callback
or JSON-specific special case is added. The tool's execution-mode metadata
is a string so its presentation also works on the retained old baseline.

Candidate acceptance remains pending complete language/application checks and
independent/self-hosted build identity/performance. Historical default-watchdog
losses above remain visible; the diagnostic controls do not replace them.

## 2026-12-04: Boolean candidate follow-up

The genuine source self-build produces a bit-identical snapshot: **95.74 s /
400532 KiB**. The nearby contract-150 source self-build was 89.30 s / 274896
KiB; these are different source trees, not a controlled attribution. The
larger RSS and slower elapsed time remain open comparison concerns.

Full stock Mandreel completes at **314**, throughput **137**, latency **719**,
134.44 s / 575084 KiB, exit zero. This does not reproduce the previous
shared-entry candidate's 333 score; it is approximately level with the
accepted contract-150 full-run score of 314. No benchmark-specific workaround,
parallel workload or altered Mandreel source is used. Receipts:
artifacts/ecma-boolean152-{self,stock-Mandreel}.*.

The complete default-policy ECMA run, Test262 and application/GC gates are
being repeated on the frozen contract-152 image. Results will be recorded
without substituting focused diagnostic successes for full-suite timeouts.

The full ECMA run has completed: **1088 pass / 241 fail (22 timeouts) / four
skips / zero unrun**, 533.24 s / 381352 KiB. Compared with accepted 150, only
dictionary partitions 7/8 lose passes, both to the watchdog. All per-file
outcomes are in the matrix's explicitly unaccepted candidate column. No
language-correctness gain compensates for these lost timing passes.

A subsequent nearby prepared-harness dictionary-7 pair completes in
**9099.786 ms baseline / 10710.384 ms candidate**, 98929341 guest instructions
each. This reverses the earlier diagnostic improvement and confirms a
regression requiring investigation, not an acceptance retry. Receipts:
artifacts/ecma-followup-{slot-hints,boolean152}-dictionary7.*.

Read-only snapshot inspection finds **nine binding indexes / 13600 bytes**,
none on register-backed programs in this image. Thus that measured retained
index storage does not explain the much larger self-build RSS difference.
The heap statistics tool now reports indexed/register-backed program counts
and bytes, while guarding reads of older, shorter PROGRAM records.

The next source candidate keeps the entire Boolean receiver/brand/error
operation in booleanPrototypeCallKernel, using the shared intrinsic completion
protocol. It does not add cold method temporaries to intrinsicCallKernel.
Its performance has not yet been measured; it is not assumed to fix the
watchdog loss. Test262/application checks continue on the earlier frozen
image, and a separate image/receipt prefix will identify this source change.

Those checks have now completed: Test262 **3292/3292**, 365.34 s / 303472 KiB
(accepted 150: 330.73 s / 303164 KiB). All seven program gates and eleven
demo/server gates pass. The bounded GC gate checks 164190 edges, 254 property
indexes and 57 binding indexes in 30 audits; 86 embedding collections, 8 MiB
cap. These correctness passes do not clear the 10.5% full-Test262 elapsed
regression or the ECMA watchdog losses. Receipts: artifacts/ecma-boolean152-*
and the corresponding program/application result directories.

## 2026-12-04: allocator dataflow and authority candidate (contract 153)

Factoring Boolean receiver handling alone does not fix dictionary 7:
10928.664 ms, 98929341 instructions. A five-second inner-kernel sample has
254 samples: interpreter 33.5%, frame entry 12.2%, call preparation 9.1%,
intrinsic dispatch 3.9%. The retained baseline has 298 samples: interpreter
35.2%, call preparation 18.1%, intrinsic dispatch 3.4%. These fixed-duration
windows need not cover identical benchmark phases, and percentages are not
whole-process speedups. A separate outer-stack sample after 21 seconds has
63 samples: 52.4% in the inner-native call, 19.0% inclusive in collection.
Free-index installation/header access and publication occur repeatedly.
Receipts: artifacts/ecma-{boolean-call152,baseline150}-dictionary7-profile.*
and ecma-boolean-call152-dictionary7-outer.*.

The forward changes are general memory/allocator operations, not corpus
special cases:

- Add the symmetric bulk word-read memory API; use bulk transfers for index
  adoption/recovery, keeping native peek/poke at the memory boundary. The
  existing memory integration test covers detached unsigned/unaligned reads
  and bounds; no new language micro-test file.
- Share ordinary-free-record validation between publication and acquisition.
  The summary runs in the same kernel source on JS/i386, not per-entry outer
  JavaScript header callbacks. Dictionary 7: bulk-only 10441.514 ms, shared
  summary 9512.036 ms. These are successive focused diagnostics, not a paired
  acceptance benchmark.
- Defer the portable array mirror of a producer's scratch vector. Materialize
  before portable mutation/scratch overwrite; native handoff consumes the
  original vector. A consumed deferred index cannot claim a restorable empty
  array. Tracked recovery/full rebuild remain the ownership return routes.
- Preserve native allocation authority after an internal native collection.
  Drop obsolete portable mirrors/certificates immediately, rather than export
  and re-import all spans merely for a slice transition. A separate observed
  collection counter avoids repeating that work; the original borrowed-index
  generation remains unchanged for later release checks. Removing the native
  allocation provider or a failed native reserve still forces real release.
- Do not prepare binding-name indexes for register-only activations, where
  that declarative lookup cannot be used.

Dictionary 8 measures 10224.713 ms before deferred adoption, 10305.244 ms with
deferred adoption alone, then **9716.828 ms** with retained native authority;
117387608 instructions in each. Deferred copying alone is not claimed as a
speedup. These diagnostic watchdogs remain 20 seconds; full acceptance uses
the unchanged suite policy. Prefixes: ecma-{free-transfer152,deferred-index152,
owned-index152}-dictionary8.

The first native structural gate stops broader testing: the debug verifier
incorrectly calls the live-record flags accessor on a FREE record. Direct
Node reproduction gives the exact implementation stack. A named
freeRecordFlags accessor fixes that validator error; no corpus assertion or
GC check is removed. Verification also checks count/unique ordinary entries
without materializing the representation it is meant to exercise.

Corrected source: Node core 15 programs / 324 assertions; Node GC stress
30 audits / 164190 edges / 254 property-index / 57 binding-index checks,
78 collections, 8 MiB cap. The frozen native contract-153b image passes the
same structural counts with 86 embedding collections, observed bump 517032,
**42.03 s / 177408 KiB**. Its Node snapshot build is **5.92 s / 312128 KiB**,
image **8234264 bytes**. Source snapshot pathname absent for executable gates.

Full stock Mandreel on this image passes at **311**, throughput **136**,
latency **713**. This is not represented as an Octane speedup. Full ECMA,
Test262, demo/server checks and independent/self-build validation are pending;
no current candidate replaces the accepted matrix merely on focused timings.
All receipts use artifacts/ecma-authority153b-*; generated files remain ignored.

Full ECMA is now complete on the corrected frozen image: **1090 pass / 239
fail (20 timeouts) / four skips / zero unrun**, **518.74 s / 381604 KiB**.
Every specific status matches accepted 150; no lost or gained pass. Dictionary
7/8: 9118.118 / 9812.516 ms. Function: 9911.885 ms, still marginal. Accepted
150 total was 512.61 s / 381344 KiB, so this is pass-set restoration, not an
aggregate speedup claim. Full Mandreel process: **133.84 s / 575060 KiB**.
The matrix retains both the failed 152 column and this restored 153 column.
Test262 and remaining serial build/application checks continue.

An independently useful boundary change is checked in as 4d5d23e: bulk word
reads and their existing memory integration coverage. The larger allocator /
binding / call-entry implementation remains pending full validation.

Possible next compiler-allocation cleanup, **not implemented**: compact
compilers currently construct ArgumentListTable plus two PagedTables and two
page arrays before knowing whether a program contains a call. Argument-list
storage could instead be created on the first CALL/CONSTRUCT argument list.
Regular-expression literals emit MAKE_REGEXP directly, so repeated tiny
eval/lexical compilations may never consume those tables. Preserve public
descriptor defaults and optimizer/adoption accessors; measure complete runs
rather than changing this during the frozen candidate's validation.

## Contract-153 checkpoint: completed broad gates

- Full Test262: **3292/3292**, zero timeout/unrun, **359.77 s / 303388 KiB**.
  Nearby retained-150 full control: **3292/3292**, **350.66 s / 303160 KiB**.
  The candidate is 2.6% slower in that pair, rather than the 8.8% difference
  against the older recorded 330.73-second run. No performance-neutral claim.
- All eleven demo/server interaction gates pass, including demo8 garage /
  autodrive and binary HTTP serving. Source snapshot pathname absent.
- js_min core: **15 programs / 324 assertions**, **262.41 s / 281756 KiB**;
  prior accepted measurement 290.24 s / 288304 KiB. Node core also passes.
- Node, js_min and genuine self-hosting produce the same **8234264-byte**
  snapshot, SHA-256
  `7cfde1bb892fd6485d75053975c292d237921ef854626fb5f06a74a84175821b`.
  The retained old executable builds the current source to those same bytes.
- Same-source self-build control: **83.14 s / 399336 KiB** on old 150,
  **83.01 s / 400744 KiB** on the candidate. This does not establish a
  meaningful speedup, but the earlier suspected source-build slowdown does
  not reproduce in this nearby control. Peak RSS is effectively unchanged
  for that pair, not a memory-reduction claim. The older 274 MiB source-build
  observation remains a separate unresolved high-water-memory concern.
- Independent js_min build: **97.44 s / 398540 KiB**; prior recorded 150
  build 109.93 s / 390680 KiB. Faster elapsed time, somewhat higher RSS in
  these unpaired observations. Existing binary, correct library path; no
  js_min rebuild or C implementation modification.

Remaining Octane groups run once in stock scored mode, serially; Mandreel
already completed and is not repeated. RegExp receives quick correctness
coverage rather than spending another long run on its score, as previously
deprioritized. No claim of complete Octane acceptance before those results.

## Completed checkpoint, 2026-12-04

Implementation is checked in as **3bfc3f9** (bulk boundary API **4d5d23e**).
All fourteen non-RegExp stock groups finish successfully; RegExp quick
correctness also passes. The normal snapshot loader passes all seven program
gates and all eleven demo/server gates; the packaged executable passes all
eleven application gates and corrected structural GC. The six other program
gates passed the immediately preceding image before the validator-only
correction; they are not claimed as seven fresh executable checks.

The retained snapshot is unchanged after execution, still has SHA-256
7cfde1bb892fd6485d75053975c292d237921ef854626fb5f06a74a84175821b,
and occupies 16088 allocated 512-byte blocks for 8234264 file bytes (dense,
below 8 MiB). Current ready-image statistics show ten binding indexes /
13888 bytes, none on register-backed programs; this does not explain the
older 128 MiB high-water-RSS difference.

FULL_VALIDATION_CONTRACT153_2026-12-04.md consolidates all current scores,
times/RSS, launcher scope, build identity and open concerns. It preserves the
2.6% nearby Test262 slowdown, 1.2% historical ECMA elapsed increase, marginal
watchdog passes and coarse demo FPS readings instead of asserting zero
performance regression. Windows/Wine/WSH and mishmashvm are not freshly
rerun in this Linux checkpoint. No pending heavy validation jobs remain.
