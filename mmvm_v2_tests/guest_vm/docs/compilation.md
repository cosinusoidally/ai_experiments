# Compilation

The application compiler turns ES5.1 source into register bytecode. The kernel
compiler turns restricted implementation JS into a shared IR, then JS or i386.
They share parsing infrastructure but produce different kinds of executable
code. Neither is a general JIT that turns every guest function into x86.

This page explains the two pipelines first, followed by their storage policies
and optimization constraints. [Self-hosting](self-hosting.md) explains how the
compiler itself runs as guest code during a rebuild.

## Constructor diagnostics and addition

From native contract 201, CONSTRUCT has five words: opcode, destination,
callee register, argument-list constant index and diagnostic string constant
index. CALL also has five words but its argument list is last. The compiler
uses an identifier or dotted identifier path for the diagnostic and falls
back to “value” for other expressions. Reporting an error never re-evaluates
the callee or its getters. Rebuild old images rather than mixing layouts.

ADD retains the primitive and guarded built-in paths. When conversion needs
guest methods, the private ADD continuation takes both original values and
Date hint bits. It converts left before right, then adds the primitives.
The left conversion can change the right object's methods, so a speculative
conversion of the right operand cannot be reused here. Guest calls and
exceptions use the ordinary frame machinery.

## Guest ES5.1 source to bytecode

[`tokenizer.js`](../tokenizer.js) scans characters without regular expressions.
It handles escapes, source positions, comments, literal spelling and Unicode
identifier classification using the checked-in authoritative Unicode data.
The pinned input is Unicode 3.0.0 in `unicode/UnicodeData-3.0.0.txt`;
`unicode_identifier_data.js` is its deterministic compact BMP category lookup.
It is the deliberate checked-in generated-data exception, not host locale
inference or a regular-expression tokenizer. `$`, `_`, ZWNJ and ZWJ have
explicit language handling. See [the data provenance and regeneration
contract](../UNICODE_IDENTIFIERS.md). Identifier categories do not implement
Unicode case conversion, locale services or Intl.
[`parser.js`](../parser.js) builds the AST and enforces grammar/strict-mode
early errors. Sloppy is the default; a directive prologue can enable strict
mode. Parser options used by build paths can suppress raw/location/function
source graphs; they do not select a modern language dialect.

[`function_analysis.js`](../function_analysis.js) supplies function/scope
analysis. [`compiler.js`](../compiler.js) emits register bytecode, constants,
binding/register maps, argument/parameter slots, nested program descriptors,
strict/eval flags, source and optional locations/hints. It preserves evaluation
order and lowers structured exception/finally behavior into executable
control flow. Register-backed locals avoid unnecessary environment traffic;
dynamic scope and closures use explicit lexical environments.

The bounded execution compiler releases temporary slots at root-statement
boundaries. Nested statements keep distinct definitions until the CFG packer
has analyzed them; recycling earlier can turn otherwise-packable temporaries
into pinned multi-definition registers and retain more object references.
Persistent bindings/constants and enclosing loop/handler/completion state
remain reserved. The root statement list owns activation/release directly;
recursive statement lowering has no scratch-scope wrapper. A single pool of
register numbers and cursor replaces the allocated/free scratch stacks,
preserving their reuse order without moving entries on root completion.
Ordinary and eval-completion compilation share that root owner. See the
[scratch-ownership cleanup](compiler-scratch-ownership.md) for the current
implementation and acceptance scope, and the
[scoped-temporary worklog](scoped-compiler-temporaries.md) for the ownership
rules, measurements and validation status.

Statement dispatch is grouped by token class. Instruction emission uses fixed
operands and the shared opcode width table instead of materializing a variadic
Arguments object for each instruction. One declaration walker supplies variable
names and entry-time function declarations, with an explicit with-scope policy;
its recursive helpers are module-scoped and receive per-invocation state,
rather than allocating traversal closures on every compile;
eval can pass its precomputed private summary into lowering. Basic-block layouts
also provide ordered starts for sequential analysis cursors. See the
[frontend throughput worklog](frontend-throughput-cleanup.md) for implementation
boundaries and validation status, rather than treating diagnostics as passes.

[`bytecode.js`](../bytecode.js) defines opcode numbers, widths and operand
metadata. PCs address the logical word stream, not instruction ordinals or
machine-code offsets. A CALL includes a constant-table argument-register
vector; its arity is not encoded by appending arbitrary operand words.
Use the opcode metadata rather than hard-coded numeric dispatch knowledge.

[`register_allocator.js`](../register_allocator.js) conservatively shares
single-definition, single-basic-block temporaries; bindings/constants and
cross-edge values remain private. Handler landing PCs and handler-stack
changes split blocks, as do environment exits. This permits local packing
inside try/catch functions without an exception-edge liveness approximation:
any value accessed in both a protected block and its handler remains private.
Catch bindings are named environment slots, not hidden temporary reads.
Actual ENTER_WITH functions remain excluded; catch-only LEAVE_WITH exits do
not exclude an entire function. Large functions have bounded,
paged scratch analysis and can bypass optional packing. Optimizer passes in
[`bytecode_optimizer.js`](../bytecode_optimizer.js) likewise must preserve
observable order and mutation semantics.

Bytecode.basicBlockLayout now supplies one boundary policy for packing,
adjacent copy coalescing and numeric analysis. Local packing/coalescing allow
handlers but never carry a temporary pair across a handler or scope boundary.
Coercing copy coalescing also remains disabled in handler functions: a thrown
conversion can expose the old destination value in a handler. Numeric
must-analysis still declines handlers; a boundary set is not a full
exception-edge CFG. Actual with programs remain excluded. Packing
reduces the register image copied at call entry without changing instruction
PCs, exception destinations, source positions, native ABI or GC roots. See
[the measurement history](../ECMA_HANDLER_REGISTER_PACKING.md) and
[current validation](validation.md).

Optimizer occurrence/definition counters, constant-register membership and
rewrite PC relocation use Bytecode.PagedTable's integer pages. Integer indices
do not become object property names, and individual allocations stay bounded.
The ordinary-array fallback preserves the ES3 host path. This scratch storage
is not runtime object storage and does not alter guest enumeration semantics.
Rewriting uses WordBuffer.appendKnownRange for unchanged instruction words,
avoiding an ordinary temporary array per instruction while retaining bulk
typed-array copying for packed inputs. Rewritten branches, handler targets and
source locations still follow the same old-PC to new-PC mapping.

Legacy declarations collected under with instantiate after ENTER_WITH, so
MAKE_FUNCTION captures the live object environment. The binding is published
separately to the enclosing variable scope; it is not assigned through a with
object's same-named property. Local-name collection includes these declarations.
Ordinary declarations keep their existing scope-entry instantiation. This is
legacy compatibility, not complete ES2015 block-function/let semantics; sloppy
eval retains its existing live-name publication policy. See
[implementation and validation](../LEGACY_WITH_DECLARATIONS.md).

[`verifier.js`](../verifier.js) validates compiler products before execution
or adoption. Register operands come from the shared bytecode destination/source
layout, rather than a second opcode classification. Instructions whose operand
words are all registers finish after that check; other instructions also
validate constants, lexical operands, branches, handlers and argument lists.
The optional CALL receiver retains its sentinel semantics. The fast signed-word
check does not truncate public descriptor values: unusual values go through
the existing numeric validator. See the [watchdog investigation](watchdog-workloads.md)
for the motivation and current measurement scope.
Runtime registration then materializes a traced program graph.
This is not the same as keeping the AST alive. Compact bytecode, constant
pools, integer vectors, source slices and execution caches are described in
[data structures](data-structures.md).

Compiler options such as `consumeAst`, `captureLocations`, `captureHints`,
`packedWords`, paged tables, reusable word arenas and `finishFunction` are
internal build policies. `consumeAst` permits releasing processed AST data.
`finishFunction` can adopt a nested function immediately rather than retain
every nested descriptor until the outer compile finishes. A callback may
retain descriptors unless scratch reuse is explicitly selected; reusing a
word arena behind a retained descriptor would corrupt compiler output.

## Kernel JavaScript to shared IR

[`aot/kernel_compiler.js`](../aot/kernel_compiler.js) parses function source
obtained from `Function.toString()` with the same parser. Its kernel is a
restricted, low-level dialect, not the guest language specification. It
supports integer locals, assignments, expressions, conditionals, loops,
returns, known helper calls, and recognized memory/numeric primitives.
Unsupported syntax/calls must fail compilation, not silently execute as an
arbitrary host closure.

### Operator catalogs and grammar views

Integer operators, binary64 operations and binary64 comparisons have private,
module-owned catalogs. Expression lowering reads this immutable vocabulary;
it does not allocate and populate an operator dictionary at every recursive
visit. IR operation names have one definition instead of separate copies in
the straight-line and control-flow front ends.

The existing straight-line grammar is narrower than the control-flow grammar.
Its integer and binary64 maps are derived once as explicit subsets of the
canonical catalogs. This preserves existing acceptance/rejection behavior;
it is not a claim that the two front ends or their IR forms are unified.
Unifying those paths remains separate work. Binary64 catalog lookup requires
an own entry, so inherited object methods cannot masquerade as intrinsics and
produce malformed IR. These catalogs are ordinary private JavaScript data,
not local-variable initializers given hidden compile-time semantics.

### Compilation transaction and function scopes

The control-flow kernel dialect supports unlabelled `break` in `while` and
`for` loops. Lowering records the lexical loop target; CFG construction adds
an edge to that loop's exit, the JS backend emits ordinary `break`, and i386
uses the corresponding macro-assembler label. A `for` break skips its update.
Nested loops keep distinct targets. Labelled break, break outside a loop and
`continue` remain rejected. Replicated opcode dispatch is retained for loops
without an exiting break; it is not applied to a breakable dispatch loop.
This is standard JS control flow, not new source-level annotation semantics.

External scalar/namespace descriptors belong to one compilation transaction.
`compileGraph` validates input configuration, discovers reachable helpers and
their local declarations, then constructs one explicit external binding
environment. It does not rebuild and revalidate that entire environment
for every member. Both public entry points use the same private lowering
routine; graph member lowering does not re-enter the public `compile` method.
The public signatures/options are unchanged; method interception is not a
documented graph-member hook.

Each function has a distinct writable scope for its parameters, locals and
lowering bookkeeping. It inherits read-only external descriptors through an
ES3-compatible prototype. One scope constructor belongs to the transaction,
not to each member and not to mutable compiler-global state. Parameters and
locals shadow external names; a caller's local cannot leak into a
callee. The compiler never mutates an inherited descriptor. Once resolved,
these environments do not introduce runtime symbol/property lookups in the
generated kernel. No local declaration becomes an external binding for another
graph member, regardless of capitalization or initializer.

Identifier keys are `$`-prefixed; internal bookkeeping is outside that key
namespace. Previously the bookkeeping keys accidentally reserved valid locals
named `kernelFunctions` and `kernelFunctionName`. That collision is fixed,
and the unused function-name bookkeeping field is removed. The existing graph
integration check exercises those names as normal mutable/local bindings.

`compile(fn, options)` lowers one function. `compileGraph(entry, dependencies,
options)` discovers reachable named helpers through the supplied dependency
map, checks names/arities, sorts graph members deterministically and lowers
the graph. It supports recursive helper graphs; it does not discover every
JavaScript object dependency automatically. Prepared source can reuse parsed
function trees after source-equivalence checks. This is build-work reuse, not
a cache of application parser results.

The IR has explicit integer/float/memory operations and structured/control-flow
forms. It is shared by JavaScript and i386 backends. Named record helpers are
ordinary graph dependencies; eligible small functions can be inlined while
preserving argument evaluation and private local storage. `kernel_slots.js`
computes CFG/liveness-based reusable stack homes. The i386 backend also
selects registers and dispatch strategy; backend settings are not guest-JS
language semantics.

The dynamic `copyValueCells` memory primitive lowers to a shared forward
word-range copy. JavaScript uses the memory adapter; i386 emits named
CLD/REP MOVSD macro operations while preserving live registers. This supports
program-owned register initialization without embedding machine-code sequences
in interpreter source. See [call setup](call-setup-refactor.md) for its precise
evaluation, range and overlap contract.

Single-cell setters follow the tagged union's active-field contract: tag-only
values write one word, int32/reference values write tag and low payload, and
double-bit setters write tag and both payload words. Computed arguments are
captured once, in source order, before any store. This uses ordinary IR locals,
not compile-time local-variable semantics. Inactive words are normalized at
snapshot export, not on every execution-time assignment. The physical stride
remains sixteen bytes; bulk cell copying still preserves that full storage.
See [value storage](data-structures.md#values-explicit-tags-not-nan-boxing) and
the [contract-182 rollout](watchdog-workloads.md).

The optimized inliner uses a **96-IR-node body budget**, not function names.
Each outer call site receives one budget. Nested small calls consume the same
remaining budget, charged conservatively by their entire original bodies;
replacing a call does not refund its old cost. An active-call set leaves
recursive edges unexpanded. Original candidate bodies/local maps are captured
before any caller is rewritten, so expansion is independent of graph order.
Computed arguments are evaluated once in source order into fresh caller
slots; simple scalar operands can be substituted when the callee does not
assign its parameter. Assigned parameters and private locals also receive
fresh caller slots. Literal substitution folds newly constant integer
expressions using the initial lowering's operation catalog and folding routine.
Products outside binary64's consecutive exact-integer range remain runtime
word operations rather than being folded through rounded host multiplication.
A newly constant conditional selects its executable branch; the site's ordered
argument-evaluation bindings remain intact. This adds no whole-graph pass or
special compile-time semantics for ordinary JS locals.

Named field/index accessors use shared address constructors. Neutral base
additions, constant scaled indices and adjacent displacements are simplified
while constructing the IR, before inline eligibility and storage analysis.
This prevents descriptive accessors from paying an inflated node-budget cost
for expressions such as `0 + address + 0`. Nonconstant operands retain their
evaluation order; i32 address addition is associative modulo the word size.
The existing 96-node inline budget is unchanged.

The i386 backend distinguishes expression values from branch conditions.
`emitConditionJump` and `emitDirectConditionJump` compose integer comparisons,
short-circuit AND/OR and logical negation for either branch polarity. A simple
inlined return without argument-evaluation bindings can supply its expression
directly to that conditional lowering, retaining its inline source/debug scope.
It need not materialize a return value or add a private return join merely to
test the result. Helpers with bindings retain their existing ordered emission;
value-expression uses still produce their ordinary i32 value. True comparisons
use their opposite false comparison directly rather than a false-label jump
followed by another unconditional jump. JS reference execution is unchanged.

Calls that remain out of line preserve the same
left-to-right operand evaluation: cdecl controls stack layout, not expression
evaluation order. When operands contain calls, the backend reserves argument
slots and fills them in source order; effect-free operands retain the compact
reverse-PUSH sequence. The assembler tracks both reserved and pushed words.
For optimized calls in that effect-free case, integer constants and values
already allocated to native registers can be pushed directly, rather than
moved through EAX first. Computed operands still use ordinary expression
lowering. This does not change cdecl, the evaluation-order rule or the -O0
path. The shared assembler frame-argument-base constant describes saved EBP
and return-address words; backends do not duplicate that offset. Optimized
function labels follow uniform 16-byte alignment padding made from original
i386 NOPs; calls target the label after the padding. -O0 layout is unchanged.
See [call-entry measurements](call-entry-throughput.md) for code-size savings,
rejected alternatives and the limits of the measured throughput results.
Eligible real tail-position calls use the same bounded inliner as other
calls. Calls that remain unexpanded keep ordinary tail-call lowering. A
return inside an inserted body targets
its private inline label, not the native function's epilogue; its small
forwarding call may therefore expand under the same remaining budget.
Treating that private return as a real tail call left an ordinary native call
on the allocator's named-wrapper path. `-O0` disables this optimizing policy.

This permits named storage/accessor chains without a forced native call at
every helper layer. It does not raise the body budget or recursively expand
whole interpreter functions. IR diagnostics distinguish total `callSites`
from `transitiveCallSites`. The JS backend retains ordinary calls as before;
the i386 backend's nested inline return labels preserve each result scope.
The existing multi-function compiler integration check exercises work after
an inner call, shared external bindings, memory effects and both optimized
and unoptimized backend behavior.

For a human-readable account of which named abstractions survived lowering:

```sh
node guest_vm/tools/inspect_kernel_build.js --calls reserveNativeAllocationKernel
```

The same inspector runs under js_min or a standalone image. `direct` means a
retained kernel call; `inline` means an expanded body, including nested ones.
Counts are static sites, not measured execution counts. This exposed the
allocator forwarding-wrapper issue without manually inlining field logic or
putting machine-code literals into the source.

For cross-host source-representation differences, use:

```sh
node guest_vm/tools/inspect_kernel_build.js --source legacyPrototypeAccessorKernel
js_min.exe guest_vm/tools/inspect_kernel_build.js --source legacyPrototypeAccessorKernel
```

This prints the host-supplied function text actually consumed by the kernel
compiler, rather than pretending it is always the authored file text. The old
js_min host can misrepresent certain local names in `Function.toString()`;
the [prototype-accessor report](legacy-prototype-accessor.md) records the
observed `tag`/`prototype` collision and the cross-host identity correction.

`constantBindings` supplies external integer bindings. In normal mode a local
`var` declaration still creates a mutable local and shadows an external
constant of the same name. New kernel work should use actual shared constants
and named accessor dependencies, not duplicated record offsets or variables
whose assignment is secretly treated as a configuration declaration.

`constantNamespaces` supplies explicit immutable integer namespaces, for
example `{CollectorLayout: HeapRecords.KernelConstants}`. Kernel source can
then read `CollectorLayout.FRAME_CONTEXT` or a static string-bracket field.
The namespace is an ordinary lexical object in the source; the compiler
specializes its selected own int32 fields to immediate values in shared IR.
It emits no object-property access in the running kernel. Treat the metadata
as immutable configuration and recompile if it changes. Dynamic field names,
arbitrary object reads, namespace reassignment and non-int32 selected fields
are not supported. Parameters and normal-mode locals shadow namespace names
normally; a local declaration is not reinterpreted as an external binding.

The shared marker, sweeper, free-block indexer and free-link release kernel
now use this facility and no longer enable `legacyConstantLocals`. Their
record constants come from HeapRecords; collector status codes have one named
namespace shared by compiled execution and error reporting. The interpreter
graph explicitly supplies those namespaces instead of depending on layout
declarations hidden in the marker's body.
The interpreter now reads fields already exported by HeapRecords through its
own `RecordLayout` namespace, rather than redeclaring their literal offsets or
zero-valued placeholders in the dispatch body. Its constructor still supplies
canonical scalar bindings for accessor dependencies, but does not repeat those
bindings individually in the options object. The completed cutover removed
copied opcode/intrinsic IDs and runtime-support slot
placeholders from the dispatch graph. It reads `Bytecode`, `NativeIntrinsics`
and `RuntimeSupportLayout` as explicit lexical namespaces. Imported helpers
that still use scalar names receive the same canonical values explicitly;
they no longer depend on ID declarations in `interpreterKernel`.

`nativeKernelBindings(profileOpcodes, recordConstants, operandPredecode)` owns
the integer configuration used by graph compilation and build fingerprinting.
It collects canonical tables once, alongside explicit mode-dependent values.
The constructor no longer reassembles a partially overlapping bindings table.
Legacy overrides and constant-local semantics have been removed; local
declarations retain ordinary mutable JS semantics.
The collector-driving native entry has also dropped its zero-valued layout
placeholders. The post-GC minimum headroom is defined once by `Heap.GCPolicy`
and exported through HeapRecords for the compiled path, rather than copied
as literals in native and embedding collection.

Namespace-field lowering has a separate helper so that its locals and
temporaries do not enlarge every recursive expression-lowering activation
in a self-hosted build. The first inline version expanded that hot function
from 424 to 471 guest registers; factoring limits it to 432. This matters
because ordinary compiler implementation functions are themselves guest
bytecode during self-hosting, not magically optimized native compiler code.

### Explicit interpreter dependencies

The native interpreter uses the same local-variable semantics as every other
kernel graph. Its `nativeKernelBindings` builder supplies external scalar
dependencies explicitly; layout namespaces point to the authoritative module
tables. Record offsets/sizes derive from `HeapRecords`, primitive tags from
`ValueCells`, and imported helpers receive the same graph environment. Modes
such as opcode profiling and operand predecoding are explicit configuration
arguments, not replacements for placeholder declarations in function bodies.

`legacyConstantLocals` and `constantOverrides` have been removed. Supplying
either obsolete option is an error, rather than silently compiling a different
program. Local uppercase names are mutable and shadow external names just as
other JS locals do. Graph discovery collects local names and dependency edges
in one traversal; it no longer discovers or merges constants from source.

The large kernel also retains inline layout calculations alongside named
accessor dependencies. The existence of accessor/compiler infrastructure is
not a claim that every old call site has completed that refactor.

## Bounded kernel string literals

The integer kernel supports `"text".length` and
`"x".charCodeAt(constantIndex)` as ordinary constant expressions. The index
must be in range; unsupported dynamic or NaN-producing cases are compilation
errors, not silently changed JS semantics. Both compact and explicit parser
literal representations are accepted. No function-local declaration receives
special compile-time semantics.

Three explicit memory operations accept literal text:

- `stringRangeEquals(heapBase, source, start, end, "text")` returns integer
  1 or 0. It checks bounds and exact range length, then compares UTF-16 code
  units through the existing representation-aware string accessor. It creates
  no substring and works with flat, sliced and rope guest strings. Graph
  discovery includes the accessor dependency automatically.
- `storeNativeCString(destination, "text")`, a statement, writes literal
  Latin-1 bytes followed by NUL. The caller owns a writable native buffer
  of at least `"text".length + 1` bytes. Embedded NUL and non-Latin-1 literals
  are rejected. Like raw stores this is an explicitly unsafe memory boundary,
  not allocation or an unchecked conversion of arbitrary guest strings.
- `nativeCStringEquals(pointer, "text")` compares a native NUL-terminated
  Latin-1 string, including its terminating NUL, returning integer 1 or 0.
  Reads short-circuit on the first mismatch. The pointer must name a readable
  NUL-terminated native string; no guest heap is required, allowing argv
  inspection before heap reservation. Embedded NUL/non-Latin-1 literals are
  rejected, and the pointer must be a repeatable local/argument/constant.

To prevent duplicated side effects during literal expansion, pointer/range
operands must be arguments, locals or integer constants: evaluate computed
operands into ordinary locals first. These operations lower to existing shared
IR; neither backend has an independent string implementation or host callback.
These are bounded literal operations, not full typed string parameters or
implicit string coercion. Native number conversion/formatting uses them to
avoid manually spelling `Infinity` and `NaN` as numeric character sequences.

Implemented kernel `-g`/`-O0` support is described in
[native kernel debugging](kernel-debugging.md); the original
[deterministic debugging plan](kernel-debug-plan.md) also records the broader
optimization/build/runtime benchmark matrix and deferred gates.

`X86Backend({installExecutable: false})` emits the same instruction bytes and
optional debug metadata without allocating executable memory or installing
a callable function. Its result has `fn: null` and `pointer: 0`; normal
compilation defaults to installation on MMVM hosts. This is an output policy,
not another dialect/backend or a change to generated code. The snapshot
executable packager uses it to compile `tools/snapshot_launcher.js` without
executing native build artifacts. Its main is an ordinary kernel function
with explicit argc/argv/snapshotEntry/dlsym inputs; startup ABI glue alone is
macro assembly.

`compileGraph` accepts `additionalEntries` for explicitly exported cold kernel
entrypoints. They participate in the same dependency discovery and backend
pipeline as the main entry. The standalone unsupported-exit reporter uses
this to walk guest frames and print compact program source locations without
calling back into the failed guest execution. Its stack is bounded, and its
filename formatting uses libc scratch memory rather than guest allocations.

Installed i386 results retain the general `fn` entry and expose internal
fixed-signature `callI32` bindings for up to `HostFFI.MAX_NATIVE_ARGUMENTS`
integer words. The fixed entry avoids creating an arguments array and then
unpacking it across the FFI. It is for typed internal callers, not arbitrary
guest argument conversion. Entries close over a small executable-lifetime token,
not the compilation result and its IR/dump/byte arrays. Retaining a callable
therefore need not retain its compiler products. `pointer` is an inspection
field; `destroy()` invalidates the shared token and all retained callable
variants before unmapping. Code pointers are data, not generated literals.
The wider-arity vector bridge remains available through `fn`; that legacy
adapter still retains its result for bridge lifetime/argument marshalling.

`callMemoryI32(memory, offset, ...)` translates a memory view into the current
native base. `callMemoryOffset` additionally translates a nonzero returned
native address into an allocation-relative offset, preserving null zero.
These adapters let shared storage kernels retain the JS backend's memory-view
contract without publishing native pointers as guest record references.

`KernelDWARF.build(debug, codeLength, sectionBases)` optionally accepts byte
bases named `abbreviations`, `lines`, `locations`, and `frames`. These rebase
section-relative references when adding another compilation unit. Defaults
are zero and preserve existing sidecar bytes; DIE references stay CU-relative.
The shared `KernelDWARF.buildFrames(functions, sectionBase)` emitter can also
produce a CFI-only section for assembly frames. Its inputs are recorded macro
instruction positions and register save/restore events, not JS source ranges.
The packager uses it for validated bootstrap/ABI-bridge plans. These extra
FDEs live in the executable debug suffix, not in the original snapshot sidecar.
The declarative `snapshot_frames.js` plans are shared with the actual bootstrap
emitter. `begin`/`end` invoke named macro instructions and record offsets;
`describeBootstrap` validates an existing payload's frame boundaries against
those same emitted instructions. `absolute` relocates the recorded metadata
for ELF linking, not the snapshot code or its heap. Helpers are loaded lazily
by snapshot construction and do not run in the interpreter's dispatch path.

## Shared IR to JavaScript or i386

[`backend_js.js`](../aot/backend_js.js) generates ordinary JavaScript functions
using a leading `memory` adapter and explicit memory operations. It is Node's
kernel execution path and an equivalence reference, not an FFI emulator.

Ordinary property policy is shared without adding a special compiler mode:
property_semantics_kernel.js contains ordinary JS decision functions over
normalized integer flags. Runtime calls them directly; the native graph compiles
the same bodies with explicit constant namespaces. Named prototype traversal
is produced by a normal JS factory binding its lookup/prototype helpers.
Native graph dependencies bind those same named kernel helpers explicitly;
this is not general closure compilation or mutable-local constant inference.
The portable factory binds the existing checked/cached record operations.

The shared policy also owns descriptor presence/attribute construction,
virtual-property attributes, key-enumeration inclusion and indexed-view
descriptor validation. Storage adapters compute inputs rather than repeat
the language rules. The indexed-view validation leaf has no external bindings;
standard-library installation loads indexed_view_policy.js into the guest
as well. Reading identical source text avoids bootstrap-host differences in
Function.toString pretty-printing. This uses the application parser/compiler, not
a new kernel-language mode or a host callback at execution time.

Callback-bearing Object operations are guest-bytecode continuations. Public
intrinsics retain fast native cases and a traced implementation closure;
unsupported conversion work enters a normal guest frame. Private primitive
copies have no continuation closure and receive normalized inputs, preventing
recursive normalization. No new special-purpose host progress objects or
snapshot relocation category is required. See semantic-unification.md for
the supported adapters and the current acceptance boundaries.

The compile result includes `.fn`, generated `.source`, `.ir` and backend
identity; a graph result also exposes generated helper functions.

The instruction-aware address accessor is
`instructionRegisterCellAddress(base, registers, opcode, position, operand)`.
The opcode and one-based operand position must lower to constants. Compilation
checks the position against `bytecode.js` source/destination register metadata,
rejecting constant-pool indices and other non-register operands. The same
schema's execution-view mask selects `BYTECODE_REGISTER_SCALE` for decoded
operands or `VALUE_CELL_BYTES` for canonical indices. The accessor lowers to
the existing address expression; it does not introduce a runtime opcode test
or a new JS/x86 backend operation. Shell hosts must load the bytecode schema
before `kernel_compiler.js` when using this accessor; CommonJS loads that
dependency automatically. Legacy address accessors remain available
while instruction families migrate; they do not perform this validation.

Dynamic-scope operations now use the instruction-aware form too: ENTER_WITH,
GET_NAME_RECEIVER, named/global lookup fallback, SET_NAME, TYPEOF_NAME and
non-own global stores. Their schema operands remain indices, not predecoded
offsets. GET_LOCAL/SET_LOCAL use the same checked ownership convention.
Contract 155 invalidates older predecoded native code with the mixed-addressing
bug; normal-mode generated code is unchanged. See the
[caught failure and final checks](../LEGACY_WITH_DECLARATIONS.md).

A shared branch may pass a literal array of constant opcodes. Every family
member must declare that register operand and the same representation in the
private execution view, even when the current build does not enable predecode.
The array is compiler metadata only; generated code performs no allocation or
opcode-family test. Incompatible families are rejected rather than selecting
one representative instruction and assuming the others match.

After NativeInterpreter consumes those results, diagnostic IR is discarded on
both execution backends unless `retainNativeBuildIR` is enabled. The JS path
keeps its compiled functions/source and cross-build x86 bytes; the native path
keeps the installed mapping instead. Compilation result no-op destructors are
module-owned functions, not closures retaining a compiler activation on classic
scope-chain engines. Standalone backend compilation results still expose their
IR normally; this lifetime policy belongs to the consuming interpreter.

[`backend_x86.js`](../aot/backend_x86.js) lowers the same IR through
[`x86_assembler.js`](../aot/x86_assembler.js). The assembler owns instruction
encoding, labels, relative calls/jumps, code storage and fixups. Higher-level
code should compose named assembler operations, not inject opaque sequences
of machine-code bytes. Native calls are i386 ABI operations, not calls to an
outer JavaScript function. Floating-point memory values are binary64 even
when control/address calculations use 32-bit integers.

Public native entries select binary64 x87 significand precision for their
execution and restore the caller's complete control word at the common exit.
Internal graph helpers inherit that scope; they do not switch modes on every
call. Graph roots cannot tail-jump past the restore. Flat and structured entry
paths use the same boundary helpers, composed from named assembler operations.
The normal round-to-nearest environment remains an embedding precondition;
the scope preserves the caller's rounding and exception settings. This fixes
extended-significand double rounding of ordinary binary64 additions, not every
possible subnormal/transcendental accuracy issue. It requires no SSE2 or libc
floating-environment service. The existing backend integration checks exercise
all three entry forms under single/double/extended incoming precision and
verify both results and caller-state restoration.

On js_min the executable result can own mapped native code and a callable
entry. Node can cross-build the i386 bytes and snapshot without executing
them. Deferred symbol bindings during a Node image build are placeholders
for loader rebinding, not implementations of libc calls. Backend/native
compilation objects have lifetimes and destruction; retaining a function
after its code mapping is destroyed is invalid.

## Compiler source-location storage

Compiler.executionOptions selects compiler-owned, consuming analysis without
changing the public compiler's AST-retaining defaults. Native JSContext script,
eval and Function compilation share this policy with the standalone frontend.
Temporary reuse is a separate option: context compilation keeps distinct
virtual definitions for dataflow optimization, while packed standalone
adoption retains its bounded statement-temporary policy for generated source.
Neither policy discards function source text or its diagnostic locations.

Consuming function summaries distinguish free names from names bound by a
function's own parameters, var/function declarations, implicit arguments and
named-expression environment. Only free child names can capture parent
bindings. Dynamic eval/with still force observable environments; catch names
remain conservatively included rather than risking a lost closure cell.

Public compiler descriptors retain their historical sparse `sourceLocations`
array by default. `compactLocations: true` selects a compiler-owned ordered
`Bytecode.SourceLocationTable`; `pagedTables: true` implies that choice for
self-hosted/native adoption. Its `length` counts boundaries, not bytecode
words. Zero/one-boundary tables keep scalar PC/line/column/filename fields
inline. A second distinct boundary spills into `positions`, `lines` and
`columns`, dense integer PagedTables (1024 entries per page, growing from
small Int32Array pages when available and ES3 arrays otherwise). `filenames`
is then a generic PagedTable of string references. Use `positionAt(index)`
and `locationAt(index)` for valid boundary indices rather than reaching into
the optional storage. The table copies
the scalar fields, not the AST location objects: retaining those small objects
through a consuming compilation kept otherwise dead AST spans fragmented.
`locationAt(index)` materializes an API result only when queried, and
`append(pc, location)` records monotonically ordered changes. Emitting
several instructions from one statement does not duplicate its boundary.
The inline case avoids allocating four tables and three numeric page buffers
for every tiny eval; it does not disable source mapping or discard function
source. The ordered append, same-PC replacement, location cursor and
instruction-rewrite interfaces retain the same location sequence.

Do not index a location table directly. `Bytecode.findSourceLocation(table,
pc)` accepts either representation, using a binary floor lookup for compact
tables. `sourceLocationCursor` supports monotonic instruction rewriting in
linear time. `visitSourceLocations` walks actual boundaries; the compiler
exports this helper for self-hosted adoption without loading a second
bytecode module. Optimizer relocation preserves source positions, including
when removed instructions carry a boundary. Missing locations are not written
as undefined sparse entries.

Adoption emits a small traced array header containing filename, default line,
default column, a page directory and the location count. Each directory entry
owns an ordinary traced array of at most 256 PC/line/column triples. The layout
is defined once in `program_debug_layout.js`. The standalone error reporter
uses a binary floor lookup across these pages, without allocating guest memory
on the failure path. Native record and DWARF layouts are unchanged; native
contract 125 identifies the updated guest-program debug representation. ASTs and
compiler-only location tables are not retained merely for diagnostics.
Exact function source remains available for toString. This fixes the 2026-11-15
Mandreel loading regression caused by location capture requiring a large
contiguous guest vector; capture remains enabled and the heap cap unchanged.
The 2026-11-23 follow-up also removes the adoption-time flattening of that
compact table: bounded compiler storage alone was insufficient when adoption
rebuilt a single large tagged array. Both the temporary map and the persistent
adopted map now use bounded pages. Ordinary GC array edges trace the header,
directory and pages, so no additional collector record or rooting convention
is needed. Function source text and `Function.prototype.toString` are unaffected.

## Compiler call-argument metadata

Public/plain descriptors retain their ordinary array-valued argument constants.
The private `pagedTables` representation uses `Bytecode.ArgumentListTable`:
an integer offset table indexed by constant number and a paged integer stream
of length-prefixed register lists. Offset zero means no argument list; stored
offsets are biased by one. Nonargument constants still occupy their normal
constant slots; argument slots contain undefined until resolved through the
accessor. There is no persistent array/header per call site during lowering.
This matters on a nonmoving heap: even tiny register-list arrays kept alive
among transient AST records can prevent hundreds of MiB from coalescing.

The table is allocated only when the compiler first emits an argument list.
Programs with no CALL/CONSTRUCT lists leave `argumentLists` null, avoiding
the table object, its two `PagedTable` objects and their two page-directory
arrays. A zero-argument call still creates a real length-prefixed list and
retains the existing canonical empty-list constant. Plain/public compilation
continues to store register arrays directly in ordinary constant slots.
Native adoption stores immutable lists as packed INTEGER_VECTOR records.
The [argument ownership cleanup](argument-register-ownership.md), candidate
contract 191, removes their second tagged execution copy and routes argument
consumers through the named integer-vector accessor. Mutable descriptor
lists are normalized once at entry. Compiler metadata and
mutable embedding lists are not silently treated as interchangeable objects.
The 192 ownership correction packs compiler-owned lists at registration and
adoption, independent of compact storage, rather than repeatedly converting
them at call entry. `Bytecode.argumentOnlyConstants` is shared by both routes;
its 194 workspace is an existing paged integer table, keyed by constant
index. Two scans mark call candidates and clear those also read by CONST;
ordinary constants do not populate a separate dictionary. Consumers use
`get(index)`, without string-key construction or optional property hashing.
The private builder uses `__guestVMProgramSetArgumentList` for metadata and
retains `__guestVMProgramSetConstant` for ordinary values. Constants read as
both values and call descriptors keep their mutable value semantics. The
[ownership reference](argument-register-ownership.md) specifies publication,
range validation and allocation-retry behavior.
Do not infer the compiler policy from the presence of `argumentLists`: null
also represents a paged program that needs no argument metadata. Logical
constant access continues through the same accessors below.

`tools/inspect_bytecode_optimization.js --execution --paged FILE` reports
program counts, allocated/empty argument tables and argument words using the
current compiler source. The option changes only the diagnostic's compiler
policy, not any runtime or corpus test.

Use `Bytecode.constantAt(program, index)` (also exported as
`Compiler.constantAt`) to inspect logical constants in either representation.
It materializes a register array only for a packed argument list. Verifier,
register-use analysis and adoption share this accessor. Register allocation
uses `Bytecode.setArgumentList` to replace list contents without changing its
length or appending another persistent array. Ordinary argument-list identity
is compiler-private, not observable guest Array identity. The executable
program and its CALL/CONSTRUCT encoding are unchanged; adoption still supplies
the runtime's existing supported argument-array representation. No benchmark
names, external sources, host language support or source caches are involved.

## Native adoption allocation

The constructor first uses its existing aggregate preflight for small inline
programs. If a single combined fit is unavailable, individually addressed
records may occupy separate regions. Reservations remain complete, unindexed
FREE records until initialized; failure leaves them reclaimable by the next
sweep. The kernel does not collect or invoke guest callbacks inside this
construction transaction. The callable is published only after every record
and its ownership edges are initialized.

Large code and constant payloads use the backed representation described in
[data structures](data-structures.md#large-program-payloads-contract-130).
Native external-buffer pressure is preflighted for both payloads together,
so retry cannot repeatedly admit the first allocation but reject the second.
Construction then reserves **all native records before allocating either
external payload**. `reserveBackedProgramDataKernel` reserves unpublished
descriptor/backing records; `initializeBackedProgramDataKernel` initializes
them only after code/constants, maps, bindings, program and callable storage
have all been reserved. The single-record allocation helper composes those
same two phases. A native reservation failure therefore leaves reclaimable
FREE records, not stranded external allocations that can defeat the next
growth/retry cycle. If actual external allocation fails during initialization,
initialized backings have valid headers so sweep can release them. No
partially built callable is published. See
[the transaction's lifetime rules](program-adoption-transactions.md).
Large decoded bytecode views use this same representation. Code words, register
indices, tagged value/double semantics and CALL/CONSTRUCT encoding are unchanged.
This is storage ownership, not benchmark recognition or compilation of guest
functions into machine code.

After lowering, `compileFunction` saves the completed word workspace and
arena, detaches the location builder and drops its `nested` compiler reference
before invoking the adoption sink. It then releases the word workspace. The
descriptor does not own the scratch-register pool; that pool contains register
numbers, not guest values, and is reclaimed with the compiler's reachability.
Two source assignments still set the obsolete `freeTemporaryRegisters` and
`statementTemporaries` fields to null. They are redundant legacy writes and
do **not** clear the new `temporaryRegisters` pool; no explicit pool-clear
contract should be inferred from them. This is remaining cleanup, documented
rather than changed in this documentation-only pass. Public retained ASTs and
descriptors keep their existing ownership contracts.

Cold native allocation diagnostics include the last failed request size as
`requested`, in addition to instruction/PC and heap/GC accounting. The request
field is build-process history and is zeroed only in the serialized snapshot,
then restored in the producing runtime; it must not introduce build-path
nondeterminism. Filename/line/column maps are preserved independently of storage.

## Other compilation paths

`threaded_compiler.js` generates structured JS from guest bytecode, with
`aot/bytecode_numeric_backend.js` supplying a narrower numeric path. These
are legacy/optional embedding paths. “Threaded” does not mean multithreading.
They do not replace the native bytecode interpreter used by a standalone
image. Likewise, the Demo8 NativeCompiler is application code; its API and
rasterizer are not public GuestVM entry points.

Structured calls use Runtime.functionHomeContext before receiver normalization,
including cached calls, construction and interpreter fallback. Generated fixed
arity calls enter the cached callFixed helper instead of duplicating a direct
call shortcut with stale homeContext fields. A function can retain its heap
realm after the embedding context handle has been destroyed; the shared resolver
recovers a borrowed handle without changing globals or adding a collector root.

## Compatibility discipline

Changing bytecode metadata, native assumptions, intrinsic IDs, record layouts,
assembler behavior or snapshot representation can break old images. The
native contract version is explicit as
`Records.NativeInterpreterContractVersion` in `heap_records.js`;
the standalone file format is independently versioned. Do not assume a source
fingerprint at launch will detect every incompatible image: loading currently
uses version/mode checks rather than source re-fingerprinting.

### Inspecting execution-policy register pressure

`guest_vm/tools/inspect_bytecode_optimization.js --execution --functions FILE`
uses `Compiler.executionOptions` with unique virtual temporaries before
optimization, matching native JSContext compilation. Its default public policy
is unchanged for existing instruction-PC investigations. Reports include final
register counts, packing reductions and exception/dynamic-scope barriers, plus
the existing numeric-optimization statistics. It compiles but never executes
the input file. The tool runs on Node, js_min and the standalone guest shell;
normal VM execution pays no instrumentation cost.

Add `--reuse-temporaries` after `--execution` to inspect the bounded bootstrap
policy, and `--paged` for paged compiler metadata. Leading `--seeded` selects
the compiler embedded in a standalone image rather than reloading current
source. `--code-digests` reports instruction-word digests and frame dimensions
for cross-image diagnostics. Those digests are not an exact metadata proof or
a correctness completion; see [the accepted comparison](compiler-scratch-ownership.md).

Before handler-local packing, the unchanged external defineProperty-setup.js
helper has 70 programs, 1321 final registers versus 2053 before packing;
seven handler programs account for 607 registers and the largest descriptor
routine retains 242. Handler-local packing reduces these to 903 total, 189
in handler programs and 49 in that routine. These are static capacity counts,
not execution frequencies or proof of a large CPU gain. See the
[measurement and validation log](../ECMA_HANDLER_REGISTER_PACKING.md).
