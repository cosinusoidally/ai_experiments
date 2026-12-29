# Contract 182: watchdog cleanup validation

Started 29 December 2026. This validates the cleanup commits through
`cbe297c`; documentation and process-supervisor changes do not alter the VM
image. The implementation and focused measurements are described in
[watchdog workloads](watchdog-workloads.md). The validation cycle described
here is **complete**. Results are independently collected for this image,
not inherited from contract 178. Performance qualifications remain explicit.

## Image and recovered working point

- Snapshot SHA-256:
  `9835485c0f6a57fa26592c895c8b9bfd431f368322a2924daae91fb367670dd8`.
  The recovered checkout reproduces this hash from source under Node.
  Earlier js_min and genuine self-hosted source builds match it exactly.
- Focused Node core, native kernel argument-ordering checks, standalone
  objects, structural GC, optimized/O0 debug equivalence, binary file I/O
  and all 6854 native socket checks pass. Their receipts and limitations are
  retained in the watchdog report; they are not substituted for this cycle.
- A targeted seven-file ECMA run gains dictionary partition 6: one pass /
  six watchdog failures, with no changed limits or skips. The complete ECMA
  passing set is independently confirmed by both full Linux runs below.

## Completed fresh Test262 conformance run

The recovered executable passes **3292 / 3292** imported cases, zero failures,
timeouts or unrun. Harness 351047.766 ms, process wall 351.54 s, peak RSS
215036 KiB, exit zero. Receipts: `recovery182-test262.{log,time}`.
The snapshot remained present for this initial conformance run, so it is not
the later source-absent packaging/launcher acceptance gate. The pre-crash
truncated run is not counted. See [Test262 status](../../TEST262_STATUS.md).

## Validation sequence

1. Complete all fifteen stock Octane groups using `octane_compare.js`, pairing
   current and unchanged contract-178 snapshots. Control SHA-256:
   `d4e5064956ec93a7513d53ca2ec415c366ecb698b7f5fd97d6422ac4937df773`.
   Receipts: `artifacts/recovery182-octane/`. Do not claim complete Octane
   acceptance or a suite-wide speedup from partially completed pairs.
2. Run the remaining Linux launcher gates serially: core, tokenizer,
   language/object/JSON, bounded demos and servers, Test262, complete ECMA
   and genuine source rebuilding. Compare ECMA filenames, not just totals,
   against `snapshot178_2026_12_27` in `ECMA_TEST_RESULTS.tsv`.
3. Delete the disposable source snapshot before executable acceptance. Record
   executable results separately and include all fifteen stock Octane groups.
   Do not silently repeat an already completed same-launcher Octane run just
   because the broader supervisor also has a default Octane selection.
4. Complete current-source Node/js_min/Linux-self/Windows-self/Microsoft
   cscript identity and packaging, measuring build wall time and memory.
   Activate the existing Wine prefix; retain the memory guard and collect
   source-process RSS plus swap, not just Wine launcher's RSS.
5. Run Windows Test262 and shell/network gates, and clean original-tree
   mishmashvm bootstraps on Linux and Wine. Compare all eight golden outputs;
   restore the original Windows shell. Run bounded SDL test(16), including
   the `i` input and continued rendering. Do not modify application sources.
6. Update the filename matrix, chronological status and this report; check in
   tested changes. Any lost pass, corrupt heap or crash blocks acceptance.

Heavy jobs remain strictly serial. Record failures, RSS increases and lower
scores rather than hiding them behind an aggregate or changing limits.

## Completed paired snapshot Octane, 29 December 11:14--11:53 UTC

All **30 stock runs pass**: fifteen groups on each image, no exclusions,
unchanged benchmark sources/default work. Each control/current pair runs
serially in its own process through the same `js_runner.exe`. Receipts:
`artifacts/recovery182-octane/results.json` and per-group logs/time files.

| Group | Contract 178 score | Contract 182 score | Old peak RSS KiB | New peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 93.9 | 93.6 | 23424 | 23552 |
| DeltaBlue | 90.4 | 97.7 | 58752 | 58496 |
| Crypto | 175 | 181 | 37888 | 38016 |
| RayTrace | 220 | 225 | 58752 | 58752 |
| EarleyBoyer | 434 | 446 | 58752 | 58880 |
| RegExp | 3.22 | 3.34 | 58752 | 59008 |
| Splay | 601 | 627 | 294528 | 294656 |
| NavierStokes | 264 | 270 | 27392 | 27392 |
| PdfJS | 1043 | 1088 | 112484 | 105872 |
| Mandreel | 338 | 351 | 376764 | 393232 |
| Gameboy | 913 | 911 | 57216 | 57344 |
| CodeLoad | 96.5 | 99.1 | 58624 | 59008 |
| Box2D | 402 | 395 | 58752 | 58624 |
| zlib | 555 | 571 | 60032 | 60160 |
| Typescript | 1344 | 1351 | 278068 | 281160 |

Twelve scores improve; Richards, Gameboy and Box2D are slightly lower. Box2D
wall time is 14.38/14.51 s, despite the roughly 1.7% score difference. A single
pair is not statistical parity or evidence that every workload is faster.
The full stock zlib pair costs 275.64/268.15 s. Mandreel is 125.22/122.81 s,
but its peak RSS increases about 4.4%, an outstanding memory concern rather
than a hidden universal memory improvement. PdfJS falls from 19.36 to 17.54 s
and uses less peak RSS. These results concern the snapshot launcher; executable
stock-group correctness is independently completed below.

## Completed Linux snapshot-loader queue

Hello, alternate, core (15 programs / 376 assertions), tokenizer, language,
objects, GC workload and JSON pass. Core costs 163.43 s / 362080 KiB peak RSS;
the historical contract-178 core is 179.64 s / 344872 KiB. This is not an
adjacent CPU/memory control: the higher process peak is retained as a concern,
not hidden behind the lower wall time. All eight bounded demos and three
server checks pass (eleven application outcomes, 78.44 s total).

Full imported Test262 passes **3292 / 3292**, zero fail / timeout / unrun,
harness 335543.067 ms, summed tests 312078.799 ms, process wall 336.09 s,
peak RSS 214932 KiB, exit zero. Receipt: `cycle182/snapshot-test262.*`.
Full ECMA completes **1154 pass / 175 fail (18 timeouts) / four configured
skips / zero unrun**, harness 481672.753 ms, process wall 483.00 s, peak RSS
264640 KiB. Exact comparison of all 1333 filenames against the retained matrix
finds one gain (dictionary partition 6, 9787.774 ms) and zero lost baseline
passes. Node overlap is 1121 common / 97 Node-only / 33 guest-only. The new
matrix columns were added only after both launcher halves completed. The
recorded baseline file is archived at `artifacts/cycle182-baseline.tsv`, with
the original recorded hash. Receipt: `cycle182/snapshot-ecma.*`.

The genuine snapshot-launcher source rebuild passes SHA-256 identity in
94.05 s / 236944 KiB peak RSS. Receipt: `cycle182/snapshot-self-build.*` and
the saved `rebuildSHA256` in `results.json`. The supervisor deletes its rebuild
output after checking the hash, then deletes the disposable input snapshot
before the executable half. The original `recovery182.snap` pathname is also
absent.

## Completed executable non-Octane half, 29 December 12:13--12:32 UTC

With the source snapshot absent, hello/alternate, core (15 programs / 376
assertions), tokenizer, language/objects, GC workload, JSON and all eleven
bounded demo/server outcomes pass. Core costs 160.91 s / 362260 KiB peak RSS.

Full Test262 passes **3292 / 3292**, zero fail / timeout / unrun, harness
324010.342 ms, process wall 324.57 s, peak RSS 214968 KiB. Full ECMA is
**1154 pass / 175 fail (18 timeouts) / four configured skips / zero unrun**,
harness 467031.264 ms, wall 467.32 s, peak RSS 264500 KiB. Every filename status
matches the snapshot half: one gained dictionary test, no lost contract-178
passes, Node overlap 1121 common / 97 Node-only / 33 guest-only. Both fresh
columns are in `ECMA_TEST_RESULTS.tsv`.

The genuine executable source rebuild reproduces the common hash in 89.61 s /
237324 KiB peak RSS. The selected queue finishes `accepted=true`, with no
unexpected outcomes, and the executable hash remains unchanged. Receipts:
`artifacts/cycle182/`. Remaining executable stock Octane and fresh platform/
application gates are independently completed below, not inferred from this
selected queue's acceptance.

## Completed five-host identity and packaging, 29 December 22:22--22:40 UTC

All five build hosts produce the same **8463656-byte** normal snapshot with the
hash above. Source builds, not seed copying, are exercised on the guest hosts.

- Fresh Node: 7.13 s / 317432 KiB peak RSS.
- Fresh existing js_min: 123.14 s / 294852 KiB, library path set, no rebuild of
  the shell. Node/js_min snapshots compare byte for byte.
- Linux snapshot/executable self-builds: 94.05 / 89.61 s, 236944 / 237324 KiB,
  both byte-identical (receipts in `cycle182/`).
- Windows-self under Wine: 95.98 s / 243112 KiB GNU-time peak, byte-identical.
- Microsoft cscript 5.7: 690.292 s; actual source-process RSS-plus-swap peak
  1116604 KiB, helper 20804 KiB, simultaneous aggregate 1137408 KiB. Target
  swap is zero, guard failure null, sustained swap exchange zero, minimum
  host available 714124 KiB. The explicit static-swap allowance is 4096 KiB;
  no target swap is observed. Source peak is about 0.46% above the previous
  completed cscript sample, not a significant memory regression.

Node and cscript PE executables are bit-identical. Cscript packaging is
53.113 s / 80144 KiB aggregate peak / zero target swap; all seventeen Node
PE structural checks pass. Receipts: `artifacts/final182-{node,jsmin,wsh,winself}*`.
The normal packaging input pathnames are moved aside before the
Windows executable tests; this does not mutate snapshot contents.

These timings are retained, not described as universal performance parity.
Fresh js_min is slower than the earlier 107.79 s observation; Node is also
slower than its earlier 5.71 s sample. Different-session results do not isolate
source changes from environment differences. Cscript time is above the earlier
637.994 s, while its memory peak is effectively unchanged. Remaining platform
tests and same-source performance controls below are not inferred from build
identity alone.

## Completed Windows executable gates, 29 December 22:40--22:46 UTC

With both Node/cscript packaging input pathnames absent, Windows hello and
full Test262 pass: **3292 / 3292**, zero fail / timeout / unrun, harness
352104.131 ms, summed tests 322759.434 ms, wall 352.84 s, GNU-time peak RSS
203292 KiB, exit zero. Shell/ctypes and both loopback/default-all-interface
HTTP variants pass (106 checks each). Raw-MSVCRT packaging passes including
no-clobber publication and produces a PE byte-identical to Node's.

Receipts: `final182-wine-{hello,test262,shell,web,web-all}.*` and
`final182-crt-check.log`. These are fresh Wine runs, not physical XP/Win11 or
a full Windows ECMA acceptance claim. Clean mishmashvm bootstraps, bounded
SDL input, Linux executable stock Octane, packaging/debug and supplementary
program gates are independently recorded in the following sections.

## Completed clean application bootstraps and SDL, 29 December 22:47--22:58 UTC

The original mishmashvm checkout is used on both platforms, without source or
configuration edits. Its configured temporary directory is recreated after
reboot. The supervisor moves only the eight known generated outputs aside,
retains before/after copies, and runs the original bootstrap scripts.

- Clean Linux bootstrap passes in **253.001 s**, default heap maximum. All
  eight outputs match the established golden hashes. GNU-time process peak
  is 200796 KiB; this is not an aggregate simultaneous-process measurement.
- Clean Windows bootstrap passes in **261.425 s**, default heap maximum.
  All eight outputs match their goldens and compare byte-for-byte with the
  Linux results. `shellRestored=true`; the original Windows shell SHA-256 is
  independently checked after both bootstrap and SDL tests. The Wine command
  supervisor's GNU-time RSS is not treated as the detached compiler's peak.
- Bounded Linux SDL `test(0)` / `test(16)` pass in **5.774 / 31.691 s**.
  Bounded Wine `test(2)` / `test(16)` pass in **22.922 / 32.331 s**. Both
  test(16) runs acknowledge the input sequence including **i**, continue
  rendering afterward and exit zero on normal close. Wine shell restoration
  passes again. These are bounded checks, not an indefinite stress claim.

Receipts: `artifacts/final182-mish-{linux,wine}/result.json` and
`artifacts/final182-sdl-{linux,wine}/result.json`, with their compile/input/
render logs. The application worktree remains clean. No hash inconsistency
or new application/VM crash occurs in these runs.

## Completed supplementary, packaging and debugger gates, 29 December 23:00 UTC

The seven-program supplementary matrix passes on both Linux launchers:
**14 outcomes, zero failures**, with the disposable snapshot deleted before
the executable half. This includes structural GC, raw FFI, self-hosted
frontend/net.js compilation, NativeCompiler dependencies, demo8 runner I/O
and multiplexed contexts. Both structural runs check 30 audits / 169327 edges /
425 property indexes / 57 binding indexes, with 86 embedding collections and
maximum observed bump 515664 bytes under the unchanged 8 MiB cap. Receipt:
`artifacts/programs182/`.

All **61 ELF/launch checks** pass, including packaging through Node, js_min,
snapshot-loaded and generated-executable hosts, unmodified input bytes,
standalone startup, error locations, heap flags and no-clobber publication.
Linux large binary I/O, all **6854 socket checks**, shell/ctypes and both
**106-check HTTP** variants pass. Receipts: `final182-{elf-check,file,network,
linux-shell,linux-web,linux-web-all}.log` and their owned artifact directories.

Debug artifact build checks pass for optimized/O0 and debug/non-debug pairs,
including unchanged instruction streams, renamed snapshot/sidecar/executable
identity, damaged-sidecar rejection and execution with inputs absent. These
are build/packaging checks, not four additional full-core reruns. The kernel
debugger passes its real-kernel decoding, source/disassembly, variables,
stack/frame-boundary and interrupt/continue acceptance. Real GDB consumer
checks also pass; debugging does not mutate either executable. Receipts:
`debug182-build-check.log`, `debug182-own-debugger.log`, `debug182-gdb.log`,
and `artifacts/debug182/`.

The matched-launcher same-source seed build control and the separately
measured full stock executable Octane selection are recorded below. The
paired snapshot Octane results are not rerun for this step.

Preliminary same-source construction observations reproduce the expected hash
from both seeds: old contract 178 through js_runner, 101.72 s / 237556 KiB;
new contract 182 through the executable, 94.85 s / 235652 KiB. These use
different launchers and are not treated as a clean interpreter speedup claim.
A same-js_runner pair after the executable stock pass removes this launcher
difference; its result is recorded below. Preliminary receipts:
`artifacts/perf182-{oldseed,newseed}.{log,time}`.

## Completed stock executable Octane, 29 December 23:07--23:27 UTC

All **fifteen stock groups pass**, zero unexpected outcomes, selected queue
`accepted=true`. The disposable input is deleted before the first benchmark
and remains absent throughout; the executable hash is unchanged. Receipts:
`artifacts/exe-octane182/`. These are independent executable measurements, not
snapshot scores relabeled as executable results. The wrapper's `--diagnostics`
prints benchmark details; upstream sources and default work are unchanged.

| Group | Executable score | Wall s | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 99.0 | 3.46 | 23808 |
| DeltaBlue | 103 | 3.38 | 54528 |
| Crypto | 188 | 24.66 | 38400 |
| RayTrace | 232 | 12.57 | 59136 |
| EarleyBoyer | 459 | 26.04 | 59136 |
| RegExp | 3.24 | 506.44 | 59264 |
| Splay | 578 | 5.15 | 294912 |
| NavierStokes | 257 | 10.72 | 27776 |
| PdfJS | 1027 | 19.57 | 105560 |
| Mandreel | 347 | 124.49 | 393552 |
| Gameboy | 898 | 15.47 | 65536 |
| CodeLoad | 101 | 30.04 | 59008 |
| Box2D | 407 | 14.07 | 59008 |
| zlib | 582 | 262.79 | 60544 |
| Typescript | 1181 | 119.99 | 270920 |

Cross-launcher/time-of-day score differences are not matched performance
controls. In particular, executable Typescript is slower than the earlier
snapshot sample, while using less peak RSS; do not silently attribute that
difference to source changes or call it parity. The earlier paired same-loader
old/current snapshot table is the proper VM-change control collected here.
Mandreel's higher peak versus that old control remains explicitly recorded.

## Final matched build control and bounded JS-Interpreter coverage

The adjacent **same-js_runner** old/current pair builds the same frozen source
tree and produces the expected common snapshot in both cases:

- Old contract-178 seed: **104.25 s / 234984 KiB** peak RSS.
- Current contract-182 seed: **103.67 s / 234992 KiB** peak RSS.

The roughly 0.6% time difference and 8 KiB RSS difference are effectively
flat, not evidence of a material build speedup. This removes the launcher
confound in the preliminary observations above. It measures the two seeds
executing the same builder, not old versus new builder-source cost on js_min.
Receipts: `artifacts/perf182-matched-{old,new}.{log,time}`. Both outputs compare
byte for byte with the Node reference.

All four default bounded JS-Interpreter cases pass for upstream and the local
optimized interpreter on both direct Node and the guest executable: sixteen
case outcomes, zero failures/unrun. Receipts: `artifacts/jsinterp182-*.log`.
This does not rerun the optional long nested/self-parsing experiments or claim
a speed improvement from these tiny correctness workloads.

## Final disposition, 29 December 2026

The complete stated cycle passes its acceptance gates: both Linux launchers,
exact ECMA passing-set comparison, all fifteen stock Octane groups on both
deployment paths, Linux/Wine Test262, bounded demos/servers and supplementary
programs, structural GC, five-host source-build identity, cscript/CRT/ELF/PE
packaging, clean Linux/Windows application bootstraps, bounded SDL inputs,
optimized/O0 debug artifacts and both debugger consumers. No lost baseline
pass, new crash, heap corruption or hash inconsistency is observed. Source
snapshots are absent during executable-only gates and input/executable hashes
remain unchanged. No heavy test/build process is left running at handoff.

ECMA is **1154 pass / 175 fail / four configured skips**, with eighteen
timeouts, not full compliance. Node parity gains exactly one test in this
batch; 97 Node-passing files remain guest failures (including parked Date/
Unicode, six performance-limited files and other documented corpus/extension
differences). Optional slow churn and long nested experiments are outside
this standard cycle; no new skip or relaxed limit is introduced.

Correctness acceptance is not universal resource/performance parity. The
snapshot old/current stock pair has twelve higher and three slightly lower
scores. Mandreel's roughly 4.4% higher peak RSS and the higher historical core
peak remain concerns, not hidden gains. Fresh js_min/Node/cscript build times
are higher than earlier unpaired samples; the matched guest-seed build pair
is flat. Typescript differs across launcher/time-of-day samples. Do not
attribute these unpaired differences without further controlled measurement
or claim that all performance bottlenecks are fixed. The next implementation
work remains general VM/compiler improvements for the six outstanding
watchdog workloads, with Date/Unicode still parked.

## Supervisor baseline and disposable-input handling

The validation supervisor accepts the checked-in matrix directly when old
temporary logs have been removed:

```sh
node guest_vm/tools/validate_snapshot_exe_suites.js \
  artifacts/cycle182.snap artifacts/recovery182.exe artifacts/cycle182 \
  --ecma-baseline ECMA_TEST_RESULTS.tsv \
  --ecma-baseline-column snapshot178_2026_12_27 \
  --only hello,alternate,core,tokenizer,language,objects,gc,json,apps,test262,ecma,self-build
```

The input is an explicitly disposable snapshot, not a retained build artifact.
Matrix loading rejects missing columns, duplicate filenames, invalid statuses
and empty input. Its hash and chosen column are retained in the receipt.
The ordinary run-log baseline mode is unchanged. This does not modify the
ECMA harness, testcase semantics, timeout or skip policy.

A real executable-only hello selection passes with `accepted=true`, loading
exactly 1153 PASS / 176 FAIL / four SKIP baseline entries and checking that its
disposable snapshot is absent. Receipt: `artifacts/supervisor182-probe/`.
The main two-launcher queue is using the same matrix loader; no VM source or
image bytes changed for this process-supervisor addition.

An explicitly selected `--phase exe` already performs hash-checked
disposable-input deletion during initialization, before any guest program
starts; that behavior is unchanged. Resumed jobs must preserve the same
baseline column and launcher/job selection. The source-absent condition and
executable hash remain checked throughout acceptance.
