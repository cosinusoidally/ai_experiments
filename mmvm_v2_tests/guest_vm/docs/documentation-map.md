# Source map and design limitations

Use this page to find the owner of an operation before changing it. The
[architecture](architecture.md) explains how the pieces fit together.
Paths below are relative to `guest_vm/` unless stated otherwise.

## Source map

### Public entry and embedding

`guest_vm.js` is the single shell/CommonJS entry point. `vm.js` exposes VM,
JSRuntime and JSContext. `interpreter.js` owns resumable execution and the
portable dispatch path; `runtime.js` owns semantic adapters, roots and built-in
construction. [API reference](api.md).

### Heap and collection

`host_memory.js` and `linear_memory.js` supply storage and memory operations.
`heap.js` allocates records; `heap_records.js` and `value_cell.js` define their
fields and value representation. Native collection is in
`aot/heap_sweeper.js`; free-span indexing/handoff is shared with
`native_free_index_kernel.js` and `aot/free_index_kernel.js`.
[Representations](data-structures.md) · [GC/ownership](execution-and-gc.md).

### Properties and language semantics

`property_storage_kernel.js` owns packed/linked entry operations.
`string_key_kernel.js` compares and hashes heap keys; `string_hash.js` owns
the common arithmetic. `property_semantics_kernel.js` and
`object_operations_kernel.js` own normalized policy/operations.
`property_operations_runtime.js` and the guest libraries handle observable
conversions and callbacks. [Property storage](property-unification.md) ·
[Continuations](semantic-unification.md).

Method families live in `array_runtime.js`, `function_runtime.js`,
`object_runtime.js`, `math_runtime.js`, `number_runtime.js`,
`string_runtime.js`, `regexp_runtime.js` and `buffer_runtime.js`.
`vm.js` installs those guest implementations. `regexp_parser.js` shares regex
grammar between source parsing and runtime construction. Buffer/typed-array
representation is in `buffer.js` and `typed_array.js`; JSON support is in
`json.js`; Date arithmetic is in `date.js`, with public guest algorithms in
`date_runtime.js`, numeric kernel primitives in `date_kernel.js`, and
dispatch/clock integration in `aot/native_interpreter.js`.
Error support is in `error.js`.

### Application compiler

`tokenizer.js`, `parser.js`, `function_analysis.js` and `compiler.js` turn
source into descriptors. `bytecode.js` is the opcode/operand schema;
`register_allocator.js` and `bytecode_optimizer.js` transform programs;
`verifier.js` validates them. `program_storage_kernel.js` resolves runtime
payloads and `program_debug_layout.js` defines adopted source mappings.
Root-owned scratch pooling is in `Compiler.compile`/`allocateReusable`;
`inspect_bytecode_optimization.js --execution --reuse-temporaries` inspects
that bounded policy. Native-context compilation uses distinct definitions.
[Compilation](compilation.md) · [Accepted scratch-pool cleanup](compiler-scratch-ownership.md).

### Kernel compiler and interpreter

`aot/kernel_compiler.js` lowers kernel source into shared IR.
`aot/kernel_slots.js` analyzes stack homes; `aot/backend_js.js` emits JS;
`aot/backend_x86.js` emits native code through `aot/x86_assembler.js`.
`interpreter_dispatch_kernel.js` contains the bytecode dispatch loop;
`intrinsic_kernel.js` owns built-in call/indexed-storage/numeric handlers.
`aot/native_interpreter.js` assembles their shared dependency graph and owns
frame transitions, the engine driver and the embedding adapter. These are
kernel compilation units, not separate interpreter implementations.
Named helper modules such as `lexical_environment_kernel.js`,
`memory_transfer_kernel.js` and `number_format_kernel.js` compile as graph
dependencies. [Kernel compilation](compilation.md#kernel-javascript-to-shared-ir).

### Self-hosting and process environment

Project-root `guest_runner.js` constructs the runtime.
`node_environment.js` prepares the standalone environment;
`self_hosted_frontend.js` compiles/adopts new source as guest code;
`standalone_source_runner.js` runs application source.
`aot/standalone_format.js` defines the image header and
`aot/backend_x86.js` serializes it. [Self-hosting](self-hosting.md).

`shell_command_line.js` parses source actions, `shell_ctypes.js` exposes the
supported ctypes subset, and project-root `node_compat/` implements shared
I/O/event-loop facilities. [Shell](shell.md).

### Executable containers and platform adapters

`tools/snapshot_to_exe.js` selects `snapshot_exe_elf.js` or
`snapshot_exe_pe.js`; `snapshot_exe_io.js` handles input/output.
`snapshot_launcher.js` supplies kernel main. Windows OS support lives in
`tools/windows_platform.js` and `tools/windows_network.js`.
`tools/wsh_runner.js`, `wsh_memory.js` and `wsh_binary.vbs` adapt the build
host, not the guest language. [Packaging](snapshot-executable.md) ·
[Windows](windows-snapshot.md) · [WSH](wsh-build.md).

### Debugging and validation

Kernel provenance, variable locations and DWARF are in `aot/kernel_sources.js`,
`kernel_debug_locations.js` and `kernel_dwarf.js`. The custom debugger's
ELF/DWARF readers, engine and platform backend are in `debugger/`.
[Debug information](kernel-debugging.md) · [Debugger](kernel-debugger.md).

Existing `tests/`, `tools/` and the project-root corpus runners provide
validation. [Commands](maintenance.md) · [Accepted results](validation.md).

A record-field change must cover construction, accessors, both tracing paths,
mutation/cache invalidation, snapshot normalization/rebinding and diagnostics.
Changing executable assumptions also needs a compatibility-version decision.
A compiling native graph alone does not verify that list.

## Current architectural limits

These are limitations of the current implementation. They explain where a
local-looking change can require a wider ownership or execution refactor.

1. **Semantic convergence is incomplete.** Portable Runtime/Execution, native
   dispatch, the optional structured-JS path and guest libraries still overlap.
   Storage/policy leaves and guest conversion continuations are shared, but an
   embedded semantic fallback can still hide an unsupported standalone case.
   Continue converging shared source/IR, not adding a throwaway interpreter.
   `forbidHostCalls` only rejects explicit embedding calls; it is not a complete
   independence audit. Standalone tests are required.
2. **Property layout is deliberately mixed.** Ordinary objects are packed;
   special records still have linked named descriptors. Persistent entry
   references need owner/storage/epoch/generation guards. Neither optional
   indexes nor numeric slot hints are owning references or universal hidden
   classes. A broader layout migration is not already complete.
3. **Allocator and roots have multiple clients.** Contract 153 preserves native
   authority across native collection and invalidates stale portable mirrors.
   It does not remove the handoff protocol. Deferred scratch-backed indexes,
   cached frames, nested executions and unpublished constructions all require
   explicit lifetime rules. The collector is nonmoving. Fragmentation and
   contiguous-allocation failures remain possible even with free total bytes.
4. **Context is not realm isolation.** Globals are shallow clones with shared
   constructors/prototypes. Context teardown does not invalidate reachable
   functions. Separate runtimes give independent guest state, not security
   isolation from native FFI.
5. **Embedding lifetimes are uneven.** Value roots are reusable tokens; retained
   program registration is set-like; callback registrations are runtime roots
   without a public unregister; context reset snapshots pin saved graphs and
   have no public token destructor. Do not hide these differences behind a
   claim of automatic host-handle lifetime tracking.
6. **Compiler abstractions remain partly staged.** Ordinary mutable kernel
   locals and explicit constant namespaces are implemented; the former
   `legacyConstantLocals`/`constantOverrides` semantics are removed. Named
   record accessors and bounded inlining exist, but not every legacy dispatch
   address expression uses the schema-checked operand accessor. The straight-
   line and control-flow kernel grammars are still distinct. The complete
   ES5.1 language is not accepted as kernel source.
   The application compiler's scratch pool is now root-owned, but adoption
   still has two obsolete null assignments to the former stack field names;
   they do not clear the new pool. Compiler reachability, not those writes,
   controls reclamation. See [adoption ownership](compilation.md#native-adoption-allocation).
7. **Bytecode optimizer control-flow work is incomplete.** Handler-local
   single-definition register packing is implemented. Named, constant and
   cross-block values stay pinned; actual `with` programs remain conservative.
   Block boundaries are shared with adjacent copy coalescing; numeric analysis
   still declines handlers. A full CFG enabling all passes across handlers
   is a proposed next step, not a landed feature. Do not describe local packing
   as unrestricted optimization of every try/catch/finally program.
8. **Resource bounds are not RSS caps.** Linear reservation, external backing
   budgets, collector workspace, native code and bootstrap-host objects have
   different accounting. WSH source construction needs about 1.05 GiB
   resident memory in the latest measured run; Linux self-building peaks
   near 230 MiB and js_min near 293 MiB. Lower image size does not imply lower
   peak bootstrap memory; no compression or moving collector is implemented.
   There is no 16-MiB build mode. That discussion is parked, and current
   consuming AST/descriptor compilation is not a streaming build pipeline.
   See [build memory](self-hosting.md#build-memory-and-resource-limits).
9. **String/number/RegExp work is not finished.** Weak embedding interning
   does not canonicalize all native results. Native substring/substr currently
   retain slice backings, so a tiny result can keep a large parent alive; the
   independent character-descriptor path does not solve that general policy.
   RegExp is a guest matcher, not a host-engine proxy, but full stock RegExp
   is slow. Basic Date bring-up is [underway](date-basic-bringup.md); real
   timezone/DST support and remaining Unicode work are still parked.
   General giant-string native overflow handling and some radix
   formatting still need audits. Intl is outside the requested language.
10. **Debugging is kernel-only and conservative.** DWARF describes compiled
    kernel source, scalar homes and unwind state, not arbitrary guest JS
    frames/variables. Optimized locals can be unavailable. The custom debugger
    is Linux/i386 fixed-ELF oriented; automatic GDB annotation for mmap-loaded
    snapshots and PE DWARF incorporation are deferred.
11. **Platform support is bounded.** Windows shares VM semantics and supports
    XP-era networking through Node compatibility; it is not general POSIX
    emulation, full Node, Unicode Windows filesystem support, X11-on-Windows
    or a Windows ptrace debugger. The parked intermittent Penguin failure
    remains unexplained. Wine tests do not establish every XP behavior.

## Reference versus history

The topic references in the index describe current implementation. Some retain
explicitly labeled historical sections because they explain failure modes or
measurement provenance. Their old contract numbers, hashes and acceptance
counts are not current defaults. Current validation is centralized in
[validation.md](validation.md).

The project-root README is the maintained setup/demo guide. The root
`TEST262.md` and `ECMA_TESTS.md` document runner contracts; their status files
and `OCTANE_GUEST_VM.md` retain chronological results with current entries
first. `HOST_CALL_STATUS.md`, `BUILD_PERFORMANCE.md`, `OCTANE_MEMORY.md`,
`GC_STABILITY.md` and `ZLIB_PERFORMANCE.md` are historical investigations,
not alternate live feature inventories. Original `*PLAN.md` files are plans,
not public APIs. The Unicode data provenance document remains authoritative
for that pinned input; remaining Unicode implementation work is parked.

Source-adjacent notes outside `docs/` explain individual components. For
example, `REGISTER_ALLOCATION.md` describes current handler-local packing,
and `aot/KERNEL_STORAGE.md` separates optimized storage from `-O0` homes.
Their dated measurement sections do not supersede current validation.
When an older layout/bring-up note conflicts with a current topic reference,
check the named source owner and correct the reference; do not combine the
two contracts or implement the old plan by assumption.

The following files are historical plans/worklogs/reports, retained in place
so existing links remain useful:

- General cleanup/parity: [cleanup.md](cleanup.md),
  [cleanup-2026-11.md](cleanup-2026-11.md),
  [ecma-parity-work.md](ecma-parity-work.md),
  [ecma-node-parity-cleanup.md](ecma-node-parity-cleanup.md).
- Storage and build measurements: [MEMORY_REDUCTION.md](MEMORY_REDUCTION.md),
  [property-reference-cutover.md](property-reference-cutover.md),
  [apply-bringup-notes.md](apply-bringup-notes.md),
  [self-build-memory-2026-11-16.md](self-build-memory-2026-11-16.md),
  [test262-kernel-optimization.md](test262-kernel-optimization.md).
- Later dated implementation/measurement work: [JSON bring-up](json-bringup.md),
  [Function.arguments](function-arguments-compatibility.md),
  [allocation-driven growth](allocation-driven-heap-growth.md),
  [ECMA execution](ecma-execution-batch164.md),
  [frontend throughput](frontend-throughput-cleanup.md),
  [rejected nested recycling](scoped-compiler-temporaries.md),
  [Typescript RSS diagnosis](typescript-rss-investigation.md),
  [exact growth tracing](heap-growth-tracing.md),
  [Node build memory](node-build-memory.md), and
  [Node heap profile](node-heap-profile.md). These are receipts for their
  stated source checkpoints, not automatic measurements of later code.
  The [full-cycle report](isfinite-full-validation.md) is the latest
  completed validation record, including its watchdog/performance qualifications.
  The scratch-pool report is an older measured checkpoint; its implementation reference is
  [compilation.md](compilation.md).
- Debug plans/status/measurements: [kernel-debug-plan.md](kernel-debug-plan.md),
  [kernel-debug-status.md](kernel-debug-status.md),
  [kernel-debug-benchmarks.md](kernel-debug-benchmarks.md),
  [kernel-debug-exe-acceptance.md](kernel-debug-exe-acceptance.md),
  [kernel-debugger-plan.md](kernel-debugger-plan.md),
  [kernel-debugger-status.md](kernel-debugger-status.md).
- Container/platform investigations: [snapshot-executable-validation.md](snapshot-executable-validation.md),
  [windows-snapshot-plan.md](windows-snapshot-plan.md),
  [windows-xp-smoke.md](windows-xp-smoke.md),
  [cscript-bootstrap-benchmark.md](cscript-bootstrap-benchmark.md).

Do not keep appending new “current status” paragraphs ahead of older competing
ones. Change the current reference when implementation changes, then link a
dated validation report with exact scope. Keep future proposals labeled as
such. Verify relative links and distinguish a source API from developer-only
tooling. No system-specific absolute paths or build-directory names belong in
the deterministic artifact contract.
