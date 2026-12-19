# Allocation-driven heap growth, 2026-12-12

Current-policy follow-up, 19 December: contract 169 consolidates post-GC
live-based headroom into one budget that can decrease as well as increase.
The dated contract-163 measurements and rejected experiments below are
history, not claims about the latest policy. Contiguous-allocation retry
and its shared minimum/clamping growth transaction are retained. See
[post-GC budget design and current validation](post-gc-allocation-budget.md).

## Goal and scope

Reduce heap high-water residency through general allocation policy,
not by recognizing Typescript or changing its workload. Investigate placement
first, retaining only measured improvements. Keep array growth
at 1.5x, the collector non-moving, and allocation/collection limit-growth
rules unchanged initially. No page advice, larger heap or moving GC.

**Final status:** implementation d081a7f, native contract 163, accepted after
the complete regression gates below. The retained change is the shared
growth transaction with reason-appropriate requested headroom, not either
discarded free-span placement experiment. No language pass is gained or lost.

The [exact trace](heap-growth-tracing.md) established the motivating case:
a 655464-byte Scanner.lineMap backing cannot fit immediately after GC,
despite 240003784 indexed free bytes, largest span 294760. Existing retry
growth increases the logical heap from 364.5 to 512 MiB.

## Rejected placement experiments

The allocator already prefers small allocations below the final address
reserve, but its ordinary-address-domain search admits every span size.
Consequently a small allocation can split a large ordinary reclaimed span
before the allocator considers available tail storage.

The first candidate applied the existing arena-sized upper search class to
**both** address domains on the preferred pass for small requests. It reused
small/arena-sized holes first, used allowed tail storage next, and attempted
to preserve larger indexed spans for larger allocations. The unrestricted
final pass still admitted any suitable span before requesting collection.

Those experiments used existing size-class indexes and schema-owned
constants. Neither is retained: the final implementation leaves the free
index and placement policy unchanged. It adds no second free list, record
kind, per-array flag or extra heap field. Native contract 163 invalidates
pre-change native kernels; the record layout is unchanged.

## Acceptance work

First measure full stock Typescript at default heap settings against the
retained executable, then inspect its allocation decisions if necessary.
Do not accept lower RSS bought by severe extra copying or GC thrashing.
Check the original large-array JSON case with its ordinary worker maximum
and watchdog. Run existing core, structural GC, object, build identity,
application and full corpus/Octane regression gates as the candidate settles.
Generated images/logs stay under artifacts/. Record negative results too;
do not advertise this unmeasured candidate as a fix.

First candidate (size-class preference alone): full Typescript passes, score
1379, 103.83 seconds, 534064 KiB peak RSS. It does **not** solve the high-water
problem. Receipt: artifacts/reuse163-typescript.log. Retain this negative result.

Second candidate also makes the contiguous-address preference relative to
the **current logical limit**, rather than the maximum reservation. Otherwise
the initial 364.5-MiB failure happens before the max-relative reserve begins
at 448 MiB. This does not change logical-limit growth rules. The unrestricted
fallback remains available; no storage is permanently withheld. Full
Typescript passes at score 1413, 101.23 seconds, 534004 KiB peak RSS. It also
does not solve this workload. Receipt: artifacts/reuse163b-typescript.log.
Neither experimental placement change is retained in the working candidate;
adding unhelpful placement complexity would not be an improvement.

## Allocation-driven implementation

Keep the existing allocator/free-index policy and distinguish the two
callers of the shared limit-growth transaction. A mostly-live graph still
requests proportional headroom. An instruction that cannot allocate even
immediately after GC requests headroom based on its recorded contiguous
allocation size. Both use the existing 16-MiB minimum and maximum clamping.
No duplicate allocator or separate growth/clamping implementation is added.

This does not claim to eliminate fragmentation. It prevents a fit failure
from automatically receiving mostly-live proportional growth. The critical
measurement is whether less tail headroom is eventually consumed without
repeated ineffective GC. Third full Typescript run passes: score **1427**,
**100.30 seconds**, peak RSS **308672 KiB**. Retained contract-162 same-session
full control: score 1464, **98.06 seconds / 533952 KiB**. Thus RSS falls
**42.2%**, while this pair has **2.3%** higher candidate wall time. Do not
claim a CPU speedup or exact performance parity. Receipts:
artifacts/reuse163c-typescript.log and reuse163c-baseline-typescript.log.
The actual candidate packaging snapshot pathname is absent.

### Initial implementation checkpoint (d081a7f)

Initial correctness gates pass: Node core 15 programs / 324 assertions,
standalone object integration, structural GC 30 audits / 167613 edges /
254 property-index and 57 binding-index audits within the 8-MiB cap, and
native-counter GC workload 24 rounds / 65 collections (0.80 seconds /
28416 KiB). JSON passes **36/36** with no timeouts; the original large-array
case takes **7087.564 ms**, within the unchanged ten-second watchdog and
128-MiB worker limit. Structural GC process: 39.78 seconds / 155136 KiB;
complete JSON selection: 33.02 seconds / 232544 KiB. Native-counter GC is
separately measured, not inferred from the embedding collector. Receipts:
artifacts/reuse163c-{node-core,gc-structural,gc-native,objects,json}.log.

Full corpus, Octane, build identity and application regression validation
were outstanding at that checkpoint. It was a working implementation
checkpoint, not final broad acceptance.

## Complete ECMA validation

PASS-set preserved: **1102 pass / 227 fail (19 timeouts) / four existing
skips / zero unrun**, 1333 selected / 1329 executed. All 1333 statuses
compare equal to function_arguments162_2026_12_11, not merely the totals.
The result matrix records this unchanged status set without duplicating
the entire column. No harness/corpus or language semantics changed.

Harness 493744.462 ms; process **494.03 seconds / 266192 KiB**. Previous
contract-162 receipt: 481.67 seconds / 381360 KiB. Keep the higher wall time
visible; this is not a controlled CPU comparison. Test262 was accidentally
started briefly before ECMA had exited, immediately terminated, and its
incomplete log preserved as reuse163c-test262-interrupted.log. No overlap
result is counted as a Test262 pass. Dictionary 7/8 still pass (8010.899 /
8841.375 ms), and the complete ECMA status comparison has zero differences.
The restarted full Test262 run is serial. Receipt: artifacts/reuse163c-ecma-all.log.

## Complete Test262 validation

**3292/3292 pass**, zero failures/timeouts/unrun. Harness **338279.902 ms**,
summed tests **316318.115 ms**, process **338.84 seconds / 230848 KiB**.
Previous contract-162 receipt: 356.32 seconds / 303344 KiB. Memory is lower
and the observed full run is faster; this historical comparison is not a
paired CPU proof. Manifest, authored strict/sloppy policy and harness are
unchanged. The incomplete stopped-overlap run is excluded. Receipt:
artifacts/reuse163c-test262.log.

## Fresh source-build identity

All outputs compare byte for byte, including the initial tested seed:

- Node: **5.57 seconds / 328532 KiB**, receipt reuse163-node-build.log.
- Existing js_min with LD_LIBRARY_PATH: **101.15 seconds / 396048 KiB**,
  receipt reuse163-jsmin-build.log. No shell rebuild.
- Genuine self-hosted source build: **83.79 seconds / 239272 KiB**, receipt
  reuse163-self-build.log. It loads sources, lowers/assembles the kernel,
  constructs/prepares the runtime and writes a fresh image; no copy/cache.

Snapshot: **8288768 bytes**, 16192 allocated 512-byte blocks (nonsparse),
SHA-256 `69657f014442cb8efcca69f5fa8b0cb91d0d91604ed5f442a918e318bb215ab6`.
Prior contract-162 measurements: Node 6.41 s / 319216 KiB, js_min 109.58 s /
395940 KiB, self-build 90.33 s / 275312 KiB. Self-build time/memory improve
in these observations; Node host-build RSS is somewhat higher and js_min
RSS essentially unchanged. Do not claim universal memory improvement.
All raw build receipts are under artifacts/.

The [Node-specific memory investigation](node-build-memory.md) subsequently
repeats ordinary old/current builds and measures the host/target split.
The original single-run Node RSS difference is not stable across pairs;
default V8 headroom and preparation/serialization dominate that host's peak.

Adjacent retained contract-162 executable building the **same current source**:
**87.12 seconds / 275312 KiB**, output byte-identical to all three builds.
New self-build is 83.79 seconds / 239272 KiB: about 3.8% less wall time and
13.1% less peak RSS in this pair. This isolates outer-runtime behavior from
comparing different build inputs. Receipt: artifacts/reuse163-oldseed-build.log.

## Bounded application and standalone-program gates

All **22/22** application outcomes pass through the C snapshot loader and
standalone executable: demos 1–8, net.js, node_web.js and node_hello.js.
Includes demo8 garage/free-drive transitions and text/directory/index/binary
HTTP checks. All **14/14** standalone program outcomes pass through those
two launchers: structural GC, raw FFI, frontend, net.js compilation, native
compiler dependency graph, demo8 I/O and multiplexed contexts.

Each matrix removes its actual packaging snapshot before its executable
phase; both finished results report sourceAbsent=true and unchanged input
hashes. These are bounded correctness checks, not a new FPS benchmark or
long soak. Receipts: artifacts/reuse163-{apps,programs}/results.json.

## Full-stock Octane validation

Fresh serial executable processes, stock workload/warmup/iteration policies
and correctness checks, default maximum, actual original packaging snapshot
pathname absent. No --quick or benchmark modifications. --diagnostics prints
the stock completed measurements after timing, not instrumentation inside
the timed functions. Receipts: artifacts/reuse163-stock-<Group>.log.
**15/15 groups PASS**, every process exit zero. Summed serial process wall
time **1231.82 seconds** (20m31.82s), versus the previous 1255.90 seconds.
Neither number includes separate build, corpus or application checks.

| Group | Stock group score | Wall seconds | Peak RSS KiB | Result |
| --- | ---: | ---: | ---: | --- |
| Richards | 100 | 3.33 | 24064 | PASS |
| DeltaBlue | 102 | 3.45 | 55040 | PASS |
| Crypto | 177 | 26.49 | 39808 | PASS |
| RayTrace | 232 | 11.64 | 59008 | PASS |
| EarleyBoyer | 441 | 28.15 | 59008 | PASS |
| Splay | 646 | 4.03 | 383104 | PASS |
| NavierStokes | 246 | 11.19 | 28032 | PASS |
| PdfJS | 964 | 20.34 | 103316 | PASS |
| Mandreel | 326 | 135.51 | 448116 | PASS |
| Gameboy | 855 | 16.37 | 75520 | PASS |
| CodeLoad | 97.1 | 30.42 | 75392 | PASS |
| Box2D | 403 | 14.69 | 59008 | PASS |
| zlib | 520 | 294.27 | 60416 | PASS |
| Typescript | 1362 | 104.90 | 292288 | PASS |
| RegExp | 3.13 | 527.04 | 59136 | PASS |

Scores are each group's final stock Score(version 9), including the stock
throughput/latency combination for Splay/Mandreel, not an invented combined
fifteen-group score. Compared with the complete contract-162 receipt,
Mandreel RSS falls from 575060 to 448116 KiB, PdfJS from 123940 to 103316,
Gameboy from 83456 to 75520, and CodeLoad from 83584 to 75392. Splay remains
383104 KiB. Do not infer a universal reduction or causal CPU improvement
from isolated historical scores. The paired Typescript and same-input
source-build controls above retain their separate scope.

Typescript's final full-stock sweep has 292288 KiB peak RSS versus the
previous full sweep's 534084, about 45.3% less, at essentially unchanged
score (1362 versus 1363) and wall time (104.90 versus 105.34 seconds).
The earlier same-session nondiagnostic pair above records a 42.2% memory
reduction and 2.3% higher candidate wall time. Keep both measurements:
the final sweep's headroom/placement differs by roughly one 16-MiB quantum,
and diagnostics adds wrapper argument/output state, although it does not
alter benchmark work. Do not substitute it for the paired CPU control.

## Fresh Microsoft cscript build and Win32 packaging

Microsoft Windows Script Host **5.7** confirmed in the supplied 32-bit Wine
prefix. Fresh source snapshot build passes, **587.668 seconds**, actual
cscript process VmHWM **1180088 KiB**, private resident maximum **1168432
KiB**, zero process/mapped swap across 587 samples. Minimum host available
memory **910100 KiB**; no guard fired. Previous contract-162 observation:
629.682 seconds / 1179688 KiB. Thus observed build time is lower and actual
peak RSS essentially unchanged, not a claim that this fixes host JScript
compiler memory use. Receipt: artifacts/reuse163-cscript-build.{log,memory.jsonl,result.json}.

Cscript Win32 packaging also passes: **46.309 seconds**, actual VmHWM
**58416 KiB**, zero swap. Its snapshot compares byte for byte with Node,
js_min, genuine self-build and old-seed source build. Its Win32 executable
compares byte for byte with Node packaging. PE SHA-256:
`34cfba3ad1190b586cd5471ddf1e79e627fe9acf341763c496a7926cdef545c4`.
Receipt: artifacts/reuse163-cscript-package.{log,memory.jsonl,result.json}.

Those complete receipts survived the interruption; no source-build rerun
was substituted or needed. After restart, native i386 hello passed and the
two cross-host comparisons were repeated. Actual Node/cscript packaging
snapshot inputs were moved into artifacts/reuse163-snapshots/ before
application/bootstrap execution. Clean full Linux and Win32 bootstraps with
the fresh cscript-produced PE subsequently passed as recorded below.

## Clean mishmashvm bootstrap validation

Linux full bootstrap: **PASS**, **261.560 seconds**, process **261.78 seconds /
229712 KiB** peak RSS. Previous contract-162 receipt: 258.475 seconds /
279928 KiB. Thus observed peak drops about 17.9% with similar wall time;
this is not a paired CPU-speedup claim. All eight generated outputs match
the established four SHA-256 goldens, including each .new counterpart, and
all four in-tree checks print OK. Receipt:
artifacts/reuse163-mishmash-linux/{bootstrap.log,result.json,before/,after/}.

Only the exact eight generated outputs were moved recoverably before the
clean run. The original external checkout and unmodified bootstrap.sh are
used; no copied workspace or source edits. Default heap maximum throughout.
Win32 validation uses the fresh cscript PE, original jsshell/js.exe protected
by an EXIT restoration trap, and actual js.exe process memory monitoring.

Initial Win32 full bootstrap: **PASS**, checker **278.987 seconds**, monitored
command **279.066 seconds**. All eight outputs compare byte for byte with
the Linux run and goldens; all four checks print OK. Actual js.exe VmHWM and
maximum aggregate selected-process RSS **227196 KiB**, private peak **223380
KiB**, 15 sequential selected guest processes, zero process/mapped swap;
minimum host available **1694388 KiB**. The original shell was restored and
its SHA-256 checked. Receipts: artifacts/reuse163-mishmash-win/ and
reuse163-win-bootstrap-memory.*. This is Wine validation, not physical XP.

This wall time exceeds the historical contract-162 observation (248.726 s).
Therefore an adjacent retained contract-162 snapshot was packaged as PE
using the same converter, with its input snapshot removed, and run through
the same clean bootstrap and memory supervisor. It also passes all hashes:
**272.233 seconds / 284932 KiB**, 15 selected processes. The initial candidate
is about 2.5% slower and 20.3% lower peak RSS against that control, not a
proven 12% runtime regression inferred from the historical wall time.
The candidate repeat under the same warmed Wine setup also passes all hashes:
**269.131 seconds / 229932 KiB** actual VmHWM and maximum sampled aggregate
RSS, private resident maximum **228344 KiB**, 15 selected processes, zero
process/mapped swap, minimum host available **1633856 KiB**. Checker elapsed
269.046 seconds. Against the adjacent retained control it is about **1.1%
faster and 19.3% lower peak RSS**. This control does not reproduce a runtime
slowdown; the initial slower run remains recorded, not discarded.
Receipts: artifacts/reuse163-mishmash-win-old-control/ and
reuse163-win-old-control-memory.*. No failed receipt is discarded and no
golden changed to accommodate either image.

Repeat candidate receipts: artifacts/reuse163-mishmash-win-new-control/
and reuse163-win-new-control-memory.*. All four new full bootstraps (Linux,
initial Win32, retained Win32, repeated Win32) reproduce the same eight
objects. No new physical XP/Win11 or interactive mishmashvm SDL soak is
claimed. The historical intermittent Windows SDL failure is not explained
or declared fixed by this allocation change.

## Final artifacts and integrity

Prepared normal names from the tested, byte-identical images:

- artifacts/snap: 8288768 bytes, nonsparse, snapshot hash above.
- artifacts/guest_vm.exe: Linux, 8298012 bytes, SHA-256
  `475e5629fcd223ded07602c0a936f0d852b5978cfd7143f7987611f870b8c9da`.
- artifacts/guest_vm_win32.exe: 8331264 bytes, PE hash above, copied from the
  cscript-produced executable and hello-tested under Wine.

The Linux canonical executable compares byte for byte with the fully tested
reuse163c.exe. Its actual artifacts/snap packaging input was temporarily
moved away for its own hello test, then restored for C-loader use; both hello
invocations pass. No program state was added to the snapshot. Generated
artifacts remain ignored, not checked in.

Original external jsshell/js.exe restored, SHA-256
`3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c`.
External mishmashvm tracked worktree is clean. No C, demo, external corpus,
mishmashvm source or harness edits; no shell rebuild, downloads or threads.
The existing C snapshot loader was rebuilt unchanged after artifacts were
cleared. The one brief terminated test overlap is disclosed above; all
accepted Test262 and benchmark receipts are complete serial runs.

This reduces growth amplification, not fragmentation itself. Existing 1.5x
array growth, maximum/reservation sizes, non-moving GC and free-index policy
remain unchanged. The paired Typescript CPU caveat and unchanged cscript
peak prevent claiming that every workload becomes faster or smaller.
