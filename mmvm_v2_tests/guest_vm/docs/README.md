# Guest VM: current implementation reference

This directory is the authoritative maintainer and embedder documentation
initially audited at `fa54ddb` (native interpreter contract 98), reviewed
2026-11-04 and updated with the cleanup work tracked below. It describes what
the code does, not the intended endpoint of the earlier plans. Update these
documents alongside implementation changes.
Source definitions remain the final authority for binary layouts and flags.

The native interpreter uses contract **153**; its completed Linux coverage
and performance limitations are recorded in
[the checkpoint report](../../FULL_VALIDATION_CONTRACT153_2026-12-04.md).
The ECMA pass set matches accepted contract 150. Contracts 151/152 add a traced program-owned
binding-name index, shared frame entry and native Boolean prototype methods.
Contract 153 adds deferred free-index materialization and preserves native
allocator authority across native collections, invalidating old mirrors.
See [binding indexes](binding-name-index.md),
[call entry](call-setup-refactor.md) and the separately scoped measurements in
[the performance work log](../../PERFORMANCE_WORK_2026-12-03.md). Do not infer
full language compliance or performance neutrality from the contract number.

Compiler argument-list tables are now allocated only on first use; call-free
paged programs retain null rather than an unused metadata graph. The native
layout/contract is unchanged. See [compilation](compilation.md#compiler-call-argument-metadata)
and the [current allocation/build validation log](../COMPILER_ARGUMENT_METADATA_2026-12-04.md).

Handler-local register packing now uses explicit handler/block boundaries
instead of excluding every function with try/catch. Named, constant and
cross-block values remain private; actual with statements remain excluded.
The Linux ECMA supervisor waits on its result pipe rather than polling in
guest JS. See [compilation](compilation.md) and the
[handler-packing design and acceptance log](../ECMA_HANDLER_REGISTER_PACKING.md)
for the safety argument, unchanged ECMA pass set, memory/build measurements
and the exact scope of fresh validation. No new native contract or x86 code.
The [completed follow-up validation](../../HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md)
confirms fresh cscript/Node PE identity, Windows self-hosted snapshot identity,
Windows Test262 and Linux-passing ECMA parity, clean mishmashvm bootstraps and
input checks, and all fifteen full stock Octane groups. It retains slower raw
measurements and separately reports the targeted performance controls.

Fresh contract-153 [Microsoft cscript build validation](../WSH_BUILD_VALIDATION_2026-12-04.md)
confirms Node-identical snapshot/PE output and zero observed cscript swap.
[Mishmashvm validation](../MISHMASH_VALIDATION_2026-12-04.md) adds clean Linux
and Wine bootstrap hash parity and graphical/input checks, but retains an
**unresolved initial Windows Penguin stack-overflow failure** separately
from three successful repeats.
The [bounded follow-up investigation](../WINDOWS_PENGUIN_INVESTIGATION_2026-12-04.md)
records 11 additional successful cycles and Windows GC coverage, adds a
fail-fast serial diagnostic supervisor and fixes its helper-exit ownership.
The original Windows failure remains unexplained; no VM fix is claimed.

Since contract 130, large program bytecode
and constants use traced, budgeted backing storage without changing the inner
dispatch loop; small programs remain inline. Compiler source locations and
call-register metadata use bounded scalar pages, and native free-space bins
distinguish ordinary/reserved address domains without a sticky placement flag.
See [program storage](data-structures.md#large-program-payloads-contract-130),
[compilation](compilation.md), [allocation and GC](execution-and-gc.md) and the
[Mandreel regression investigation](../MANDREEL_REGRESSION_2026-11-28.md) for
the implementation and separately scoped validation results.

Arrays have independent
uint32 logical length, bounded dense storage and a named-index descriptor
summary that avoids redundant linked scans without changing prototype lookup.
See [data structures](data-structures.md)
and [the feature-family inventory](../../ECMA_FEATURE_GROUPS.md). Contract 120
adds [shared Number parsing/formatting policy](number-conversion.md);
contract 119 introduced the shared
RegExp constructor entry and String semantic continuations described in
[RegExp and String](regexp-and-string.md). Contract 118 adds standard live-key
enumeration; contracts 116–117 add guarded property references and shared
string-key comparisons. See [the ECMA parity work](ecma-node-parity-cleanup.md)
and [feature-family inventory](../../ECMA_FEATURE_GROUPS.md).
Contract 109 added compact external buffer descriptors, external-byte
collection pressure and explicit snapshot payloads.
Contract 108 added live heap selection before reservation. See
[runtime memory reduction](MEMORY_REDUCTION.md).
Contract 107's Uint8ClampedArray kind,
constructor/prototype support and scalar guest-engine PRNG state are included.
Portable record construction can reserve, clear and initialize through one
non-collecting allocator transaction. See [execution and GC](execution-and-gc.md)
and [shell actions and SDL bring-up](shell.md).

Standalone images expose shell and Node-compatible APIs together; `--shell`
is a legacy build no-op. Windows mishmashvm bootstrap and SDL/PortableGL
acceptance, including reference object hashes and the larger virtual heap
reservation used for that workload, is documented in
[Windows mishmashvm](windows-mishmashvm.md). Bounded kernel literal support
is documented in [compilation](compilation.md#bounded-kernel-string-literals).
Contract 104 made native own-property hints pointer-free; contract 103 added
the Math and String semantic continuation handoffs described in
[semantic-unification.md](semantic-unification.md). The Object-operation cutover
introduced contract 102. See
[semantic-unification.md](semantic-unification.md) for guest built-in
continuations, private normalized primitives and shared exotic-property
policy. Its current acceptance results are tracked separately from older
completed cleanup reports; do not infer a full-suite pass from focused checks.

Ongoing work is tracked in [the cleanup approach and issue register](cleanup.md).
It separates completed changes from remaining architectural work and records
the validation required at each working point.

Start here:

1. [Architecture and source map](architecture.md): terminology, execution
   modes, ownership boundaries and where to look in the code.
2. [Heap and data structures](data-structures.md): values, objects, property
   indexes, strings, arrays, environments, programs, frames and buffers.
   [Binding-name indexes](binding-name-index.md) details the optional
   program-owned index used for larger declarative scopes.
3. [Execution and collection](execution-and-gc.md): dispatch, calls, yielding,
   exceptions, root publication, allocator ownership and GC.
4. [Compilation](compilation.md): guest JavaScript to bytecode, and kernel
   JavaScript to shared IR to JavaScript/i386 code.
5. [Self-hosting and snapshots](self-hosting.md): the bootstrap layers,
   actual rebuild process, image format, relocation and launch-time state.
6. [Embedding API](api.md): constructors, options, methods, execution results,
   host callbacks, rooting and lifecycle rules, with runnable examples.
7. [Commands and maintenance](maintenance.md): runner options, diagnostics,
   tests, compatibility changes and safe development workflows.
8. [Snapshot executables](snapshot-executable.md): pure-JS ELF packaging,
   startup ABI, file layout, host support, and validation.
9. [Native kernel debugging](kernel-debugging.md): `-g`, `-O0`, DWARF sidecars,
   executable incorporation, variable availability and debugger use.
10. [Standalone kernel debugger](kernel-debugger.md): interactive/batch
    `kernel_debugger.js`, Linux/i386 tracing, ELF/DWARF, source/variable
    inspection and native disassembly without installed development tools.

Design and acceptance checklist:

- [cscript bootstrap assessment and benchmark](cscript-bootstrap-benchmark.md):
  Microsoft JScript 5.7 checks, bounded cross-host measurements, WSH adapter
  requirements and mandatory snapshot/executable byte identity. The cscript
  thin build adapter is implemented in tools/wsh_runner.js, with sparse word
  storage in tools/wsh_memory.js and binary conversion in tools/wsh_binary.vbs.
  New implementation changes still require fresh cross-host identity checks;
  reading that historical assessment is not evidence of current acceptance.
- [Windows snapshot executable investigation and plan](windows-snapshot-plan.md):
  proposed `--win32` PE32 packaging, dual-DLL resolver, native dependency
  inventory, calling conventions, reserve/commit memory design and staged
  validation. Initial implementation and measured support are documented in
  [Windows executable bring-up](windows-snapshot.md).
- [Deterministic kernel debugging and -O0](kernel-debug-plan.md): separate
  DWARF, GDB/objdump, variable locations, debug-friendly compilation,
  reproducible artifact identity and required -O0 benchmarks.

Important current facts:

- The language target is ES5.1, authored in old-shell-compatible JavaScript.
  This is **not yet a fully compliant ES5.1 implementation**. Buffer, typed
  arrays, FFI and the narrow Node-like environment are extensions; Intl is
  neither required nor provided.
- An embedded `JSContext` gives a fresh global object, not an independently
  cloned set of built-in prototypes. Contexts in one runtime share objects
  unless explicitly copied. A runtime, not a context, owns their memory.
- Ordinary objects use packed property entries with an optional hash index.
  Arrays, functions and other special kinds still use linked named-property
  descriptors. Neither “all objects are linked lists” nor “all objects are
  packed hash tables” describes the implementation.
- Embedding mode still has JavaScript-side execution/metadata adapters and
  semantic fallbacks. A standalone image has no outer JavaScript VM; an
  unsupported operation cannot fall back to js_min and terminates instead.
- `forbidHostCalls` rejects explicit embedding callbacks. It is **not** a
  universal detector of every semantic fallback or outer-VM operation.
- Source is retained for function `toString`. Snapshot compactness does not
  mean deleting source, compressing files or hard-coding an application.
- Kernel configuration uses explicit scalar bindings and constant namespaces.
  Legacy constant-local options have been removed; normal mutable JS locals
  are not reinterpreted as compile-time constants.
  See [Compilation](compilation.md).

The older documents alongside `runtime.js` are historical design notes,
bring-up reports and performance investigations. They can explain decisions,
but this directory supersedes conflicting claims about the current API or
architecture. Current measured correctness/performance is recorded separately
in [the validation checkpoint](../../VALIDATION_STATUS.md) and
[Octane comparison](../../OCTANE_COMPARISON_2026-11-04.md). Passing the imported
Test262 selection is not a claim to pass all ES5.1 built-in coverage.
Subsequent cleanup validation is recorded in [cleanup.md](cleanup.md);
dated reports retain their original source identity rather than silently
acquiring the newest implementation's status.
