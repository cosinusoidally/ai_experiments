# Contract-149 regression validation

Implementation: `27626f6`, native contract 149, default optimized image and
default 512 MiB maximum heap. Heavy jobs run serially. No external corpus,
mishmashvm source, demo, harness limit, skip policy or C implementation changes.
Generated images, objects and raw receipts remain ignored artifacts.

## Build identity and WSH memory: complete

Fresh Node and Microsoft cscript 5.7 source builds produce byte-identical
8,158,016-byte snapshots. Independently packaging each host's own snapshot
produces byte-identical 8,200,192-byte Windows executables. The main cscript
source-build process peaks at 1,183,076 KiB resident, with zero own swap;
packaging peaks at 58,988 KiB, also zero own swap. See the
[full memory methodology and hashes](guest_vm/WSH_BUILD_VALIDATION_2026-12-03.md).

The ELF executable hash is
`7cd8e25fe24a5658ac3c93798bb59cdd091b57a3703a28620532eafcb3460805`.
It is byte-identical to the preceding contract-149 executable used for the
completed program/demo checks. Source snapshots are moved out of their
original paths; subsequent executable suites start with those paths absent.

## Full language suites: complete

- Test262: **3292 pass / zero fail / zero timeout / zero unrun**.
  Process **373.26 s / 303344 KiB**, compared with contract 148's
  364.82 s / 578864 KiB. Harness 371220.629 ms; summed tests 333223.857 ms.
- Historical ECMA: **1087 pass / 242 fail (23 timeouts included) /
  four existing skips / zero unrun**, 1333 files accounted for. Process
  **515.59 s / 381348 KiB**, compared with 541.44 s / 529620 KiB.
  Harness 513833.230 ms. Exact per-file comparison with contract 148:
  **one gain, zero lost passes**. Dictionary-redefinition partition 8
  passes in 9897.973 ms; partition 7 passes in 8478.609 ms. The watchdog
  remains ten seconds and the first-run outcomes are retained.
- Against the archived Node matrix: 1053 common passes, 165 Node-only
  passes and 34 guest-only passes. This is not complete ECMA Node parity.
  Full outcomes are in ECMA_TEST_RESULTS.tsv, column
  `growth_accounting_2026_12_03`.

These are unpaired timing observations, not confidence intervals or a claim
that every workload gets faster. Test262 process time is slightly higher;
both suites' resident peaks are substantially lower.

## Completed bounded integration

Node core: 15 guest programs / 324 assertions. Expanded standalone integration
passes normally and under aggressive GC (124 native collections). All seven
supplementary program gates and eleven graphical/server gates pass on the
same executable, with source snapshot absent. The structural GC workload
completes 30 audits, checks 160061 edges and 254 property indices under its
8 MiB cap. These bounded checks are not long endurance runs.

Receipts: `artifacts/parity-growth149-{core,integration,stress-integration,
programs,apps}*`, and `artifacts/recheck149-{test262,ecma}.{log,time}`.

## Full stock Octane: complete

**15/15 suites pass**, each in a fresh serial Linux executable process,
with all stock warmup/iteration settings and correctness checks enabled.
Every process exits zero and emits its aggregate score. No timeout, semantic
exit, segmentation fault or `FAILED` result occurs. Source snapshot paths
are absent. These are full stock measurements, not the earlier quick checks.

The comparison is the last complete published contract-130 sweep
(`e7779fe`, 2026-11-29), not a newly paired control. It spans several
subsequent changes and host sessions. Keep lower scores visible rather than
claiming universal performance neutrality. Higher scores are better.

| Suite | Nov 29 score | Current score | Seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 96.1 | 87.4 | 3.46 | 24064 |
| DeltaBlue | 95.5 | 99.2 | 4.50 | 58752 |
| Crypto | 183 | 172 | 27.26 | 42368 |
| RayTrace | 276 | 235 | 12.57 | 58624 |
| EarleyBoyer | 474 | 469 | 26.26 | 58752 |
| RegExp | 2.82 | 2.89 | 568.64 | 58880 |
| Splay | 687 | 631 | 4.33 | 382976 |
| NavierStokes | 246 | 251 | 11.11 | 28288 |
| PdfJS | 769 | 892 | 17.79 | 132772 |
| Mandreel | 344 | 351 | 121.97 | 574992 |
| Gameboy | 822 | 881 | 15.92 | 83584 |
| CodeLoad | 92.8 | 106 | 27.65 | 83456 |
| Box2D | 407 | 408 | 14.41 | 58752 |
| zlib | 574 | 547 | 280.01 | 60160 |
| Typescript | 1406 | 1394 | 102.95 | 382892 |

The current RegExp resident peak is 58880 KiB versus the contract-148 quick
regression's 374400 KiB and the older full run's 533504 KiB. No
benchmark-specific VM change is used.
Receipts: ignored `artifacts/recheck149-stock-SUITE.{log,time}`.

### Retained-image RayTrace control

The lower first-sweep score was investigated with alternating fresh processes
of the retained contract-148 executable and the current contract-149 image:

| Image/run | Score | Seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Previous, first | 243 | 11.29 | 293760 |
| Current, first | 252 | 10.99 | 58752 |
| Previous, second | 245 | 12.29 | 393344 |
| Current, second | 255 | 10.86 | 58880 |

This does not reproduce a RayTrace slowdown from the current correction;
the current image is faster in both pairs and has a much lower resident
peak. The initial score of 235 remains in the main sweep, not overwritten
by the repeats. Neither image nor benchmark was edited for the controls.
Receipts: ignored `artifacts/recheck149-raytrace-control-{old,new}-{first,second}.*`.

## Fresh js_min and self-hosting: complete

- js_min core: **15 guest programs / 324 assertions**, plus tokenizer,
  compiler, heap and embedding checks. **272.38 s / 292504 KiB**.
- Fresh js_min source build: **101.24 s / 394208 KiB**, versus preceding
  105.38 s / 325460 KiB. Time is lower, but the observed host-build resident
  peak is higher by 68748 KiB; this is explicitly not a memory-neutral claim.
- Genuine self-hosted source build through the ELF executable:
  **86.06 s / 400252 KiB**, versus 92.06 s / 485832 KiB. It loads sources,
  parses/lowers/assembles and prepares a new runtime, not a snapshot copy.
- Both new snapshots compare byte-for-byte equal to the fresh Node and
  cscript snapshots, SHA-256
  `ee8d4787c476b8bb0d8a5b83cf3bb7cec122fb4081fca76ff696044c203ee9f4`.
  Each is 8158016 bytes. Existing js_min is used with LD_LIBRARY_PATH;
  it is not rebuilt.
- Receipts: ignored artifacts/recheck149-jsmin-{core,build}.{log,time},
  recheck149-self.{log,time}. Timings are individual unpaired observations.

## Clean mishmashvm bootstraps: complete

The clean Linux mishmashvm bootstrap has completed in **261.10 s /
358892 KiB** using the default heap maximum. All eight generated objects
match the expected manifest and preserved reference objects byte-for-byte;
all four final checker lines are OK. Previous whole-bootstrap observation:
258.72 s / 477032 KiB. This is approximately unchanged elapsed time and
lower resident peak, not a fresh SpiderMonkey performance comparison.

The clean **Windows/Wine bootstrap also passes**, in **266.95 s**, using the
fresh cscript-produced Windows executable and the same default heap maximum.
All eight outputs have the expected hashes and compare byte-for-byte equal
to the clean Linux outputs. Both unmodified bootstrap scripts run in the
original mishmashvm checkout, not a copied workspace. All existing generated
objects are preserved before clearing outputs for each run.

The batch script's hardcoded jsshell executable is temporarily replaced and
then restored, with original SHA-256 independently checked afterward:
`3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c`.
Mishmashvm tracked sources remain unchanged. The Windows executable's source
snapshot is absent at its original pathname. Windows peak process-tree RSS
was not independently measured; the Wine-launcher GNU time RSS is **not**
reported as the bootstrap memory footprint. This is Wine validation, not a
new physical Windows/XP test.

Both ordinary and `.new` outputs match these established reference hashes:

- `my_libc.o`: `0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964`
- `stubs.o`: `0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403`
- `tcc_bin/libtcc1.o`: `59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3`
- `tcc_bin/tcc_boot3.o`: `b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365`

Receipts and preserved objects: ignored artifacts/recheck149-mishmash/,
including linux/windows logs, hashes and timings. The preserved references
are verified against the manifest; no fresh SpiderMonkey bootstrap is claimed.

## Final supplemental checks

- The ordinary `artifacts/js_runner.exe` loader runs the fresh self-built
  snapshot's expanded standalone language integration successfully. Receipt:
  artifacts/recheck149-loader-integration.log.
- Mishmashvm **test(0) passes on Linux and Windows/Wine**, using the newly
  bootstrapped objects. Linux 7.30 s / 121600 KiB; Windows 8.62 s. Both
  actually execute the C snippets, libc and setjmp/longjmp paths and finish
  with `f1(): 0`, `Hello world 100`, `second`, `main`. Windows launcher RSS
  is not treated as a process-tree measurement.
- Initial test(0) attempts stopped during application setup because the
  configured temporary directory had disappeared after reboot. Exit zero
  was not accepted as a pass. The directory was recreated without changing
  application source or configuration, and both tests were rerun. Those
  rejected receipts remain separate as `*-test0-setup-failed.*`.
- A second fresh js_min build takes **97.34 s / 394256 KiB** and produces
  identical snapshot bytes. This confirms the roughly 385 MiB host-build
  peak in this environment; it is not dismissed as a one-off sample. The
  earlier 325460-KiB observation remains a lower historical result. This
  validation does not establish the cause of that higher js_min peak or
  claim that every memory metric improved. Self-hosted build, cscript build,
  full language suites, Linux bootstrap and several stock benchmark peaks
  are lower than their preceding observations.

All planned acceptance runs are complete. No new correctness regression is
found, no previously passing ECMA file is lost, all stock Octane suites pass,
and the default-heap clean bootstraps are bit-consistent across platforms.
No implementation patch was needed during this validation. No full suite was
rerun unnecessarily: the extra runs were the explicit RayTrace control, the
js_min peak-memory repeat and the rejected setup-only test(0) attempts.
The existing 242 ECMA failures and four configured skips are not described
as passing. Fresh mishmashvm SDL tests 1/2 and full Windows language suite
repeats are not claimed; test(16) is separately verified below. Current
graphical acceptance also includes the bounded Linux demo matrix above.
Runtime/performance observations retain
their stated limits rather than a blanket no-regression assertion.

## Mishmashvm test(16): Linux and Windows follow-up

Both fresh contract-149 executables run the unchanged expression
`-e 'load("mishmashvm.js");test(16)'` from the original mishmashvm directory,
using the newly bootstrapped objects and default heap maximum. Source
snapshots remain absent at their original paths. **PASS on Linux and
Windows/Wine**; no VM or application source fix is needed.

- The 640x360 Penguin Puzzle scene renders on both platforms. Window captures
  were visually inspected: penguin, textured ice platforms and background
  render correctly. Captures remain ignored artifacts, not checked-in assets.
- Right/up, undo (`z`), reset (`r`) and `i` produce key-down/up events on both
  platforms. Rendering continues after the previously troublesome `i` key.
  Linux reports 33--35 FPS in observed samples; Windows reports continuing
  frame-rate samples after input. These are interactive observations, not
  controlled cross-platform performance benchmarks.
- Linux normal WM_DELETE_WINDOW close exits **zero**; supervised run
  **57.28 seconds / 184392 KiB peak RSS**. Duration includes startup,
  capture and manual supervision, not just steady-state rendering.
- The first Windows rendering/input run passes those checks, but closing
  also terminates its supervising terminal process (status 143), leaving
  no trustworthy process-exit receipt. It is not counted as a clean exit.
  A second run isolates Wine with `setsid --wait`; another `i` key is sent,
  the SDL window remains present eight seconds later, and ordinary WM_CLOSE
  produces **exit zero**, supervised duration **52.04 seconds**. The Wine
  launcher RSS is not presented as the application's memory footprint.
- Linux input uses the existing X11 sender. Wine input uses ordinary user32
  FindWindowA/SetForegroundWindow/MapVirtualKeyA/keybd_event calls, including
  mapped scan codes, releases and extended-key flags for arrows. No callbacks,
  application patches, emulation or additional dependencies are introduced.
- Windows runs beside the existing jsshell DLLs. The temporarily replaced
  `js.exe` is restored and its original hash checked afterward. Mishmashvm's
  tracked worktree remains clean; no test process is left running.

Receipts: ignored artifacts/recheck149-mishmash/linux-test16.*, Windows
windows-test16* logs, input receipts and captures. Windows acceptance is Wine,
not a newly run physical XP/Windows test or a long-duration endurance test.
