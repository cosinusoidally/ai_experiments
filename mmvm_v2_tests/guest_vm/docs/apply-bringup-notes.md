# Function.apply bring-up

> Historical plan/worklog or dated acceptance record. Retained for rationale
> and original measurements, not the current specification. Old contracts,
> hashes, pass counts and statements of pending work apply to their dated
> checkpoints. Current references: [call-setup-refactor.md](call-setup-refactor.md), [execution-and-gc.md](execution-and-gc.md), [validation.md](validation.md).
> Classification reviewed 2026-12-04; this docs audit does not rerun these checks.

## Final follow-up validation

- Code checkpoints: `33943d1` (apply/context/summary implementation) and
  `4823783` (portable producer alignment). No source changes after alignment;
  the following receipts describe that image.
- Node core: 15 programs / 321 assertions plus CLI/three-context gates pass.
  Seven standalone program gates and eleven graphical/HTTP gates pass, with
  source snapshot moved aside. Dedicated Function/apply global-context and
  bound indirect-eval checks pass. The final program matrix includes bounded
  GC verification; no corruption or scratch-ownership mismatch was reported.
- All fifteen Octane quick correctness groups pass in fresh serial processes,
  including Mandreel/latency and RegExp. Stock CodeLoad **89.2 / 31.79 s /
  287616 KiB**, versus the preceding 88.6 / 32.10 s / 287104 KiB observation.
  Selected JSON: **12 files / 908 assertions / zero failures**. No fresh
  all-suite stock-score comparison or WSH/Windows validation is claimed.
- Node, js_min and genuine self-build snapshots are byte-identical; a fresh
  timed Node repeat also matches. Snapshot **7947408 bytes**, SHA-256
  `ce479fed6762374542956bd3dfab0882858c9c509d8b061196f5742a7fa262f7`.
  Node build **5.81 s / 319588 KiB**; js_min **96.55 s / 383412 KiB**;
  self-build **87.73 s / 500900 KiB**. Previous self-build 94.46 s / 499340
  KiB: faster observed time and about 0.3% higher peak RSS. No fresh paired
  pre-feature js_min build-memory baseline was available; do not claim one.
- A final instrumented run of the unchanged redefinition-1-of-4 file completes
  in **8491.130 ms**, 67878102 test instructions, 4756.580 ms in its inner
  native entry. Including harness setup, **27 of 31** allocator acquisitions
  reuse certified scratch; acquisition totals **35.931 ms**. Profiling adds
  overhead and is not the default-watchdog acceptance receipt.
- Full Test262 and exact ECMA comparison below were run on the pre-alignment
  native image (3292/3292 and 1065/264). The final alignment changes the
  portable producer and shared staging fallback, not its **729753 byte**
  native instruction/collector code, which compares byte-for-byte equal.
  Final Node core, native GC/program/app gates and reproducibility cover the
  follow-up; no full native suite rerun on the final artifact is claimed.

Final receipts use ignored artifacts/apply-portable-*. No generated output,
external corpus/demo code, C code or dependency downloads are included.

## Bootstrap producer alignment

The first cross-host build check failed despite equal snapshot sizes. Native
collection published the certified summary, while portable sweeping still
allowed the observational largest-block query to heapify/reorder its index.
Portable collection now publishes the same scratch/summary protocol from its
already-coalesced address index. Acquisition shares that staging implementation
on a certificate miss. Heapified indexes can be staged, but are not certified
for reuse without a mutation-generation guarantee.

Fresh Node and js_min snapshots now match, SHA-256
`ce479fed6762374542956bd3dfab0882858c9c509d8b061196f5742a7fa262f7`.
Final Node core passes again. The two images' **729753 native-code bytes are
identical** before and after this alignment; the native instruction and
collector kernels are unchanged. Shared JS-adapter staging on certificate
misses was also consolidated and requires the final GC/application gates.
js_min source build: 96.55 s / 383412 KiB. The adjacent pre-alignment trial
was 97.86 s / 382200 KiB; this is not a paired pre-feature build-memory claim.
Self-build and application follow-up are still pending here. The complete
suite receipts precede this alignment; the Node collector adapter and shared
scratch staging changed afterward, not the native machine-code kernels.

## Working checkpoint, contract 132

The final full ECMA run reports **1065 pass / 264 fail (26 timeouts) / four
configured skips / zero unrun**, with eleven Node-passing gains and zero lost
passes against the accepted 1054-pass baseline. Process **565.31 s / 529560
KiB**, preceding 607.63 s / 529576 KiB. Test262 remains **3292/3292**, **355.05 s /
578424 KiB**, preceding 407.90 s / 578372 KiB. These are unpaired observations;
they show no measured overall CPU/RSS regression, not causal proof for every
timing difference. Core and bounded GC checks pass. Build identity, application
and Octane follow-up remain pending at this working checkpoint.

The transient functional regressions described below are restored. A native
Function compiler continuation consumes normalized forwarded operands, and
portable/threaded/native call adapters explicitly propagate their context.
The private apply adapter retains lexical captures but inherits its caller's
execution context. No host language evaluator supplies the new semantics.

Memory improvement is structural: validated array lists feeding bytecode
callees no longer allocate both argument-sized scratch vectors. Under the
current 16-byte value-cell layout this removes 96 + 32*N bytes per applicable
handoff, excluding the callee's required frame/arguments object. Normal direct
dense apply calls already had a fast path and are not claimed as new savings.
The continuation reuses one input descriptor; peak process RSS is essentially
unchanged in the measured full suites. Collector scratch is reused only with
the guarded ownership certificate, not by retaining a second free-address list.

Receipts: ignored artifacts/apply-accept-*. The historical failed candidate
below was rejected; its totals never replaced the accepted matrix.

## Context and collector follow-up (acceptance pending)

The first complete candidate run passed Test262 3292/3292 (373.92 s /
578464 KiB) but was **rejected** on ECMA: 1053 pass / 276 fail (35 timeouts),
four skips. It gained the two apply files but lost String/15.5.4.11.js and
Function-arguments-gc.js to a missing constructor JSContext, and narrowly
timed out redefinition-1-of-4.js. Receipt: artifacts/apply-ecma.log. This does
not replace the accepted 1054-pass baseline.

Call/bind adapters now explicitly propagate the calling context through native
callbacks. The apply continuation preserves its caller's context while keeping
its private lexical captures. Native Function compilation also consumes the
normalized forwarded argument vector, not the original call's operands.
Both functional regressions pass the focused follow-up.

The remaining timing issue exposed an unnecessary allocator round trip.
Collection queried the largest free block by constructing the embedding
allocator's max-heap, although native acquisition immediately discards that
structure. The index producer now publishes its largest-block summary, and
collection policy uses that certified observation without reordering the index.
A guarded scratch certificate lets acquisition consume the producer's address
words directly instead of writing the same list back to scratch.

Certificates check index identity/count, allocation count, bump and ordering
state, and are consumed before sorting. Marking, sweeping, index producers
and snapshot collection invalidate scratch ownership. Debug heap verification
compares certified scratch entries and the largest-block summary with the live
index before reuse. The complete focused follow-up passes all five selected
files; redefinition-1-of-4.js takes 7600.174 ms (artifacts/apply-summary-focused.log).
Final Node core passes 15 programs / 321 assertions plus CLI/context gates.
The bounded native GC audit passes 24 rounds / 30 audits / 142340 edges /
254 property-index audits / 84 embedding collections, unchanged 8 MiB cap
and maximum bump 432736 bytes. Broad acceptance of this follow-up is running;
do not treat the earlier complete run as validation of the fixes.

## Resumed investigation, 2026-11-30 (contract 132 candidate)

The storage diagnosis below is resolved. Array logical length is an explicit
record field, independent of its dense vector length. DefineProperty stores
indexed descriptors without necessarily extending that vector. The native
guard and copier now account for logical length and descriptor-backed data,
and reject callback-capable reads to the guest continuation. Both originally
failing focused corpus files pass on a fresh executable (225.021 / 86.149 ms
in the focused receipt). These are targeted results; broad acceptance is
still in progress, not a completed pass-rate claim.

The two argument-copy loops now share a source accessor. Validated array
lists can feed bytecode callees directly without allocating both temporary
argument-sized vectors. See execution-and-gc.md for the implementation
protocol and ownership constraints. No temporary probes remain in source.

## Historical pause notes, 2026-11-30

The accepted baseline is `524a98e`: 1054 ECMA passes / 275 failures,
including 34 timeouts; four configured skips. Test262 passes 3292/3292.
The optional slow allocation reproduction was separately checked in as
`d4987e4`; it is not part of the standard runners.

## Uncommitted implementation

- `function_runtime.js` supplies a guest-JS continuation for observable
  argument-list creation: callable validation, Get(length), ToUint32, and
  ordered indexed Gets. It captures private primitives and reuses one
  null-prototype descriptor to avoid per-item descriptor allocations or
  inherited array setters. The continuation is installed by `vm.js`.
- Native forwarding has a shared dense-list guard, intended to reject
  overridden lengths, accessors and holes. Mapped arguments require reading
  the mapped value cells instead of blindly copying their backing vector.
- Portable and threaded apply shortcuts defer to an installed guest
  continuation rather than unconditionally requiring an array.
- This is **not an accepted working checkpoint**. Do not commit these source
  changes as finished or claim more ECMA passes. Contract version has not yet
  been bumped. Simplify duplicated preflight validation once behavior works.

## Current diagnosis

Node core passes 15 guest programs / 321 assertions with the initial WIP.
The focused standalone ECMA files `ecma_5/Function/15.3.4.3-01.js` and
`ecma_5/Function/redefine-arguments-length.js` still fail: their called
functions receive zero arguments instead of the constructed list length.

Short command-line probes establish:

- `Object.defineProperty(a, 0, descriptor)` exposes the expected indexed
  value and visible length on an initially empty array.
- The continuation similarly constructs a list with visible length 1 and
  first value 7, confirmed by a temporary exception (now removed).
- Portable Node-hosted guest execution forwards that list correctly.
- Kernel execution on Node reproduces the standalone x86 failure. It is
  therefore not isolated to the x86 backend.
- Replacing the final list argument temporarily with `[values[0]]` makes
  native forwarding receive one argument and value 7. That probe is removed;
  the intended `call(apply, this, thisArgument, values)` is restored.
- An explicit assignment to the constructed array's visible length did not
  resolve it. Changing bound forwarding to `.call` did not resolve it either;
  both diagnostic edits were removed.

Next inspect the relationship between the visible array length/descriptors
created by DefineProperty and the backing vector used by native apply. The
evidence points toward a representation/fast-path validity problem, not just
generic argument-count forwarding. Do not bypass inherited setters or insert
a special case for these corpus files to hide it. Native fast paths must
either read the authoritative representation or correctly decline to guest
semantics. No diagnosis of the exact storage defect is claimed yet.

## Resume and validation

All temporary tracing, forced exceptions and hardcoded list probes have been
removed. No long test or build remains running at pause. The WIP source files
are left in the worktree. Existing ignored artifacts may disappear on reboot;
rebuild rather than relying on them. Snapshot executable packaging refuses
to overwrite an existing executable: use fresh artifact names, and check
the build exit status before running it. This previously led to a stale
diagnostic executable being invoked, not a snapshot-cache problem.

After fixing the representation issue, rerun the two unchanged focused corpus
files, then compare the complete ECMA filename pass set, Test262, core/GC,
applications, Octane and cross-host/self-build identity. Measure CPU and RSS
against the accepted baseline, serially. There has been no fresh broad
acceptance of these uncommitted changes. No external corpus, demo or C source
has been edited.
