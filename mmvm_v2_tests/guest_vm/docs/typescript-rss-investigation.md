# Typescript RSS increase: diagnosis, 2026-12-12

Historical diagnosis of contracts 153/162, not the current memory baseline.
This investigation deliberately applied no production fix. The subsequent
[allocation-driven growth change](allocation-driven-heap-growth.md) retains
1.5x array growth while changing post-GC headroom requests. The latest full
stock Typescript run is **1343 / 292448 KiB**; see
[current accepted measurements](compiler-scratch-ownership.md#full-stock-octane).
Keep the causal counterfactuals below, but do not quote their 522-MiB peak as
the present implementation's measured peak.

## Finding — no fix applied

The increase from approximately 374 MiB to 522 MiB peak RSS is triggered by
the array backing growth change in **b5772ec**: grownArrayCapacityKernel
changed from doubling capacity to adding half the capacity (1.5x growth).
The intent was to reduce unused tagged-cell capacity for large arrays.
For the Typescript allocation pattern, its interaction with the existing
non-moving allocator and collection/growth policy instead increases heap
high-water residency. This is not introduced by Function.arguments.

Working VM sources were not modified. Counterfactual changes were confined
to ignored, archived diagnostic source copies under artifacts/. They are
experiments, not accepted builds, compatibility fixes or a recommendation
to revert the growth factor without broader testing.

## Controlled evidence

Temporary artifacts had been cleared, so both implementations were rebuilt
from source. Baseline: 0ca023f, contract 153, the handler-packing checkpoint
used by the historical stock report. Current: 56a6250, contract 162. All
four processes ran serially, at default heap settings, from the same test
directory against the unchanged external Octane Typescript benchmark.

| Implementation | Array backing growth | Maximum sampled RSS KiB | Maximum sampled heap tail bytes | Result |
| --- | --- | ---: | ---: | --- |
| Contract 153, unchanged | 2x | 383100 | 382205912 | PASS, exit 0 |
| Contract 162, unchanged | 1.5x | 534220 | 536870600 | PASS, exit 0 |
| Contract 162, diagnostic single-line change | 2x | 383244 | 382205888 | PASS, exit 0 |
| Contract 153, diagnostic single-line change | 1.5x | 534136 | 536870632 | PASS, exit 0 |

In each diagnostic copy, the only change relative to that revision was
`var growth = capacity;` versus `var growth = capacity >>> 1;` inside
grownArrayCapacityKernel. The reciprocal experiments both remove and
reintroduce essentially the full RSS difference. Other intervening changes
are not required to reproduce it.

RSS here is **maximum sampled process residency**, not GNU time's VmHWM.
The existing read-only profile_process_memory.js supervisor briefly stops
the child every five seconds and at output/exit to inspect record headers
and pagemap presence. It does not force collections, modify heap records,
change workloads or read the whole reserved arena. Its measured residency
reproduces the prior uninstrumented peak closely (383032 and 534084 KiB).
Profiler timings and resulting scores are perturbed and are not new stock
performance comparisons. All four full stock workloads retain their
correctness checks and complete successfully.

## Where the memory goes

At the final samples of the two unchanged builds:

| Quantity | Contract 153 | Contract 162 |
| --- | ---: | ---: |
| Linear-heap resident KiB | 373264 | 524304 |
| Outside-linear-heap resident KiB | 9836 | 9916 |
| Occupied record bytes, including not-yet-collected garbage | 225793032 | 215149760 |
| Free record/arena bytes | 156412656 | 321720296 |
| Largest sampled post-GC occupied byte count | 154545792 | 154593024 |
| Completed native collections | 21 | 20 |

The extra process residency is almost entirely inside the linear heap:
151040 KiB there versus only 80 KiB outside. The recorded high-water tail
changes from roughly **364.5 MiB** to the **512-MiB guest allocation limit**.
That is about 147.5 MiB more touched heap address range, matching the RSS
increase. The larger virtual reservation is present in both versions; it
is not newly reserved virtual memory being mistaken for resident memory.

Current ends with *less* occupied record space in the sampled heap and
about 165 MB more free space. Its largest sampled post-GC occupied graph
is almost identical to baseline. External buffer backing bytes are zero
at both final samples, and the collector workspace has only 16384 resident
bytes in each. Thus the extra RSS is not explained by a correspondingly
larger live application graph, external buffers, kernel code or collector
workspace. This investigation is not a proof against every possible VM
leak; it isolates this particular difference.

## Mechanism and limits of the diagnosis

Follow-up: [exact heap-growth trace](heap-growth-tracing.md) now identifies
the decisive request and branch. Scanner.lineMap needs a 655464-byte backing;
after GC, 240003784 indexed free bytes exist but the largest span is 294760.
The same request fails immediately after GC, selecting retry growth from
364.5 to 512 MiB. No policy fix has been applied. The initial sampling limits
below describe what the earlier reciprocal experiments established alone.

Array growth allocates and copies a new tagged-cell backing unless existing
record slack or frontier extension can satisfy it. Smaller growth steps
reduce per-backing slack, but require more backing replacements for a
growing array and change allocation sizes, hole reuse and collection timing.
In a non-moving heap these are not interchangeable effects: total free
bytes do not guarantee a usable contiguous allocation span.

The native allocator selects reclaimed regions or uses the tail; collection
rebuilds the free-region index. The dispatcher increases the logical heap
limit when allocation still cannot proceed immediately after collection,
and also when the post-GC occupied graph exceeds its live-pressure threshold.
The altered backing sequence changes that feedback during repeated
Typescript compilations. Current reaches a larger tail and touches more
pages, although later collections reclaim much of their record storage.
Reclaiming a record makes it available for reuse; it does not unmap that
interior part of the reserved heap or remove its resident pages.

The samples establish the changed high-water extent, large reclaimed
interior storage and reciprocal growth-factor causality. They do **not**
log every allocation miss or identify a single exact growth-triggering
request. Do not describe fragmentation alone, rather than its interaction
with GC timing and growth policy, as separately proven by these samples.

Relevant implementation:

- heap_records.js: grownArrayCapacityKernel (shared growth policy).
- aot/native_interpreter.js: growArrayCapacityKernel (slack/frontier/copy).
- native_free_index_kernel.js: takeNativeFreeRegionKernel and
  activateNativeFreeRegionKernel (contiguous reclaimed-region selection).
- aot/native_interpreter.js: reserveNativeAllocationKernel,
  nativeExecutionKernel and growNativeHeapLimitKernel (allocation retry,
  collection and logical-limit growth).

## Receipts and reproduction

Ignored raw prefixes: artifacts/rss153-typescript,
artifacts/rss162-typescript, artifacts/rss162-double-growth-typescript,
artifacts/rss153-half-growth-typescript. Each has a .jsonl memory record
and .log benchmark transcript. Each image has its own source-built snapshot
and packaging/build logs. Diagnostic source copies are also ignored.

Example, from mmvm_v2_tests, after building that matching snapshot/image:

```sh
node guest_vm/tools/profile_process_memory.js \
  --executable artifacts/rss162.exe artifacts/rss162.snap \
  artifacts/rss162-typescript octane_runner.js Typescript
```

Use a fresh receipt prefix, one child at a time. No external test or demo
was edited. No C changes, emulator, extra heap allowance or threads.

Before choosing a fix, evaluate backing growth and the allocator/collection
feedback together against both Typescript and the large-array JSON cases
which motivated the change. Merely restoring doubling here is a useful
causal control, not evidence that it is the best general memory policy.
