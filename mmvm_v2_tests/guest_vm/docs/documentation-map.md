# Documentation ownership and outstanding design work

Audit baseline: 2026-12-04, implementation `0ca023f`, native contract 153,
completed validation report `729f6c5`. This page is a current issue/source map,
not an authorization to implement new features. This audit changes documents
only. It does not rerun suites or change their accepted results.

## Which document is authoritative?

The [index](README.md) routes readers to current topic references. Source
exports are authoritative for machine layouts; the prose explains their
ownership, algorithms and constraints. A dated report establishes what was
actually measured, not what every later version must pass.

| Question | Current reference | Implementation owners |
| --- | --- | --- |
| Runtime/context/execution API | [api.md](api.md) | `vm.js`, `interpreter.js`, `runtime.js` |
| Values, records and field access | [data-structures.md](data-structures.md) | `heap_records.js`, `value_cell.js`, `heap.js`, `linear_memory.js` |
| Packed/linked property lookup | [property-unification.md](property-unification.md) | `property_storage_kernel.js`, `string_key_kernel.js`, `heap_records.js` |
| Descriptors/coercion/guest continuations | [semantic-unification.md](semantic-unification.md) | `property_semantics_kernel.js`, `object_operations_kernel.js`, `property_operations_runtime.js`, `object_runtime.js`, `vm.js` |
| Activation, with, eval and argument aliasing | [execution-and-gc.md](execution-and-gc.md), [with-references.md](with-references.md), [call-setup-refactor.md](call-setup-refactor.md) | `lexical_environment_kernel.js`, `function_analysis.js`, `compiler.js`, `aot/native_interpreter.js` |
| Allocation, tracing and index authority | [execution-and-gc.md](execution-and-gc.md) | `heap.js`, `heap_records.js`, `native_free_index_kernel.js`, `aot/heap_sweeper.js`, `aot/free_index_kernel.js` |
| String representation/hash | [data-structures.md](data-structures.md#strings-and-interning) | `string_hash.js`, `string_key_kernel.js`, `heap_records.js`, `runtime.js`, `aot/native_interpreter.js` |
| Numbers / regex / String methods | [number-conversion.md](number-conversion.md), [regexp-and-string.md](regexp-and-string.md) | `number_format_kernel.js`, `number_runtime.js`, `regexp_parser.js`, `regexp_runtime.js`, `string_runtime.js` |
| Parsing, bytecode and optimizing metadata | [compilation.md](compilation.md) | `tokenizer.js`, `parser.js`, `bytecode.js`, `compiler.js`, `register_allocator.js`, `bytecode_optimizer.js` |
| Kernel dialect / IR / machine code | [compilation.md](compilation.md#kernel-javascript-to-shared-ir) | `aot/kernel_compiler.js`, `aot/kernel_slots.js`, `aot/backend_js.js`, `aot/backend_x86.js`, `aot/x86_assembler.js` |
| Generic image and actual self-build | [self-hosting.md](self-hosting.md) | `guest_runner.js` (project root), `node_environment.js`, `self_hosted_frontend.js`, `standalone_source_runner.js`, `aot/backend_x86.js` |
| ELF/PE containers | [snapshot-executable.md](snapshot-executable.md), [windows-snapshot.md](windows-snapshot.md) | `tools/snapshot_exe_io.js`, `tools/snapshot_exe_elf.js`, `tools/snapshot_exe_pe.js`, `tools/snapshot_launcher.js`, `tools/windows_platform.js` |
| Debug information / debugger | [kernel-debugging.md](kernel-debugging.md), [kernel-debugger.md](kernel-debugger.md) | `aot/kernel_sources.js`, `aot/kernel_debug_locations.js`, `aot/kernel_dwarf.js`, `debugger/` |
| Platform/environment services | [shell.md](shell.md), [windows-networking.md](windows-networking.md), [wsh-build.md](wsh-build.md) | `shell_command_line.js`, `shell_ctypes.js`, `node_environment.js`, `tools/windows_network.js`, `tools/wsh_runner.js`; shared `node_compat/` in project root |
| What passes and how to measure it | [validation.md](validation.md), [maintenance.md](maintenance.md) | Existing corpus wrappers and `tests/` / `tools/` acceptance drivers |

Paths in the final column are relative to `guest_vm/` unless stated otherwise.
They identify responsibility, not a supported list of modules to load by hand.
Use the single `guest_vm.js` entry point. A new field/accessor must update its
construction, both tracing paths, mutation invalidation, snapshot treatment,
diagnostics and compatibility version together.

## Current architectural limits

These are implementation limits and maintenance risks, not claims of newly
observed regressions or a list of approved changes for this docs-only phase.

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
7. **Bytecode optimizer control-flow work is incomplete.** Handler-local
   single-definition register packing is implemented. Named, constant and
   cross-block values stay pinned; actual `with` programs remain conservative.
   A shared full CFG enabling all optimizer passes across exception handlers
   is a proposed next step, not a landed feature. Do not describe local packing
   as unrestricted optimization of every try/catch/finally program.
8. **Resource bounds are not RSS caps.** Linear reservation, external backing
   budgets, collector workspace, native code and bootstrap-host objects have
   different accounting. WSH source construction still needs about 1.13 GiB
   resident memory in the measured run. Lower image size does not imply lower
   peak bootstrap memory; no compression or moving collector is implemented.
9. **String/number/RegExp work is not finished.** Weak embedding interning
   does not canonicalize all native results. Native substring/substr currently
   retain slice backings, so a tiny result can keep a large parent alive; the
   independent character-descriptor path does not solve that general policy.
   RegExp is a guest matcher, not a host-engine proxy, but full stock RegExp
   is slow. Date and Unicode/locale
   gaps remain; general giant-string native overflow handling and some radix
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

## Checks for this documentation revision

This was a documentation-only audit: no implementation, harness, demo or
generated artifact was changed, and no build or full corpus sweep was run.
Current status figures are attributed to the completed reports above, not
new measurements. The six fenced JavaScript examples in this directory were
parsed with the existing guest parser; the two complete callback/scheduling
API examples also executed successfully under Node. Relative Markdown links
and heading targets were checked, and `git diff --check` was clean. These
checks validate the documentation/examples, not additional VM compliance.
