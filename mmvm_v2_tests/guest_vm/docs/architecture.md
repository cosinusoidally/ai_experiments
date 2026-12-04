# Architecture and source map

Current reference, audited 2026-12-04 (native contract 153). Read
[the API](api.md) for supported entry points and
[the issue map](documentation-map.md) for incomplete migrations. The execution
paths below coexist today; the diagram is not a claim of completed convergence.

## Three meanings of “host”

Distinguish these before debugging or changing a boundary:

- **Bootstrap JavaScript host:** Node or js_min, when running `guest_runner.js`
  to construct an embedded runtime or build an image.
- **Embedder:** code scheduling `Execution` objects, providing callbacks and
  source readers. In a standalone process the runner/embedder is itself
  guest JavaScript; it is not a JavaScript service in `js_runner.c`.
- **Native platform:** libc and operating-system services reached through
  FFI. Direct guest FFI does not imply an outer-JavaScript callback.

“Self-hosted” means the implementation's JavaScript modules execute as guest
code when rebuilding the VM. It does not mean the i386 machine-code dispatch
loop interprets itself, or that every JavaScript implementation module has
been AOT-compiled. The kernel compiler AOT-compiles selected low-level
functions; the guest interpreter executes the remaining implementation JS.

## Layers

```text
Application / self-hosted VM implementation modules
                  |
        tokenizer -> parser -> compiler -> verifier
                  |
            guest register bytecode
                  |
     +------------+----------------------+
     |                                   |
portable Execution adapter      compiled kernel interpreter
and Runtime semantics           (shared IR -> JS or i386)
     |                                   |
     +------------- guest heap ----------+
             named record accessors
                  |
        LinearMemory -> HostMemory / native memory
                  |
             FFI / libc / OS
```

The arrows are not all required runtime callbacks. The i386 interpreter can
execute bytecode calls, allocation, collection and supported intrinsics
without returning to the portable adapter. The adapter remains important in
embedding mode when a native operation declines a case or a host callback is
requested. A standalone bootstrap handles native engine exit reasons without
an outer JS interpreter.

## Runtime, context and execution

[`vm.js`](../vm.js) exports the convenience `VM` constructor and the
`JSRuntime`, `JSContext`, `Execution` and `Frontend` properties. A `JSRuntime`
owns a semantic [`Runtime`](../runtime.js), the heap, atom/metadata tables,
built-ins, native engine and registered contexts. `VM` creates one runtime
and one context and delegates methods to them.

A `JSContext` owns a context record and a global object and can have one
active execution through this API. Its initial globals are shallow-copied
from the runtime template: global bindings can diverge, but Math, constructors
and built-in prototypes are shared. `shareGlobalObject` can deliberately
share the global itself. Do not promise realm isolation based solely on
`createContext()`. A separate runtime is the clear isolation boundary for
guest-owned state; neither runtime is a security sandbox when FFI is exposed.

An `Execution` owns the resumable call stack, pending embedding call and
instruction accounting. In portable mode it also has JS frame/register
arrays. In native mode heap frames/register cells are authoritative while
the kernel is running. Published roots tie all of these layers together.
Objects/functions can outlive the embedding context handle that created
them. A reachable function retains its home context; destroying a context
unregisters/aborts its embedding execution, not all reachable objects.

## State authority

| State | Authority | Derived or temporary views |
| --- | --- | --- |
| Object properties, array contents, closures, program graph | Traced runtime heap records and owned backing payloads | Embedding handles, decoded text, descriptor/slot caches |
| Running native activation | Published heap FRAME/environment/register/handler graph | Portable materialized frames used at a handoff; CPU locals while inside a safe transaction |
| Free spans | Allocator currently owning the regions, with explicit handoff | Portable mirrors and collector scratch certificates, invalidated when their domain changes |
| Compiled kernel | Shared source/IR emitted as JS or i386 | Optional build IR, source provenance and DWARF; not application bytecode |
| Process services | Live startup bindings and OS resources | Deferred symbol identities in a cross-build; never valid captured process addresses |

“Independent guest heap” does not mean bootstrap code has no host allocations.
An embedding build still has host JS parser/compiler objects, handles and weak
indexes. Their existence must not become the authority for standalone object
lifetime or language state. During a genuine self-build those implementation
objects execute as guest objects in the launching runtime; the new target
runtime's linear memory is a separate allocation domain.

## Supported execution configurations

| Configuration | Dispatch | Platform boundary |
| --- | --- | --- |
| `new VM()` on Node | portable JS interpreter by default | explicit embedder callbacks; no real raw FFI |
| `nativeInterpreter: true` on Node | generated JS for the kernel IR | emulated linear memory, not x86 execution |
| `nativeInterpreter: true` on js_min | AOT i386 kernel plus embedding adapter | js_min provides raw FFI for construction/embedding |
| `js_runner.exe IMAGE program.js` | image's i386 kernel and guest runner | direct guest FFI; C only maps image and passes argc/argv/dlsym |

`threadedCompile` selects an older structured JavaScript compilation path,
not OS threads. It is distinct from the kernel interpreter and from compiling
the application's bytecode into machine code. The CLI defaults differ from
the bare constructor: see [maintenance](maintenance.md).

## Source map

| Area | Main files and responsibility |
| --- | --- |
| Entry/API | `guest_vm.js` single shell loader; `vm.js` runtime/context facade |
| Language front end | `tokenizer.js`, Unicode data, `parser.js`, `compiler.js`, `function_analysis.js`, `register_allocator.js`, `bytecode_optimizer.js`, `verifier.js` |
| Portable execution | `interpreter.js` scheduling/frames/fallback; `runtime.js` semantics, roots, metadata and built-in construction |
| Heap | `host_memory.js`, `linear_memory.js`, `heap.js`, `value_cell.js`, `heap_records.js` |
| Shared low-level operations | `property_storage_kernel.js`, `string_key_kernel.js`, `object_operations_kernel.js`, `lexical_environment_kernel.js`, `memory_transfer_kernel.js`, `native_free_index_kernel.js`, `number_format_kernel.js` |
| Shared semantic policy | `property_semantics_kernel.js`, `indexed_view_policy.js`; `property_operations_runtime.js` supplies callback-bearing guest continuations |
| Shared representations | `string_hash.js`, `program_storage_kernel.js`, `program_debug_layout.js`, `aot/standalone_format.js`; named exports, not copied call-site literals |
| AOT | `aot/kernel_compiler.js`, `kernel_slots.js`, `backend_js.js`, `backend_x86.js`, `x86_assembler.js` |
| Native engine/collector | `aot/native_interpreter.js`, `heap_sweeper.js`, `free_index_kernel.js`, `record_initializer.js` |
| Guest libraries | `array_runtime.js`, `function_runtime.js`, `object_runtime.js`, `math_runtime.js`, `number_runtime.js`, `regexp_runtime.js`, `buffer_runtime.js`, shared `json.js` |
| Binary/platform facilities | `binary64.js`, `buffer.js`, `typed_array.js`, `date.js`, `error.js`, `host_ffi.js` |
| Self-hosting | `self_hosted_frontend.js`, `standalone_source_runner.js`, `standalone_test262.js`, `node_environment.js` |
| Outer project | `guest_runner.js`, `js_runner.c`, `node_compat/`, external-corpus runners and demos |

Windows packaging adds `tools/windows_platform.js` and `windows_network.js`
at the platform boundary; WSH adds a build-host adapter and emulated memory,
not another VM. `tools/snapshot_to_exe.js` selects ELF/PE containers around
the same snapshot. Debug metadata and the custom debugger are separate
consumers; neither is required to execute a normal image.

There is deliberate overlap between portable semantics, guest-library
algorithms and native intrinsics. A change to one path is not automatically a
change to the others. Intrinsic IDs in `native_intrinsics.js`, record contracts
in `heap_records.js`, and tests connecting both backends are the coordination
points. The implementation still has transition-era metadata tables and
legacy property layouts; the documentation must not present migration plans
as completed work.

The shared property-operations module now owns native key/index classification,
primitive name resolution and membership alongside wrappers/descriptors.
Named membership reuses the guarded packed/linked own-entry lookup; it does
not maintain a second name-scan implementation. The interpreter supplies
numeric formatting/allocation dependencies through the existing compiled
function graph. Callback-bearing opcode coercion remains separate work.

Migrated property instruction operands use a compiler-checked accessor whose
representation comes from the bytecode schema, rather than a caller-selected
register scale. Other instruction families retain legacy accessors during the
staged migration. See [the current cleanup log](cleanup-2026-11.md) for precise
scope, measured acceptance and remaining work.
