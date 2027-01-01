# Execution and garbage collection

Execution is cooperative: an embedder gives the VM an instruction budget and
receives a completion, exception, pending host call or budget yield. Native
standalone execution uses the same guest frame/heap model without an outer JS
semantic interpreter.

An execution frame owns its live values through traced heap edges. Calls and
continuations must publish those edges before collection can occur. Collection
is automatic, single-threaded, nonmoving mark/sweep; allocation can reuse free
spans or grow within the maximum reservation.

The sections below follow execution first, then allocation/collection. Read
[the API](api.md#execution-protocol) for exact result shapes and
[data structures](data-structures.md) for record layouts.

## Cooperative scheduling and exceptions

`resume(budget)` runs until completion, throw, explicit host call or budget
exhaustion. A budget is instruction accounting, not milliseconds, a total
execution cap or preemption of a blocking FFI call. Exhaustion returns control
without throwing. Finite slices let an embedder multiplex contexts; no OS
thread is required. See [the API](api.md) for the precise result shapes.

Synchronous helpers automatically service host calls and grant further slices.
Their current budget policy is Infinity for native/threaded execution and
1,000,000 for portable interpretation. An old comment claiming all synchronous
native calls use finite artificial slices is not the actual policy.
Native allocation/semantic boundaries and internal collection still apply.

Handler records and compiler-generated control flow implement catch/finally,
scope restoration and abrupt completions. A host callback failure is injected
at the suspended call when execution resumes, so guest catch/finally can run.
An abort discards frames; it is not a guest exception or finally-unwind API.

## Dispatch and authority

Portable `Execution` dispatches register bytecode using JS frame/register
arrays and Runtime operations. A native-enabled execution first enters the
kernel with heap base, frame, platform/string support, budget and engine state.
The JS kernel backend receives a memory adapter; i386 receives native
addresses. Both execute the same lowered low-level program.

The kernel can create callee frames, return into callers, run supported native
intrinsics and guest-built-in bytecode, and collect without returning to the
outer JavaScript host. The kernel is an interpreter for guest bytecode, not a
JIT of each arbitrary guest function. Application NativeCompiler use in
Demo8 is a separate facility, not a special VM rasterizer operation.

Native exit reasons include budget, return, unsupported semantics and
allocation. In embedding mode the private `NativeInterpreter.runFrame`
publishes allocator/result state. Budget exits retain the heap-frame
continuation without adopting programs/environments or republishing mirrored
contexts. Semantic exits materialize the required frame view, selectively
reload operands and can execute the declined operation through portable
semantics. They then resume
native execution. This is what the code's “semantic exit” means: not an
unimplemented CALL opcode in general, but a particular operation/value case
not completed by that kernel path.

The low-level `run(frame, program, budget, context)` remains a compatibility
wrapper returning a new result snapshot. The scheduler avoids that object
until it needs a semantic result. Inspection/abort/snapshot boundaries request
frame materialization explicitly. See [native budget continuations](native-budget-continuations.md)
for lease, mirror-reuse and rooting invariants and current measurements.

### Callable routing and boolean successors

CALL classifies the callable once for validation and diagnostics. Ordinary
native intrinsics proceed directly to intrinsic dispatch. Bytecode call setup
is attempted for bytecode functions and native Function.call/Function.apply
forwarding, which can resolve to a bytecode target. This does not bypass
receiver normalization, argument ownership, construction or exception handling.

Portable call preparation is not itself a reason to require a portable return.
After initializing an ordinary CALL/direct-eval frame, the adapter explicitly
hands its return continuation to the native engine. The engine copies the
result, restores contexts and retires that frame normally. Root entries and
portable constructors keep their distinct embedding/receiver continuations.
The native heap chain remains authoritative if portable mirrors still mention
retired callees. See [native return continuations](native-return-continuations.md)
for the boundary and validation record.

After completing a comparison, the kernel may consume an immediately
following NOT that reads its result, and a following JUMP_IF_FALSE that reads
the latest boolean result. A standalone NOT can also consume its branch.
`booleanBranchMatchesKernel` checks the complete branch's bounds and encoded
source operand; the comparison/NOT lookahead makes the equivalent checks.
Each producer's result remains in its register. Every consumed instruction
charges budget and opcode-profile counts separately; a one-instruction slice
never consumes a second instruction, and a two-instruction slice cannot
consume an entire comparison/NOT/branch sequence.
The combination is disabled in aggressive-GC mode so each original safepoint
is observed. The portable interpreter remains an independent-instruction
reference, and the existing native integration fixture exercises the same
control-flow program under multiple slice sizes and both operand encodings.
The decoded bytecode address and word count are execution-local caches;
both refresh on frame changes and program-code invalidation. Comparison and
typed-read lookahead therefore do not repeatedly chase program metadata.

### Enumeration candidates and live membership (contract 118)

For-in captures its source once and takes an internal candidate-key snapshot.
The snapshot's length is immutable and is loaded outside the loop. Before
assigning a candidate to the loop target, `HAS_ENUMERATION_KEY` checks that
the property still exists. Deleted candidates skip both target evaluation
and the body. The instruction has a boolean destination and two canonical
register sources (key, captured source); it allocates nothing or calls guest
code in the shared compiled engine. It differs from public `in` by accepting
primitive sources through their ToObject-equivalent indices/prototypes.
It never invokes a getter merely to test presence.

The captured source and candidate keys are normal traced frame values, not
host iterator objects or unrooted native pointers. Member-expression targets
are evaluated per actual visit. Allowed var initializers run once before
source evaluation. Number/boolean source enumeration includes inherited
enumerable prototype names. See
[the parity cleanup design](ecma-node-parity-cleanup.md) for scope and gates.

### Property references and continuations (contract 116)

`CHECK_PROPERTY_BASE` reads one receiver register and throws the guest
TypeError for null/undefined. `PREPARE_PROPERTY_KEY` reads receiver and key,
checks the receiver, and writes a separate compiler-owned key register.
Assignment forms execute this preparation before the RHS; compound writes
and updates reuse that register for their read and write. Primitive keys can
retain their internal numeric/string representation because their canonical
name conversion has no observable callbacks. The compiler omits redundant
preparation for primitive syntax and a separate early receiver check when
the RHS is an effect-free literal/lexical read (or a preceding Get checks it).
Constant property-name operands are verified strings.

An object key enters a private runtime-owned guest callable. Its converter
uses captured pristine invocation/error primitives and a distinct primitive
String callable: public String's later guest fallback must not mutate that
captured callable or cause `KEY -> String -> KEY` recursion. The public String
fallback separately preserves the zero-argument String() result. Native and
portable operations use this same guest converter.

`enterPropertyOperationKernel` copies up to three operand values into temporary
guest vectors and enters an ordinary bytecode frame. Reservation cannot collect
inline. Failure before entry retries the untouched opcode; success copies the
arguments into the callee and advances the caller PC before any safepoint.
The callee's frames retain callback progress across collections, exceptions
and budgets; no marker or host array makes the original key convert twice.
The private callable vector is a traced JSRuntime root and a native support
edge, not a user-replaceable global.

Constant/computed named Get use `executeNamedPropertyGetKernel`; named Put
uses `executeNamedPropertySetKernel`. Prototype/entry traversal uses the shared
record kernels. Small own-data probes remain eligible for ordinary structural
inlining; writes require a writable data descriptor. Accessors, creation,
virtual/exotic properties and rejections use the full operation. A completed
operation publishes its result cell; frame entry uses the internal native
resume transition. Exception, diagnostic and allocation outcomes retain the
engine protocol. Getters preserve the original receiver and normalize the
result cell to a canonical frame register in both operand views. Canonical
numeric-string indices reuse indexed-storage paths, including array length,
holes and UTF-16 character access.

The optional legacy structured-source compiler declines programs containing
these new reference opcodes instead of silently using modern host assignment
timing. This restriction does not apply to the shared kernel JS backend.

`frame.nativeHeapCurrent` records which representation is authoritative.
After a native run, an incompletely reloaded host register array must not be
spilled over live native registers. After portable fallback, changed values
and frame structure must be republished before native re-entry. Native
exceptions/continuations need the same discipline. Refreshing a frame must
recover its actual home context, not substitute the caller's context.

## Calls and built-ins

Native calls validate the callable and call form, follow Call/Apply forwarding,
then read one program-independent call-policy word indexed by intrinsic ID.
The INTEGER_VECTOR is traced through the runtime-support vector; its words
contain minimum arity and a handler-family classification, not references.
NativeIntrinsics owns the encoding and table construction. String-handler
operations go directly to their handler after arity validation, rather than
walking unrelated object/math cases and calling the array handler. This is
contract 154; older minimum-arity value-vector images are not compatible.

Character reads have a small dedicated helper with a direct tagged-int path.
Double indices use nonwrapping integer truncation and explicit NaN handling.
Unsupported observable receiver/index conversions still enter the existing
guest continuation. No outer JS function implements standalone conversion.

Embedding root discovery has three shared ownership walks in runtime.js:
visitRuntimeRecordRoots for runtime-owned heap records, visitEmbeddingRoots
for retain tokens and active embedding stacks, and visitExecutionRoots for
frames/constructor receivers/pending callables, receivers and arguments.
Collector-specific visitors decide how to mark those roots, not which frame
values count as live. Host/heap register authority is still guarded by
nativeHeapCurrent. A native budget continuation roots its actual heap frame
and callers/environments/registers through that graph, plus embedding-only
constructor receivers. Retired frame/environment mirrors are not roots just
because a budget yielded. The native-running lease reads the engine's current
frame; the input frame is published before entry-side allocation. Weak code/atom
caches are not promoted to permanent roots.

Ordinary descriptor decisions and assignment actions are defined in
property_semantics_kernel.js and used by Runtime and the compiled kernel.
Conversion, guest calls, error creation and exotic handling remain explicit
adapter responsibilities. Native ordinary write rejection handles sloppy
ignores and caught strict TypeErrors through its internal continuation.
Allocation retry and the existing uncaught-error protocol are separate cases.

Embedding collections enumerate scheduler/context executions and synchronous
nested guest callbacks through the same visitRuntimeExecutions helper in
runtime.js. Native root seeding and portable marking must not maintain
different execution-owner lists. Nested callbacks can have live registers
that are not reachable from the context's published execution.

- Bytecode functions carry program, lexical closure and home context. Calls
  normalize `this` according to strictness and initialize binding/argument
  registers. Constructors additionally apply construction/prototype rules.
- Native function records identify intrinsics. A supported intrinsic executes
  directly in the kernel, including raw memory and FFI operations.
- Guest built-ins are callable records whose closure references a guest JS
  implementation. This permits general algorithms and observable coercion
  callbacks to use ordinary guest frames instead of outer JS semantics.
- Explicit embedding functions have `callMode === "host"`. Portable
  execution yields a `hostCall` result and waits for the embedder to complete
  or fail it. Ordinary intrinsic callbacks can instead run synchronously in
  portable fallback; they are not all represented by `hostCall` results.

The Math library illustrates the mixed design: public numeric intrinsics
keep their fast numeric entries, with guest fallbacks for observable
conversion/special cases. Private primitive callables avoid recursive
fallback loops. Array generic algorithms similarly complement native dense
paths. Prototype descriptors remain authoritative even when an old method
table contains an implementation handle.

### Apply lists and call argument sources (contract 132)

`function_runtime.js` implements the observable part of ES5.1 Function.apply
as guest bytecode: callable validation, one Get(length), ToUint32, then ordered
indexed Gets. It captures pristine call/define/create primitives, reuses one
null-prototype descriptor, and creates own list elements without invoking
inherited array setters. A separate private apply intrinsic has no continuation,
so forwarding the completed list cannot recursively enter the public algorithm.
Portable and threaded shortcuts must not bypass an installed continuation.
Transparent adapters use the caller's execution context but retain their
private lexical captures. Call/bind/native adapters propagate that context
explicitly, rather than guessing a default realm for Function construction.
`Runtime.setGuestBuiltinImplementation(callable, implementation, true)` opts
an internal, fully closed-over implementation into this policy by clearing
its home-context field; omitted/false preserves the implementation's home
context. This does not change ordinary user functions or other built-ins.

The native guard uses the array's **logical length**, not the dense vector's
physical length. DefineProperty can legitimately leave data in indexed
descriptors with an empty dense vector. `simpleApplyListLengthKernel` accepts
only non-observing reads: present dense/data-descriptor elements, consistent
length metadata and supported typed views. Holes, accessors and observable
length conversions select the guest continuation. Mapped argument values
are read through their parameter cells. No vector cell is read past its
physical extent merely because an array has a larger logical length.

`callArgumentSourceCellKernel` supplies both parameter initialization and
`arguments` object initialization. Sources are caller-register descriptors,
an explicit single value, or a validated array list. For explicit forwarded
sources, the record tag distinguishes a register-descriptor vector from an
array value list; this is an internal tagged protocol, not a new public API.
Validated array lists copy directly into bytecode callees without creating
argument-sized temporary value and descriptor vectors. Native/typed-view
forwarding retains its scratch vectors where still needed. The list remains
rooted in the active caller; call reservation does not collect or invoke a
getter halfway through copying. Normal allocation failure/retry rules apply.

## Activation registers and exception scopes

The compiled interpreter prepares a program-owned register-initialization
image lazily and copies it into each activation before installing per-call
values. Both collectors trace this ordinary value vector; program mutation
invalidates it. It is not a shared mutable frame or a retained receiver. The
ownership, validation boundary and shared compiler operation are described in
[call-setup-refactor.md](call-setup-refactor.md).

The presence of try/catch/finally does not by itself make activation locals
observable. The compiler can retain eligible nonescaping locals in frame
registers across these statements. A catch parameter still gets its separate
lexical environment through `enterCatchScope`; it does not reuse or replace
the containing function's binding. Closures that may capture activation
locals, direct eval, dynamic with scopes and observable argument mappings
retain their existing conservative environment representation. Register
values remain part of the ordinary frame root graph during exceptions and
collections; this optimization does not add a second exception protocol or
remove any escaping closure's binding cell.

## Execution-context this and eval

Dynamic calls resolved through with object environments preserve their implicit
receiver in an ordinary traced register before reading the callable or
evaluating arguments. GET_NAME_RECEIVER and CALL_EVAL keep receiver selection
separate from syntactic direct-eval eligibility. Named property operations
reuse existing property continuations with catalog-derived instruction widths.
See [with-references.md](with-references.md). Semantic guest support is not a
new host-VM service.

From contract 147, nonempty direct eval enters the installed guest compiler
through `compileEvalKernel`. A temporary traced value vector supplies
source, diagnostic filename and inherited strictness; a descriptor vector uses
the existing bound-call argument protocol. The compiler runs as ordinary
budgeted guest bytecode in a frame marked `FRAME_FLAG_DIRECT_EVAL_COMPILE`.
If no guest compiler is installed, embedded runtimes retain their existing
portable compilation path; this change does not silently install a compiler
or introduce a host callback.

On compiler return, `enterCompiledEvalKernel` attaches the caller's lexical
environment and actual context to the fresh callable. Unlike indirect eval,
direct eval must retain a private library caller's realm too. Sloppy eval
instantiates declarations in the nearest variable environment and shares the
caller's lexical chain. Catch/with/name-only scopes and adopted top-level
script stubs are not variable environments; strict eval owns its declaration
environment, even if it has no bindings. Global declarations reuse the normal
descriptor-aware instantiation helpers. Local additions use lazy prototype-free
storage and never replace existing activation slots.

The compiler frame roots the returned callable until eval entry succeeds.
Each declaration insertion is published before the next allocation, so an
allocation retry can repeat declaration instantiation safely. Entry calls the
normal bytecode-frame helper directly, without replaying CALL or overwriting
its function register. The compiler frame is then retired and the active-frame
chain resumes at the new eval frame, whose result targets the original caller.
Exceptions unwind through compiler frames to the caller's handlers. Failed
RETURN preparation exits are propagated to the execution driver rather than
being ignored by dispatch. This preserves collection and instruction-budget
boundaries throughout parsing, compilation, declaration setup and execution.

Contract 148 uses that same compiler/entry continuation for indirect eval too,
with its existing global-code compiler and an empty closure. The old indirect
path that rewrote a function register and replayed the original call is gone.
Both modes build explicit compiler argument descriptors, including forwarded
calls whose temporary register bank is not the original caller's bank. The
internal intrinsic-forwarding protocol supplies a nonzero explicit target cell;
that boundary clears syntactic direct-eval eligibility. Thus a bound eval found
through with remains indirect, while an actual intrinsic eval at that same
source site is direct. The original opcode is retained for diagnostics. No
benchmark pattern, source cache or new host API decides this distinction.

The ordinary RETURN path uses an explicit resumed-versus-exit result protocol.
Eval-only array-prototype support is a traced runtime-support binding instead
of an extra argument on every ordinary return. These changes keep the cold
compiler continuation from expanding the hot return interface.

Eval declarations and a detached arguments bitmap can coexist in one function
activation. They must not share the scope-data word: deleting or redefining an
arguments element must not erase local declarations, nor can eval turn a bitmap
into an object. Contract 147 gives the bitmap its own `environmentArgumentMap`
edge. Both collectors trace it; all native constructors initialize it and the
alignment padding, including catch, with, self-name and ordinary activations.
The existing DETACHED_ARGUMENTS flag now describes the bitmap only; it no
longer suppresses lookup of an eval binding object. The bounded GC workload
retains both mutation-order variants across its ordinary structural audits.

Ordinary function bodies resolve `this` to their dedicated activation slot.
Global/eval bytecode also uses `GET_THIS`. From contract 131 that instruction
finds the nearest enclosing function activation's `this` slot, skipping catch
and with records; only a chain without a function this binding selects the
context global object. `environmentThisCellKernel` reads named environment and
program accessors without allocating or consulting portable metadata caches.
The portable interpreter and threaded JS backend use Runtime.evalThisBinding,
which reads the same heap-resident program layout.

This preserves a strict caller's undefined receiver and the identity of a
sloppy caller's already-boxed primitive through direct eval. Eval must not
substitute the global object or box the primitive a second time. Ordinary
named `this` resolution still cannot be intercepted by a with object's
properties. Implicit receivers for identifier calls through a with object
environment are implemented separately by GET_NAME_RECEIVER and CALL_EVAL,
as described above and in [with-references.md](with-references.md). The earlier
GET_THIS change alone was not that implementation.

## Context construction

Context construction preflights its global object, context record and packed
global-property backing as one aggregate requirement. Normal creation is a
cached-count/tail-capacity check. Under pressure, allocator ownership is first
released and collection may run before any partial context is allocated.
Records.contextAllocationBytes owns the layout calculation; Runtime owns the
safe boundary. This avoids an unrecoverable mid-clone allocation failure on a
small fixed heap without growing test limits or collecting in constructors.

Primary sources: [`interpreter.js`](../interpreter.js),
[`runtime.js`](../runtime.js), [`aot/native_interpreter.js`](../aot/native_interpreter.js),
[`aot/heap_sweeper.js`](../aot/heap_sweeper.js),
[`native_free_index_kernel.js`](../native_free_index_kernel.js).

## GC: explicit reachability, automatic scheduling

The heap is nonmoving mark/sweep. Native addresses and live record offsets
remain stable; dead addresses may later be reused. The host JavaScript GC
does not decide guest lifetime. `collect()` is an optional explicit API,
not a requirement for normal operation.

Embedding collection uses allocation debt/record counts and safe points,
with `gcPending` and collection-depth guards. Native execution has its own
allocation-pressure and optional stress boundaries; it can run native marking,
sweeping, free-index rebuild and growth before continuing. The embedding
collector synchronizes generations and allocator state with the native one.
Do not count only one side's collection counter when diagnosing a mixed run.

Roots include runtime built-ins and support records, registered contexts and
their active frames, live callee chains, explicit persistent root slots,
embedding callbacks, retained programs, and saved context graphs. Temporary
nested executions invoked by module loaders/callbacks are additional live
stacks, even if they do not replace `JSContext.execution`.

`HeapRecords.visitReferences` and native marking logic define the graph:
prototype/storage edges, only tagged reference payloads, closure/home-context
edges, program metadata/source/binding-name edges, array elements/mappings,
buffer view/backing edges, frame registers/handlers and so on. Add a field
without a corresponding tracing edge and the failure may appear much later
as an invalid/freed record in unrelated code.

Publication order is part of correctness. A frame must be rooted **before**
spilling values whose conversion can allocate. Program adoption roots both
the source descriptor and incomplete destination callable before recursive
allocation. An accessor callback can allocate or mutate property storage;
do not carry an unguarded descriptor-cell address across it. A JS local in
the embedder is not automatically a guest root.

## Shared record visitor

`HeapRecords.visitReferences(address, visit)` keeps layout knowledge in the
record accessor layer for ordinary tracing, snapshot preparation and auditing.
Its reference, tagged-cell and object-edge helpers are stateless module-level
functions with explicit arguments. A record visit no longer constructs three
helper closures and their captured activation. Zero references are still
filtered and visitation order is unchanged. The supplied callback remains
call-local; there is no mutable global visitor or reentrancy restriction.
The compiled collector continues to use the same named field accessors.

## Allocator ownership and growth

The portable heap has reusable blocks; native allocation additionally uses a
current region, tail region and a segregated intrusive free index. Small
aligned size classes are indexed directly; larger sizes use subdivided
power-of-two classes with bitmap summaries. Ordinary and reserved-address
regions have separate bin directories and summaries (contract 128), but share
the same authoritative ownership chain. Domain classification uses the stable
maximum reservation, not its growing logical limit. A region crossing the
boundary belongs to the ordinary domain; arena activation caps its ordinary
prefix and publishes the reserved suffix separately. This avoids scanning
protected records while searching for an ordinary fit. Free links are scratch in dead
records, not live object references. The portable largest-block structure is
not the native bin index.

Large-span placement reserves the final eighth of the selected heap maximum
preferentially for requests of at least `PREFERRED_NATIVE_REGION_BYTES`
(64 KiB). The shared
`nativeAllocationRegionLimitKernel` applies the preference to fresh tail
allocation and to reclaimed free-index spans, including spans crossing the
reservation boundary. Already arena-sized reclaimed fragments in the reserve
remain reusable by small requests: the allocator searches their bounded size
classes directly instead of collecting merely to borrow an existing small
hole. An ordinary fit is preferred over carving a small arena out of a larger
reserved span. Collection does not silently discard
this policy. The structural free-index audit checks both domains, their size
classes and bitmap summaries, as well as total coverage of the ownership chain.
If preferred placement has no fit, `reserveNativeAllocationKernel` tries an
unrestricted region/tail fit before reporting allocation failure. Its explicit
`allowReserve` parameter applies to this reservation only, not later allocations.
A placement miss is not grounds for collecting when usable storage already
exists. This also avoids discarding cached frames during pointless collections.
There is no sticky release flag, per-instruction permission or extra scheduling
slice. Only failure of both preferred and unrestricted allocation requests
enters normal collection/growth. After a full collection and a zero-progress
retry at the maximum, the dispatcher terminates the failure rather than trying
to release a placement restriction that the allocator has already exhausted.
The old release state word is removed. This does not lower usable capacity
or raise the heap cap. Portable allocation
with a zero native-maximum sentinel retains the unrestricted policy.

Only one allocator may own a free span at a time. Native entry transfers
ownership. Ordinary embedding constructors reserve through the native engine
while it owns the spans; context creation explicitly returns ownership first.
Collection retires unused region tails, coalesces reusable
records, drops derived indexes and rebuilds ownership from the post-sweep
heap. An old portable free list must never allocate a span that native GC has
already reused. This is a correctness constraint, not just a performance knob.

The coordination API has three operations:

- `acquireAllocatorOwnership()` removes every reusable address from the
  portable index and installs the engine's region lists. The borrowed portable
  index is dormant and reusable only with an unchanged-domain certificate.
  `HeapSweeper.acquireFreeRegions(minimumBytes)` stages that exact index in
  bounded collector scratch storage and runs `acquireFreeRegionsKernel` from
  `aot/free_index_kernel.js`. The shared JS/x86 kernel validates free headers,
  partitions small records and heapsorts large records by size/address before
  constructing the intrusive chains. This replaces temporary host region
  objects and host sort callbacks, not the allocator or its tie-breaking
  policy. The scratch layout belongs to `FreeIndex.handoffLayout`; no managed
  allocation or collection occurs during staging/sorting. Insufficient scratch
  retains the ordinary handoff. Publication and the borrowed-index certificate
  remain responsibilities of NativeInterpreter, not HeapSweeper.
  The free-index producer also publishes the largest ordinary reusable block.
  Collection policy observes this summary without building the embedding's
  allocation max-heap. A scratch certificate checks index identity/count,
  allocation count, bump and ordering state; on a match, acquisition consumes
  the producer's address words directly. Otherwise it stages the current
  index normally. Every known scratch writer invalidates before use, including
  marking, sweeping, index recovery and snapshot collection. Sorting consumes
  the certificate before mutating scratch. Debug verification compares each
  staged address and the largest-block summary against the live index.
  Index adoption defers the array copy: Heap retains an internal descriptor
  of the published address span. Native handoff consumes that representation
  directly. A portable allocator first calls materializeFreeBlocks, which uses
  LinearMemory.readWords32LE to produce an independent ordinary array. Tracked
  recovery uses the symmetric writeWords32LE operation; both validate the
  complete span once. Physical peek/poke operations stay at the memory boundary.
  When a portable sweep must publish a fresh summary, it first stages the
  addresses with the same bulk API, then summarizeFreeIndexKernel validates
  ordinary free headers and computes count/bump/bytes/largest in one shared
  JS/i386 operation. Publication and acquisition use the same named
  ordinaryFreeRegionBytesKernel validator. This operation neither changes
  record ownership nor sorts the index; it publishes no certificate on error.
  freeBlockCount reports the portable index's logical count, independent of
  whether it has an array mirror; freeBlockIndexIdentity is an opaque identity
  for certificates. Direct use of freeBlocks is internal and requires prior
  materialization. Every scratch writer must preserve a deferred index before
  overwriting it, or explicitly discard it when replacing it from authoritative
  headers/consuming it into native region chains. Sorting consumes the original
  scratch representation, so no dormant array is claimed in that case: release
  recovers tracked chains or rebuilds instead of restoring an empty mirror.
  Debug verification checks deferred entries without materializing them, so
  aggressive GC checks exercise that representation too. A portable mirror is
  still checked entry-for-entry when present.
- `releaseAllocatorOwnership(deferIndexRebuild)` publishes remaining native
  spans and resets the engine allocator. It restores a certified index,
  recovers the tracked free spans or reconstructs the index from headers.
  Collection preparation defers that reconstruction until after sweep.
- `prepareForCollection()` owns the ordered handoff, cached-frame retirement
  and property-slot-hint reset. Hints contain no heap pointers and are validated
  against current storage on every use. No guest allocation may occur between
  that preparation and marking/sweeping. The runtime rebuilds the portable
  free index from the post-sweep graph once, not from pre-collection regions.

Contract 153 distinguishes native collection from ownership release.
reconcileAllocatorAfterNativeCollection immediately drops portable mirrors,
the dormant borrowed-array certificate and any scratch certificate. The native
engine retains its current region chains while it remains Heap's record
allocation provider. Portable constructors already reserve through that
provider; a failed reservation releases/rebuilds before portable allocation.
Removing the provider also forces a real release. The separately tracked
allocatorObservedCollections prevents repeating reconciliation every slice;
borrowedFreeCollections remains the original certificate generation, so a
later release cannot trust an index from before collection. Outer collection
still uses prepareForCollection and its existing safe-point/root protocol.

There is no wrapper-owned refill arena or per-execution allocation cursor.
An allocation exit enters the existing bounded collection/retry policy; it
does not claim a separate span which the engine-owned allocator cannot see.

### Portable construction through the native allocator

`Heap.allocateRecordWords` remains the validation boundary for record type,
payload size and optional external-backing metadata. When the allocation
provider owns the free spans and the initial words are ordinary numbers, it
can perform reservation, complete zeroing and four-word initialization as
one transaction. `NativeInterpreter.allocateRecordWords` delegates to
`initializePortableRecordKernel`, using the same `reservePortableRecordKernel`
as the span-only service. There is no second allocator or constructor-specific
record format. Allocation counts and diagnostic search counters remain with
Heap. Failure publishes allocator ownership back through the existing handoff
and uses ordinary growth/allocation; it never collects midway through a
constructor. Observable argument coercions retain the general accessor path.

Native entry contract 105 distinguishes three requests using the frame word:
positive values are frame references, zero reserves a span (size in the budget
word), and negative values encode an initialized record's type. In the latter
case the intervening arguments are aligned size and four initial payload
words. Only the named wrapper/kernel service knows this internal ABI; record
constructors do not use it directly. Entry/return preserve execution, budget
and frame state. The service clears every inline payload byte, including
padding, using libc memset when available and the equivalent kernel loop on
emulated memory. Large native buffer payloads are separately owned allocations;
only their compact descriptors pass through heap record initialization.

Record access follows the same single-validation principle: `requireRecord`
checks the complete header against both the live heap prefix and physical
allocation, and checks memory liveness, before trusted header reads. A corrupt
logical bump cannot authorize an out-of-allocation native read. It still rejects
invalid/fractional/freed references and reports the existing detailed errors.
Header accessors consume the normalized numeric address returned by validation;
they do not repeat range/coercion checks separately for each validated word.

Embedded exit dispatch uses `NativeInterpreter.Exit`, not duplicated numeric
IDs. Profiling reports `allocationExits` plus the existing index-handoff and
collection counters; the obsolete arena-refill counters have been removed.

The common collector source now reads `CollectorLayout` from HeapRecords and
uses normal kernel-local semantics, not repeated numeric declarations or
legacy initializer overrides. Embedding and standalone compilation use the
same explicit namespace. The main interpreter now also uses explicit graph
bindings; no legacy constant-local override mode remains in the compiler.

Pressure boundaries trigger collection before expanding logical capacity.
If live data still requires space, growth grants adaptive headroom up to the
reserved maximum without moving the heap base. Repeatedly collecting the
same mostly-live heap at an unchanged pressure boundary is pathological;
native-to-portable reconciliation must preserve newly granted headroom.

Generic native startup accepts `--vm-max-heap-mib` before allocating its heap.
It selects the reservation, updates the copied engine maximum and collector
workspace, and caps the initial pressure bounds when selecting a smaller
maximum. This does not mutate the snapshot or set a hard process-RSS limit.
See [runtime memory reduction](MEMORY_REDUCTION.md) for ownership constraints,
measurements and the removal of the external-buffer shadow reservation.

Weak string/metadata maps are invalidated or pruned after collection; numeric
property-slot hints are reset. Cached frames cannot retain an untraced old graph indefinitely.
Large external buffer allocations are released with their backing records.
Pinned context-snapshot storage is an exception to eager retirement: its
saved record boundaries must survive until the snapshot is destroyed.

## Native allocation headroom

After collection, the native allocator reuses interior free records first.
Contract 149 counts those records toward the headroom budget:

```
desired free space = max(live bytes / 2, minimum headroom)
interior free space = retained tail - first-record prefix - live bytes
additional tail headroom = max(0, desired free space - interior free space)
```

The preceding policy added headroom derived from reclaimed bytes to the tail
while also reusing those same reclaimed holes. This could inflate physical
memory for a small stable live set and was sensitive to initial heap placement.
The corrected policy never shrinks or discards existing mappings. It preserves
the existing growth rule when live records occupy at least two thirds of the
logical limit. If an instruction still cannot allocate a contiguous record
immediately after collection, the no-progress retry grows the logical limit;
fragmented free space therefore cannot trap the VM in endless collections.
From native contract 163, the two growth reasons request different amounts:
mostly-live pressure retains half-limit headroom, whereas an immediate
post-GC contiguous-fit failure requests its recorded allocation size. The
shared growNativeHeapLimitKernel applies the existing 16-MiB minimum and
maximum clamping to either request. A small fit failure no longer
automatically receives proportional growth of a large heap. Free-span
placement and 1.5x array backing growth are unchanged. See
[measurements and validation](allocation-driven-heap-growth.md), including
the unsuccessful placement experiments and the initial CPU trade-off.
Maximum heap and external-buffer limits remain unchanged. Object addresses
stay stable and growth accounting uses the ordinary named engine accessors.

Allocation progress also depends on construction order. Program adoption
preflights external pressure, reserves its complete native record graph, then
initializes external backings and publishes the callable. It must not allocate
external payloads before a later native reservation can fail: abandoned
payloads can otherwise force collection on retry and discard the headroom just
granted by growth. Contract 171 fixes this transaction ordering, not the
collector's pressure policy or maximum. See
[program-adoption lifetime rules](program-adoption-transactions.md).

## Standalone behavior is stricter

The machine-code bootstrap can replenish/grow and re-enter on budget or
allocation exits, but it has no outer JS semantic interpreter. An unsupported
native operation prints diagnostics and exits 70; allocation failure can
exit 74. A guest library implementation is still independent execution:
it is guest bytecode calling guest/native services, not fallback to js_min.

`forbidHostCalls` rejects explicit host-mode CALL/CONSTRUCT; it does not reject
every portable semantic fallback. `logHostCalls` records those embedder
transitions and native CALL/CONSTRUCT fallback events. A single attempted call
can produce both a native-fallback event and an embedder event. Neither flag
is a complete trace of FFI, property/arithmetic fallback or every intrinsic
callback. Inspect native exit counters/tools and test in the standalone
launcher; a quiet log alone is not proof of complete independence.
