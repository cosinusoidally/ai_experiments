# Node snapshot-build memory measurements, 2026-12-12

Historical controlled comparison: "current" below means d081a7f/contract 163,
not the latest checkout. It remains evidence about V8 working-set variation,
not a new default flag or an explanation of every later peak. Latest ordinary
Node build: **6.03 s / 317644 KiB**. See
[current four-host memory](self-hosting.md#build-memory-and-resource-limits)
and [accepted receipts](compiler-scratch-ownership.md).

## Findings

The previously reported 319216 -> 328532 KiB Node build peak was one run of
each revision, not a reproducible 9-MiB increase isolated to guest heap growth.
Fresh ordinary runs have overlapping ranges and paired differences of both
signs. Their means differ by 2910 KiB (about 2.84 MiB / 0.9%); this sample
does not establish either exact parity or a causal small regression.

The Node build's peak is primarily a **host build working-set/headroom**
problem. It occurs during standalone preparation and snapshot writing. The
target guest heap is small and equal between versions, rather than showing
the hundreds-of-MiB fit-driven growth found when the compiler itself runs
inside the guest VM. Default V8 young-generation expansion is a substantial,
experimentally demonstrated contributor to process RSS.

No production VM, allocator, build flags or defaults were changed. Only an
optional Node observer and this report were added. The smaller-young-space
probe below is a diagnostic, not an accepted new default or universal tuning
recommendation.

## Setup and ordinary builds

Host: Node **v24.14.1**, x64. Baseline source: **56a6250**, native contract 162;
current implementation: **d081a7f**, contract 163. Baseline was extracted
from Git into ignored artifacts, not a backup checkout. Both use the same
Node executable, default V8 settings, no seed/native cache, and ordinary
`guest_runner.js --vm-native --snapshot FILE`. Heavy jobs are serial.

GNU time measured uninstrumented builds in an old/new/new/old/old/new/new/old
order. These builds did **not** preload the observer or expose/force GC.

| Run order | Revision | Peak RSS KiB | Wall seconds |
| ---: | --- | ---: | ---: |
| 1 | old | 316560 | 6.65 |
| 2 | current | 330036 | 5.65 |
| 3 | current | 323224 | 6.23 |
| 4 | old | 325992 | 5.64 |
| 5 | old | 322020 | 5.64 |
| 6 | current | 315856 | 5.97 |
| 7 | current | 326832 | 5.68 |
| 8 | old | 319736 | 5.73 |

- Old range: **316560–325992 KiB**, mean **321077 KiB** (313.55 MiB).
- Current range: **315856–330036 KiB**, mean **323987 KiB** (316.39 MiB).
- The four adjacent pairs have current-minus-old differences of +13476,
  -2768, -6164 and +7096 KiB. This is not a stable +9316-KiB result.

Receipts: artifacts/node-rss-measurements/plain-*.{log,time.json,snap}.

## Where the default build peaks

The optional observer records process RSS/high-water RSS, V8 heap/space/code
statistics and Node buffer/external accounting at natural progress messages.
It observes runtime destruction to count actual target-heap pages, without
holding VM objects alive, changing allocation operations or forcing collection
during the build. It restores console/module-loader hooks afterward.

Representative **current** run, target-new.jsonl; MiB rounded:

| Boundary | RSS | V8 used heap | V8 physical heap statistic | All ArrayBuffers |
| --- | ---: | ---: | ---: | ---: |
| Before JS execution-kernel compilation | 117.5 | 38.4 | 61.4 | 0.07 |
| After JS execution-kernel compilation | 129.3 | 52.6 | 73.2 | 0.07 |
| After x86 assembly | 184.6 | 89.5 | 123.1 | 0.07 |
| Before standalone preparation | 196.5 | 42.8 | 125.2 | 1.24 |
| After standalone preparation | 306.8 | 106.4 | 216.1 | 9.26 |
| After snapshot writing | **314.1** | **110.9** | **216.8** | **17.35** |
| After cleanup and explicit post-build GC | 278.5 | 13.8 | 144.6 | 0.02 |

This refines the earlier explanation: compiling the additional JS backend
does cost memory, but **it is not the peak stage**. The larger rise happens
later. Snapshot writing adds about 8.1 MiB of ArrayBuffer storage in this
representative run, consistent with constructing the serialized image.

At snapshot completion, V8 new_space reports **128 MiB physical/committed**
but only **24.6 MiB used**. Even after the diagnostic post-build collection,
new_space still reports 128 MiB, with about 1.4 KiB used. The post-build
drop in used heap shows that much of the build working data is temporary;
remaining RSS must not be called live application objects or a proven leak.

V8 physical/committed figures are **V8 accounting**, not a complete Linux
per-VMA resident attribution. ArrayBuffers are a subset of external memory;
code/space statistics overlap other V8 totals. Do not sum these columns or
pretend they fully account for RSS. Remaining native/allocator/residency costs
have not been attributed to individual malloc arenas or object constructors.

## Actual target guest heap

At the existing runtime cleanup boundary, both old and current builds have:

- **115 allocated 64-KiB guest-memory pages: 7536640 bytes (7.1875 MiB).**
- Logical heap limit **67108864 bytes (64 MiB)**.
- Maximum allocation limit **536870912 bytes (512 MiB)**.
- Final recorded bump: old **7448624**, current **7449088** bytes.

Node represents this heap using lazily allocated Buffer pages; it does not
allocate the entire reservation densely. Parser/compiler build objects run
as ordinary V8 objects in a Node bootstrap. In a self-hosted build those same
build operations run as guest code and their objects consume the **outer
guest heap**, where the growth-policy improvement applies directly. This
distinction, plus the actual small target-page count, explains why reducing
self-hosted compiler RSS does not imply an equivalent Node build reduction.

This records the target at cleanup, not a sampling guarantee that every
temporary allocation of every kind was captured during every phase.

## Causal V8-headroom probe

One further build per revision used the same observer with only the process
flag `--max-semi-space-size=16` added. Installed Node's `--v8-options` confirms
the flag and its semantics. No VM maximum, source, workload or output changed.

| Revision | Default profiled peak RSS KiB (two runs) | Young-limit probe peak KiB |
| --- | --- | ---: |
| Old | 321860 / 339024 | 214444 |
| Current | 320616 / 328900 | **218004** |

The probe reduces reported new_space capacity from **128 to 32 MiB**.
Current peak becomes about **212.9 MiB**, roughly 100–108 MiB below the two
default profiled runs. This is direct evidence that a substantial part of
default Node peak is host-engine allocation/GC headroom, not the guest
allocator requesting hundreds of MiB. Smaller young space also changes
collection timing, so this is not exact one-for-one RSS page attribution.
No default setting was changed. These are instrumented diagnostic builds,
not a sufficient performance study to recommend the flag universally.

No collection is forced until the snapshot has been written and ordinary
cleanup completed. Post-build forced GC cannot reduce the already recorded
high-water peak. The original plain series remains the primary old/current
RSS comparison; instrumentation can alter timing and collection decisions.

## Reproducibility and output identity

The tool is guest_vm/tools/profile_node_build_memory.js, a Node-only optional
preload using built-in fs/v8/module APIs. It is not a guest runtime dependency
and is not loaded by normal builds. No Python, npm, downloads, extra build
threads or external test/source changes.

Example from the source directory being measured (use fresh paths):

```sh
GUEST_VM_NODE_MEMORY_LOG=artifacts/build-memory.jsonl \
  node --expose-gc --require ./guest_vm/tools/profile_node_build_memory.js \
  guest_runner.js --vm-native --snapshot artifacts/build-memory.snap
```

Omit --expose-gc to omit the final explicit-GC probe. For the capacity control,
add --max-semi-space-size=16; this is not automatically applied by the tool.
An absolute preload path computed at invocation permits the same observer
to inspect an archived revision without hardcoded system paths in the tool.

All **16 outputs** (eight plain, four phase profiles, two young-space controls,
two target-page profiles) remain byte-identical **within their own revision**:

- Eight baseline outputs: SHA-256
  `9f2c3fe0bef2e20b13f86f46705c0124897144dfc7581c5caa2d15d01a83f587`.
- Eight current outputs: SHA-256
  `69657f014442cb8efcca69f5fa8b0cb91d0d91604ed5f442a918e318bb215ab6`.

Both hashes also match the preceding accepted snapshots. Old and current
are not expected to match each other because the native implementation and
contract differ. Raw JSONL/profile logs live in the ignored measurement
directory. No production implementation changed, so existing corpus/demo
results were not needlessly rerun or relabeled as fresh.

## Conclusion and next investigation

There is no isolated, repeatable 9-MiB guest-allocation regression demonstrated
for Node. There is a large measured host-build peak, a 128-MiB V8 young-space
capacity and temporary build data, with only about 7.19 MiB of target heap at
cleanup. Reducing Node peak should focus on temporary allocation/lifetime
during standalone preparation and serialization, plus evaluating host GC
headroom. Allocation-stack/retainer profiling would be needed before assigning
exact MiB to ASTs, IRs, source strings or individual constructors; these phase
measurements deliberately do not invent that attribution.
