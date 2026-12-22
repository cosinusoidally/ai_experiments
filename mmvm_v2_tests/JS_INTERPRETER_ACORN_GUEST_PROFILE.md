# Direct Acorn performance on the native guest VM

22 December 2026. This investigates **Acorn running directly on the guest
executable**, not Acorn interpreted by JS-Interpreter. The comparison host is
Node v24.14.1 **with `--jitless`**. No VM implementation, parser algorithm or
external JS-Interpreter/Acorn source was changed. This is an investigation,
not an accepted VM optimization or a new whole-suite validation cycle.

## Findings

The largest measured problem is repeated full-heap collection of a large
object graph, compounded by temporary-root retention. Once the latter is
avoided by an explicit diagnostic lifetime boundary, general interpreter
dispatch, function calls and named-property operations remain significant.
There is no evidence here that Acorn's grammar algorithm or the regex engine
is the principal explanation. These measurements do not prove asymptotic
complexity, or establish that all input shapes have the same bottlenecks.

The main input is the unchanged `guest_vm/aot/native_interpreter.js`,
**1197746 UTF-16 code units**. Both hosts run the original external Acorn 0.5.0
with `{ecmaVersion: 5, locations: true, ranges: true, sourceFile: filename}`.
This includes ranges as well as locations; JS-Interpreter's own defaults
request locations but not ranges. The diagnostic is therefore a matched
direct-parser workload, not an exact replay of the entire prior loader.
No metadata traversal or AST serialization is inside the parse timers.

## Matched throughput and memory

Fresh two-parse processes, ordinary result-returning caller:

| Measurement | Node `--jitless` | Native guest executable |
| --- | ---: | ---: |
| First parse | 679.866 ms | 6073.330 ms |
| Second parse | 677.674 ms | 8693.335 ms |
| Guest / Node parse ratio | — | **8.93x / 12.83x** |
| Acorn load + input-read setup | 10.397 ms | 1262.848 ms |
| Whole process | 1.51 s | 16.10 s |
| Peak RSS, process time tool | 159276 KiB | 281208 KiB |

The guest process had no mapped swap and no memory-guard failure. Its separate
read-only monitor observed one selected guest process, not several parallel
VMs. The guest command was bounded by a 90-second timeout. These are single
cold-process observations; the two iterations share a VM and library state.

The benchmark drops its `ast` variable before reparsing. That does **not**
guarantee all implementation-level temporary references to the old tree are
dead to the guest collector; the lifetime control below tests that distinction.

## GC counters: the second parse really is spending more time collecting

A separate diagnostic child stops itself immediately before the parse loop
and after each parse. Its parent reads the existing engine record through
`/proc/PID/mem`, using shared record accessors, and resumes it. The stops and
inspection are outside parse timers. There are no heap writes, forced
collections, new threads, threshold changes or raised heap limits.

| Default caller | Parse wall time | Collections during parse | GC wall time | GC fraction | Live bytes at last GC |
| --- | ---: | ---: | ---: | ---: | ---: |
| First parse | 6085.911 ms | 21 | 2503.683 ms | 41.1% | 94.52 MiB |
| Second parse | 8712.791 ms | 16 | 5088.326 ms | 58.4% | 182.14 MiB |

Before parsing, the engine has two collections, approximately 8.16 MiB live
at the last collection and a 512 MiB maximum. GC stress mode is **off**.
After the first parse, the last completed GC spends approximately 179 ms
marking; after the second, approximately 356 ms. The maximum observed pause
grows to approximately 421 ms. The reported live sizes are **last-collection
measurements**, not exact post-parse live sizes or complete object censuses.

The collector runs a full mark, sweep and free-index rebuild. Its pressure
policy in `postCollectionHeapLimitKernel` provides roughly half the live
size as headroom, subject to its minimum and tail/max constraints. Acorn
allocates a growing live AST together with transient frames/objects. Repeated
full tracing revisits this accumulated graph; this is not a tiny young-object
collection. The generic marker also repeats record-type dispatch and checked
edge processing across its graph. Safety checks must not simply be removed.
The counters establish frequency and cost, but do not fully separate pressure
thresholds, fragmented free space and transient allocation traffic as reasons
for that frequency. Allocation-pressure telemetry is needed before changing
policy; the count alone is not proof that one threshold is wrong.

Node's separate CPU-profile/GC-trace run parses in 678.283 / 658.269 ms.
Ten reported scavenge pauses between the setup and final result messages sum
to **126.06 ms**, approximately 9.4% of those two parse times. A later scavenge
and final mark-compact occur after the benchmark result; they are not charged
to that 126.06 ms. The process-wide CPU profile attributes 14.1% to GC,
including activity outside the parse interval. Reported pauses and sampled
CPU self time are different measurements, not interchangeable percentages.

## Temporary lifetime control

`--discard-results` parses and validates the AST inside a short-lived helper;
only scalar summaries escape. This changes benchmark result lifetime, **not
Acorn, the VM or its GC policy**. It is a diagnostic, not an application-side
workaround proposed for the demos/build system.

| Discarding helper | Node `--jitless` | Guest parse | Guest collections | Guest GC wall time | Live at last GC |
| --- | ---: | ---: | ---: | ---: | ---: |
| First parse | 648.005 ms | 6014.892 ms | 21 | 2504.453 ms | 94.43 MiB |
| Second parse | 638.185 ms | **3818.485 ms** | **4** | **638.834 ms** | **96.06 MiB** |

The second guest parse is now approximately **5.98x** Node rather than 12.83x.
Relative to the default caller's instrumented second parse, 4.45 s of the
4.89 s reduction is accounted for by lower GC time. Sampled process VmHWM
drops from 279724 KiB to 155156 KiB in these inspection runs.

Source inspection shows that the marker scans all frame register cells up to
`frameRegisterCount`, rather than a per-PC live-reference map. Clearing a
source-level variable therefore need not clear other temporary register roots
in the same live frame. The near-doubling of the last-GC live graph and its
disappearance at the helper-call boundary strongly implicate this coarse
rooting. **The exact retaining register/edge has not yet been traced**: the
experiment does not claim a complete retention-path proof or an unbounded
leak. It establishes a substantial lifetime-sensitive memory/performance cost.

## Native CPU samples

The existing single-threaded libc `profil` diagnostic samples the compiled
kernel. The parent reads counters while its one child is stopped. Function
percentages are **exclusive sampled PCs**, not inclusive guest-JS function
times; opcode regions are approximate and include nearby dispatch work.
Diagnostic sampling terminates the child after the window, so it is not a
completed correctness run.

| Native region | Default caller, 10 s after 2 s warmup (996 samples) | Discarding helper, 8 s after 8 s warmup (793 samples) |
| --- | ---: | ---: |
| Heap marking | 42.6% | 10.0% |
| Sweep + allocator rebuild | 7.7% | 3.1% |
| Interpreter dispatch kernel | 21.2% | 37.1% |
| Bytecode call + frame entry + return | 8.9% | 17.3% |

In the lower-GC window, named-property helpers and string-key equality remain
visible: cached own lookup 3.9%, key equality 3.7%, named get 3.7%, named set
1.9%, hint lookup 1.9%, hint validation 1.9%, storage lookup 1.3%, plus smaller
helpers. These are distinct sampled functions; do not also add opcode-region
percentages to them. The two windows sample different lifetime phases and
are not a controlled estimate of total speedup from one code change.

The Node jitless profile instead exposes ordinary Acorn work: skipSpace
9.8% self, readToken 7.1%, readWord1 6.4%, finishToken 5.2%, startNode 5.0%,
and other scanner/parser/node-creation routines. These host-level frames are
not directly comparable to the guest's kernel-function categories.

The object representation helps explain why tracing and property access are
costly: ordinary objects have a 32-byte object record, a separate 32-byte
property-storage header, and **32 bytes per capacity slot**, including a
16-byte tagged value plus key/attributes/setter/padding. An eight-slot object
therefore needs 320 bytes for those two records before child records, arrays
or string storage. AST nodes and location objects are numerous. These sizes
are read from the shared layout constants; no per-type heap census or precise
V8-object-size comparison was performed here.

## Recommended general VM work, not implemented in this investigation

1. **Precise temporary roots.** Reuse compiler liveness information at GC-safe
   points, or otherwise retire dead internal temporaries correctly. Preserve
   exception/control-flow, incoming arguments, closure and aliased binding
   roots. Do not recognize Acorn or clear registers indiscriminately.
2. **Reduce full-graph collection work and allocation traffic.** Use the
   measured GC counters to assess policy and transient frame/object costs.
   Organize common marker scans by record kind rather than repeating the
   same generic dispatch per edge, retaining corruption checks. A higher heap
   maximum alone is not a structural fix. No moving collector is proposed.
3. **Compact ordinary object storage and guarded structural access.** Shared
   layouts/value slots could reduce both AST footprint and repeated lookup
   work, but must preserve ES5 descriptors, prototype mutation, insertion
   order and existing correctness. Current key/slot hints are not full shape
   caches. Call/frame setup and dispatch remain independently measurable
   costs after GC improvements; avoid parser-specific native shortcuts.

The initial high-value target is root precision/GC, not an Acorn rewrite or
an optimized regex engine. Even the lower-GC diagnostic remains about six
times slower than jitless Node, so collecting less cannot close the entire
execution-throughput gap by itself.

## Reproduction and receipts

From `mmvm_v2_tests`, original external checkout unchanged:

```sh
node guest_vm/tools/build_profile_image.js --vm-native --snapshot artifacts/acorn-profile.snap
node guest_vm/tools/snapshot_to_exe.js artifacts/acorn-profile.snap artifacts/acorn-profile.exe
node --jitless js_interpreter_acorn_perf.js guest_vm/aot/native_interpreter.js 2
./artifacts/acorn-profile.exe js_interpreter_acorn_perf.js guest_vm/aot/native_interpreter.js 2
node js_interpreter_acorn_gc_node.js artifacts/acorn-gc-inspection artifacts/acorn-profile.exe artifacts/acorn-profile.snap guest_vm/aot/native_interpreter.js 2
node js_interpreter_acorn_gc_node.js artifacts/acorn-gc-discard artifacts/acorn-profile.exe artifacts/acorn-profile.snap guest_vm/aot/native_interpreter.js 2 --discard-results
node guest_vm/tools/profile_native_vm.js --after-seconds 2 --executable --symbols artifacts/acorn-profile.snap.symbols.json --guest-frames artifacts/acorn-profile.snap artifacts/acorn-profile.exe 10 js_interpreter_acorn_perf.js guest_vm/aot/native_interpreter.js 3
node guest_vm/tools/profile_native_vm.js --after-seconds 8 --executable --symbols artifacts/acorn-profile.snap.symbols.json --guest-frames artifacts/acorn-profile.snap artifacts/acorn-profile.exe 8 js_interpreter_acorn_perf.js guest_vm/aot/native_interpreter.js 8 --discard-results
node --jitless --cpu-prof --cpu-prof-dir=artifacts --cpu-prof-name=acorn-jitless.cpuprofile --trace-gc js_interpreter_acorn_perf.js guest_vm/aot/native_interpreter.js 2
node guest_vm/tools/summarize_node_cpu_profile.js artifacts/acorn-jitless.cpuprofile
```

Fresh filenames are required for build/inspection outputs. All heavy runs are
serial. The GC supervisor enforces a two-minute deadline, 768 MiB RSS ceiling,
512 MiB host MemAvailable floor and zero child swap, and never changes the
child heap. Its `--inspect-gc` child mode must not be used without the
supervisor: the child deliberately SIGSTOPs itself at checkpoints.

Exact output correctness was separately checked by parsing Acorn's own
75368-code-unit source, then serializing **outside** the parse timer with
`--json`. Guest and Node jitless AST JSON are byte-for-byte equal at
**1445550 code units**. Parse times are 277.929 ms guest / 59.710 ms jitless
Node (4.65x); that smaller cold input is not the large-input timing control.
The large input's timed runs check root type/end/body summary, not complete
AST equality. External source hashes remain unchanged.

Raw artifacts: `acorn-direct-{guest,jitless}.{log,time}`, the guest monitor's
`.memory.jsonl/.json`, `acorn-gc-{inspection,discard}.{log,json}`,
`acorn-native{,-discard}-profile.log`, `acorn-jitless-profile.log`,
`acorn-jitless.cpuprofile`, `acorn-jitless-summary.json`,
`acorn-discard-jitless.log`, and `acorn-self-{guest,jitless}.{log,time}`.
They are ignored temporary measurements, not checked-in generated data.
