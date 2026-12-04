# Remaining historical ECMA Node parity work

> Historical plan/worklog or dated acceptance record. Retained for rationale
> and original measurements, not the current specification. Old contracts,
> hashes, pass counts and statements of pending work apply to their dated
> checkpoints. Current references: [validation.md](validation.md), [documentation-map.md](documentation-map.md).
> Classification reviewed 2026-12-04; this docs audit does not rerun these checks.

## Completion emission and property-slot hints (2026-12-03, contract 150)

A leading expression statement necessarily supplies a completion on every
normal path. The compiler no longer initializes that completion to undefined
first, avoiding a dead store and an unused constant/register. Other leading
statement forms retain initialization, including empty programs. This is
ordinary completion semantics, not an eval-source shortcut or parse cache.

The native property hint cache previously reserved six words per bucket but
used only one slot. It now stores two recent numeric insertion-order slots
in two words. Both candidates are checked against current live storage bounds
and the exact requested key. Alternate-layout hits are promoted; misses still
use ordinary lookup. No heap pointer, missing-property result, prototype chain
or descriptor value is cached. Obsolete owner/key/epoch columns and their
accessors are removed, saving 4096 bytes per engine. Native contract 150
rejects incompatible old state layouts.

Node core (15 programs / 324 assertions) and standalone integration pass.
Focused default-watchdog results: large Function file 15.3.1.1-3 passes in
9775.923 ms; dictionary partitions 7/8 pass in 8686.819/9724.322 ms. Partitions
1/6 still time out. Full Test262: **3292/3292**, zero failures/timeouts/unrun,
**330.73 s / 303164 KiB**, harness 330121.658 ms, summed tests 312126.268 ms.
Full ECMA: **1090 pass / 239 fail (20 timeouts) / four existing skips /
zero unrun**, **512.61 s / 381344 KiB**. Three gains and zero lost passes:
FunctionObjects/15.3.1.1-3.js, 15.3.2.1-3.js and 15.3.5-1.js. Exact Node
overlap is 1056 common / 162 Node-only / 34 guest-only. Dictionary partition
8 remains marginal at 9960.735 ms in this first complete run; the focused
result does not replace it. Seven program gates and eleven demo/server gates
also pass. All fifteen stock Octane groups and js_min core tests pass.
Node/js_min/genuine self-build snapshots are byte-identical. Historical
benchmark score drops and build timings are retained alongside nearby controls
in FULL_VALIDATION_CONTRACT150_2026-12-03.md; performance neutrality is not
inferred just from correctness passes.
Receipts: ignored artifacts/ecma-slot-hints-*; full outcomes are appended to
ECMA_TEST_RESULTS.tsv, not inferred from the focused measurements.

Two investigated directions are not enabled:

- Loop-weighted native register selection passes core/integration but does
  not improve the focused acceptance results and loses the marginal large
  Function pass. The backend's existing policy remains unchanged. Receipts:
  artifacts/ecma-loop-register-*. This is not a shipped tuning flag.
- Installing the frontend in a new context of the same runtime is not enough
  to isolate it: contexts currently share intrinsic prototypes. User changes
  to Array/Object/Function prototypes must not poison compilation. A genuine
  private intrinsic realm, or a separate compiler runtime with efficient
  heap-to-heap program transfer, is needed before that approach can replace
  the embedded compiler boundary safely. No experimental installation API,
  source manifest, prototype swapping or new backend mode is retained.

A further primary/secondary hint-helper split improves a nearby Mandreel
score to 331 (accepted implementation 310, retained baseline 324), but fails
the complete ECMA acceptance guard: 1088 pass / 241 fail, losing the large
Function pass and dictionary partition 8 to watchdogs. No gains. The split
is not retained, and no later candidate suites were run after that guard
failed. Lowered-IR inspection did prove that the split inlined primary
validation; that observation alone is insufficient to accept it. See the
contract-150 validation report for complete measurements and remaining
performance concerns. The next performance work must improve actual call/
compilation throughput across these workloads, not select one benchmark's
preferred inline layout or relax a watchdog.

Remaining-file triage from the complete contract-150 receipts:

- The large JSON array test is a watchdog failure, not an incorrect returned
  array. It first performs over two million string appends, then parses over
  two million elements. Phase attribution is needed before blaming the JSON
  scanner alone. No reduced input or increased acceptance limit is used.
- JSON/stringify.js currently fails on numeric-key enumeration ordering
  (the guest preserves insertion order). This is not evidence of a missing
  JSON grammar feature. ES5.1 leaves ordinary object enumeration order
  unspecified; changing the VM-wide ordering policy needs separate care.
- misc/builtin-methods-reject-null-undefined-this.js reaches the postponed
  Date receiver checks; the reported failure is getTimezoneOffset accepting
  null, not evidence that all listed Array/String methods fail.
- Function/10.2.1.1.6.js uses a function declaration inside with. Its closure
  assertions precede the failing block-declaration case; block-level function
  declaration behaviour is outside the ES5.1 statement grammar. Do not turn
  this into an undocumented compiler extension just to gain one corpus file.
- Six dictionary partitions remain watchdog failures. The actual descriptor
  operation is a small fraction of native samples; generic dispatch and
  call setup remain the relevant performance work, not replacing the tests'
  descriptor reference implementation.

## Direct-eval compiler scope policy (2026-12-03)

The six dynamic-function targets split into four legacy `function.arguments`
assertion failures and two watchdog failures. Construction/call assertions
in the four legacy files already pass; inactive arguments is undefined rather
than their expected null. These are not six independent constructor bugs.

The 2000-parameter functions perform 4000 or 8000 direct evals. Read-only
sampling of actual execution finds 44% of the selected outer-VM samples in
`Compiler.environmentScopesForProgram`: each eval reconstructs all 2000
caller binding descriptors, even though sloppy compilation immediately puts
a dynamic lookup barrier ahead of that copied map. No parsed-program cache
is introduced to hide this cost.

`Compiler.compileDirectEval` now provides the same dynamic outer-scope policy
to JSContext and the self-hosted frontend. Caller objects/catch bindings and
earlier eval declarations remain execution-time environment-chain lookups.
Strict eval owns its declared local scope and uses dynamic lookup outside it.
The unused caller-map rebuilding helper is removed; the existing phase
profiler measures the new common lowering entry. Native heap layout/contract
is unchanged. Node core (15 programs / 324 assertions) and standalone
integration pass. Default-watchdog constructor file 15.3.2.1-3 passes in
5536.508 ms; the twice-invoked 15.3.1.1-3 still times out. A separate diagnostic
with a longer watchdog completes it in 10293.344 ms; that is not a normal
acceptance pass. Descriptor partition 1 still times out. Full Test262 passes
**3292/3292**, zero failures/timeouts/unrun, **355.35 s / 303324 KiB**;
harness 354650.520 ms, summed tests 332722.484 ms. The previous full run was
373.26 s / 303344 KiB. No full-matrix gain count is inferred from this focused
run. A separate completion-initialization change is being evaluated next;
these full Test262 results apply to the scope-policy change alone.

Receipts: ignored artifacts/ecma-functions-base-*, ecma-function-direct-stack*,
ecma-eval-layout-{core,integration,focused,function-time,phases,test262}*.

## Complete contract-149 acceptance (2026-12-03)

Full Test262: **3292/3292**, no failures/timeouts/unrun, 373.26 s /
303344 KiB. Full ECMA: **1087 pass / 242 fail (23 timeouts included) /
four existing skips / zero unrun**, 515.59 s / 381348 KiB. Exact matrix:
one gained pass (dictionary partition 8), zero lost passes versus contract
148. Node overlap: 1053 common / 165 Node-only / 34 guest-only.

All **15 full stock Octane suites pass**, not just quick checks. RegExp:
2.89 / 568.64 s / 58880 KiB, resolving the preceding resident-growth concern.
Alternating retained-148/current-149 RayTrace scores are 243/252 and 245/255;
the current image is faster in both pairs with much lower RSS. The initial
lower stock score remains recorded rather than replaced by those controls.

Node, Microsoft cscript, js_min and genuine self-hosted builds produce
identical 8158016-byte snapshots, SHA-256
`ee8d4787c476b8bb0d8a5b83cf3bb7cec122fb4081fca76ff696044c203ee9f4`.
js_min build 101.24 s / 394208 KiB; genuine self-build 86.06 s / 400252 KiB.
The js_min build peak is higher than the prior observation and is not hidden
by the self-hosted improvement. Cscript actual process peak: 1183076 KiB,
zero own swap. Its independently packaged PE matches Node's byte-for-byte.

Clean unmodified Linux and Windows/Wine mishmashvm bootstraps both pass
with the default heap maximum: 261.10 / 266.95 seconds. All eight objects
match the established hashes and each other byte-for-byte. Linux peak:
358892 KiB. No Windows process-tree peak is inferred from launcher RSS.
Mishmashvm tracked sources and the temporarily substituted shell are restored.

Node/js_min core each pass 15 programs / 324 assertions. Normal/aggressive
integration, seven program gates and eleven demo/server gates pass on the
same image. See the [complete validation report](../../FULL_VALIDATION_2026-12-03.md)
for score comparisons, receipts and memory caveats. Supplemental ordinary
snapshot-loader integration and Linux/Windows mishmashvm test(0) pass. The
js_min peak repeat is 97.34 s / 394256 KiB, confirming the higher build peak
in this environment; its cause is not established by these validation runs.
No corpus, harness, skip, timeout, demo or C changes are needed.

## Native growth accounting correction (2026-12-02, contract 149)

Retained RegExp controls pass: contract 147 69.53 s / 183808 KiB, pre-visitor
contract 148 67.94 s / 184064 KiB. Cheap stack/GC sampling of the two 148
images finds nearly identical post-GC live heaps (maximum 11203024 versus
11211976 bytes), zero tracked external buffers, and no record-visitor frames.
The pre-visitor image peaks at 184284 KiB / 178751720-byte tail, while the
post-cleanup image peaks at 374516 KiB / 373523392-byte tail. Both retain about
11.2 MB; changed image placement exposes an unstable growth policy rather than
a doubled live graph. Samples perturb timing and are not stock scores.

The collector reused reclaimed holes and also added half the reclaimed bytes
as new tail headroom. Contract 149 counts interior reusable space toward the
live-graph allocation budget instead of granting it twice. Mostly-live
two-thirds growth and no-progress large/fragmented allocation retries remain.
No compaction, moving pointers, page advice, heap-cap increase or benchmark
special case is introduced. The existing profiler's stack-only mode now reads
tail/arena limits, live bytes and external accounting without walking records.

First normal RegExp acceptance: **68.53 s / 58624 KiB**, correctness passes,
versus 68.63 s / 374400 KiB before the correction. This is a measured memory
reduction with essentially unchanged elapsed time for that case; broader gates
are pending. Node core (15 programs / 324 assertions), normal/aggressive
standalone integration (124 native collections), and all seven program gates
including bounded structural GC have also passed. Demo/server and remaining
Octane gates are running serially. Receipts: artifacts/parity-memory147-RegExp.*, parity-memory148-*,
and parity-growth149-RegExp.*. The preceding full 148 matrices are retained
below and are not represented as full 149 runs.

## Complete contract-148 gates (2026-12-02)

Final full ECMA: 1086 pass / 243 fail (24 timeouts) / four existing skips /
zero unrun, with zero individual status changes versus contract 147. Harness
541157.436 ms; process 541.44 s / 529620 KiB. Full Test262: 3292/3292,
364.82 s / 578864 KiB. All 15 Octane quick groups, seven program gates and
eleven demo/server gates pass, as does normal js_runner snapshot loading of
the expanded standalone integration. Executable tests have no source snapshot
at the original pathname. Corpus, harnesses, skips and watchdogs are unchanged.

Node/js_min core each pass 15 programs / 324 assertions. Their builds and the
genuine self-hosted build produce identical 8157976-byte snapshots, SHA-256
be1a2dc59aed6f141506424ee1eb1659478d7c9ae5891cb58332637e2bf3da6c.
js_min build: 105.38 s / 325460 KiB; genuine self-build: 92.06 s / 485832 KiB.
The preceding 96.31 / 87.46-second build results were unpaired; current build
timings and the 95.10-second Mandreel quick are not claimed as improvements.
The existing loader was compiled unchanged because its ignored executable was
absent; no C source or js_min binary was changed.

RegExp quick correctness passes but peak RSS is 374400 KiB versus the earlier
185856 KiB gate. Controlled retained-executable runs are in progress to locate
that increase; it is an outstanding memory concern, not hidden by broad passes.
Receipts: artifacts/parity-visitor148-{ecma-full,test262,jsmin-core,jsmin-build,
self,loader-integration,octane-*,programs,apps} logs and available timing files.

## Stateless record traversal cleanup (2026-12-02)

The shared record visitor's three per-record local helpers are now stateless
module helpers. Its callback API, edge filtering and traversal order are
unchanged; no shared mutable traversal context is introduced. Node core and
normal/aggressive standalone integration pass. All seven standalone program
gates and eleven demo/server gates pass with the source snapshot absent.

Dictionary-7 takes 8814.197 ms versus 9343.051 ms before this cleanup and
8904.826 ms on the preceding scope executable. Process 26.76 s / 293528 KiB;
these are individual controlled-case results, not a suite-wide speedup claim.
A same-kernel Node GC comparison restoring only the preceding visitor method
reports 26571 ms old / 26664 ms new (effectively equal); both complete 30
audits, 160061 edges and 254 property-index audits under the same 8 MiB cap.
The earlier unpaired 20111-ms contract-147 Node run needs a separate kernel
comparison before attributing that difference to any particular change.
Receipts: artifacts/parity-visitor148-{descriptor,gc-node-control,gc-node-paired,
programs,apps} logs and available timing files.

The follow-up Node control loads the preceding contract-147 native interpreter
in memory from git 9c9c246, with the current record layout (unchanged between
147 and 148) and the same workload. It also passes all audits, in 26759 ms.
Thus the later Node workload timings do not show a slowdown attributable to
the new kernel or visitor; the earlier 20111-ms unpaired observation is not
representative of this later measurement window. This control does not add
a production path or dependency. Receipt:
artifacts/parity-visitor148-gc-node-kernel147-control.log.

## Shared eval entry and forwarding correction (2026-12-02, contract 148)

The full contract-147 ECMA run completes with 1086 pass / 243 fail (24
timeouts) / four existing skips / zero unrun, exactly the preceding per-file
pass set. It takes 563.84 s / 529600 KiB versus 528.82 s previously; higher
descriptor times are being checked against a controlled preceding executable.
After that run, a standalone probe confirms a forwarding bug: a bound eval
resolved through with returns `number` for a caller-private name where indirect
eval must return `undefined`.

Contract 148 fixes call-origin handling and shares direct/indirect compiler
entry and return continuations. Indirect eval no longer rewrites/replays the
caller's function register. Explicit argument descriptors work for synthetic
forwarding banks too. RETURN has a named resumed/exit protocol and its original
hot argument interface; eval-only prototype data is kept in the support vector.
The expanded existing standalone integration covers bind/call/apply forwarding
and passes normally and under 124 native collections. Node core passes 15
programs / 324 assertions. Final broader validation is pending; the completed
contract-147 full run is retained, not represented as a contract-148 full run.

The controlled dictionary-7 pair passes both versions: preceding executable
8904.826 ms, contract 148 9343.051 ms. Profiled counterparts complete in
10390.133 and 10470.972 ms respectively, with nearly identical instruction
counts (98929260 / 98929225). Native execution is 5906.762 / 5801.719 ms;
the slowdown is not attributed to a slower native dispatch loop. Ordinary
collections increase from 32 to 34. The shared record visitor also allocates
three nested helper closures per visited record; removing that avoidable
collector allocation is the next general cleanup, not a benchmark shortcut.
Receipts: artifacts/parity-native-eval148-{control-descriptor,new-descriptor,
control-counts,new-counts} logs and available timing files. These diagnostic
profile runs do not replace default-watchdog acceptance results.

## Native direct eval continuation (2026-12-02, contract 147)

The native continuation is implemented; expanded standalone integration now
passes normal execution and aggressive GC (124 native collections). It covers
local/global declarations, strict inherited parsing and declaration isolation,
nested eval, caller this, preserved eval bindings, with/catch chains, escaping
strict/sloppy closures and syntax/runtime exception unwinding. The earlier
`function f(x) { return eval("x + 1"); } print(f(41));` failure prints 42.
No host parser, new FFI service or source cache is involved. Cross-host build
identity and broader regression gates are being checked before acceptance.

Implementation details are in execution-and-gc.md. The initial diagnosis and
prerequisite measurements below are historical contract-145 results.

The continuation audit also found a scope-data alias: detached arguments and
eval-added bindings used the same environment word. The preceding executable
reproduces it with `eval("var added = 2"); delete arguments[0];` followed by
an eval read of added, which throws ReferenceError. The fixed layout uses a
separate traced arguments-map edge, not a fallback or a combined tagged union.
Normal standalone integration covers both mutation orders, and bounded GC
graphs retain the bitmap and eval bindings together across collections. The
contract is 147 because the physical environment layout has changed.

Focused contract-147 checks pass: Node core (15 programs / 324 assertions),
normal standalone language integration, and the same integration with 124
native stress collections. Both bounded GC runs pass 30 structural audits,
160031 edges and 254 property-index audits under an 8 MiB cap. Node workload
time is 20111 ms, maximum bump 3632752; standalone workload time is
24242.913 ms, maximum bump 521736, with 86 embedding collections. The unchanged
35-file eval/global/strict-arguments selection retains 34 passes and the one
existing newGlobal failure, zero timeouts, in 20034.242 ms. Broader validation
is pending; the earlier contract-146 js_min batch was cancelled to fix the
field alias before testing a final layout, not recorded as a passed run.
Receipts: artifacts/parity-native-eval147-{core,integration,stress-integration,
alias-control,gc-node,gc-standalone,ecma-focused}.log.

The final js_min core run also passes all 15 programs / 324 assertions.
Node, js_min and genuine self-hosted builds produce identical 8157400-byte
snapshots, SHA-256
434a097a2f1e4ebef77270938ddb8b70566ce845ad08e06612872976092ba238.
The source snapshot pathname is absent during standalone validation. js_min
build: 96.31 s / 324608 KiB; self-hosted build: 87.46 s / 485844 KiB. Previous
scope checkpoint: 104.40 s / 316528 KiB and 87.63 s / 485764 KiB respectively.
These are unpaired build timings, not a speedup claim. Snapshot growth is
37448 bytes (about 0.46%); the per-environment eight-byte cost is explicit in
data-structures.md. Receipts: artifacts/parity-native-eval147-{jsmin-core,
jsmin-build,self} logs and build timing files. Full suites are running once,
serially, against this frozen implementation.

A standalone contract-145 executable rejects a direct eval inside a function
with unsupported opcode 70. The nested ECMA runtime can instead leave native
execution and use the portable evaluator. Passing nested tests therefore does
not establish standalone direct-eval completeness.

The intended native path uses the already installed guest eval compiler, not
a host parser or a source cache. A distinct compiler-continuation frame must
retain the caller's lexical environment, strictness, destination and realm.
After compilation it must instantiate sloppy declarations in the caller's
variable environment and enter the result directly; strict eval instead owns
its declaration environment. Compiler exceptions must unwind transparently.
Do not replay the call by replacing its function register: that register can
alias a live caller binding. Allocation retries must preserve both the compiler
result and the original caller frame until entry succeeds.

Before introducing that continuation, declaration storage needs the same
invariants in the existing evaluator: no object for an expression-only eval,
no Object.prototype on a declarative overlay, and program-derived slot lookup
for native-created activations whose portable metadata is not yet adopted.
These are shared correctness requirements, not an eval benchmark shortcut.
An existing standard-library integration workload covers inherited-name
visibility, preservation of caller slots and creation of eval-local variables.
At that prerequisite checkpoint, native continuation implementation and
standalone validation were still pending; contract 147 above follows that plan.

The declaration-storage prerequisite is checked in as 82925bc. Both core
hosts pass 15 programs / 324 assertions. A controlled run with the preceding
helper fails the new integration assertion (global toString versus
`[object Undefined]`). The unchanged external eval/global/strict-arguments
selection reports 34 pass / one preexisting newGlobal failure / zero timeouts
in 21324.094 ms; all 35 individual statuses match the last full matrix.

Node, js_min, genuine self-hosted build and a preceding-executable same-source
control produce identical 8119952-byte snapshots, SHA-256
85e60a29cdb504d0d98b4558f5d04e63569c6188ff0a2ddb2b7acc5768665229.
The source snapshot pathname is absent during standalone execution. Updated
self-build: 87.63 s / 485764 KiB; preceding executable compiling these same
sources: 88.08 s / 485768 KiB. These paired results are effectively equal,
not a claimed speedup. The earlier 80.10-second result was unpaired. The new
js_min build takes 104.40 s / 316528 KiB; its preceding 97.30-second result
was also unpaired, so no js_min build-speed improvement is claimed.

The bounded standalone GC workload passes 24 rounds, 30 structural audits,
156288 audited edges and 254 property-index audits, with 86 embedding
collections and maximum bump 514856 bytes under an 8 MiB guest cap. Its
workload/check phase takes 25467.745 ms. Octane CodeLoad quick correctness
also passes. The whole Test262/Octane/demo matrix was not repeated for this
focused prerequisite; the preceding complete contract-145 results remain
the latest full measurements, not claims about a newly rerun full suite.
Receipts: artifacts/parity-eval-scope-{core,jsmin,ecma,old-control,self,
control-self,jsmin-build,gc,CodeLoad} logs and available timing files.

## Scope and measurement (2026-12-01)

The target is the exact Node-passing file set in ECMA_TEST_RESULTS.tsv, not
equal totals. Date and Unicode implementation are postponed. Directory names
are not feature classification: Expressions/11.2.1-1 and TypeConversion/9.4-1
and 9.4-2 fail Date assertions, and the builtin receiver test mixes Date with
other classes. Four additional Date files live under Exceptions.

The contract-136 reference has 50 Node-only files outside Date/extensions
directories. Fresh serial reproduction of those 50 reports 50 failures,
including 14 watchdogs, in 162575.100 ms. Receipt: ignored
artifacts/parity-outstanding.log. No corpus, default timeout or harness changes.

## Implementation order

1. Shared parsing/RegExp escape correctness, global object references and eval
   declaration ownership. Preserve ordinary own-data global fast paths; route
   inherited/accessor/rejected writes through normal property operations.
2. Function binding ownership, declarations, and indirect-eval realms. Separate
   standard semantics from optional legacy introspection and newer syntax.
3. Numeric property enumeration and JSON serialization, retaining insertion
   order for ordinary string keys. Do not weaken assertions or special-case
   expected JSON text.
4. Profile the remaining resource failures: descriptor partitions, large JSON,
   large source eval, and large replacement results. Improve shared algorithms
   rather than increase limits or recognize test inputs.
5. Full ECMA exact pass-set comparison, Test262, core on both hosts, bounded GC,
   demo/server gates, all Octane quick groups and genuine cross-host self-build
   identity. Heavy workloads run serially. Record timing/RSS, including losses.

## Scope questions

Some Node-passing files use syntax outside ES5.1 (destructuring catch/formal
parameters and function declarations in conditional/with statements). Other
files use legacy function.arguments or RegExp.lastMatch introspection, or
require particular implementation-defined exception strings. Do not infer
that their directory placement makes these mandatory ES5.1 features. A user
scope decision is pending; tests remain executed and unchanged meanwhile.

## First shared fixes (contract 137, acceptance in progress)

- RegExp decimal escapes use the complete capture count, including forward
  captures; out-of-range decimal escapes decode legacy octal/identity literals
  instead of matching an empty nonexistent backreference. The capture scan
  skips escaped characters and character classes. One parser serves literal
  validation and guest execution; no host regexp parser is involved.
- Break/continue share restricted-production parsing with the correct regexp
  lexical goal following an explicit or inserted semicolon. A label does not
  change that goal. Parsing now succeeds in regress-642975; its separate
  RegExp.lastMatch dependency still fails.
- Global object references respect inherited descriptors. Cached own writable
  data remains direct; missing/accessor/read-only writes reuse named-property
  semantics, including strict errors and extensibility. Reads resolve inherited
  entries and getters rather than treating own-property absence as unbound.
- Sloppy eval declarations test own properties, not inherited membership, and
  reject creating a global binding on a non-extensible object.

Focused executable run: four new Node-parity passes, zero failures, 17201 ms
including setup: octal-001, adding-global-var-nonextensible-error,
proto-property-change-writability-set, regress-bug632003. This is not yet a
whole-suite acceptance claim. Node core passes 15 programs / 321 assertions.
Full contract-137 Test262 passes 3292/3292, zero failures/timeouts, 335.67 s /
578620 KiB. The bounded program/GC and all eleven demo/server gates pass.
The program gate was repeated with the actual source snapshot pathname absent;
the initial supervisor invocation named a different absent pathname and is not
used as evidence of removal-before-start for that gate.

## Declaration attributes and definitions (contract 138)

New indirect-eval global bindings are configurable, while script declarations
are nonconfigurable and existing var bindings preserve their attributes. Both
exhaustive indirect-eval files now pass (16394 ms including setup); 240 eval
Test262 files pass after the attribute correction.

The compiler additionally carries function-declaration names separately from
var names. Declaration instantiation reconfigures configurable accessors into
writable/enumerable data bindings without executing their setters. Incompatible
nonconfigurable descriptors throw TypeError. This is shared by context script
entry and direct eval. Adopted indirect-eval callables carry the same function
name list; the native continuation implements the same checks with guest heap
accessors and named result constants. Existing global entries use the shared
property index rather than a linear property scan for each declaration.

The five-file declaration selection passes, including function-definition-eval
(one further Node-parity gain). Node core passes again; all 607 Test262 files
under ch10/ch13 pass. Seven distinct focused gains are now demonstrated across
these checkpoints, not yet a new full ECMA matrix. The complete contract-137
Test262 receipt predates the contract-138 declaration follow-up; it must not be
misrepresented as a full run of the later image.

## Application versus implementation contexts (contract 139)

The remaining eval-01 failure came from eval used as an Array.map callback:
the guest library's private lexical global was mistaken for the application's
global. Library contexts now carry an IMPLEMENTATION flag in the existing
context-flags field. Context-sensitive eval/Function operations locate the
nearest application execution context, while the library frame keeps its
original private lexical global. No user globals are copied into library
contexts, and no per-context permanently rooted native callbacks are created.
Named context-field accessors are shared by portable code and kernel lowering.

Node core passes. The final context-field image passes eval-01 and both
exhaustive indirect-eval files, three of three, in 17096 ms including setup.
This demonstrates an eighth distinct focused Node-parity gain. Full final
matrix, broad regression and cross-host build measurements are still pending.

## Immutable named-expression environments (contract 140)

Function declarations no longer manufacture a mutable self-name activation
slot. Named function expressions instead capture a distinct immutable,
single-binding environment between the activation and the creation scope.
This preserves recursion and closure identity while allowing parameters, var
declarations and direct-eval locals to shadow the name. Strict assignment
throws TypeError; sloppy assignment leaves the binding intact. Named and
slot-based writes apply the same environment mutability policy.

The existing 80-byte PROGRAM record repurposes its old name-slot word into a
traced name-string reference; descriptors expose selfBindingName string/null.
Both collectors trace it. Native callable sizing/publication includes the
single-binding environment before exposing the callable. Ordinary functions
need no extra allocation, and no function activation writes a synthetic self
slot. The optional structured compiler declines the affected immutable scopes
rather than bypassing checks; normal bytecode execution supports them in both
backends. See data-structures.md and api.md for the updated internal descriptor.

The ninth distinct focused gain is strict/assign-to-callee-name.js. The target
selection (also eval-01 and function-definition-eval) passes 3/3; ch13 passes
230/230; Node core passes 15 programs / 321 assertions. All seven standalone
program gates pass. The existing bounded GC workload now retains a named
expression/callable/activation cycle; its repeat passes 30 audits / 149073
edges / 254 property-index audits / 84 embedding collections, maximum bump
455840 under the unchanged 8 MiB cap, with no detected corruption.

Fresh Node/js_min/genuine-self-build snapshots are bit-identical, 8138504 bytes,
SHA-256 924205f49c8e3da58d3f6265e455a02f927d00b3cf56744f2100cd0f2507ebe0.
Observed builds: Node 5.15 s / 336492 KiB; js_min 98.90 s / 389360 KiB;
self-hosted 82.83 s / 510648 KiB. These are unpaired observations. The earlier
target-test Node image predates removing an ignored extra compiler argument;
it is not byte-identical to these three final source-build receipts. Full
final suites remain pending; focused results do not replace the full matrix.

## Descriptor workload measurements (2026-12-01)

The first dictionary-redefinition partition still exceeds the unchanged
ten-second watchdog. A separate 60-second diagnostic completed in 13.51 s on
the contract-140 image. This is not an acceptance pass at the default limit.
Instruction instrumentation counted 175709013 guest instructions, 1987 native
runs and 171 language fallback exits. Of those exits, 170 were Function.call
from the JSON library's Boolean-unboxing probe and one was the test's load.
Fifty embedding collections each took approximately 59--60 ms with about
5.3 MiB live. Allocation and call setup therefore matter alongside dispatch;
this is not evidence that one missing intrinsic explains the whole timeout.

The existing single-threaded native profiler now accepts source-line metadata
for the inner interpreter compiled by the ECMA harness. For example, run
profile_native_vm.js with --direct-entry --executable --symbols pointing to a
new ignored output file, an executable image, a bounded sampling duration,
then guest_vm/tools/profile_ecma_entry.js --lines and the corpus-relative test
name. --counts instead reports instruction/exit counts. The parent samples
the actual inner code range, not the outer launch image. Source regions are
sampling attribution, not exact statement accounting; debug line generation
is optional and leaves normal suite execution unchanged. The canonical kernel
source inventory includes program_storage_kernel.js so these helpers also
have source provenance.

A bounded 536-sample diagnostic attributed 36.6% to interpreter dispatch,
13.2% to bytecode call setup, 6% to the own-property hint helper, 4.7% to frame
template copying and 4.5% to hasProperty. These are diagnostic observations,
not a new complete-suite result. The full acceptance matrix remains the
contract-136 run until a fresh complete run has finished.

## Kernel call correctness checkpoint (2026-12-01)

Small kernel helpers now accept computed inline arguments, with once-only,
left-to-right evaluation before entering the helper. The out-of-line i386
calling convention preserves the same order. Its former reverse operand
evaluation was not justified by cdecl's stack layout. Named assembler
operations reserve/fill/discard argument slots; no instruction blobs were
added. The existing multi-function integration workload checks observable
mutation order in both optimized and unoptimized modes.

Both Node and js_min core drivers pass 15 guest programs / 321 assertions,
including the native multi-function compiler checks on i386. The complete
js_min driver also passes shell, server/demo command-line and multiplexing
checks. These checks do not substitute for interactive demo/GC or whole-suite
acceptance. Compilation policy and bounded string decoding are still under
broader validation, not claimed as a finished parity/performance fix.

The contract-141 candidate's full Test262 run passes 3292/3292 with zero
failures, timeouts or unrun tests, 393.82 s / 578568 KiB. This is slower than
the earlier contract-137 receipt (335.67 s); contemporaneous retained-image
control measurement is pending, so no performance non-regression claim is
made yet. Four resource targets still time out at the default ten seconds:
regress-444979, parse-mega-huge-array, dictionary partition 1 and replace-math.
Under a separate 60-second diagnostic the candidate dictionary partition
passes in 14.69 s; the fresh retained contract-140 control takes 15.25 s.
These diagnostic passes do not replace raw default-watchdog failures.

## Shared compilation and decoding checkpoint (2026-12-02)

Native contexts now use the consuming execution compiler policy for script,
eval and Function entry, without retaining syntax solely for the optional
structured compiler. That backend and public AST callers keep their existing
defaults. The same policy factory serves packed standalone adoption; virtual
temporary reuse remains independently selectable. Context compilation keeps
distinct virtual definitions for dataflow optimization. Function summaries
propagate only child free names, not child-local shadowing, while preserving
conservative eval/with/catch handling. Function source and locations remain
available. Large heap-string decoding batches bounded code-unit arrays rather
than allocating a one-character intermediate for every unit.

Both core hosts, all seven program gates, all eleven demo/server gates and all
fifteen Octane quick correctness groups pass. The application/program gates
ran with the actual source snapshot pathname absent. These are bounded demo
and correctness runs, not stock-duration Octane scores. The GC gate reports
30 audits / 148537 edges / 254 property-index audits / 84 embedding collections,
maximum observed bump 441664 under the unchanged 8 MiB cap.

Final Node/js_min/genuine-self snapshots are bit-identical, 8074024 bytes,
SHA-256 59a62d218f2a6e66ac2b6e59830ac9ec8e120dbf00c294e46df80c3642f65c5d.
The kernel code grows from 736202 to 803548 bytes; the serialized heap shrinks
from 7397128 to 7263016 bytes. Total size falls 64480 bytes. The final image
also substitutes the existing WORD_BYTES name for four equivalent literals
in backend argument offsets; broad execution receipts precede that purely
symbolic cleanup, and cross-host builds include it.

Build observations versus the contract-140 receipts:

- Node: 9.91 s / 327496 KiB versus 5.15 s / 336492 KiB. This observation is
  substantially slower; it followed a daemon restart and is not a paired
  regression measurement. A later same-source repeat is 5.68 s / 311996 KiB
  and byte-identical to all three final snapshots. Keep both observations;
  neither demonstrates a build speedup over the old 5.15-second receipt.
- js_min: 105.39 s / 287640 KiB versus 98.90 s / 389360 KiB. Approximately
  26% less peak RSS, with approximately 6.6% more elapsed time.
- Genuine self-build: 83.55 s / 485556 KiB versus 82.83 s / 510648 KiB.
  Approximately 5% less peak RSS and approximately 0.9% more elapsed time.

Receipts are ignored artifacts/parity-final-{node,jsmin,self}*.

## Complete ECMA acceptance (2026-12-02)

The final executable completes all 1333 selected files: 1084 pass / 245 fail
(26 watchdogs included) / four existing skips / zero unrun, process 562.97 s /
529716 KiB. Raw column: compiler_policy_2026_12_02. Exact comparison with the
contract-136 column confirms the nine focused gains above and zero lost passes.
Node overlap is 1050 common / 168 Node-only / 34 guest-only. The nine successful
files do not complete the requested non-Date/non-Unicode parity task.

Of the 168 Node-only files, 81 are in Date directories, 46 in extension
directories, and 41 elsewhere. Eight of those 41 currently fail Date assertions
and four are Unicode files. The other 29 contain legacy Function.arguments
and RegExp.lastMatch introspection, conditional/with-scoped function declarations,
implementation-defined exception text, two destructuring syntax files outside
ES5.1, JSON ordering (followed by a Date assertion), and resource/watchdog cases.
Do not count legacy/newer syntax as missing standard ES5.1 semantics or hide
the non-Date bug in a mixed Date/other-feature file. All files remain executed;
no new skips, corpus changes or watchdog relaxation were used.

Next string-resource investigation: distinguish logical rope length from flat
allocation size, and check replacement-expansion overflow before constructing
an impossible result. Large repeated output should not require copying every
shared segment into a giant flat backing. This is a general string-construction
problem, not grounds to recognize a benchmark input or change its expectations.

## Shared replacement templates and checked builders (2026-12-02)

Both remaining large replacement resource targets now pass the unchanged
watchdog: regress-617935 in 1016.912 ms and replace-math in 985.077 ms. A
145-file String/RegExp selection reports 130 pass / 13 fail / two existing
skips / zero unrun, one timeout included, 51608.645 ms total. Exact comparison
with compiler_policy_2026_12_02 gains those two files and loses no passes.
The full matrix remains the preceding 1084/245 run, not an inferred 1086 total.

The first issue was repeated interpreted work, not an intrinsically enormous
backing requirement: an 8192-character literal template was scanned and rebuilt
for each of 32769 matches. Replacement conversion and the substitution-marker
check now occur once. Literal templates reuse their immutable string; callable
replacements still run once per match. The private String-operations table
captures the search primitive, independent of public prototype replacement.

The second issue was expansion overflow. Matching the 1 MiB input alone took
974.503 ms, so replacing the matcher was not the necessary fix. The shared
concatStrings builder validates logical UTF-16 length using the named heap
policy constant before concatenating. It is used by String.concat and replace
construction and throws ordinary captured RangeError. This permits the large
representable shared result but rejects an unrepresentable expansion without
native opcode failure. Native ADD/flat-allocation failure handling remains a
follow-up audit; this is not a claim of comprehensive giant-string support.

A cross-host conversion check also exposed the optional structured compiler's
cached-homeContext shortcut. It passed a destroyed embedding handle instead of
using Runtime.functionHomeContext. All structured entries now use the common
realm/receiver path, including generated fixed-arity calls, without extra realm
roots or OS threads. Existing opt-in traceExceptions output now includes the
function, context identity/state and underlying stack, which identified the
actual call path. No fallback-context substitutions or suppressed errors were
used to make the conversion pass.

Both Node/js_min complete core drivers pass after that repair (15 programs /
321 assertions each, shell/demo argument and multiplexing checks). The final
checked-builder source additionally passes Node core and fresh Node/standalone/
js_min observable conversion checks: once-only conversion, conversion with no
match, public indexOf replacement immunity, and String.concat. The replacement
algorithms run as guest library code, not host semantic implementations.

RegExp, CodeLoad, PdfJS, Typescript and zlib quick correctness groups pass.
Observed candidate process times/RSS: 64.60 s / 187392 KiB, 2.21 s / 73344 KiB,
14.74 s / 148432 KiB, 31.17 s / 332236 KiB and 33.55 s / 100864 KiB respectively.
A retained-image RegExp quick control is 64.97 s / 189312 KiB. This one serial
observation shows no large regression, not a statistically established speedup.
The two focused suites and five Octane groups are not a second full Test262,
ECMA or stock-score run. The actual source snapshot pathname was absent for
the final focused and Octane executable checks.

The native interpreter section remains 803548 bytes, SHA-256
b1b4411dcdeaa6a44c47fa3ead2d14f2f52f45d14128f770f7f7af7159219748,
identical to the previous complete-suite image.

Final Node/js_min/genuine-self snapshots are bit-identical, 8078504 bytes,
SHA-256 c2413acd721d568cc08b260c8eb00958b9188f5be8f2edb185e39cda076af716.
Build observations: Node 5.84 s / 316184 KiB; js_min 96.87 s / 305252 KiB;
genuine self-build 84.90 s / 485712 KiB. Against the pre-work contract-140
receipts this is approximately 22% less js_min peak RSS and 5% less self-build
peak RSS. js_min elapsed time is slightly lower; self-build elapsed is about
2.5% higher. These are unpaired observations, not a blanket speedup claim.
The source snapshot pathname was absent before the self-build started.

All seven standalone program gates and all eleven demo/server gates pass on
that final executable, source snapshot pathname absent. Final bounded GC:
30 audits / 148537 edges / 254 property-index audits / 84 embedding collections,
maximum observed bump 441664 under the unchanged 8 MiB cap. Receipts:
ignored artifacts/parity-string-final-{node,jsmin,self,programs,apps}*.

The remaining ten Octane quick groups also pass, including Mandreel/latency,
on the final rebuilt executable. Its snapshot is byte-identical to the image
used for the five groups above; those five were not repeated. All fifteen
current quick groups are therefore covered, not a new stock-score comparison.

## Next bottleneck investigation: repeated string construction (2026-12-02)

The unchanged parse-mega-huge-array test still fails its default watchdog.
A separate 60-second sampled diagnostic also times out and remains at the
main script PCs constructing its input, not in JSON.parse. It reports
15.4 million instructions and seven collections before termination. This is
diagnostic evidence, not a longer-limit acceptance pass.

An inner-kernel eight-second profile collects only five samples, insufficient
to rank its internal helpers. An initial outer profile accidentally measured
the forking harness parent; discard that result. A direct-entry outer profile
collects 792 samples, dominated by its interpreter/call/intrinsic/property
handlers. The actual cost is largely embedding execution outside the inner
kernel. The outer symbols were derived from a fresh kernel build and verified
byte-for-byte against the snapshot before use; offsets were not guessed.

The current concatenation algorithm also violates its documented AVL invariant:
reproducing its joins for 10000 two-unit appends yields depth 141, 9549
unbalanced nodes and a maximum child-depth gap of 138. The next change will
correct persistent-tree joining and bound the short append leaf, retaining
immutable alias semantics and aggregate allocation reservation. Do not add
a JSON-specific parser shortcut before resolving this general construction
and metadata pressure. Heap-level confirmation and post-change timings are
still pending; no performance improvement is claimed from the reproduction.

Heap-level confirmation reproduces depth 141 at 20000 units. The uncommitted contract-142
candidate uses a proper persistent spine join with local balancing, plus a
bounded short-append leaf. The same heap-level experiment produces depth 10.
This is an architecture/invariant correction, not a JSON input special case.
Aliases retain their old contents, and aggregate reservation covers temporary
join nodes before any allocation occurs. The existing 8 MiB GC stress workload
now retains long-string versions alongside its object/buffer/closure graphs;
its auditor checks the rope and append-frontier invariants through named
record accessors. Node/JS-backend stress passes 30 audits / 155554 edges / 254
property-index audits / 81 embedding collections, maximum observed bump
3678296. This is an expanded workload, not a like-for-like memory comparison
with the preceding stress receipt. Its i386 structural stress also passed, but
the large replacement test regressed past the watchdog: strict AVL path copying
on every long append allocated too many transient nodes. That candidate was
not committed.

The contract-143 candidate instead uses immutable rank-ordered forests of AVL
blocks and bounded append tails (see data-structures.md). Repeated equal-rank
appends merge with binary carries; general right operands normalize before
joining. All allocations are preflighted as one transaction. The source-absent
executable passes regress-617935 in 776.072 ms (committed baseline 1016.912 ms)
and replace-math in 1025.316 ms (baseline 985.077 ms). These are individual
observations, not a suite-wide speedup claim. The huge JSON test still times
out at the unchanged 10-second watchdog. Receipt:
artifacts/parity-forest-targets.log. Full-suite and structural validation are
pending; the raw acceptance matrix is intentionally unchanged.

2026-12-02 checkpoint: the source-absent i386 executable passes the expanded
8 MiB structural workload: 30 audits, 155500 edges, 254 property-index audits,
85 embedding collections, maximum observed bump 558696 bytes; workload/check
time 23289.964 ms (runtime construction 13879.952 ms). Receipt:
artifacts/parity-forest-gc.log. Both Node and js_min core suites pass all 15
programs / 321 assertions, including kernel graph/native interpreter checks,
command-line paths and three-context multiplexing:
artifacts/parity-forest-core.log. The full ECMA acceptance run is in progress;
broader application, Octane, Test262 and cross-host build checks remain pending.

Full contract-143 UTC acceptance subsequently completed: 1087 pass / 242 fail
(23 timeouts) / four existing skips / zero unrun, 529.55 s / 530204 KiB.
Exact per-file comparison with contract 141: three gains, zero lost passes.
Besides the two intervening replacement gains, dictionary partition 8 now
passes. Raw column: string_forest_2026_12_02; receipt:
artifacts/parity-forest-ecma.log/.time. Node overlap: 1053 common / 165 Node-only /
34 guest-only. This is approximately 5.9% less full-run time with effectively
unchanged peak RSS, not a claim that every test became faster or that the
remaining non-Date/non-Unicode work is finished. Source snapshot absent.

Final comment-only rebuild: snapshot 8104728 bytes, SHA-256
95db8708f89bfb52c0ab246915c5d0c03ac71d914ad6b7bc79410290b49cef1d;
native kernel 808936 bytes, SHA-256
d4f1af8a87bf638512666a6bcbcbc768db420a8f1e7f52f0cdf9663ac25f4c0f,
identical kernel bytes to the ECMA-tested image. Node build 5.86 s / 330912 KiB
(previous 5.84 s / 316184 KiB). Full Test262 passes 3292/3292 in 374.09 s /
578724 KiB, compared with 393.82 s / 578568 KiB previously. Corpus, harness and
limits unchanged. Source-absent final executable passes all seven program gates
and all eleven demo/server gates, including demo8, net.js and node_web.js.
Receipts: artifacts/parity-forest-{test262,programs,apps}*.

## Follow-up: short-tail allocation volume (2026-12-02, in progress)

All fifteen contract-143 Octane quick groups pass, but the RegExp memory gate
caught a regression: 334336 KiB versus a fresh retained-image 187392 KiB
(63.04 versus 68.86 seconds). Reducing the tail-copy budget to 16 units still
used 258944 KiB in 68.71 seconds. Neither result is accepted as memory parity;
no stock-score claim is made. Receipts: artifacts/parity-forest-octane-*,
parity-forest-control-RegExp.*, parity-tail-RegExp.*.

The contract-144 candidate eliminates repeated tail copies rather than tuning
that threshold. APPEND roots retain an immutable total length and expose only
the corresponding prefix of their right backing. A private UTF-16 backing
has bounded capacity and a written high-water mark. It can append only when
the old root sees that entire mark, and only while its flags indicate a
pristine private backing. Branches from older roots copy at most one tail.
Promotion freezes the backing, or creates a bounded slice for an older root.
No existing character is overwritten. All readers already traverse bounded
root ranges; the structural auditor explicitly checks these clipped frontiers.
Unused backing capacity is zero-initialized for deterministic serialization.
GC still follows the same two rope edges. The expanded existing stress workload
branches an append while retaining the old version; both Node and i386 pass
30 audits / 155020 edges under the 8 MiB cap. Performance/acceptance gates and
cross-host snapshot identity remain pending; this candidate is not committed.

The initial fixed-capacity grow-only candidate passes RegExp in 63.24 s /
233472 KiB: better but still above the retained memory control. Lazy geometric
capacity resolves that remaining waste: the first append borrows the immutable
right operand, and only a subsequent append allocates/grows private storage.
RegExp passes in 62.48 s / 183936 KiB, versus the fresh retained 68.86 s /
187392 KiB. Receipt: artifacts/parity-lazy-tail-RegExp.log/.time. This is one
serial comparison, not a stock-score or statistical speedup claim. The existing
bounded stress workload also retains old partial tails as hashed property keys
and branches an append before continuing the original string. Final candidate
core/GC validation is running; full acceptance/build checks will follow.

Final builder structural receipts: Node 30 audits / 155264 edges / 254 index
audits / 79 embedding collections / maximum observed bump 3626792; i386 the
same audits/edges/index checks, 86 embedding collections / maximum bump 471128.
Both retain the 8 MiB cap. Workload/check times 24957 ms and 23232.149 ms;
construction 1595 ms and 13527.780 ms. Receipts:
artifacts/parity-builder-final-gc-{node,native}.log. The optional ECMA
--sample-functions output now includes native run, fallback-exit and allocation-
exit counters, without changing default execution. A huge-JSON diagnostic
on contract 143 logged 6.3 million instructions / 91 native runs / zero
language-fallback exits / nine allocation exits before its unchanged watchdog;
this is not a completed-test pass or a native-versus-embedding CPU breakdown.

Working checkpoint: both Node and js_min core suites pass all 15 programs /
321 assertions and command-line/context checks. Final source-absent target
run preserves regress-617935 (852.517 ms) and replace-math (1102.182 ms);
huge JSON remains a default-watchdog timeout. Receipts:
artifacts/parity-builder-final-{core,targets}.log. The final builder Node
snapshot build measured 5.27 s / 330388 KiB; the earlier comment-only source
changes will be included in the upcoming three-host identity rebuild.
Full contract-144 ECMA/Test262, remaining Octane groups, app gates and genuine
self-build validation are pending. Contract-143 full totals above must not be
relabeled as contract-144 acceptance.

The fresh final cross-builds are bit-identical: 8118184 bytes, SHA-256
bf456dea0a660d2da7bb2cd6e1c1dd931cdb47a0b1d510b3e51bd7e7d6d1458a.
Node: 6.26 s / 321604 KiB; js_min: 105.24 s / 304108 KiB; genuine self-build:
88.17 s / 485628 KiB. Corresponding earlier receipts: 5.84 s / 316184 KiB,
96.87 s / 305252 KiB, 84.90 s / 485712 KiB. The raw timing differences are
approximately +7.2%, +8.6% and +3.9%; do not label these as build speedups.
The fresh retained RegExp control was also slower than its prior receipt,
but that alone does not prove every difference is host variance. A retained
interpreter control rebuilding these exact current sources is in progress.
Node source snapshot pathname was absent before executable self-build.
Receipts: artifacts/parity-builder-accepted-{node,jsmin,self}*.

The retained interpreter rebuilds these same current sources in 82.82 s /
485644 KiB and produces the same snapshot bytes. Thus the new interpreter's
88.17-second self-build is approximately 6.5% slower in this fixed-source
comparison; host variance is not assumed to explain it. Receipt:
artifacts/parity-builder-control-self.log/.time. Contract-145 work restores
the direct one-node join for ordinary balanced blocks with equal/adjacent
ranks, bypassing unnecessary forest/capacity preflight on that common case.
The full transaction path still handles sequence operands and unequal ranks.
Its self-build and remaining validation are pending.

Contract 145 Node/self snapshots match, SHA-256
b136b5bf2eccaa6a2fd11b02e472531f1284663626d51edb3a7e51114f5b4f79.
Genuine self-build: 80.10 s / 485872 KiB, down from 88.17 s / 485628 KiB
for the intermediate builder. The retained interpreter's fixed-source control
above built the preceding candidate (the small fast-case source change is
not in that control), so 80.10 versus 82.82 seconds is not presented as an
exact-input paired speedup. Both are below the previous 84.90-second receipt,
with effectively unchanged peak RSS. Node build: 5.45 s / 328528 KiB.
Both backend structural tests pass: 30 audits / 156288 edges / 254 index audits;
Node 79 embedding collections / maximum bump 3626256, i386 86 / 514856, 8 MiB
cap unchanged. Receipts: artifacts/parity-direct-{node,self,gc-node,gc-native}*.
Node core and the RegExp memory gate are running serially before check-in.

Those gates passed: Node core 15 programs / 321 assertions and CLI/context
checks; RegExp quick 64.19 s / 185856 KiB versus fresh retained control
68.86 s / 187392 KiB. Receipt: artifacts/parity-direct-{core-node,RegExp}*.
No stock-score claim. The preceding full js_min core receipt is contract 144;
contract 145 changes only the ordinary balanced-block join fast case and will
also receive a fresh js_min identity build and full executable acceptance.

Final js_min build: 97.30 s / 316684 KiB, byte-identical with Node and genuine
self-build. The full contract-145 UTC ECMA run reports 1086 pass / 243 fail
(24 timeouts) / four existing skips / zero unrun; 528.82 s / 529568 KiB.
Raw column private_tails_2026_12_02. Compared with contract 143, the only lost
pass is the borderline dictionary partition 8 watchdog; there are no other
pass changes. Compared with contract 141, the two replacement gains remain,
with no lost passes. Node overlap 1052 common / 166 Node-only / 34 guest-only.
No limits, skips or corpus files changed. Snapshot pathname absent. The
dictionary case still needs headroom; a retry will not replace its raw result.
Full Test262 and the remaining final regression gates are running serially.

Final contract-145 gates completed: full Test262 3292/3292 in 355.11 s /
578772 KiB; all fifteen Octane quick groups; all seven program gates; all
eleven demo/server gates. Source snapshot absent. RegExp was not unnecessarily
repeated in the fourteen-group follow-up. No fresh stock Octane scores are
claimed. Receipts: artifacts/parity-direct-{test262,octane-*,programs,apps}*.
The dictionary partition 8 raw watchdog failure remains outstanding.

### Next bottleneck measurements, not yet implementation

The bytecode optimization inspector now has an explicit --execution policy
and reports register capacities and packing barriers. Node/js_min/standalone
all agree for the unchanged descriptor helper: 70 programs, 1321 registers
versus 2053 before packing; seven handler programs retain 607 registers,
including 242 in the main descriptor routine. This is not proof that frame
copying dominates. Receipts: artifacts/parity-descriptor-registers-*.log.

The existing native counter entry now reports periodic timings without frame
adoption, so introspection itself does not create a second metadata workload.
A diagnostic partition-8 completion takes 10874.973 ms with profiling enabled:
117387475 instructions, 1347 native runs, 130 fallback exits; native time
6403.464 ms. Allocator acquisition totals 194.552 ms, too little to justify
prioritizing handoff sorting for this case. Ordinary GC occurs 36 times, with
late collections about 60 ms each. This unbounded diagnostic completion does
not replace the default-watchdog failure. Receipt:
artifacts/parity-descriptor-native-counts.log.

A correctly targeted five-second native CPU window collects 326 samples:
30.1% interpreterKernel, 22.7% bytecodeCallKernel, 5.2% cached-own-property
lookup, 4.9% HasProperty, 4.3% property-entry hints, 3.7% property Get and
3.7% returnFromBytecodeKernel. Linear packed-property scanning is only 0.9%,
so speculative global hash-threshold tuning is not the next optimization.
Source-line sampling within call setup is running before choosing a change.
Receipt: artifacts/parity-descriptor-native-profile.log; generated symbols
are kept only in ignored artifacts. No production VM code changed for these
diagnostics. Two default-mode smoke files still pass with no progress logging.

The independent source-line window collects 426 native samples and confirms
call setup (23.5%) as the largest helper outside the dispatch loop (35.9%).
The register-template copy helper accounts for about 5.6% of native samples,
so register packing is not presumed to explain the entire call cost. Ordinary
packed-property scanning is 0.5%; globally lowering hash thresholds would
target a small fraction while risking per-object memory growth. Source-line
attribution near optimized dispatch labels is approximate, not a claim that
GC stress was active. Receipt: artifacts/parity-descriptor-lines.log and its
ignored symbol sidecar. The next step is to inspect the remaining large-formal
test's active phase and then choose a general call/compilation improvement;
no benchmark-specific replacement or source cache is planned.
