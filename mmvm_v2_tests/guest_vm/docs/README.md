# Guest VM documentation

Guest VM is an ECMAScript 5.1 interpreter implemented in ES3-compatible
JavaScript. Its low-level kernel compiles to either JavaScript or i386 machine
code. A standalone image can execute programs and rebuild the VM without an
outer JavaScript engine.

The implementation is not yet fully ES5.1 compliant. The imported Test262
suite passes, but covers only part of the specification; the ECMA suite still
has failures. See [validation](validation.md) for measured coverage.

## Current checkpoint

Current source is native contract **171**: guest-owned global
[`isFinite`](global-isfinite.md), followed by a
[program-adoption transaction correction](program-adoption-transactions.md)
found during its full regression cycle. The completed
[full cycle](isfinite-full-validation.md) records both core hosts (372
assertions), both full Linux launcher sweeps, Wine Test262, all 15 stock Octane
groups per Linux launcher, GC/debug/I/O and all application/program checks.
Node/js_min/Linux-self/Windows-self/WSH source images match byte for byte;
Node/WSH PE outputs also match. Clean Linux/Wine mishmashvm bootstraps preserve
all eight goldens; bounded SDL checks include `i` and normal close.

Full ECMA preserves all baseline passes: snapshot **1145 pass / 184 fail /
four skips**, executable **1146 / 183 / four**, with one watchdog-dependent
Function/eval difference. The raw strict comparison remains `accepted=false`
for that difference, not hidden behind equal totals. Performance controls and
historical timing/RSS differences are retained; no universal speedup or full
ES5.1-compliance claim follows. Earlier contract-170 receipts remain separate.

The preceding full validation checkpoint is native contract **169**, correcting the post-GC logical
allocation budget exposed during prototype validation. The
[budget report](post-gc-allocation-budget.md) records the rationale, Typescript
and Mandreel memory reductions, build timing caveats and working-point checks.
Full ECMA preserves all 1333 contract-168 filename statuses; Test262 passes
3292/3292. Both core hosts, all 15 stock Octane groups, application/program
matrices, four-host snapshot identity and Windows focused prototype tests pass.
Clean Linux/Wine mishmashvm bootstraps match all eight reference objects;
Linux test(0)/(16) and Windows SDL test(2)/(16) pass, including `i` and normal
close. Check each dated scope; these are bounded checks, not long soaks.

### Completed prototype compatibility checkpoint

Native contract **168** adds the inherited legacy
`Object.prototype.__proto__` accessor. All **36 targeted Node/SpiderMonkey
files pass**. Full ECMA is **1145 pass / 184 fail (20 timeouts) / four skips**;
the two lost historical passes are a contradictory extension expectation
and a borderline Function/eval watchdog, not omitted from the matrix.
Test262 passes **3292/3292**; both core hosts pass **347 assertions**;
22 application and 14 program outcomes pass. Build/performance acceptance
is recorded in the [batch report](legacy-prototype-accessor.md)
for exact filename comparisons, controls and completed versus pending gates.

### Preceding completed cross-platform checkpoint

Preceding source checkpoint: **19 December 2026**, receiver validation and guest
constructor coercion, contract **167**. See the
[batch report](ecma-receiver-coercion.md) for exact gains and completed checks.
Fresh Linux/Wine application acceptance is complete; the preceding
[14 December report](call-entry-throughput.md) retains its older measurements.

- Full ECMA: **1111 pass / 218 fail (19 timeouts) / four configured skips /
  zero unrun**. Nine specific Node-parity gains, zero lost baseline passes;
  141 Node-passing files still fail in the guest.
- Imported Test262 subset: **3292/3292 pass**, no failures/timeouts/unrun.
  Full stock Octane passes **15/15 groups** on contract 167, including
  RegExp/Mandreel/zlib/Typescript; retained controls and RSS figures are in
  the batch report, without a universal speedup claim.
- Node and js_min core (15 programs / 332 assertions), kernel-debug build
  identity, structural GC plus 69 automatic native collections, all 22
  application and 14 program outcomes pass. Executable acceptance removes
  actual packaging inputs first; demo checks are bounded, not long soaks.
- Node/js_min/genuine Linux-self/Microsoft cscript source snapshots are
  bit-identical, and Node/cscript Win32 executables match. Refreshed Linux/Wine
  mishmashvm bootstraps match all eight objects across four reference/guest
  runs. Linux test(0)/(16) and Windows SDL test(2)/(16) pass, including `i`.

Read [validation scope](validation.md) and
[measurements and caveats](ecma-receiver-coercion.md) before comparing
timings or inferring platform coverage. The measured self-build is 87.65 s /
257108 KiB RSS; js_min is 105.58 s / 300716 KiB. This is a compliance batch,
not a demonstrated large throughput improvement. The proposed 16-MiB total-RSS
build is **parked**, not an implementation target in progress; see
[build memory](self-hosting.md#build-memory-and-resource-limits).

## Understand the implementation

Start with [architecture](architecture.md): it follows a program from source
to execution and explains where each component runs.

Then read the topic relevant to your work:

- [Contexts and object lifetime](contexts.md): what a context actually
  separates, shared built-ins, closures, destruction and isolation limits.
- [Heap and data structures](data-structures.md): address domains, tagged
  values, object properties, strings, arrays, frames and external storage.
- [Execution and GC](execution-and-gc.md): calls, continuations, exceptions,
  roots, allocation, collection and allocator handoff.
- [Allocation-driven heap growth](allocation-driven-heap-growth.md): why
  post-GC fit failures and live pressure request different headroom, with
  controlled memory measurements and regression-validation scope.
- [Compilation](compilation.md): bytecode compilation, kernel dialect,
  shared IR, optimizations and JS/i386 backends.
- [Property lookup investigation](property-lookup-investigation.md): current
  own/inherited lookup paths, the three different cache/index mechanisms,
  concrete shortcomings and measurement-led next steps.
- [Compiler scratch ownership](compiler-scratch-ownership.md): root-owned
  register pool, code/frame comparisons, memory/CPU measurements and complete
  corpus/Octane/cscript/mishmashvm acceptance receipts.
- [Native call instruction selection](call-entry-throughput.md): direct
  constant/register argument PUSHes, unchanged evaluation order, uniform
  function alignment, rejected alternatives and current validation receipts.
- [Self-hosting and snapshots](self-hosting.md): the bootstrap stages, actual
  source rebuild, file format, normalization and launch.
- [Source map and design limitations](documentation-map.md): where to change
  an operation and which architectural work remains incomplete.

## Use or embed the VM

- [Embedding API](api.md): construction, compilation, execution, callbacks,
  scheduling, rooting and teardown.
- [Commands and maintenance](maintenance.md): runner flags, test commands,
  diagnostics and compatibility changes.
- [Shell environment](shell.md): load/read/ctypes, inline source and arguments.
- [Executable packaging](snapshot-executable.md): convert the same snapshot
  into a Linux ELF or Windows PE executable without a native toolchain.
- [Kernel debug information](kernel-debugging.md) and
  [kernel debugger](kernel-debugger.md): source lines, variables, stepping
  and disassembly of compiled kernel code.
- [Windows platform](windows-snapshot.md),
  [Windows networking](windows-networking.md) and
  [Microsoft WSH builds](wsh-build.md).

## Detailed topics

[Property storage](property-unification.md) ·
[Semantic continuations](semantic-unification.md) ·
[with and dynamic references](with-references.md) ·
[Call setup](call-setup-refactor.md) ·
[ECMA execution work](ecma-execution-batch164.md) ·
[Binding indexes](binding-name-index.md) ·
[Number conversion](number-conversion.md) ·
[JSON implementation and bring-up](json-bringup.md) ·
[Legacy Function.arguments](function-arguments-compatibility.md) ·
[RegExp and String](regexp-and-string.md) ·
[Windows mishmashvm](windows-mishmashvm.md)

## Versions and historical reports

The current native interpreter contract is **167**; standalone file format is
**2**. The contract describes executable compatibility, not language compliance.
The latest source checkpoint changes Date receiver/coercion handling and the
runtime-support vector, not the calling convention, heap record layouts or
file format. Current completed receipts and outstanding gates are in the
[receiver/coercion report](ecma-receiver-coercion.md). The preceding full
Octane/cscript/mishmashvm coverage is in the
[call-entry report](call-entry-throughput.md). Earlier
[conditional-lowering measurements](ecma-execution-batch164.md), including
its 8.6% Test262 comparison, apply to that earlier checkpoint rather than
being a new speedup claim. Full Windows Test262/ECMA and Windows self-build
were not freshly repeated in the latest batch; Wine bootstrap/SDL checks
are not a physical XP/Win11 acceptance run.
The [throughput work log](../ECMA_EXECUTION_THROUGHPUT.md) records earlier
call-dispatch work. Consult [validation.md](validation.md) and the
[Function.arguments report](function-arguments-compatibility.md) for exact
completed checkpoints and feature history; do not treat a contract number
as a conformance claim.

Current explanations live in the topic references above. Dated reports and
original plans are retained as historical evidence and are
[indexed separately](documentation-map.md#reference-versus-history). Their
old hashes, timings and pending tasks do not describe the current checkout.
