# Handler-packing cross-platform and full Octane validation

Implementation: `0ca023f`, native contract 153. Follow-up to the Linux
[handler-packing checkpoint](guest_vm/ECMA_HANDLER_REGISTER_PACKING.md).
Status: COMPLETE. Requested correctness/build checks and targeted performance
controls are complete below. Scope is explicit for each corpus. No VM code
fix was required during this validation; implementation remains `0ca023f`.

All heavy jobs run serially. Defaults include the 512 MiB guest maximum.
No external test/demo/application sources, C implementation, Wine prefix
configuration or original supplied DLLs are modified. Existing i386 execution
works natively; stop rather than work around an execution-environment failure.

## Scope

- Fresh Microsoft cscript 5.7 source build, actual-process resident/swap
  monitoring and safety reserve, byte comparison with the fresh Node snapshot.
- Independent cscript/Node Win32 executable packaging and byte comparison.
- Windows hello, structural GC, full Test262 and comparison of Linux-passing
  ECMA filenames against Wine, preserving existing failure classifications.
- Clean Linux/Windows mishmashvm bootstraps in the original checkout,
  recoverably preserving generated outputs and checking all eight established
  object hashes. Restore and hash-check the original Windows js.exe.
- Bounded SDL/input acceptance, including test(16) and `i`. Do not reopen the
  explicitly parked intermittent Penguin investigation or run repeated hunts.
- All fifteen Octane groups in full stock mode through the standalone Linux
  executable, including RegExp, with timings, peak RSS and score/status.
  Run groups serially in fresh processes so a failing group cannot suppress
  the rest; do not substitute quick runs for stock scores.

The Node process used for measurement/supervision supplies no guest language
semantics. Wine results are not new physical Windows/XP measurements.
Generated images, raw logs and samples stay ignored under
`artifacts/handler-final-*`; only the human-readable report is checked in.

## Progress

- Native executable hello passes. The supplied Wine prefix reports Microsoft
  Windows Script Host 5.7, not Wine's replacement scripting engine.
- Fresh cscript source build started with actual-process memory monitoring.

## Fresh cscript source build

PASS, exit zero. Snapshot compares byte-for-byte equal to fresh Node, js_min
and genuine self-hosted builds: **8207232 bytes**, SHA-256
`09530ff820a9e2bf4b5a2f829ff95debafe7c5bd12cda1ab480c2bcdeba014ea`.

- Elapsed **623.913 s**; previous lazy-metadata observation **572.281 s**.
  This run is about 9.0% slower; no build-speedup claim or assumption that
  all the difference is environmental. Native interpreter code is unchanged.
- Actual cscript-process VmHWM **1187128 KiB**, preceding **1194900 KiB**.
- Both VmSwap and mapped Swap remain **zero** across 622 samples; maximum
  resident-plus-swap **1187128 KiB**, private resident **1175388 KiB**.
- Minimum host-available memory **1027504 KiB**; no safety guard triggered.
- Runtime construction **329.700 s**, standalone preparation **176.734 s**,
  writing **105.634 s**. Nested parsing/lowering/assembly phases are not added
  again to those totals.

Receipts: `artifacts/handler-final-cscript-build.*`. Peak memory refers to the
real Microsoft cscript process, not the Wine launcher or the entire desktop.

## Independent Win32 packaging

PASS: cscript packages its own fresh source-built snapshot, and Node separately
packages the Node snapshot. The executables compare byte-for-byte equal:
**8249344 bytes**, SHA-256
`03c15ec3c43158f3aa1f17c5281f7728d2245644c6e52bbae5c20761aacd0ac4`.
Cscript packaging takes **50.160 s**, actual process VmHWM **58912 KiB**,
zero swap. The original cscript snapshot pathname is moved away before
application execution. The resulting PE runs hello.js successfully in Wine.
Receipts: `artifacts/handler-final-cscript-package.*`,
`artifacts/handler-final-windows-hello.log`.

## Interruption recovery and Windows GC

The machine/session interruption occurred after the first Windows Test262
process printed a complete **3292/3292 pass**, zero-failure/timeout/unrun
summary (328176.056 ms harness, 306853.550 ms tests). Its supervisor stopped
sampling at 291241 ms and did not save a process-exit receipt. Preserve that
completed correctness log, but do not claim a confirmed original exit status
or complete peak-memory measurement. A fresh full confirmation run obtained
those missing receipts, as recorded below; cscript was not rerun.
Image hashes were rechecked and native i386 hello still runs after recovery.

Fresh Windows structural GC: PASS, exit zero. **24 workload rounds, 30 audits,
164187 edges, 254 property-index audits, 57 binding-index audits, 86 embedding
collections**, maximum observed bump **522216 bytes**, unchanged **8 MiB cap**.
Runtime construction 17978.321 ms, workload/check 27916.488 ms.
Receipt: `artifacts/handler-final-windows-gc.log`.

The fresh Windows Test262 confirmation now has a complete **3292/3292 pass**
summary, zero failures/timeouts/unrun, and a saved **exit-zero** supervisor
receipt. Harness **369909.567 ms**, test time **343604.004 ms**. This second
full run was needed for the lost exit/monitoring receipt, not a semantic fix
or a retry that replaces an observed test failure. The first completed log
remains retained separately. The completed Windows ECMA comparison follows.
Confirmation process elapsed **370.701 s**, actual VmHWM **307792 KiB**,
private resident maximum **304088 KiB**, zero VmSwap/mapped Swap across
371 samples. Minimum host-available memory **1650572 KiB**; no guard fired.
Receipts: `artifacts/handler-final-windows-test262-confirmation.*`.

## Windows ECMA filename parity

PASS: all **1090 specific Linux-passing filenames also pass in Wine**, with
zero additional failures, timeouts, aborted tests or unfinished comparisons.
Four serial batches complete 393, 364, 289 and 44 files, each with exit zero.
Comparison wall time **289.404 s**, including separate batch startups. The
large-formal FunctionObjects/15.3.1.1-3.js passes in 9686.177 ms.

This is the exact Linux-passing set from the completed handler-packing full
run, not a claim that all 1333 corpus files pass Windows. The **239 Linux
failures and four existing default skips were not selected** and are not
counted as Windows passes or skips. No external corpus or watchdog changes.
The old completed 997-file Windows comparison is superseded for coverage,
not erased. All 1090 outcomes and batch exit receipts remain in
`artifacts/handler-final-windows-ecma/results.json` and its batch logs.

## Clean mishmashvm bootstraps

Linux: PASS, **281.171 s / 337444 KiB** peak RSS (GNU time over the real
bootstrap process tree). Previous observation **253.077 s / 358940 KiB**:
this run is about 11.1% slower with about 6.0% lower observed peak RSS. These
are unpaired measurements; no performance-neutrality claim. Default 512 MiB
guest maximum, same original checkout and unmodified bootstrap.sh.

All eight generated ordinary/`.new` outputs match the established SHA-256
manifest. Their prior copies were moved into the receipt's `before/` tree;
compiler inputs and application sources were not edited. Receipt:
`artifacts/handler-final-mishmash-linux/` and its .time/.log siblings.
Windows: PASS, **290.869 s** (preceding observation 259.126 s). Again all eight
objects match the same reference hashes. No Windows-bootstrap RSS is reported
from the Wine launcher as though it were the actual guest's memory.

The Windows original js.exe is restored and byte/hash-checked after bootstrap
and after SDL acceptance. Bounded SDL tests **2 and 16 pass**, including `i`,
normal WM_CLOSE and exit zero (23.982 / 36.154 s). Only one routine cycle was
run; the parked intermittent Penguin investigation was not reopened. Receipt:
`artifacts/handler-final-mishmash-windows{,-sdl}/`.

Both bootstrap output sets are identical to each other and to the established
manifest (ordinary and `.new` files):

- my_libc.o: `0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964`
- stubs.o: `0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403`
- tcc_bin/libtcc1.o: `59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3`
- tcc_bin/tcc_boot3.o: `b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365`

The mishmashvm tracked worktree is unchanged. Linux tests **0, 1, 2 and 16**
all exit zero. Test 0 has the expected native C/FFI markers; test 1's colour
noise and test 2's bitmap text after keyboard input were visually inspected.
Test 16's textured board/penguin were visually inspected, right/up/undo/reset/
`i` input was delivered, and subsequent FPS lines (34/30/33) precede normal
WM_DELETE_WINDOW close. This is bounded functional acceptance, not a controlled
rendering benchmark or a long endurance run.

Windows tests **0 and 1** also exit zero. Test 0 has matching native completion
markers; test 1's colour noise was visually inspected and closed through
WM_CLOSE. The original Windows shell is restored and byte-compared once more.
Together with the bounded 2/16 supervisor, all four selected application
checks pass on both platforms. Screenshots and input logs are ignored receipts,
not checked-in assets. No mishmashvm source or supplied DLL changed.

## Full stock Octane

All **15/15 groups PASS**, each exit zero, run serially in fresh standalone
Linux processes, including full RegExp last. Stock warmup/iteration policies and correctness
checks are unchanged; no --quick, input replacements, host language support
or extra heap flag. Each log records completed means/latencies/scores; GNU
time records elapsed, user/system CPU, peak RSS and exit status. A group
failure does not suppress later groups; SIGSYS stops execution immediately.
This produces per-group stock scores, not an invented single-process combined
score. Receipts: `artifacts/handler-final-stock-*`.

Complete per-group stock measurements:

| Group | Stock score | Elapsed seconds | Peak RSS KiB | Status |
| --- | ---: | ---: | ---: | --- |
| Richards | 87.4 | 3.40 | 23936 | PASS, exit 0 |
| DeltaBlue | 86.1 | 4.69 | 58880 | PASS, exit 0 |
| Crypto | 157 | 28.55 | 41984 | PASS, exit 0 |
| RayTrace | 215 | 12.60 | 58880 | PASS, exit 0 |
| EarleyBoyer | 408 | 30.26 | 58752 | PASS, exit 0 |
| Splay | 608 | 4.27 | 382976 | PASS, exit 0 |
| NavierStokes | 246 | 11.24 | 28032 | PASS, exit 0 |
| PdfJS | 862 | 20.29 | 125272 | PASS, exit 0 |
| Mandreel | 304 | 135.09 | 575032 | PASS, exit 0 |
| Gameboy | 785 | 17.79 | 83584 | PASS, exit 0 |
| CodeLoad | 91.2 | 32.27 | 83584 | PASS, exit 0 |
| Box2D | 370 | 15.93 | 58880 | PASS, exit 0 |
| zlib | 511 | 299.63 | 60288 | PASS, exit 0 |
| Typescript | 1259 | 113.62 | 383032 | PASS, exit 0 |
| RegExp | 2.75 | 596.30 | 59008 | PASS, exit 0 |

Several scores are below older recorded observations. Preserve them; take
brief retained-image controls after the full sweep rather than assuming
either a code regression or environmental variation from unpaired numbers.
Full RegExp mean **33108991.257 us**, compared with the older contract-149
full score 2.89 / 568.64 s / 58880 KiB. This is a completed full workload,
not a quick result. The long RegExp and zlib iterations account for much of
the serial validation time; neither was replaced by a shorter workload.

## Genuine Windows self-hosted source build

PASS, exit zero: the cscript-produced executable runs guest_runner.js and
generates a fresh snapshot from source, with no cache/copy shortcut or heap
override. **99.837 s**, actual guest-process VmHWM **397000 KiB**, private
resident maximum **393288 KiB**, zero swap across 98 samples. Minimum
host-available memory **1529064 KiB**. Source-build phase logs are retained.

The resulting snapshot compares byte-for-byte equal to Node, js_min, Linux
self-hosted and cscript source builds, with the same 8207232-byte size and
SHA-256 documented above. Receipt:
`artifacts/handler-final-windows-self-build.*`, output
`artifacts/handler-final-windows-self.snap`.

## Same-session retained-image performance controls

These are targeted full-stock reruns, not replacements for the main sweep.
The retained image is the preceding accepted lazy-metadata executable; the
candidate is the current handler-packing executable. Groups alternate which
image runs first. No source, workload, clocks, CPU affinity or VM code changed.

| Group | Retained | Candidate |
| --- | ---: | ---: |
| Richards | 85.2 | 91.9 |
| DeltaBlue | 92.9 | 91.3 |
| NavierStokes | 241 | 219 |
| CodeLoad | 92.7 | 94.3 |
| Splay | 618 | 647 |

Controls do not reproduce a universal slowdown, but do not establish universal
parity either. Retain the lower NavierStokes control. Two further pairs give
candidate/retained **244/241** followed by retained/candidate **242/242**;
the initial 219-versus-241 deficit is not consistently reproduced. Older/newer
unpaired scores and build/bootstrap elapsed times remain visible rather than
being attributed entirely to environment or entirely to code changes.
Receipts: `artifacts/handler-final-control-*` and `-navier-*`.

## Final result and limits

- Fresh cscript source build, independent PE packaging and genuine Windows
  self-build all pass, producing the documented byte-identical outputs.
- Windows Test262: 3292/3292, exit zero. Windows ECMA: all 1090 Linux-passing
  files pass, zero additional failures/timeouts/aborts in that selected set.
- Windows structural GC and clean Linux/Windows mishmashvm bootstraps pass;
  all eight object hashes agree. Tests 0/1/2/16 pass on both platforms,
  including `i`, normal graphical shutdown and restored original js.exe.
- All fifteen stock Octane groups pass, each exit zero. Summed process
  elapsed **1325.93 s** (22m05.93s); RegExp plus zlib account for **895.93 s**,
  about 67.6% of that time. All heavy jobs were serial. The only repeated full
  corpus run was the Windows Test262 confirmation needed for a lost process
  exit receipt; targeted performance controls are separately labeled.
- No external sources/demos/C implementation changed, no downloads, no
  increased guest heap maximum, no threads or native-code cache. Generated
  binaries, logs and screenshots remain ignored. Old generated compiler
  objects are recoverable under each mishmash receipt's `before/` directory.
- This is Wine validation, not a fresh physical XP/Windows test. The parked
  intermittent Penguin failure is not explained or claimed fixed by one
  successful acceptance cycle. Known Linux ECMA failures remain outstanding.
- Several raw build/bootstrap times and stock scores are worse than older
  observations. They remain in the report; selected fresh controls do not
  establish a consistent universal regression or a blanket parity guarantee.
  No performance workaround was introduced to obtain the passing results.

