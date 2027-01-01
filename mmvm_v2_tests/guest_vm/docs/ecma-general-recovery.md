# General VM recovery and ECMA parity batch

Started 31 December 2026 after the completed contract-184 cycle. Work is in
progress; focused checks below do not inherit broad acceptance from that image.
Keep external tests, demos and JS-Interpreter unchanged. No moving GC, threads,
larger heap, workload cache, timeout change or new default exclusion.

## Priorities

1. Address measured general CPU/memory costs, not benchmark-specific behavior.
2. Fix the numeric boundary in `ecma_5/Date/timeclip.js`, which fails before
   invoking Date, and the array/string coercion in
   `ecma_3/extensions/regress-430740.js`.
3. Use existing higher-level cases during implementation, then run the full
   passing-set/benchmark/build/application gates on the stable batch.

## Contract 185: strict vector search

The unchanged JS-Interpreter serializer's ES5 fallback exposes an ordinary
Array.indexOf cost. A 12-second native profile, after eight seconds of warmup,
collects 1189 samples: 76.8% in strictValueCellsEqualKernel and 9.5% in
arrayIntrinsicKernel. Published guest frames locate objectHunt_'s array search.
The ES6 Map path on Node is not used as a replacement or added to the guest.

`findStrictValueInVectorKernel` classifies the immutable search value once.
Non-string references need identity only; the loop checks cell tag and handle
without calling generic strict equality for each element. Strings and numeric
values retain the shared comparison, including NaN, signed zero and mixed
integer/double representation. Holes remain skipped. The enclosing guarded
array path and argument conversion are unchanged. There is no allocation,
callback, retained search index or heap-layout change.

Focused results on the same unchanged self-image workload:

- Generation: **68.48 -> 19.49 s**, RSS **219136 -> 219520 KiB**.
- Graph serialization: **51867 -> 4925 ms**, about 10.5 times faster.
- Restore/reserialization: **71.96 -> 29.32 s**, RSS **259112 -> 259164 KiB**.
- Image SHA-256 remains
  `a4037fb494a662ad301bb72ec3d04d04fd082c5445fce1650f0760aa3a407bcc`.
  All 32834 records are preserved. The known 148 Function.name differences
  against Node remain; this performance change does not normalize them away.
- Direct Node core passes 15 programs / 376 assertions plus existing checks.

Receipts are `artifacts/jsinterp-profile.log`, `parity185-node-core.log` and
`parity185-self-{build,verify}.{log,time}`. No full-cycle claim yet.

## Numeric diagnosis

The standalone Linux process enters with x87 control word 0x037f: extended
significand precision. An ordinary fegetenv/fesetenv diagnostic selecting
binary64 precision corrects `8.64e15 + 0.5000000000000001` without changing the
program. The failure is double rounding, not the Date TimeClip implementation.
Any fix must preserve caller state, use macro assembly rather than byte blobs,
and avoid per-helper control-word transitions. Numeric/core/Octane and debug
entry/exit checks must cover the resulting ABI boundary changes.

## Contract 186: binary64 boundaries and guest URI conversion

The i386 backend saves the incoming x87 control word and selects binary64
significand precision at each public entry (flat, structured or graph root).
It restores that complete word at the common return. Internal graph functions
inherit the scope with no transition. Root tail-call elimination is disabled:
restoring before jumping would run the callee under the wrong precision, and
jumping without restoring would leak state to the caller. Other tail calls
are unchanged. Rounding/exception settings are preserved; this is not a new
transcendental-accuracy or full subnormal-rounding guarantee. No SSE2 or new
libc dependency is introduced. One tracked stack word holds the two 16-bit
control words, with a displacement-width correction for frameless arguments.

The existing broad kernel/backend integration fixture now calls actual
generated arithmetic under single, double and extended incoming precision.
A macro-assembled caller verifies both the computed result and restoration,
then restores its own caller before returning to JS. Flat, structured and
graph entries pass. This checks an observable ABI contract, not opcode shape.
Default/O0 debug generation retains matching debug/non-debug instructions,
canonical source locations and safe variable ranges (395 kernel functions).

URI fallback functions now call Runtime.toString before URI encoding/decoding.
The embedding facade for a guest array is not itself its ES5.1 primitive value;
outer String(facade) could incorrectly become `[object Object]`. The existing
guest conversion machinery observes the object's methods, receiver and errors
instead. This does not claim to implement the still-missing standalone native
encodeURI intrinsic or remove every portable execution transition.

Both unchanged corpus files pass through the executable's ECMA runner:
`ecma_5/Date/timeclip.js` (66 ms) and
`ecma_3/extensions/regress-430740.js` (79 ms). Direct Node core, native kernel
ABI integration and default/O0 debug checks pass. Full-suite passing-set,
memory/CPU, stock benchmarks and cross-host build identity are still pending.
Receipts: `artifacts/parity186-{focused,kernel-boundaries,node-core-final,debug}.log`.

## Full executable checkpoint, 20:35--21:13 UTC

Frozen VM source: `bd0ff4e`. Snapshot SHA-256
`047b3a867b148439bca175b0a153e0b323e30fb910efda5d3d07dfc212c1e114`;
executable SHA-256
`a48182377f921701e24299f4da8f78e4fca9d37470f3a915cd840e3859443794`.
Normal optimization/default heap maximum, standalone format 2. The disposable
validation input is removed before the executable queue. The archived seed is
separate; no application or external corpus code is changed.

- Complete ECMA: **1228 pass / 20 fail (14 timeouts) / 85 skip / zero unrun**,
  **429.45 s / 260028 KiB**. Exact baseline comparison finds the two intended
  gains above and no lost passes. Matrix column `standalone186_2026_12_31`.
- Imported Test262: **3292/3292**, zero failures/timeouts/unrun,
  **336.28 s / 212192 KiB**. This is slower than the earlier unpaired
  contract-184 executable sample of 323.17 s, not a general speedup claim.
- Core: 15 programs / 376 guest assertions plus integration checks, pass;
  **161.69 s / 374552 KiB**. The prior 184 sample was 155.81 s / 372908 KiB:
  memory is effectively flat, time modestly higher in these unpaired samples.
  The older Date-image 332708 KiB observation is still lower; no core-RSS
  reduction is claimed or attributed without a matched control.
- Tokenizer, language/objects, native GC workload and all 12 JSON cases pass.
  Bounded apps pass **11/11**, including all eight demos and three servers.
- Genuine executable source rebuild: **98.55 s**, bit-identical snapshot.
  The older 184 executable observation was 89.91 s; adjacent controls/build
  identity and js_min peak measurement remain necessary, not assumed neutral.
- All fifteen full-stock Octane groups pass. Raw receipts below are retained
  even where scores are lower than earlier observations.

| Group | Score | Wall s | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 101 | 3.28 | 24192 |
| DeltaBlue | 101 | 3.46 | 54656 |
| Crypto | 192 | 23.33 | 37760 |
| RayTrace | 235 | 11.53 | 59008 |
| EarleyBoyer | 466 | 25.67 | 59136 |
| RegExp | 3.22 | 507.09 | 59264 |
| Splay | 568 | 5.33 | 295296 |
| NavierStokes | 253 | 10.85 | 27904 |
| PdfJS | 988 | 20.53 | 105688 |
| Mandreel | 341 | 128.21 | 377284 |
| Gameboy | 845 | 16.27 | 57984 |
| CodeLoad | 93.5 | 32.33 | 59392 |
| Box2D | 375 | 15.33 | 59136 |
| zlib | 573 | 267.32 | 60544 |
| Typescript | 1239 | 114.91 | 274076 |

`artifacts/parity186-exe-cycle/results.json` reports **accepted=true**, with no
unexpected outcomes against the immutable 184 ECMA baseline. That is complete
executable acceptance, not completion of snapshot/Windows/cscript/application
build gates. The snapshot queue starts separately after the system restart;
existing 32-bit execution is confirmed. Only the unchanged js_runner.c is
compiled to recreate its missing artifact; js_min is not rebuilt.

## Follow-on cycle authorization

The user requested one additional fixes-and-validation cycle after this batch,
without the usual pause between cycles. Finish the frozen contract-186 gates
and record their results before changing VM source again. For the follow-on
batch, prioritize measured general costs in the remaining dictionary-property
and generated-switch workloads; do not change their watchdogs, exclusions or
external sources. Profiling determines the implementation, not a promise that
all timeout cases have a common cause. Keep Date/Unicode work parked unless
needed for another accepted feature. Check in stable progress and pause after
the additional cycle; this is not continuing authorization to start more cycles.

## Full snapshot checkpoint, 22:29--23:06 UTC

The separate snapshot queue completes with `accepted=true` and no unexpected
outcomes. It executes the same frozen contract-186 source and archived image
as the executable queue. Both full ECMA runs have exactly the same filename
statuses: **1228 pass / 20 fail (14 timeouts) / 85 skip / zero unrun**. The
snapshot matrix column is `snapshot186_2026_12_31`; its process cost is
**425.50 s / 260164 KiB**. Both intended gains remain and no baseline pass
is lost.

Snapshot core passes in **179.86 s / 374176 KiB**. Imported Test262 passes
**3292/3292**, **354.79 s / 211984 KiB**. All fifteen full-stock Octane
groups pass, as do native GC, JSON, language/objects and all eleven bounded
demo/server checks. Genuine snapshot-hosted source rebuilding takes
**83.09 s / 238464 KiB** and reproduces the common image bytes. The separate
snapshot/executable timing differences illustrate why unpaired elapsed-time
changes must not be presented as compiler speedups or regressions alone.

Receipt: `artifacts/parity186-snapshot-cycle/results.json`. These complete
Linux queues do not substitute for the remaining source-host, Windows,
packaging/debug and mishmashvm gates, which resume on 1 January 2027.

## Source-host checkpoint, 1 January 2027

The existing i386 js_min source build completes in **112.64 s / 280000 KiB**
and matches the Node seed byte-for-byte. Its previous contract-184 observation
was 107.73 s / 280520 KiB: RSS is effectively flat; these are unpaired times.
No js_min rebuild, rpath change or emulation is used.

Microsoft cscript **5.7** completes a fresh source build in **708.857 s** and
also produces the common snapshot bytes. The corrected `wsh_` process match
observes both source JScript and binary-conversion helper. Source-process
high-water RSS is **1135188 KiB**, compared with 1131700 KiB previously
(about 0.3% higher). Maximum sampled aggregate RSS-plus-swap is **1155844 KiB**;
source and helper overlap is included, unlike the old source-only matcher.
Maximum aggregate target swap is **zero**, minimum host available memory is
**780932 KiB**, no sustained swap-exchange interval or guard failure occurs.
Host-wide paging does occur; this is not a zero-system-swap claim. The
16384 KiB static target-swap ceiling remains explicit and is not consumed.
The older cscript source observation was 638.989 s, so this sample does not
establish CPU neutrality despite the stable RSS. No workload-specific build
shortcut or artifact copying is used.

Receipts: `artifacts/parity186-jsmin.{log,time}` and
`artifacts/parity186-wsh.{log,memory.jsonl,result.json}`. Node Windows packaging
passes all 17 structural checks; cscript packaging and runtime gates follow.

Cscript Windows packaging then completes in **50.786 s**, with three actual
processes measured: source JScript and the serial binary/hex helpers.
Maximum simultaneous RSS-plus-swap is **80620 KiB**, target swap zero,
no guard failure. Its PE compares byte-for-byte with Node's; the packaging
input pathname is renamed away before runtime validation. This is similar
to the previous 47.989 s / 79540 KiB packaging observation, not evidence of
a substantial memory regression. Receipts: `artifacts/parity186-wsh-pe.*`.

The Windows executable genuinely rebuilds from source in **91.09 s /
243572 KiB** (GNU-time process peak), producing the same snapshot. The older
unpaired Windows observation was 110.71 s / 242324 KiB. Thus Node, existing
js_min, both Linux self-hosts, Windows self-host and Microsoft cscript agree
on image bytes. This is not a claim that Wine's whole process tree fits in
the GNU-time number.

Wine imported Test262 completes **3292/3292**, no failures, **338.46 s /
237156 KiB**. Shell/ctypes integration passes. HTTP passes **106 checks each**
for explicit loopback and default all-interface binding. Raw MSVCRT packaging
passes including no-clobber publication and produces the same PE bytes as
Node/cscript. Receipts: `artifacts/parity186-winself.*`,
`parity186-wine-{test262,shell,web,web-all}.*` and `parity186-crt.log`.
Original-tree Linux/Windows application bootstraps, bounded SDL, supplementary
GC/program and real debugger consumers remain to complete this cycle.

### Snapshot stock scores and timing qualifications

All stock groups pass on the snapshot path as well. Scores (contract-184
snapshot reference / current snapshot) are Richards 105/104, DeltaBlue
104/105, Crypto 199/199, RayTrace 243/244, EarleyBoyer 488/491, RegExp
3.52/3.51, Splay 628/583, NavierStokes 278/278, PdfJS 1117/1111,
Mandreel 372/375, Gameboy 960/965, CodeLoad 108/110, Box2D 446/453,
zlib 632/641 and Typescript 1375/1488. These unpaired scores neither prove
a global speedup nor explain Splay's lower score. Current snapshot CodeLoad
RSS is 75392 KiB versus executable 59392 KiB; Typescript is 283404 versus
274076 KiB. Preserve these observations rather than substituting the smaller
sample. Adjacent controls are needed before assigning a source-level cause.

The clean Linux mishmashvm bootstrap completes in **238.340 s** (process
238.49 s / 207608 KiB), at the default heap maximum. All eight original-tree
outputs match their established reference hashes. The older unpaired Linux
bootstrap was 244.041 s / 207380 KiB. Windows/bootstrap and remaining bounded
application checks are still pending at this checkpoint.

## Application and final consumer gates, 1 January 2027

The clean Windows mishmashvm bootstrap completes in **243.023 s**, with the
original shell restored. All eight outputs match the established goldens
and compare byte-for-byte with Linux. Both bootstraps use the default VM
heap maximum, the original application checkout and unchanged build scripts.
The mishmashvm worktree remains clean. Receipts:
`artifacts/parity186-mish-{linux,wine}/`.

Bounded SDL checks pass: Linux test(0)/test(16) **5.384/31.065 s**, Windows
test(2)/test(16) **22.320/31.262 s**. The injected input includes `i`, followed
by continued rendering and normal close. Windows shell restoration succeeds.
These are bounded interaction checks, not long-duration graphical stress runs.

The supplementary snapshot/executable matrix passes **14/14**. Each launcher
runs structural GC, raw FFI, frontend compilation (including net.js), native
dependencies, demo8 I/O and three-context scheduling. The disposable snapshot
is deleted before the executable half. Structural GC completes **30 audits /
169327 edges / 425 property-index and 57 binding-index audits / 86 embedding
collections**, maximum observed bump **515664 bytes**, guest cap **8 MiB**.
The earlier full queues separately passed the native-counter workload with
24 rounds and 69 collections. Receipts: `artifacts/parity186-extra/`.

All **61 ELF/launch checks** pass, covering production packaging through
Node/js_min/guest, source preservation, no-clobber and current argv/environment.
All **16 bounded JS-Interpreter outcomes** pass: four default programs on
Node and guest, using upstream and the local optimized interpreter. No long
nested/self-build interpreter experiment is counted in these results.

Optimized/O0 debug artifact checks pass: corresponding debug/nondebug code
bytes, deterministic renamed outputs, sidecar validation and execution without
snapshot/sidecar inputs. Real GDB and the kernel debugger on both existing
js_min and the guest executable pass, including interrupt/resume of real GC.
No new source/debug-layout failure results from the public-entry precision
scope. Receipts: `artifacts/parity186-{elf,jsinterp-*,debug-build,gdb,kdbg-*}.log`
and `artifacts/parity186-debug/`. Adjacent Splay/CodeLoad controls finish the
measurement review before this cycle's final publication.

## Resource-gate finding and forward fix, candidate contract 187

Adjacent executable controls complete all workloads but expose a CodeLoad RSS
increase: contract 184 **28.75 s / 59264 KiB**, contract 185 **29.31 s /
59264 KiB**, contract 186 **28.39 s / 75776 KiB**. The strict-search change
alone does not reproduce it. Splay wall time improves **5.32 -> 4.64 s** and
RSS is flat **295296 -> 295168 KiB**, but its combined score decreases
**604 -> 579**: latency-sensitive score variation is retained, not hidden.

Read-only normal-image samples show similar post-GC occupancy, about 17 MiB,
but 186's tail grows from 48 to 64 MiB. A full breakpoint trace perturbs
CodeLoad enough not to reproduce that growth. The new optional
`trace_heap_growth.js --growth-only` mode omits allocation/collection stops
and catches the actual no-progress retry: **22704-byte** program-adoption
request, **16684240 occupied bytes**, **30689512 indexed free bytes** across
24072 spans, largest **20376 bytes**, tail/limit **50331600**. The existing
minimum growth grants **16777216 bytes**, raising the limit to **67108816**.
This is a real contiguous-fit failure plus excessive headroom, not retained
live application state. The unchanged external workload is not special-cased.

Candidate 187 removes the separate 16-MiB retry minimum and uses the existing
shared collector minimum headroom (1 MiB), still granting at least the full
requested span and clamping to the configured maximum. Live-based post-GC
budgeting is unchanged; no compaction, page advice, heap-base move, larger
maximum or new per-object state is introduced. Measure collection cost and
whole-workload RSS before accepting this policy: lower memory alone cannot
justify collector thrashing. The already completed 186 correctness gates do
not automatically validate this new kernel. Receipts:
`artifacts/parity186-{control*,memory*-CodeLoad*,growth*-CodeLoad*}`.

### Smaller growth floor rejected; active-limit placement candidate

The 187 experiment passes CodeLoad (**30.58 s / 60416 KiB**), direct Node
core (15 programs / 376 assertions), full stock Mandreel (**334 / 129.74 s /
377280 KiB**) and a byte-identical genuine self-build. Its sampled CodeLoad
run finishes with 23 collections, the same as the old control, but does not
itself need retry growth. Do not confuse that layout-sensitive run with proof
that the floor change caused every byte of its RSS improvement.

The self-build exposes an unacceptable CPU trade-off: **109.10 s / 175248 KiB**
versus an adjacent retained-186 interpreter building the exact same 187 sources
in **94.90 s / 239548 KiB**, both producing identical 187 image bytes. Thus
the smaller floor is rejected, not published as a successful optimization.

Candidate 188 instead retains amortized growth and applies the existing
large-span placement preference to the current admitted allocation limit,
not only the far end of the maximum address reservation. Size-bin domains
remain based on the stable maximum, so limit updates do not relabel indexed
free records. This first implementation fails self-building at its first GC:
the fractional live-based cutoff is not necessarily record-aligned. It is
not accepted or erased from the record. Receipt: `parity188-self.log`.

Candidate 189 explicitly rounds that arena cutoff down using the shared heap
record alignment before it can become a split/free-record boundary. CodeLoad
passes at **30.86 s / 59264 KiB**. A genuine self-build produces identical
189 image bytes in **93.75 s / 224076 KiB**. That is encouraging against the
retained interpreter's 94.90 s / 239548 KiB observation, but the latter builds
the slightly different 187 sources; it is not a second exact-source control.
Core and structural GC are being checked before a working-point commit.
Final broad/platform gates must use the final frozen follow-on source, not
inherit contract-186 acceptance. Receipts: `artifacts/parity187-*` through
`parity189-*`. No external test, demo, watchdog, skip or C code changes.

Candidate 189 then passes direct Node core (**15 programs / 376 assertions**,
**18.51 s / 450388 KiB**) and standalone structural GC (**30 audits /
169327 edges / 425 property-index and 57 binding-index audits / 86 embedding
collections**, maximum bump **514456 bytes**, **8 MiB** cap). This is a
working-point commit, not inherited full acceptance. The next cleanup is the
[argument ownership boundary](argument-register-ownership.md); the additional
cycle remains in progress and no broad suites are silently counted twice.

## Follow-on argument boundary, frozen candidate 191

The [ownership cleanup](argument-register-ownership.md) removes handwritten
argument-list decoding throughout intrinsic consumers and stops expanding
immutable compiler lists into cached tagged vectors. The intermediate 190
version kept two representations behind a shared polymorphic reader; 191
instead normalizes mutable compatibility lists once at entry and uses one
packed representation downstream. Existing named integer-vector accessors
are sufficient; no extra record-reader compilation service or dispatch cache
is introduced. Temporary bound/apply/eval/property register lists are packed
too, while actual value banks remain tagged. Both frame-argument access paths
are adapted. No Date features are added by adapting date_kernel's consumers.

Candidate 191 passes direct Node core (**15 programs / 376 assertions**),
fresh snapshot construction and executable hello. At **02:38 UTC on 1 January**,
its full executable queue starts with a disposable source snapshot removed,
an immutable baseline matrix copy and exact comparison to
`standalone186_2026_12_31` (1228 passes). No broad acceptance is assumed.
Receipt: `artifacts/parity191-exe-cycle/`. The 190 targeted dictionary result
(two pass/six timeouts) and diagnostic control times are retained in the
ownership document; neither a timeout nor a no-watchdog diagnostic is counted
as a new accepted ECMA pass.

The frozen 191 executable then passes complete core (15 programs / 376 guest
assertions plus integration), tokenizer, language/objects, native GC and JSON.
Core is **175.52 s / 269328 KiB**, versus the earlier unpaired 186 executable
**161.69 s / 374552 KiB**: measured RSS is 28.1% lower, while elapsed time is
8.6% higher. Neither source-level memory attribution nor CPU neutrality is
proved by that unpaired comparison. The full benchmark/build comparisons
remain necessary. This is a working-point commit while the same frozen
queue continues; pending suites are not relabeled as passed.

## Complete 191 executable queue: rejected, 02:38--03:19 UTC

The queue completes before the later machine restart. Raw receipt
`artifacts/parity191-exe-cycle/results.json` reports **accepted=false**.
ECMA has **1224 pass / 24 fail (18 timeouts) / 85 skip / zero unrun**,
**497.78 s / 265020 KiB**: zero gains, four lost baseline passes. Exact files
are FunctionObjects `15.3.1.1-3.js`, JSON `parse-mega-huge-array.js`, and
dictionary partitions 6 and 8. Matrix column `standalone191_2027_01_01`
retains this result instead of replacing it with focused passes.

Test262 completes **3292/3292**, zero failures/timeouts/unrun,
**373.08 s / 229012 KiB**. All fifteen full-stock Octane groups pass, but
several scores and RSS observations worsen. Genuine self-building remains
byte-identical, **106.10 s / 297292 KiB**; identity alone is insufficient
resource acceptance. Full stock scores/wall seconds/RSS KiB:

| Group | Score | Wall s | RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 91.1 | 3.29 | 59136 |
| DeltaBlue | 91.5 | 4.39 | 59264 |
| Crypto | 174 | 26.59 | 59392 |
| RayTrace | 212 | 13.05 | 59136 |
| EarleyBoyer | 383 | 32.52 | 59264 |
| RegExp | 3.11 | 529.03 | 59136 |
| Splay | 432 | 6.14 | 295296 |
| NavierStokes | 246 | 11.25 | 28160 |
| PdfJS | 889 | 20.31 | 112920 |
| Mandreel | 326 | 127.77 | 380996 |
| Gameboy | 833 | 16.60 | 60544 |
| CodeLoad | 97.6 | 30.75 | 59392 |
| Box2D | 375 | 15.15 | 59264 |
| zlib | 573 | 267.23 | 60544 |
| Typescript | 1102 | 126.90 | 335276 |

No snapshot/Windows/cscript cycle is claimed for 191. The forward fix must
preserve the cleaner argument readers while repairing metadata ownership:
noncompact registration retains argument arrays, and self-hosted adoption
publishes them through the ordinary constant setter. Normalizing these on
each CALL is the wrong boundary. Candidate 192 shares argument-only constant
classification and packs those lists once during registration/adoption,
independently of compact-storage policy. Mixed ordinary-value constants
remain mutable. Its initial four-file retest restores FunctionObjects
(8799 ms) and the huge JSON array (7365 ms), while dictionary 6/8 still time
out. These are focused results, not a new full passing-set claim.

## Candidate 192 ownership boundary, 10:17 UTC onward

The final 8593888-byte snapshot has SHA-256
`ccf8a3196ffd5c55920b759234edd0402d50c1d87e0f963ade0cc52d3af75edb`.
The [argument ownership reference](argument-register-ownership.md) documents
the shared constant classifier, explicit metadata builder, mutable-value
exception, publication/rooting order and native/portable contracts.
No heap maximum, timeout, scope or source-program changes are used to regain
passes. Existing i386 execution is verified after the machine restart.

The final executable's full core passes 15 programs / 376 guest assertions
and integration checks in **166.88 s / 269548 KiB**. This improves on the
191 observation of 175.52 s / 269328 KiB, without reproducing its elapsed-time
increase; it remains an unpaired measurement. Tokenizer, language/objects,
native GC and JSON also pass before a working-point commit. The same frozen
queue continues through demos, Test262, full ECMA, all stock Octane groups and
genuine self-building. Broad/platform acceptance is still pending, not inferred
from focused passes. Receipt: `artifacts/parity192-exe-cycle/`.

At 10:34 UTC the full ECMA run completes **1227 pass / 21 fail (15
watchdog timeouts) / 85 skips / zero unrun**, **434.64 s / 220760 KiB**.
All four 191 losses recover, but `15.2.3.6-redefinition-2-of-4.js` newly
times out. Contract 186 passed it in 5309/5025 ms on executable/snapshot,
so a measured explanation is required, not a timeout increase or a claim
that the recovered tests establish acceptance. Dictionary partition 6 is
also close to the limit at 9948 ms. Matrix column
`standalone192_2027_01_01` retains the complete failed passing-set comparison.
Test262 passes **3292/3292**, **339.10 s / 216448 KiB**, versus 191's
373.08 s / 229012 KiB. The stock Octane queue continues serially before
the next diagnostic measurement; no concurrent heavy test is introduced.

### Complete 192 executable queue, 10:17--10:58 UTC — not accepted

The supervisor reports exactly two unexpected outcomes: the ECMA descriptor
timeout above and an interrupted Mandreel load. Mandreel is deliberately
terminated after **324.29 s / 367084 KiB**, before the stock harness's first
`running` line; its previous full 191 run was 127.77 s. This is a failed,
incomplete attempt, not a score, normal watchdog expiry or correctness pass.
Do not spend the 30-minute emergency limit repeatedly reproducing this delay.
The subsequent focused profiler measures its loading phase.

All fourteen other stock groups complete. Scores/wall seconds/peak RSS KiB:

| Group | Score | Wall s | RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 99.4 | 3.36 | 24064 |
| DeltaBlue | 100 | 4.39 | 59136 |
| Crypto | 190 | 23.51 | 37888 |
| RayTrace | 246 | 11.23 | 59136 |
| EarleyBoyer | 467 | 25.75 | 59136 |
| RegExp | 3.23 | 506.40 | 59264 |
| Splay | 451 | 4.90 | 295296 |
| NavierStokes | 248 | 11.15 | 27904 |
| PdfJS | 977 | 19.89 | 97768 |
| Mandreel | incomplete | 324.29 | 367084 |
| Gameboy | 864 | 16.11 | 57344 |
| CodeLoad | 97.1 | 30.76 | 59264 |
| Box2D | 399 | 14.43 | 59264 |
| zlib | 581 | 263.62 | 60544 |
| Typescript | 1379 | 103.92 | 290416 |

Splay's combined score is lower than 186's 568 (throughput 248 versus 398;
latency score 820 versus 809). Total process time is lower and peak RSS
unchanged, so matched repetitions are needed to separate the scored phase
from startup/GC timing. This observation is not discarded. Typescript is
faster than 186's 114.91 s, but RSS is higher than its 274076 KiB.

Genuine self-building completes with **byte-identical output**, **87.30 s /
198488 KiB**, versus 191's 106.10 s / 297292 KiB and 186's executable
98.55 s. These gains do not override the failed passing-set gate. No new
snapshot-launcher, Windows, cscript or mishmashvm acceptance is claimed for
192; first diagnose/fix the executable regressions, then validate the stable
source batch rather than repeating every platform run on known-failing code.

## Candidate 193: bounded classification and compound exception entry

The [argument ownership report](argument-register-ownership.md#measured-follow-up-bound-the-classification-workspace)
records the measured Mandreel classification bottleneck and its two-pass,
candidate-only workspace correction. Full stock Mandreel finishes again at
354 / 148.66 s / 395992 KiB; startup resources remain above 186's observation.

The [exception-entry reference](exception-entry-transactions.md) documents
the second diagnosis and shared transaction. Error-object construction and
lexical catch binding reserve one budget, then commit without another arena
selection. Handler search/publication is shared with explicit throws;
ordinary Error constructors still construct rather than throw. All internally
raised TypeErrors, ReferenceErrors and malformed-URI errors use the shared
entry. No timeout, heap maximum, GC mode or test source is changed.

Portable Node core completes 15 programs / 376 guest assertions and its
integration checks. A counter-free, full-harness diagnostic recovers the
regressed descriptor case in **5306 ms**, versus 186's 5483 ms and 192's
diagnostic 20-second timeout. The final source's normal-watchdog five-file
selection passes FunctionObjects (8730 ms), huge JSON (7304 ms), dictionary
partition 8 (8023 ms), and redefinition partition 2 (5910 ms); dictionary
partition 6 times out at 10025 ms. This remains a recorded failure, not
acceptance. Accepted 186 full-run partition-6 times were 9882/9465 ms on
executable/snapshot; layout/selection sensitivity does not justify removing
the failed result.

Final candidate seed: **8600688 bytes / 865720 kernel bytes**, SHA-256
`aceff702511f1ac68bb32d47d8d6c5c5b3c51344c30942ab2e5241139800b39b`.
The next full executable queue uses this frozen source against the exact
1228-pass accepted baseline. All pending gates remain pending until measured.

At 11:35 UTC the frozen executable has passed core (172.64 s / 267632 KiB),
tokenizer/language/objects/GC/JSON and all eleven bounded demo/server outcomes.
Test262 completes **3292/3292**, zero failures/timeouts/unrun,
**329.84 s / 218584 KiB**, with unchanged corpus and limits. The full ECMA
run follows; no full passing-set verdict is claimed yet. The central
[Test262 run log](../../TEST262_STATUS.md) records these new and intervening
measurements separately from broad-cycle acceptance.

### Complete 193 executable queue, 11:25--12:10 UTC

The supervisor reports **accepted=true**, with no lost accepted-186
filename pass. ECMA is **1228 pass / 20 fail (14 timeouts) / 85 skips /
zero unrun**, **425.36 s / 220060 KiB**, versus 186's 429.45 s /
260028 KiB. Matrix column `standalone193_2027_01_01` preserves all 1333
statuses. The regressed redefinition partition 2 passes at 5333 ms;
dictionary partitions 6/8 pass at 9752/7721 ms. The prior focused timeout
remains a separate result, not discarded as a false failure.

All fifteen stock Octane groups complete. Scores/wall seconds/RSS KiB:

| Group | Score | Wall s | RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 93.7 | 3.32 | 24320 |
| DeltaBlue | 94.8 | 4.50 | 59136 |
| Crypto | 179 | 25.60 | 38784 |
| RayTrace | 221 | 12.44 | 59264 |
| EarleyBoyer | 454 | 26.62 | 59264 |
| RegExp | 3.34 | 493.20 | 59264 |
| Splay | 595 | 5.19 | 295296 |
| NavierStokes | 263 | 10.45 | 28032 |
| PdfJS | 1083 | 18.29 | 97724 |
| Mandreel | 355 | 572.00 | 393992 |
| Gameboy | 888 | 15.47 | 57472 |
| CodeLoad | 97.3 | 29.93 | 75648 |
| Box2D | 420 | 13.78 | 59264 |
| zlib | 596 | 256.91 | 60544 |
| Typescript | 1326 | 107.16 | 290236 |

Genuine self-building remains byte-identical, **90.02 s / 209304 KiB**,
against 186's executable 98.54 s / 239644 KiB. Splay's score recovers to
595, above 186's 568, without any Splay-specific change. Short individual
scores are sensitive to where collection falls; preserve both observations.

This is not final resource acceptance. Mandreel's scored execution is normal
but its total process time is still pathological, despite the earlier 148.66-s
focused completion. The candidate dictionary remains an ordinary object,
whose optional property index can be unavailable under allocation pressure.
For VM metadata keyed solely by constant number, use the existing paged
integer table rather than paying for string keys, hashing and a potentially
linear object lookup. Preserve the same two-pass ownership algorithm and
mutable mixed-constant behavior. The general VM's optional-index pressure
behavior remains a separate architectural issue, not claimed solved by using
the proper metadata data structure. Platform gates wait for that correction.

## Candidate 194: paged constant-role membership

`argumentOnlyConstants` keeps the same two-pass algorithm but uses the
existing paged integer table for candidate membership. Both consumers use
`get(index)`; ordinary constants clear only existing candidate entries. No
new heap schema, provenance flag, verifier pass or workload-specific behavior.
The [ownership reference](argument-register-ownership.md#indexed-membership-not-a-property-dictionary)
documents the data structure and remaining general property-index limitation.

Portable core passes 15 guest programs / 376 assertions and its integration
checks. Full stock Mandreel completes at score **357**, **117.28 s /
384004 KiB**, versus accepted 186's 128.21 s / 377284 KiB. It is faster but
not smaller than that old baseline. The native machine-code payload is
byte-identical to 193, 865720 bytes. Full current-source snapshot/executable,
platform/build and application acceptance is still pending; 193's complete
executable results are not silently relabeled as 194.

The frozen 8601280-byte seed has SHA-256
`001f4dc95028a67c42e42791325e23344a5457d615620f40d3c0e15b490b899e`.
The complete two-launcher queue begins at 15:38 UTC. Snapshot core passes
15 programs / 376 assertions in **155.78 s / 270808 KiB**; tokenizer,
language/objects/GC/JSON and all eleven bounded demos/servers pass.
Snapshot Test262 completes **3292/3292**, zero failures/timeouts/unrun,
**321.41 s / 217740 KiB**. The full ECMA run follows. No new full-cycle
acceptance is claimed while either launcher or platform gates are pending.

Snapshot ECMA completes at 15:55 UTC: **1228 pass / 20 fail (14 watchdog
timeouts) / 85 configured skips / zero unrun**, **421.23 s / 220876 KiB**.
Exact filename comparison finds zero gains and zero lost accepted-186
passes. Dictionary partitions 6/8 pass at 9719/8109 ms and redefinition
partition 2 at 5189 ms. Column `snapshot194_2027_01_01` records all 1333
statuses; the earlier focused failures remain separate. Node parity is
unchanged at 1194 common, 20 Node-only and 34 guest-only passes. The stock
snapshot Octane queue follows; executable/platform acceptance is still pending.

### Complete 194 snapshot phase, 15:38--16:15 UTC

Every snapshot-phase gate completes: core/integration, tokenizer,
language/objects/GC/JSON, all eleven bounded demos/servers, Test262 3292/3292,
the exact 1228-pass ECMA set, all fifteen full-stock Octane groups, and a
genuine byte-identical self-build. This is phase completion, not the combined
supervisor's final verdict or cross-platform acceptance.

Scores/wall seconds/peak RSS KiB:

| Group | Score | Wall s | RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 98.6 | 3.36 | 23808 |
| DeltaBlue | 101 | 3.47 | 54528 |
| Crypto | 187 | 25.01 | 38528 |
| RayTrace | 236 | 11.41 | 58880 |
| EarleyBoyer | 462 | 25.97 | 58880 |
| RegExp | 3.36 | 489.94 | 59008 |
| Splay | 586 | 5.20 | 294784 |
| NavierStokes | 257 | 10.67 | 27648 |
| PdfJS | 1074 | 18.22 | 97488 |
| Mandreel | 350 | 120.09 | 383832 |
| Gameboy | 897 | 15.53 | 57216 |
| CodeLoad | 99.9 | 29.87 | 59008 |
| Box2D | 419 | 13.82 | 59008 |
| zlib | 588 | 260.48 | 60288 |
| Typescript | 1421 | 100.57 | 290064 |

Mandreel's full-queue load no longer exhibits the classification cliff;
its 120.09-s process time agrees with the focused 117.28-s observation.
Self-build is **93.64 s / 199004 KiB**, output byte-identical to the frozen
seed. The accepted 186 executable self-build was 98.54 s / 239644 KiB;
its separate snapshot observation was faster at 83.09 s, so these unpaired
timings do not establish a universal speedup on every run. Memory is lower
than both those accepted observations. Typescript's RSS remains one growth
step above 186's executable observation; do not claim every workload shrank.

The input `artifacts/parity194-accept.snap` is deleted at 16:15 UTC before
the executable half starts. The archived seed remains available for byte
comparison; the deleted input is not recreated during executable tests.
Receipt: `artifacts/parity194-linux-cycle/`. Full executable and platform
gates continue serially on the same source, through `70d6be1`.

At 16:25 UTC executable core passes 15 programs / 376 assertions in
**159.87 s / 270932 KiB**, followed by tokenizer/language/objects/GC/JSON
and all eleven bounded demos/servers. Executable Test262 completes
**3292/3292**, zero failures/timeouts/unrun, **328.22 s / 218352 KiB**,
with the input snapshot absent throughout. Its full ECMA/Octane/self-build
gates follow; these partial successes do not establish the final verdict.

### 194 executable passing-set gate: one timeout, queue stopped

The complete executable ECMA result is **1227 pass / 21 fail (15 watchdog
timeouts) / 85 skips / zero unrun**, **425.93 s / 220740 KiB**. Dictionary
partition 6 times out at 10022 ms, versus 9719 ms in the full snapshot phase.
There are no gains and one lost accepted-186 pass. All 1333 filename results
are retained in `standalone194_2027_01_01`; do not average the two launchers
or replace this failure with the passing observation.

The first five executable Octane groups subsequently pass, but the remaining
duplicate queue is deliberately stopped during RegExp after the known
passing-set regression. This avoids another long benchmark cycle before a
forward VM correction. The supervisor has no completed acceptance verdict;
unfinished executable groups/self-build/platform gates remain unrun, while
the completed snapshot phase remains valid evidence. No source changes were
made until the old processes were terminated; no input snapshot was recreated.

The next investigation targets a real ownership/representation cost:
`Execution.resume` materializes the full native call chain after every budget
slice, then `result` republishes it. Native heap frames/context roots already
own that continuation. A heap-frame continuation should survive a budget yield
without adopting program/environment mirrors until an actual semantic,
inspection or teardown boundary. Root traversal, constructor metadata,
cross-context publication and native frame reuse must be audited before this
change; it must not trade a short timeout for a GC/lifetime regression.

### 196 preflight and CPU attribution, 1 January 2027

The full executable ECMA preflight is **1226 pass / 22 fail (16 watchdog
timeouts) / 85 skips / zero unrun**, harness elapsed **445983 ms**. It has
zero gains and two lost accepted-186 passes: FunctionObjects/15.3.1.1-3
(10023 ms) and dictionary redefinition partition 6 (10025 ms). Partition 8
passes at 7986 ms. All filenames are retained in
`standalone196_2027_01_01`. No process peak RSS was measured in this direct
run. The candidate is not accepted; broader gates have not been repeated.

Bounded CPU sampling separates the nested test kernel from the enclosing
standalone interpreter. The Function-constructor test's inner kernel has
only four sampled ticks over five seconds, insufficient for a useful hot
function ranking. A separate counter-enabled diagnostic completes in
9445 ms: 8000 CALL_EVAL exits, 16040 native entries, 115 ms measured native
execution and 16038 frame synchronizations / 1016 ms. Counter mode changes
collection behavior; these are attribution data, not watchdog acceptance.

The missing distinction is frontend installation. The standalone preparation
sequence installs `self_hosted_frontend.installEvalCompiler`; the bare
embedded VM plus `installStandardLibrary` does not. Its direct eval therefore
uses the shared portable parser/compiler through `JSContext.compileEval`,
then makes an execution frame. This is guest VM implementation code executing
under the outer interpreter, not Node supplying eval semantics. Nevertheless
it leaves a substantial repeated transition/materialization cost. Installing
the standard library alone must not be described as installing the complete
standalone frontend.

An outer-kernel sample, after 27 seconds of setup and over five seconds,
captures 489 ticks: 35.8% interpreter dispatch, 6.5% bytecode-frame entry,
and roughly a quarter distributed across property lookup/access helpers.
Published guest stacks include portable frame construction and value-cell
decoding. These stack stops are observations, not a time breakdown of those
individual JS functions. A previous window ended before sampling completed
and is not counted as a successful profile.

Dictionary partition 6 is different: its five-second inner-kernel sample
captures 436 ticks, including 36.2% interpreter dispatch, 13.3% bytecode-frame
entry, 4.6% bytecode call setup and 4.6% return handling. Property helpers
also consume a substantial distributed share. Thus neither workload supports
claiming that budget-only frame synchronization was the entire bottleneck.

An existing indexed-dispatch diagnostic image completes the unchanged
full-harness partition-6 diagnostic in 9501 ms versus the earlier balanced
9699 ms observation. This unpaired roughly 2% difference is not sufficient
evidence to change production defaults or claim recovery. No kernel code,
watchdog, instruction cap or corpus file changes in this investigation.

The profiling tool now launches a dedicated process group and terminates
both driver and forked worker after sampling, on errors and on its deadline.
Both completed sampling jobs leave no worker behind. Diagnostic artifacts
use the `artifacts/parity196-function-`, `parity196-dict6-` and
`parity196-indexed-` prefixes and are not checked in.
