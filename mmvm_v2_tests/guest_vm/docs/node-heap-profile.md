# Node snapshot-build heap profile

Measured 12 December 2026, Node v24.14.1, contract 163. This is an investigation,
not a VM policy change. See [ordinary build RSS measurements](node-build-memory.md).

These diagnostic allocations/peaks belong to that dated, instrumented source
build. They are not new measurements of 45cd37b; current uninstrumented host
peaks and measurement limits are in [build memory](self-hosting.md#build-memory-and-resource-limits).

## Live storage after preparation

The built-in V8 heap snapshot was taken after standalone preparation, before
image writing. Taking it forces GC. Its 676,753 nodes account for **82.04 MiB
of self sizes**, including external ArrayBuffer storage. This is not RSS.

| Nonoverlapping category | MiB |
| --- | ---: |
| Array backing stores | 26.62 |
| Flat strings | 20.62 |
| V8 code and associated metadata | 8.87 |
| Native storage, almost entirely ArrayBuffer backing | 8.33 |
| Concatenated-string nodes | 6.47 |
| Objects, headers and inline fields | 6.32 |
| Object shapes | 2.39 |
| Hidden nodes | 1.21 |
| Sliced-string nodes | 0.66 |
| Closures | 0.53 |
| Remaining categories | 0.02 |

Strings total **27.76 MiB**. Rope/slice self sizes do not count referenced
characters again. Array storage includes 21.86 MiB of elements and 4.40 MiB
of property backings. Array object headers add 2.07 MiB, already in objects.

Strong-reference paths identify specific owners:

- `runtime.nativeInterpreter.nativeResult.bytes`: **6.63 MiB** in one array
  backing. This is the host array representation, not executable code size.
- `nativeResult.symbols`: **1.50 MiB** property backing.
- `runtime.stringAddresses` and `runtime.decodedStrings`: **0.75 MiB each**
  in property backings, excluding keys and values.
- `runtime.programMetadata` and `runtime.programMetadataInterns`:
  **0.188 MiB each** in property backings.
- `nativeResult.registerAllocation.copyInt32ArrayIntrinsicKernel.edi` reaches
  a sliced/concatenated string with a **1.14 MiB parent**: metadata can retain
  a large backing through a small view.
- Node's `native_interpreter.js` module source occupies **1.13 MiB**;
  generated JS execution-kernel source occupies **1.00 MiB**.
- Program objects retain bytecode and location tables. There are 8,920
  `PagedTable` and 2,993 `SourceLocationTable` objects.

These are individual self sizes and example paths, **not dominator/retained
sizes**. Shared descendants must not be charged repeatedly. Similar-sized
source strings do not alone establish identical contents.

## Temporary allocations

The built-in inspector sampler used 32 KiB sampling and included objects later
collected by major/minor GC. Preparation allocated an estimated **260.92 MiB**,
excluding 11.89 MiB attributed to profiler work. This is allocation volume,
not live storage or peak RSS. Nearest project stack-frame attribution:

| Module | Estimated allocated MiB |
| --- | ---: |
| `compiler.js` | 80.18 |
| `runtime.js` | 35.83 |
| `bytecode_optimizer.js` | 33.57 |
| `parser.js` | 24.96 |
| `bytecode.js` | 23.45 |
| `function_analysis.js` | 20.90 |
| `register_allocator.js` | 17.35 |
| `tokenizer.js` | 14.14 |
| `heap_records.js` | 6.49 |
| Other modules | 4.05 |

Sites include `Compiler.emit` (13.79 MiB), `Compiler.constant` (11.33 MiB),
`register_allocator.pack` (17.10 MiB), `Runtime.internProgramSource`
(13.03 MiB), `op.basicBlockLayout` (9.67 MiB), and optimizer
`rewriteInstructions` (9.49 MiB). Built-in `push`/`slice` also contribute;
their owning module comes from their stack.

The architectural opportunities are compiler/analysis intermediate lifetimes,
machine-code array representation, symbol metadata and source/cache ownership.
This is more specific than attributing everything to ASTs. Function source
must remain available for `toString`; stripping it is not a valid solution.
No production changes have been made here.

## Reproduction and limitations

Run serially from `mmvm_v2_tests`, with fresh artifact names and at least
1 GiB available RAM. Heap dumps themselves increase memory use.

```sh
GUEST_VM_NODE_HEAP_DIR=artifacts/heap-profile \
GUEST_VM_NODE_HEAP_SNAPSHOT=1 \
node --require ./guest_vm/tools/profile_node_build_heap.js \
  guest_runner.js --vm-native --snapshot artifacts/profile.snap

node guest_vm/tools/summarize_node_heap.js \
  artifacts/heap-profile/prepared.heapsnapshot
node guest_vm/tools/summarize_node_heap.js \
  artifacts/heap-profile/after-prepare.heapprofile \
  artifacts/heap-profile/before-prepare.heapprofile
```

Only Node built-ins are used. The inspector session is in-process, without a
listening port or added workers. Neither tool is loaded in ordinary builds.
The analyzer uses V8 metadata field names, omits string contents, and reports
shortest strong-reference paths, not dominators. Raw profiles stay ignored.

The build succeeded and its snapshot SHA-256 matched the unprofiled build:
`69657f014442cb8efcca69f5fa8b0cb91d0d91604ed5f442a918e318bb215ab6`.
Node's `resourceUsage().maxRSS` reached 507,372 KiB **including profiler/dump
overhead**; do not substitute this for ordinary build RSS. The external
process-name monitor selected no process, so it supplies no valid per-process
RSS/swap result for this run. Host monitoring found at least 1.48 GiB available.

No production VM code changed. Full VM suites were not rerun for these
optional tools; build success and snapshot identity were checked.
