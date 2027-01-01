# Exact allocation/growth decisions: Typescript, 2026-12-12

This is the dated diagnostic trace that motivated
[allocation-driven heap growth](allocation-driven-heap-growth.md). Statements
that no production fix was applied refer to this investigation, not the
current source. Later acceptance and resource measurements are in
[validation](validation.md) and [the scratch-pool report](compiler-scratch-ownership.md).

## Scope

This completes diagnosis only. No allocator, GC, array policy, native contract
or heap schema was changed. Normal builds have no additional instrumentation
or overhead. The optional tool reuses the existing kernel debugger, DWARF
variables and named heap-record accessors. Its only inferior writes are the
debugger's temporary software breakpoints, restored while stepping/resuming.
It does not invoke guest helpers, force GC or write heap state.

See [the reciprocal RSS experiments](typescript-rss-investigation.md) for
the independently established growth-factor causality. This follow-up
identifies the exact allocation failures which cause logical-limit growth.

## Tool and invocation

From mmvm_v2_tests, build an **optimized** image with its kernel debug sidecar:

```sh
node guest_runner.js --vm-native -g --snapshot artifacts/growth162.snap
node guest_vm/tools/snapshot_to_exe.js \
  artifacts/growth162.snap artifacts/growth162.exe \
  --debug-info artifacts/growth162.snap.dbg
LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_vm/tools/trace_heap_growth.js \
  artifacts/growth162.exe octane_runner.js Typescript \
  > artifacts/growth162-trace.log 2>&1
```

Use fresh output filenames. No gcc, binutils, C helpers, Python, threads or
VM rebuild is needed. The traced executable must match the checked-out
native_interpreter.js source: source anchors are checked and resolved through
DWARF, not guessed addresses or duplicated numerical line constants.
This tool is Linux/i386-specific and runs directly under the existing js_min
FFI. Node is used above only to build/package the image, not to execute or
supply language support to the traced workload.

The tool emits `HEAP_TRACE` JSON lines mixed with unmodified inferior output:

- `allocation-miss`: the allocator has recorded the request but has not yet
  published the failing guest dispatch frame/PC. Native stack locations are
  authoritative here; it deliberately does not decode a stale guest PC.
- `grow-limit`: entry to the limit-growth function, including inlined sites.
  The native source location distinguishes post-GC no-progress retry from
  the post-GC live-pressure decision.
- `post-collection`: free indexes and live-byte accounting rebuilt, growth
  decisions complete, immediately before incrementing the collection counter.
- `retry-growth-complete`: actual limit after no-progress retry growth.
- `exit`: actual child result and event count.

For a less perturbing trace, place `--growth-only` before the executable.
This retains `grow-limit`, `retry-growth-complete` and `exit`, but omits the
frequent allocation-miss/post-collection stops. It is useful when those stops
change the wall-clock-calibrated workload enough to hide a growth decision.
It still inspects the indexed free spans at a growth stop and changes no
allocator state. Neither mode supplies an unperturbed benchmark score.

Reported fields include request bytes, published tail/limit/maximum, indexed
free bytes/span count/largest span, last post-GC occupied bytes, native
locations and bounded guest call stacks. `collections` is the raw engine
counter; at `post-collection` it has not yet counted that just-finished GC.
The request field at a later growth boundary is the retained request that
caused that collection/retry, not an assertion that allocation still fails
after every successful collection.

Reads use a 64-KiB cache, invalidated at every stop, over the parent's read-only
/proc/PID/mem descriptor. The tool follows indexed free records, not the whole
reserved heap, and bounds events, list traversal, call stacks and wait time.
Invalid metadata/unexpected stops fail explicitly and terminate/reap the child.
`indexedFreeBytes` excludes unpublished arena suffixes, retired small regions
and other unindexed storage; it is not labeled total free heap bytes.

## Full Typescript trace

The default-heap full stock workload passes its correctness checks and exits
zero: **52 trace events**. Receipt: artifacts/growth162-trace.log. The traced
optimized kernel code is byte for byte identical to the ordinary current
build, **833220 machine-code bytes**, verified from each snapshot's declared
code region. The snapshot headers differ because one carries debug metadata.
Tracing perturbs timing: its score is **not** a stock performance comparison.

All recorded calls to growNativeHeapLimitKernel:

| Event | Logical limit before → after (MiB) | Request bytes | Post-GC occupied bytes | Indexed free bytes | Largest indexed span bytes | Decision |
| ---: | --- | ---: | ---: | ---: | ---: | --- |
| 6 | 48 → 72 | 160 | 35090560 | 8037696 | 57184 | Live-pressure threshold, while loading/parsing benchmark sources |
| 21–22 | 72 → 108 | 86344 | 36808400 | 33446968 | 38648 | Same instruction cannot allocate immediately after GC |
| 26–27 | 108 → 162 | 194232 | 53686432 | 51258584 | 86728 | Same instruction cannot allocate immediately after GC |
| 31–32 | 162 → 243 | 436984 | 89566840 | 64936016 | 194408 | Same instruction cannot allocate immediately after GC |
| 36–37 | 243 → 364.5 | 655464 | 123818616 | 109683560 | 291336 | Same instruction cannot allocate immediately after GC |
| **47–48** | **364.5 → 512** | **655464** | **124035728** | **240003784** | **294760** | **Same instruction cannot allocate immediately after GC** |

These are observed growth-function calls from this run, not an assertion
about every earlier bootstrap initialization of the initial logical limit.
No additional post-collection headroom-only limit increase appears between
the logged boundaries in this run.

The first call is the separate live-pressure branch: occupied bytes exceed
two thirds of the 48-MiB limit. The five later calls all take the explicit
post-GC allocation-retry branch, not the live-pressure branch.

### Exact application allocation

Every later call is at guest bytecode PC 76, `SET_PROPERTY`, in
`Scanner.prototype.newLine` in the unchanged external
js_tests/octane/typescript-compiler.js (line 12866 in this checkout):

```js
Scanner.prototype.newLine = function () {
    this.col = 0;
    if (this.mode == LexMode.File) {
        this.line++;
        this.lineMap[this.line] = this.pos + 1;
    }
};
```

The native allocation stack confirms growArrayCapacityKernel calls
reserveNativeAllocationKernel. It is the dense **lineMap backing**, not
Typescript's generated output string, a buffer or the kernel compiler.
For context, 655464 bytes is the 40965-cell backing (24-byte vector header
plus 16 bytes per value cell), following the 27310-cell capacity in the
current growth sequence. These capacities are derived from the shared
growth policy/layout and request size, not claimed as separately sampled
array-local DWARF variables.

### The expansion that explains the RSS difference

1. Event 44: lineMap requests 655464 bytes. The tail is 382205928 against
   the 382205952-byte limit: only 24 bytes remain. The largest indexed free
   span is 219344 bytes. The ordinary allocator fails and collection runs.
2. Event 45: GC leaves 124035728 occupied bytes. The index contains
   **240003784 free bytes across 147335 spans**, largest **294760 bytes**.
   The reclaimed tail is 382205720: only 232 bytes of tail headroom remain.
3. Event 46: the identical 655464-byte request fails again before executing
   another guest instruction. Neither the tail nor any indexed free span
   is large enough. This is a contiguous-fit failure despite abundant
   aggregate free storage, not just an inference from RSS samples.
4. Event 47: nativeExecutionKernel enters the no-progress retry-growth
   branch (source line 15789 in this revision).
5. Event 48: growNativeHeapLimitKernel has increased the limit from
   **382205952 to 536870912 bytes**. Its existing 1.5x logical-limit growth
   would exceed the maximum, so it clamps to 512 MiB: **147.5 MiB** more
   allocation headroom for a roughly 640-KiB request.
6. Event 49: later allocations have consumed that new tail, reaching
   536870752. Thus the new allowance really is used; merely granting a
   virtual limit is not itself being mistaken for RSS. Subsequent GC makes
   much of that space reusable without removing its resident pages.

The occupied graph at the decisive retry is about 118.3 MiB, well below
the two-thirds live-pressure threshold for 364.5 MiB. The trace therefore
rules out that threshold as the immediate cause of the final expansion.

## Validation and stopping point

- Full stock Typescript passes under tracing; no free-index inspection error.
- Hello passes with a clean zero-event exit (no unnecessary /proc open).
- Existing bounded GC workload and object-operations integration are checked
  separately; their receipts are artifacts/growth162-gc-trace.log and
  artifacts/growth162-object.log.
- Working VM/compiler/demo/test-suite sources and allocation/GC policy are
  unchanged. No full ECMA/Test262/Octane rerun is implied by this tool-only
  addition; the preceding complete correctness receipts retain their scope.

Stop here as requested. Any allocator, GC or array-growth fix is future work.
