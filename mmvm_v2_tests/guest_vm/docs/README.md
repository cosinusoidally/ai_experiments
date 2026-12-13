# Guest VM documentation

Guest VM is an ECMAScript 5.1 interpreter implemented in ES3-compatible
JavaScript. Its low-level kernel compiles to either JavaScript or i386 machine
code. A standalone image can execute programs and rebuild the VM without an
outer JavaScript engine.

The implementation is not yet fully ES5.1 compliant. The imported Test262
suite passes, but covers only part of the specification; the ECMA suite still
has failures. See [validation](validation.md) for measured coverage.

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
- [Compiler scratch ownership](compiler-scratch-ownership.md): root-owned
  register pool, code/frame comparisons, memory/CPU measurements and complete
  corpus/Octane/cscript/mishmashvm acceptance receipts.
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

The current native interpreter contract is **165**; standalone file format is
**2**. The contract describes executable compatibility, not language compliance.
Contract 165 is a validated Linux conditional-lowering/performance checkpoint;
see [its validation worklog](ecma-execution-batch164.md). ECMA statuses are
unchanged; full Test262 runs 8.6% faster than the fresh retained control.
Do not relabel earlier contract-163 Windows results as validation of this
checkpoint; Windows/cscript/mishmashvm were not rerun in this batch.
The [throughput work log](../ECMA_EXECUTION_THROUGHPUT.md) records earlier
call-dispatch work. Consult [validation.md](validation.md) and the
[Function.arguments report](function-arguments-compatibility.md) for exact completed checkpoints and
current follow-ups; do not treat a contract number as a conformance claim.

Current explanations live in the topic references above. Dated reports and
original plans are retained as historical evidence and are
[indexed separately](documentation-map.md#reference-versus-history). Their
old hashes, timings and pending tasks do not describe the current checkout.
