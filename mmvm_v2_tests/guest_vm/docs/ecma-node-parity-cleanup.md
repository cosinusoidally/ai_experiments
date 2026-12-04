# Standard-semantics cleanup toward the Node-passing ECMA set

> Historical plan/worklog or dated acceptance record. Retained for rationale
> and original measurements, not the current specification. Old contracts,
> hashes, pass counts and statements of pending work apply to their dated
> checkpoints. Current references: [semantic-unification.md](semantic-unification.md), [with-references.md](with-references.md), [validation.md](validation.md).
> Classification reviewed 2026-12-04; this docs audit does not rerun these checks.

## Active standard-feature batch, 2026-11-29 (contract 131)

The starting full comparison is 1041 pass / 288 fail (including 39 timeouts) /
four configured skips, with 208 Node-only passes. Excluding the 47 gaps under
extensions directories leaves 161, of which 81 are in Date directories and
80 outside. These directory counts are not semantic classifications: several
ordinary-directory files require nonstandard function.arguments, __proto__,
destructuring or block-function semantics. Others compare unspecified exact
error messages or modern numeric-key enumeration order. Do not add extensions
or alter insertion ordering just to move their counts. No corpus files or
harness limits are changed.

Approach: diagnose existing failures by shared operation, repair standard
semantics in the guest, retain native fast paths, and validate exact filename
sets rather than compensating for regressions with unrelated new passes.
Descriptor dictionary/middle tests initially hit the ten-second watchdog,
without demonstrating a descriptor assertion defect. They remain performance
targets, not a reason to extend limits or special-case the test model.

Implemented changes (full ECMA/application/build acceptance still pending):

- Error construction shares standard own/inherited property policy in kernel
  and portable execution. Omitted/undefined messages allocate no entry; supplied
  messages are non-enumerable, and names come from prototypes. One constructor
  catalog replaces repeated subtype initialization. The generic ToString path
  no longer mistakes arbitrary own name/message fields for Error conversion.
- String.substr retains its existing bounded-integer kernel, with a guest
  continuation for receiver/argument conversion and undefined length. There
  is no host String call or new benchmark-specific path.
- Label declarations and break/continue labels use the parser's normal
  strict Identifier validation rather than bypassing future-reserved checks.
- GET_THIS reads the nearest function activation's normalized receiver instead
  of always returning the global object. Kernel, portable and threaded paths
  agree, and portable lookup no longer depends on a host-side metadata cache.

Focused receipts show seven previously failing Node-passing files now pass:

- ecma_3/Exceptions/15.11.4.4-1.js
- ecma_5/Exceptions/error-property-enumerability.js
- ecma_5/misc/error-undefined-message.js
- ecma_5/misc/explicit-undefined-optional-argument.js
- ecma_5/misc/future-reserved-words.js
- ecma/Expressions/11.1.1.js
- ecma_5/strict/10.4.2.js

The remaining Error-family file ecma_3/Exceptions/15.11.5.js prescribes the
exact message for constructing Error.prototype; no SpiderMonkey message is
hardcoded to satisfy that assertion.
Call/eval/global-environment gaps and implicit with-call receivers are separate
outstanding issues. Full corpus counts and performance must come from the
completed acceptance run, not this focused result. Receipts stay ignored under
artifacts/ecma-{errors,builtins,this}-* and ecma-gaps-baseline.log.

The first complete contract-131 Test262 run passes **3292/3292**, zero failures,
with unchanged selection and limits: harness 405541.245 ms, process 406.29 s /
578316 KiB. The earlier contract-130 receipt is 377.33 s / 578352 KiB; this
unpaired observation is slower and needs an adjacent control before a
performance-parity claim. Portable Node core passed 15 programs / 321 guest
assertions before the final GET_THIS change; final cross-host core follows.
Receipt: ignored artifacts/ecma-batch-test262.log. No generated files are
checked in. The completed full ECMA run now reports **1049 pass / 280 fail
(39 timeouts) / four existing skips / zero unrun**, 1333 selected. Against
af3c405 all eight gains also pass Node and no pass was lost. Seven gains are
listed above; the additional file is the incidental standard-receiver fix
ecma_5/extensions/extension-methods-reject-null-undefined-this.js. Harness
630737.369 ms, process 631.06 s / 529524 KiB. This slower unpaired receipt is
not called performance parity. ECMA_TEST_RESULTS.tsv records all filenames.

The subsequent RegExp/String family cutover is documented in
[the feature inventory](../../ECMA_FEATURE_GROUPS.md) and
[the implementation reference](regexp-and-string.md). Its full checkpoint
`81d2238` adds **20 specific Node-parity passes / zero lost passes**;
the outside-Date gap falls **167 -> 147**. The counts below retain the
earlier enumeration checkpoint rather than silently rewriting history.

## Target and exclusions

The target is each specific historical ECMA corpus file which passes the
direct Node control but fails the guest VM, not equality of aggregate counts.
All corpus files remain unchanged. Existing raw full-suite statuses, including
extension failures, remain visible; extension-only failures do not drive VM
implementation. Do not add SpiderMonkey syntax, APIs, class tags or exact
error messages merely to satisfy this corpus. Preserve ES5.1 semantics where
modern Node has edition differences. Keep the four existing configured skips
and runner policies unchanged.

## Current architecture and sequence

Ordinary descriptor acceptance already uses `ordinaryDescriptorDecisionKernel`
in both implementations. Preserve that shared policy. The remaining work is
around descriptor normalization, storage lookup, mutation and array exotics:

1. Refresh the direct Node filename pass set. Compare it with the retained
   guest matrix and reproduce selected standard-relevant gaps on a fresh
   standalone control image.
2. Remove native DefineProperty's backward entry scan. Resolve entries through
   the existing shared guarded lookup, as Get/Put and descriptor reads do.
   Measure the descriptor workloads rather than assuming their timeouts are
   correctness bugs or that this change will eliminate them.
3. Unify array-length mutation and descriptor application without a second
   accept/reject policy. Array index and length behavior must agree across
   dense and sparse descriptors. Large sparse indices must not force dense
   allocation, and truncation must respect non-configurable blockers without
   scanning every absent integer. This representation cutover requires an
   audit of all element accesses and cannot be claimed from a local patch.
4. Address additional Node-only standard failures in shared operations,
   preserving callback order, rooted values, exception identity and strictness.

No new language micro-test files are required: use the external corpus and
existing high-level integration/GC coverage. Keep guest language support in
guest/kernel code; no host fallback or benchmark-specific branch. Keep heavy
tests serial. Freeze implementation at meaningful checkpoints, run the broad
regression gates, record exact filename deltas and performance, and commit
working changes rather than accumulating a large migration.

## Initial observations, 2026-11-22

The contract-117 control reproduces all four selected failures:

- Sparse array truncation with non-configurable indices attempts an
  805306392-byte allocation, rather than storing those indices sparsely.
- Sparse indexed truncation rejects dense backing growth at index 987654321.
- Splice/enumeration visits an index deleted before it is visited. The test
  cites standard ES5 enumeration suppression; its directory is not sufficient
  evidence that this is a proprietary requirement.
- The selected middle-redefinition descriptor test reaches the unchanged
  ten-second worker watchdog.

## Direct Node pass-set control

Fresh Node v24.14.1, `TZ=UTC`, unchanged default skips and no Node timeout:
**1218 passed / 111 failed / four configured skips / zero timeouts or unrun**;
1333 selected, 1329 executed, process **132.43 s / 162664 KiB peak RSS**.
Comparison against the retained contract-117-equivalent guest matrix gives
**967 common passes / 251 Node-only passes / 30 guest-only passes**.
Of the 251 gaps, **81 are in Date directories and 170 are outside them**.
The non-Date target is **874/1044 specific Node passes matched** before this
checkpoint. Guest-only passes do not cancel missing Node passes.

An initial ambient Europe/London control reports 1172 passes / 157 failures,
not the historical UTC baseline. Keep that result separate; timezone-dependent
corpus expectations must not become VM implementation changes. Receipts:
`artifacts/ecma-node-parity-control.*` and `artifacts/ecma-node-parity-utc.*`.

## Enumeration cutover, contract 118

The shared entry lookup removes DefineProperty's competing backward scan.
The selected descriptor workload still times out, so this is not claimed as
its performance fix.

The compiler's for-in lowering now:

- Captures the source identity in a private register, rather than following
  subsequent reassignments to its original binding.
- Evaluates an allowed var initializer once before the source expression.
- Takes a candidate-name snapshot; its private, immutable length is read
  once outside the loop. The compiler-owned index uses int32 arithmetic,
  bounded by the guest vector size limit.
- Emits `HAS_ENUMERATION_KEY(result, key, source)` before visiting each key.
  A deleted candidate branches to the normal increment/continue target,
  without assigning the loop target or executing the body.
- Evaluates member-expression assignment targets once per actual visit.

The new instruction has explicit width, destination/source register metadata,
verifier rules and canonical operands. Both compiled kernel backends use the
same allocation-free `hasEnumerationKeyKernel`: it checks property presence,
not property values, and cannot invoke an accessor. Primitive sources use
their ToObject-equivalent virtual properties/prototypes without allocating
wrappers. The portable interpreter uses its corresponding Runtime operations.
The optional legacy structured-source compiler declines the new opcode;
the shared compiled JS interpreter supports it normally.

GET_KEYS for number/boolean sources now includes inherited enumerable names,
as ES5.1 requires. Null/undefined still produce an empty enumeration. Numeric
keys already held as strings use shared indexed lookup after virtual-element
checks; only raw numeric operands need decimal comparison without allocation.

The existing integration fixture covers deletion, reassignment of the source
binding, member targets, initializer order and primitive prototype properties.
No new language micro-test files or external corpus edits are introduced.
Two selected Node-passing external files pass in the standalone candidate:
`ecma/Statements/12.6.3-1.js` and
`ecma_5/Array/splice-suppresses-unvisited-indexes.js`.
## Combined acceptance, `a80c661` (2026-11-22)

- Full guest ECMA (`TZ=UTC`): **1000 passed / 329 failed (39 timeouts
  included) / four skips / zero unrun**, 1333 selected / 1329 executed.
  **Three gains / zero lost passes / zero missing or extra files** against
  the retained contract-117-equivalent filename matrix. Gains are
  `ecma/Statements/12.6.3-1.js`, `ecma_2/Statements/forin-001.js`, and
  `ecma_5/Array/splice-suppresses-unvisited-indexes.js`; all three pass Node.
  Process **608.84 s / 463944 KiB**, versus preceding 609.64 s / 463792 KiB.
- Specific Node parity: **970/1218 common passes / 248 Node-only passes /
  30 guest-only passes**. Date-directory gap remains 81; non-Date gap falls
  from **170 to 167**, with **877/1044** non-Date Node passes matched.
  Proprietary or edition-specific Node failures do not become implementation
  targets; directory names alone do not classify a requirement as proprietary.
- Full Test262: **3292/3292 passed**, zero failures, timeouts or unrun;
  **330.24 s / 512456 KiB**, preceding observation 341.87 s / 512372 KiB.
- Node and i386 js_min core suites pass: 15 programs / 321 intrinsic assertions,
  plus integration fixture checks on portable/kernel/predecoded configurations.
- All seven standalone program gates and eleven demo/server application gates
  pass with the source snapshot moved aside. GC: 24 rounds / 30 structural
  audits / 141980 edges / 254 property-index audits / 84 embedding collections /
  one runtime bound function, 8 MiB heap cap, maximum bump 432824 bytes.
- Node, js_min and genuine self-build snapshots are byte-identical, SHA-256
  `ca44a61cf7340053b5019eb26d5ea2b8cc6120390b71367375f7ce91088b1fcb`.
  Snapshot 7673496 bytes; native code 687018 bytes. Self-build **80.75 s /
  483220 KiB**, preceding observation 82.97 s / 481636 KiB. The initial
  pre-hoist candidate took 88.16 s; redundant loop-length lookup was not kept.
- js_min build **97.79 s / 314272 KiB**, preceding observation 92.06 s /
  315256 KiB. This observation is slower; do not claim universal build-time
  parity or dismiss it as measured noise. A serial repeat is **101.22 s /
  314548 KiB**, producing the identical snapshot hash. The slower hosted
  build observation remains an open performance concern; the repeat does
  not establish whether all of the difference is attributable to this change.
- Paired stock Octane checks, fresh serial processes: Box2D **380 -> 411**,
  CodeLoad **90.2 -> 92.6**, correctness enabled and exit zero. These selected
  pairs are not a new all-suite score claim; no full stock Octane sweep or
  fresh Windows/debugger audit is claimed for this checkpoint.

Receipts use `artifacts/ecma-parity-*`. The broad acceptance run followed
the final loop-length hoist; earlier targeted results do not substitute for
these final gates. Raw logs are ignored build artifacts, not corpus changes.

### 2026-11-30: legacy-host bootstrap investigation

The Error-prototype refactor exposed a js_min host-local binding defect.
An isolated host script, with no guest runtime or generated native code,
reproduces it: in a function containing a loop, assigning an object returned
by a call to a local named `prototype` can change the loop counter instead.
The same script with that local named `errorPrototype` preserves the counter.
Error initialization now uses the latter name; the prototype hierarchy and
ES5.1 property attributes are unchanged. All seven prototype entries have
been observed in a fresh js_min runtime. This is a host-compatibility measure,
not a change to guest identifier semantics. The complete Node and js_min
core runners pass: 15 guest programs / 321 assertions each, plus CLI and
three-context integration checks (`artifacts/ecma-bootstrap-core-both.log`).

Descriptor-test profiling remains diagnostic, not a passing-test claim.
On `15.2.3.6-dictionary-redefinition-1-of-8.js`, retaining eligible function
locals in registers across try statements reduced executed instructions
from 180560054 to 175709078 and measured test time from 30.81 to 28.67 s.
Both exceed the normal ten-second watchdog; the diagnostic used sixty seconds.
One inner-kernel sample found call/property lookup and constant/register
initialization costs, rather than Object.defineProperty alone. A complete
counter run measured 29.22 s overall, 11.16 s in the inner native entry,
0.61 s synchronizing frames and 3.32 s in collection phases. The unaccounted
time must be measured before choosing an architectural optimization.
In particular, native allocator acquisition after embedding collections
reprocesses the free-record index; optional profile counters now distinguish
that work from native execution and index rebuilding on return.

The first measured handoff candidate takes **24.81 s**, versus **30.98 s**
for its serial control: the same 175708726 test instructions, with acquisition
reduced from **8.32 to 2.67 s** across 55 entries (including harness setup).
These are instrumented, single-file observations, not full-suite performance
or a new passing-test claim. Both runs complete the unchanged file; neither
meets its ordinary ten-second watchdog.

#### Free-index ownership handoff

`HeapSweeper.acquireFreeRegions` stages the embedding allocator's exact
free-address index in bounded collector scratch storage. It deliberately
does not rediscover free space by walking the heap: cached frames and reserved
spans are separate ownership domains. The kernel validates record boundaries,
types, flags and sizes, partitions small records in original index order,
and sorts large records in-place with heapsort. Ordering is size then address,
ascending before head insertion, matching the previous host sort exactly.
`FreeIndex.handoffLayout` owns the scratch result/input layout; the scratch
buffer is neither an allocated guest record nor a retained execution root.
The entry is compiled by the same kernel front end for JS and x86 backends.

The NativeInterpreter still owns publication and borrowed-index certificates.
Only after the compiled entry returns successfully does it remove all those
addresses from the embedding allocator and publish the native chains. Return
to embedding allocation keeps the existing unchanged-domain certificate,
tracked recovery, or complete rebuild protocol. No GC root, heap ceiling,
collection policy, or allocation tie-break changes. Runtimes without enough
collector scratch retain the ordinary handoff. Bulk staging checks the entire
scratch range before using trusted word writes. Default execution does not
enable profiling timers; optional counters distinguish entry, native, sync,
rebuild and acquisition time.

#### Final acceptance, 2026-11-30

- Final bounded bulk staging reduces the descriptor diagnostic to **23.04 s**
  versus **30.98 s** control (about 26% lower elapsed time). Acquisition is
  **1.10 s versus 8.32 s**, with the same **175708726** test instructions.
  The whole scratch range is checked once before trusted word writes; record
  validation remains in the kernel. Both runs complete the unchanged file.
- Full ECMA: **1054 pass / 275 fail (34 timeouts) / four skips / zero unrun**,
  five gained passes and zero lost against `ad19195`. All five gains also pass
  Node. Process **607.63 s / 529576 KiB**, preceding 631.06 s / 529524 KiB.
  Two new passes finish close to ten seconds (9.91 and 9.80); further timing
  headroom is needed. The per-file TSV retains the complete comparison.
- Full Test262: **3292/3292**, no failures/timeouts/skips/unrun, **407.90 s /
  578372 KiB**, preceding 406.29 s / 578316 KiB. No Test262 speedup is claimed.
- Node/js_min core runs pass before handoff, and final Node core passes.
  Final executable passes all seven program gates and eleven application
  gates with its source snapshot moved aside. Bounded GC: 24 rounds,
  30 structural audits / 142340 checked edges / 254 property-index audits /
  84 embedding collections, unchanged 8 MiB cap, maximum bump 432736 bytes.
  Demo8 enters garage and free-drive auto mode and closes cleanly; this is
  the bounded application smoke check, not a long-run stability guarantee.
- All fifteen fresh-process Octane quick correctness groups pass. Paired
  stock CodeLoad **88.8 -> 88.6**, process **32.01 -> 32.10 s**, both
  **287104 KiB**. No new full-stock all-suite score comparison is claimed.
- Node, js_min and both genuine self-build controls produce the same
  **7914896-byte** snapshot, SHA-256
  `a165c457da5211a1fe8ca887e046793e3b3f751df00988958e9a68a4b5abf729`.
  Self-build through control/candidate, both reading current sources:
  **94.05 s / 499324 KiB -> 94.46 s / 499340 KiB**. No self-build speedup
  is claimed. No paired js_min wall-time claim is made. The added shared
  kernel/source metadata increases the snapshot by 15392 bytes versus the
  instrumented pre-handoff control; it remains below 8 MiB.

Receipts use ignored `artifacts/ecma-handoff-*`; no generated images, external
corpus files, demo sources or C sources are committed. This checkpoint has
Linux acceptance, not a new WSH/Windows mishmashvm validation run.
