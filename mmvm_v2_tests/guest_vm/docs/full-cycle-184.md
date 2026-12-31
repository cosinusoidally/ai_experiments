# Contract 184: performance recovery validation

Completed 31 December 2026, with the watchdog and measurement qualifications
below. The original broad supervisor's failed verdict is preserved; a separate
complete ECMA confirmation establishes the recovered passing set.
This report belongs to the smaller compilation units and boolean-sequence
fusion described in [performance recovery](performance-regression-recovery.md).
No corpus, demo, C code, watchdog, instruction limit or skip policy changes.

## Acceptance inputs

Normal optimization, standalone format 2, native contract 184, default heap
maximum. The contract increments because native dispatch instructions change;
the bytecode and record layouts do not change. All unproven compiler-inlining
experiments have been removed from the source under validation.

ECMA acceptance compares exact filenames with the immutable recorded
`standalone183_scope77_2026_12_31` matrix column. That baseline has 1225 passes,
23 failures including 15 watchdog timeouts, 85 configured skips and zero unrun.
The historical pre-Date dictionary partition-6 pass is checked independently;
the recent narrowed-scope baseline must not conceal that older lost pass.

The full serial queue covers both Linux launchers, core/embedding, tokenizer,
language/objects, GC, JSON, bounded demos and servers, imported Test262, ECMA,
all fifteen stock Octane groups and genuine self-hosted source rebuilds.
Additional gates cover debug consumers, Node/js_min source-build identity,
Microsoft cscript/Windows self-builds and packaging, Wine language/network
checks and original-tree Linux/Windows mishmashvm bootstraps and SDL input.
Executable-only phases remove their disposable snapshot inputs before tests.
Each completed result will be recorded below; earlier reports are not new
results for this image.

## Completed focused checks

- Node and existing i386 js_min source builds produce the same snapshot,
  SHA-256 `c0441720e062fd1934b7bd3408d1d41a973e5e80b722049067c108bd156a2ca9`.
  Final js_min build: **107.73 s / 280520 KiB peak RSS**, versus retained
  monolithic Date build 112.11 s / 383368 KiB. Memory falls 26.8%, below the
  pre-Date 294880 KiB observation. Receipt: `perf184-boolean-jsmin.{log,time}`.
- Default/O0 debug generation preserves instruction bytes relative to each
  corresponding non-debug build. Both discover 394 canonical functions;
  default emits 865624 kernel bytes and O0 559677. Statement/local availability
  checks pass. The default kernel grows by 1136 bytes, 0.13%, over contract 183;
  this is not the removed compiler heuristic's larger expansion.
- Direct Node core: 15 guest programs / 376 assertions, existing embedding,
  heap, kernel and sliced-control-flow checks pass. Process 17.14 s /
  447112 KiB peak RSS. This is the portable build-host path, not standalone
  core timing or an aggregate memory measurement.
- Normal-watchdog dictionary partition 6: pass, 9681 ms; process 32.57 s /
  198896 KiB. The 319 ms margin is modest; no claim is made for the remaining
  heavy timeout files.

## Both full Linux queues completed, 12:54--14:08 UTC

Source is `d4b59fb`; subsequent edits so far only record results. Executable
SHA-256 is `4de876e08490a476c73ee282570012d173eeb0b959fc018edf5cb3a2699cd3cc`.
The immutable raw record is `artifacts/recovery184-cycle/results.json`.
The supervisor deletes `recovery184-accept.snap` before the executable half
and checks the executable hash after each program. Both genuine source
rebuilds reproduce the common snapshot hash; they do not copy a seed.

- Both core runs pass: 15 guest programs / 376 assertions plus existing
  integration/embedding checks. Snapshot/executable costs are
  **160.52 / 155.81 s**, peak RSS **372744 / 372908 KiB**. The last Date
  executable observation was 170.67 s / 332708 KiB: this run is faster but
  the core process peak is 12.1% higher, not a universal memory improvement.
  The earlier pre-Date executable core was 362260 KiB. These historical
  observations are not adjacent same-source controls.
- Tokenizer, language, object integration, 24-round GC workload and all
  12 JSON tests pass on both launchers.
- Bounded apps: **11/11 each**, demos 1--8 and three HTTP servers;
  **77.810 / 77.919 s** overall. No long demo8 run is substituted for GC
  coverage or described as sustained frame-rate measurement.
- Imported Test262: **3292/3292 on each**, no failures, timeouts or unrun.
  Snapshot/executable **315.88 / 323.17 s**, **201784 / 202100 KiB**;
  prior Date executable was 356.85 s / 215532 KiB.
- All fifteen stock Octane groups complete correctly on both launchers.
  Per-group measurements are below; passing is not a CPU-neutrality claim.
- Genuine source self-build: snapshot/executable **89.73 / 89.91 s**,
  **238984 / 239316 KiB**, bit identical. Prior Date executable was
  95.06 s / 238556 KiB: time is lower and measured RSS effectively flat.

### ECMA acceptance is not yet clean

The full snapshot run gives **1226 pass / 22 fail (14 timeouts) / 85 skip /
zero unrun**, **417.66 s / 248688 KiB**. Exact baseline comparison shows one
gain (dictionary partition 6), no lost passes. The executable run gives
**1224 pass / 24 fail (16 timeouts) / 85 skip / zero unrun**,
**446.25 s / 248548 KiB**. It times out on the formerly passing
`ecma/FunctionObjects/15.3.1.1-3.js` and dictionary partition 6. Both passed in
the earlier snapshot run (FunctionObjects 8337 ms). The full supervisor
therefore correctly reports **accepted=false**. Its report is preserved;
the focused pass is not used to overwrite a full-run timeout.

The FunctionObjects test builds two 2000-parameter functions and repeatedly
evaluates argument names. Its timeout, and the differing stock timings below,
need confirmation before attributing this entirely to a semantic or native
code regression. A fresh complete executable ECMA run then used the same
image, unchanged ten-second watchdog and verbose per-file output.

**Complete confirmation, 17:20--17:27 UTC:** 1226 pass / 22 fail (14 timeouts) /
85 skip / zero unrun, process **435.57 s / 259304 KiB**. Exact filename
statuses equal the snapshot run: zero lost baseline passes and one restored
pass. FunctionObjects completes at 9913 ms and dictionary partition 6 at
9865 ms. The read-only audit verifies all 1248 RUN records in order, 1248
unique results and the exact 85 skips, with zero missing/unexpected/duplicate
records. The initial supervisor's `accepted=false` is retained; this separate
full confirmation supplies the clean passing-set comparison rather than
rewriting its timeouts. Both original and confirmation matrix columns are
recorded in `ECMA_TEST_RESULTS.tsv`. Margins remain small; this is not a
promise of watchdog stability under arbitrary host load.

### Stock Octane, normal upstream work

Scores/RSS are measured in separate serial processes. The earlier reference
is the final contract-183 executable, not a new adjacent control. The two
current launchers use identical native kernel bytes but ran at different
times; the slower executable observations must remain visible.

| Group | Prior 183 score | Snapshot score | Executable score | Snapshot/exe wall s | Snapshot/exe RSS KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Richards | 100 | 105 | 85.7 | 3.38 / 3.36 | 23936 / 24064 |
| DeltaBlue | 103 | 104 | 84.9 | 3.45 / 4.49 | 55680 / 57728 |
| Crypto | 191 | 199 | 159 | 22.58 / 27.51 | 37632 / 38016 |
| RayTrace | 236 | 243 | 204 | 11.37 / 13.51 | 58880 / 59264 |
| EarleyBoyer | 467 | 488 | 410 | 24.77 / 30.31 | 58880 / 59136 |
| RegExp | 3.32 | 3.52 | 3.46 | 466.63 / 483.01 | 59136 / 59264 |
| Splay | 610 | 628 | 548 | 4.83 / 5.30 | 295040 / 295168 |
| NavierStokes | 264 | 278 | 274 | 9.89 / 10.11 | 27776 / 27904 |
| PdfJS | 1047 | 1117 | 1091 | 17.20 / 18.60 | 105736 / 105868 |
| Mandreel | 357 | 372 | 336 | 115.70 / 127.83 | 377252 / 377396 |
| Gameboy | 910 | 960 | 871 | 14.48 / 15.86 | 57600 / 57856 |
| CodeLoad | 102 | 108 | 97.4 | 28.01 / 31.08 | 59008 / 59264 |
| Box2D | 426 | 446 | 390 | 12.92 / 14.65 | 59008 / 59136 |
| zlib | 575 | 632 | 573 | 242.09 / 267.23 | 60288 / 60416 |
| Typescript | 1335 | 1375 | 1320 | 102.97 / 107.67 | 273668 / 274196 |

## Windows/build gates, 17:28 onward

Microsoft cscript 5.7 is verified in the existing 32-bit Wine prefix. Its first
monitored source-build attempt is stopped by the guard at **646.860 s**:
target swap bursts to **12648 KiB**, exceeding the explicit 8192 KiB allowance.
It does not produce a completed snapshot or prove identity. Actual maximum
source RSS-plus-swap is **1131728 KiB**, 1.35% above the previous completed
1116604 KiB sample. Minimum host available memory is 812792 KiB, no sustained
swap-exchange interval is recorded, and the guard reports the failure rather
than hiding it. Host-wide page-outs also occur; zero target swap is not
claimed for this attempt. Receipt: `artifacts/recovery184-wsh.*`. Other heavy
checks remain serial; a guarded retry is pending.

Node PE packaging passes all 17 structural checks. Its input pathname is
renamed away before Windows executable checks. Genuine Windows self-build
under Wine produces the same snapshot hash: **110.71 s / 242324 KiB GNU-time
peak**, compared with the older unpaired 95.98 s / 243112 KiB observation.
This is not an aggregate Wine memory measurement or a build-time neutrality
claim. Wine Test262 and application/platform gates were pending at that point.

Wine Test262 subsequently completes **3292/3292**, zero failures, timeouts or
unrun: **373.50 s / 220732 KiB GNU-time peak**, harness 372870 ms. Shell/ctypes
integration and both loopback/default-all-interface HTTP modes pass, 106
checks each. No X11 demo is run on Windows.

### Adjacent CPU controls, 17:48--17:49 UTC

Three unchanged stock groups run serially, old Date-183 then current-184 for
each group, using the same executable launcher and current corpus/runner.
These are targeted controls, not a second full Octane run. They do not show a
material interpreter regression, nor establish a large general speedup:

| Group | Old/current score | Old/current wall s | Old/current RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 99.1 / 101 | 3.63 / 3.29 | 24064 / 24064 |
| DeltaBlue | 102 / 102 | 3.42 / 3.43 | 54528 / 53504 |
| Box2D | 426 / 425 | 13.55 / 13.47 | 59136 / 59264 |

Receipts: `artifacts/recovery184-control{183,184}-NAME.{log,time}`.
The full-cycle demo8 debug windows are also essentially unchanged: old/current
rolling 18.6/18.3 FPS, garage 14.4/14.3, free-drive autopilot 18.9/18.8. These
are bounded five-second reporting windows including mode changes, not a
dedicated sustained benchmark or a claim that garage holds 20 FPS.

## Application and direct-host completion, 17:49--18:07 UTC

- Clean original-tree Linux mishmashvm bootstrap: **244.041 s** supervisor
  duration (GNU time 244.15 s / 207380 KiB). Clean Windows bootstrap:
  **253.640 s**, with `shellRestored=true`. The Wine wrapper's 72168 KiB
  GNU-time figure is not the detached compiler's actual peak and is not
  presented as such. All eight outputs on each platform match the established
  goldens and compare byte-for-byte across platforms. Default VM heap maximum,
  no mishmashvm source edits. Receipts: `recovery184-mish-{linux,wine}/`.
- Bounded SDL: Linux `test(0)` / `test(16)` **5.610 / 31.257 s**; Wine
  `test(2)` / `test(16)` **22.597 / 31.827 s**. Input including **i** is
  acknowledged; rendering continues and normal close succeeds. Windows shell
  restoration passes, and the mishmashvm worktree remains clean.
- Supplementary matrix: **14/14 outcomes**, seven programs on each launcher:
  structural GC, raw FFI, frontend, net.js compilation, native dependencies,
  demo8 I/O and three-context scheduling. Disposable source image deleted
  before the executable half. Structural GC has 30 audits, 169327 edges,
  425 property-index / 57 binding-index audits and 86 embedding collections;
  maximum observed bump 515664 bytes with an 8 MiB guest cap. This complements
  the separately passing native-counter GC workload, not replaces it.
- Fresh final Node source build: **6.23 s / 329012 KiB**, same snapshot hash.
  The older pre-Date Node observation was 7.13 s / 317432 KiB; this is faster
  but not a Node RSS-reduction claim. Direct existing i386 js_min core:
  **308.58 s / 310344 KiB**, 15 guest programs / 376 assertions plus existing
  integration checks, passed. Library path set; no shell rebuild or rpath.

## Packaging/debug and bounded interpreter completion, 18:07--18:09 UTC

- ELF/launch acceptance: **61 checks**, including Node/js_min/guest packaging,
  source preservation, no-clobber publication, current argument/environment
  handling and the normal loader. Receipt: `recovery184-elf-check.log`.
- Optimized/O0 debug artifact checks pass: -g preserves corresponding code,
  renamed snapshots/sidecars/executables are bit identical, damaged sidecars
  are rejected, and executables run with snapshot/sidecar inputs removed.
  Real GDB and the kernel debugger pass. The latter runs through both existing
  js_min and the guest executable, including interrupted/resumed native GC.
  Receipts: `recovery184-debug/`, `recovery184-{gdb,kdbg-jsmin,kdbg-guest}.log`.
- All four default bounded JS-Interpreter cases pass for upstream and the
  local optimized interpreter on direct Node and the guest executable:
  **16 outcomes**, no failures/unrun. The optional long nested/self-parsing
  experiments are not repeated or counted as part of this small suite.

## Cscript completion and final publication, 18:10--18:23 UTC

The retry completes in **638.989 s** and produces the common snapshot hash.
Node, existing js_min, Linux snapshot/executable self-hosts, Windows self-host
and Microsoft cscript all generate the same **8601672-byte** snapshot from
source. No input-image copying or larger VM heap is used.

Actual JScript source-process peak RSS is **1131700 KiB**, with **zero target
swap**, no guard failure and minimum host available **1103560 KiB**. Compared
with the previous completed source-process measurement (690.292 s /
1116604 KiB), time is 7.4% lower and RSS is 1.35% higher: approximately flat
memory, not a memory reduction. The explicit static-swap allowance is 16384
KiB; it is not consumed. Low-memory and sustained-swap aborts stay enabled.
The aborted 8192 KiB attempt above remains part of the record.

**Sampling qualification:** that source-build match uses a forward-slash path
fragment. The conversion helper receives an absolute Windows backslash path,
so only the main source process is selected. Its high-water measurement is
valid, but this is **not** a measured simultaneous source-build-plus-helper
peak. The corrected packaging match is simply `wsh_`, independent of path
separators. The monitor observes the parent and both conversion helpers in
that run. Do not silently call the source-only number an aggregate.

Cscript PE packaging completes in **47.989 s**, **79540 KiB maximum aggregate
RSS-plus-swap**, zero target swap, no guard failure. Component RAM high-water
marks are parent 59096 KiB, binary-to-hex helper 36220 KiB and hex-to-binary
helper 20912 KiB. The helpers run serially. This separately measures the
bounded transport, not the exact source-build overlap. The previous aggregate
packaging observation was 53.113 s / 80144 KiB.

The cscript PE compares byte-for-byte with Node's and passes all 17 structural
checks. Its packaging input is renamed away before executable hello. Raw
MSVCRT packaging/publication acceptance passes, including no-clobber behavior;
its PE is also byte-identical. Common Windows executable SHA-256:
`a81c85665587d572a3db7283f0dcb2ac94b2cc99952a01b57808d6e6109e6d47`.
Receipts: `recovery184-wsh-final.*`, `recovery184-wsh-pe.*`,
`recovery184-wsh-hello.log` and `recovery184-crt.log` in `artifacts/`.

Zero target swap is **not** zero system-wide paging: the completed source
monitor records 12 page-ins and 95790 page-outs system-wide. Packaging records
7 page-ins and no page-outs. The source run's overwhelmingly one-way idle-page
reclamation is preserved rather than described as a completely swap-free host.
No swap settings, madvise policy, VM heap maximum or test limits are changed.

## Final disposition

All stated functional gates above complete. Confirmed full ECMA has one
restored historical pass and no lost baseline passes; 22 existing failures
and 85 explicitly configured exclusions remain. Both original full-run
timeouts and the later complete confirmation are recorded, not replaced by
selected reruns. The original supervisor still truthfully says
`accepted=false`; this report does not relabel it as an automatically clean
first attempt. Watchdog margins remain small.

The principal js_min build-RSS regression is corrected, with its final peak
26.8% below the retained Date image. Adjacent CPU controls are neutral, not a
large general speedup. Higher core RSS, slower unpaired Windows build timing
and slower initial executable stock samples remain explicit qualifications.
No claim of universal CPU/RSS improvement or full ES5.1 compliance is made.
VM source stays frozen at `d4b59fb`; subsequent commits record validation and
matrix history. No generated binaries/logs, corpus or demo edits are checked in.
