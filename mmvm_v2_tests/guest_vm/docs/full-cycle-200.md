# Contract 200 regression recovery: validation ledger

Source through `75a43a2`, standalone format 2. Validation completed on
2 January 2027. All listed functional gates complete on this image; no gate
inherits acceptance from an earlier image. Contract 186 remains the previous
cross-platform comparison baseline. No source changes were needed during
this final acceptance cycle.

The correction combines [prepared activation layout](activation-layout.md),
[native return ownership](native-return-continuations.md), and
[one call-entry commit with safe kernel tail transfers](call-entry-handoff.md).
The execution watchdog, external tests, demos and configured exclusions are
unchanged. Intermediate unsuccessful full runs remain in the ECMA matrix.

## Artifact identity

- Snapshot SHA-256:
  `2f56b131b159f882ae4e632ef5d114b069a5a0abcec718b3797d053b86591d3b`.
- Linux executable SHA-256:
  `9967e5b852cad612eaa53943958fbf8908ca1bc732827680f579b9adb4a6c281`.
- Retained seed: `artifacts/parity200-seed.snap`. Each executable acceptance
  selection removes its own actual input snapshot before starting programs.
  The seed is a separate control, not an executable input.

## Completed full Linux snapshot selection

Started 1 January 2027 at 22:58 UTC; finished at 23:35 UTC with
`accepted=true` and no unexpected outcomes. Receipt:
`artifacts/parity200-snapshot-cycle/results.json`.

- Core: 15 programs / 376 assertions plus integration checks; 167.99 s,
  268496 KiB peak RSS.
- Tokenizer, language, object, bounded GC and JSON gates pass.
- All eleven bounded graphical/server outcomes pass; 80.63 s, 65640 KiB.
- Test262: **3292 pass / zero fail, timeout or unrun**; 293.90 s,
  217156 KiB. Harness 293322 ms; summed test time 266442 ms.
- ECMA: **1228 pass / 20 known fail / 85 configured skips / zero unrun**;
  14 of the known failures are watchdog timeouts. Exact filename verdicts
  match accepted 186. Process 417.49 s, 264980 KiB; harness 417174 ms.
- All fifteen stock Octane groups complete, including RegExp and Mandreel.
- Genuine source rebuild produces the identical snapshot; 98.24 s,
  199744 KiB. This is compilation from source, not snapshot copying.

Snapshot Octane scores, one serial full run:

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 99.9 | 3.38 | 24064 |
| DeltaBlue | 95.9 | 4.44 | 58880 |
| Crypto | 181 | 25.59 | 38656 |
| RayTrace | 228 | 11.82 | 58880 |
| EarleyBoyer | 455 | 26.99 | 58880 |
| RegExp | 3.29 | 496.42 | 59136 |
| Splay | 572 | 5.33 | 295168 |
| NavierStokes | 251 | 10.93 | 27904 |
| PdfJS | 955 | 21.10 | 97556 |
| Mandreel | 335 | 125.30 | 383568 |
| Gameboy | 897 | 15.66 | 57088 |
| CodeLoad | 96.4 | 30.61 | 59136 |
| Box2D | 439 | 13.28 | 59008 |
| zlib | 579 | 264.28 | 60416 |
| Typescript | 1387 | 103.26 | 290408 |

## Completed executable ECMA preflight

The complete 1 January executable run restores **all 1333 filename verdicts**
of accepted 186: 1228 pass, 20 known fail, 85 skips, zero unrun. There are no
lost passes or incidental gains. Fourteen known failures are watchdog
timeouts, not additional failures outside the twenty. Matrix column:
`standalone200_2027_01_01`.

Process wall 426.68 s, user 401.43 s, system 22.50 s, peak RSS 264968 KiB;
harness 426342 ms. FunctionObjects/15.3.1.1-3 passes in 8128 ms, dictionary
partition 6 in 9734 ms, and the large JSON array in 8176 ms. Snapshot input
is absent throughout. Receipts: `artifacts/parity200-ecma.{log,time}`.

Against the retained Node control this is 1194 common passes, 20 Node-only
passes and 34 guest-only passes. It is not full ES5.1 compliance.

## Completed remaining Linux executable selection

The executable Test262 gate has also completed: **3292 pass / zero fail,
timeout or unrun**, process 290.70 s / 202144 KiB; harness 290143 ms and
summed tests 264218 ms. Core, tokenizer, language, objects, GC, JSON and all
eleven bounded application outcomes pass. Core takes 158.05 s / 268488 KiB.
The selected queue finishes on 2 January at 10:30 UTC with `accepted=true`;
receipt `artifacts/parity200-exe-cycle/results.json`. Its 26 gates exclude
the separately completed full executable ECMA preflight above, deliberately
avoiding a duplicate full run. The actual input snapshot was removed before
the first executable gate.

All fifteen stock groups pass. The following compares completed serial
executable runs; the 186 samples are historical, not adjacent controls.
Score is the stock overall group score, not a total-process speed ratio.

| Group | Historical 186 score | Current 200 score | 200 wall seconds | 200 peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 101 | 106 | 3.34 | 24320 |
| DeltaBlue | 101 | 104 | 3.33 | 54912 |
| Crypto | 192 | 193 | 23.16 | 37760 |
| RayTrace | 235 | 246 | 11.26 | 59136 |
| EarleyBoyer | 466 | 486 | 24.64 | 59136 |
| RegExp | 3.22 | 3.43 | 481.10 | 59136 |
| Splay | 568 | 620 | 4.85 | 295424 |
| NavierStokes | 253 | 269 | 10.19 | 27904 |
| PdfJS | 988 | 1078 | 19.35 | 97984 |
| Mandreel | 341 | 359 | 116.46 | 383736 |
| Gameboy | 845 | 964 | 14.50 | 57600 |
| CodeLoad | 93.5 | 104 | 28.85 | 59136 |
| Box2D | 375 | 444 | 13.09 | 59136 |
| zlib | 573 | 602 | 254.23 | 60416 |
| Typescript | 1239 | 1496 | 95.81 | 290748 |

The executable's genuine source rebuild also matches the seed byte for byte:
89.06 s / 216108 KiB, versus historical 186's 98.55 s / 239644 KiB.
The snapshot sample above is slower, illustrating why these observations
are not a paired build-speed claim. Mandreel RSS increases from historical
377284 to 383736 KiB (1.7%); Typescript from 274076 to 290748 KiB (6.1%).
Those changes are retained rather than describing every resource metric as
improved.

## Supplementary and build/platform progress

- Supplementary validation is complete: **14/14 outcomes**, seven through
  each launcher. Structural GC performs 30 audits over 169619 edges, with
  425 property-index and 57 binding-index audits, 86 embedding collections,
  maximum bump 515984 bytes under the unchanged 8-MiB cap. Raw FFI, frontend,
  frontend compilation of net.js, native dependencies, demo8 I/O and three
  multiplexed contexts pass. Actual input is deleted between launcher halves.
  Receipt: `artifacts/parity200-extra/results.json`.
- Fresh js_min source build is complete and byte-identical: **110.38 s**,
  user 109.47 s, system 0.47 s, **280292 KiB** peak RSS. Historical 186 was
  112.64 s / 280000 KiB; this is no material observed regression, not a
  paired speedup. The existing binary uses the normal library path and is
  not rebuilt. Receipts: `artifacts/parity200-jsmin.{log,time}`.
- Microsoft cscript **5.7**, verified before use, builds the identical snapshot
  from source in **628.010 s**. Actual main-process high-water RSS is
  **1143760 KiB**; maximum aggregate RSS plus swap, including the conversion
  helper, is **1164560 KiB**. Target swap is **zero**, the sustained-exchange
  counter is zero, no guard fires, and minimum host available memory is
  **805912 KiB**. Historical 186 source HWM/aggregate were 1135188/1155844
  KiB: increases of 0.8%, not a substantial observed regression. Host-wide
  cold-page swap-out is recorded separately; zero *host-wide* paging is not
  claimed. Receipt: `artifacts/parity200-wsh.result.json`, with one-second
  per-process samples and mappings retained beside it.
- Node Windows packaging passes **17 structural checks**. Microsoft cscript
  produces the identical PE bytes in **47.948 s**, maximum aggregate RSS plus
  swap **81148 KiB**, target swap zero, minimum host available **1780640 KiB**.
  Receipt: `artifacts/parity200-wsh-pe.result.json`. The actual PE packaging
  input is renamed away before executable-only Windows validation.
- Windows genuine source self-build is byte-identical: **84.89 s**, user
  83.75 s, system 0.52 s, GNU-time process RSS peak **229560 KiB**. This is
  a process measurement, not an aggregate Wine RSS claim. Node, js_min,
  Linux snapshot/executable, Microsoft cscript and Windows execution all
  produce the same normal snapshot bytes.
- Wine Test262: **3292 pass / zero fail, timeout or unrun**, **317.82 s /
  206580 KiB**; harness 317249 ms, summed tests 289031 ms. Shell/ctypes
  integration passes. HTTP passes **106 checks each** for explicit loopback
  and default all-interface binding, 2.28/2.27 s. Raw MSVCRT packaging produces
  the same PE bytes and rejects a second publication with errno 17, preserving
  no-clobber behavior. Receipts: `artifacts/parity200-winself.*`,
  `parity200-wine-test262.*`, `parity200-shell-win.log`,
  `parity200-web-win{,-all}.log`, and `parity200-crt.log`.

## Clean application and packaging checks

Clean bootstrap runs use the original mishmashvm tree. The helper moves only
the eight designated generated outputs aside before each run, records all
result hashes, and restores the substituted Windows SpiderMonkey shell.
Neither application source nor external tests are changed.

- Linux bootstrap passes in **255.649 s**; Windows/Wine in **266.184 s**.
- All eight objects match the golden hashes and match one another across
  platforms, including both `tcc_boot3.o` generations. Receipts:
  `artifacts/parity200-mish-{linux,wine}/result.json` and retained `after/`
  object copies. Windows shell restoration is verified.
- Bounded Linux SDL tests 0 and 16 pass in **5.880 / 31.606 s**; Wine tests
  2 and 16 pass in **22.690 / 31.820 s**. Test 16 includes `i`, continued
  rendering and normal close. Both result files report success and no signal.
  Receipts: `artifacts/parity200-sdl-{linux,wine}/result.json`.
- ELF packaging/launch acceptance passes **61 checks**, including the real
  available builder hosts. Receipt: `artifacts/parity200-elf-check.log`.

The clean bootstrap wall samples are slower than historical 186:
Linux 238.340 -> 255.649 s (+7.3%), Wine 243.023 -> 266.184 s (+9.5%).
These are unpaired measurements and are not hidden by the faster executable
source-build/Octane observations. Correct object identity is established;
universal CPU parity is not.

## Debug and JS-Interpreter acceptance

- Fresh Node optimized/O0, debug/non-debug and renamed builds pass ten
  artifact checks. `-g` leaves generated instructions unchanged for each
  optimization policy; debug snapshots, sidecars and executables are identical
  under renamed output paths. Damaged sidecars are rejected before publication;
  missing-sidecar packaging and executable-only operation pass. This is the
  normal Node build matrix, **not** an additional all-host debug-build matrix.
  Receipt: `artifacts/parity200-debug/results.json`.
- Real installed GDB/objdump consumer validation passes **22 checks / nine
  runs**, including optimized/O0 source/locals, call-stack and frame-boundary
  unwinding. Snapshot/sidecar inputs are absent during executable checks;
  executables are not mutated. Receipt:
  `artifacts/parity200-debug/exe-debug-acceptance.json`.
- The JS kernel debugger passes under both existing js_min and the standalone
  executable. Both decode real kernel functions, resolve source/symbols, and
  interrupt and resume the bounded GC workload without pending signal delivery.
  Receipts: `artifacts/parity200-kdbg-{jsmin,exe}.log`.
- External default and local optimized JS-Interpreter each pass four bounded
  cases on Node and four on the guest executable: **16/16 outcomes**. No
  external implementation changes. Receipts:
  `artifacts/parity200-jsinterp-{node,opt-node,guest,opt-guest}.log`.
- Guest pre-execution self-image generation takes **20.42 s / 187520 KiB**;
  fresh-realm restore and byte-identical reserialization take **28.41 s /
  211164 KiB**. The image retains its known SHA-256:
  `a4037fb494a662ad301bb72ec3d04d04fd082c5445fce1650f0760aa3a407bcc`.
  This is guest self-image identity, not a claim that the separately documented
  native-function-name differences against Node disappear. Receipts:
  `artifacts/parity200-self-image-{build,verify}.{log,time}`.

## Measurement review

All functional gates are complete. A final adjacent control uses old contract
196 and current contract 200 to compile the **same current sources**, in that
order, serially. Both genuinely rebuild the identical current seed:

- Old engine: **96.57 s**, user 95.93 s, system 0.29 s, **215920 KiB**.
- Current engine: **99.35 s**, user 98.69 s, system 0.31 s, **215936 KiB**.
- Current wall/CPU is about **2.9% slower** in this single pair; RSS is
  effectively unchanged. It is not a measured build speedup, nor a comparison
  of different builder-source workloads. Receipts:
  `artifacts/parity200-build-control-{old,new}.{log,time}`; both snapshots
  compare byte-for-byte with the seed. No fingerprint/cache shortcut is used.

This control does not reproduce the much larger slowdown implied by comparing
different historical source builds, but it also does not justify claiming zero
CPU cost. Together with the slower unpaired mishmashvm samples and the higher
Typescript/Mandreel peaks above, it qualifies the restored correctness claim.
All fifteen full executable Octane scores are above the historical 186 scores,
and js_min build time/RSS remains close to its historical sample. Those are
separate workload measurements, not a universal performance guarantee.

The source correction is committed in `75a43a2`, with supporting changes in
`b767960` and `9463554`. Generated snapshots, executables, dumps and raw test
logs remain ignored artifacts; only the design, matrix and reports are tracked.
No heavy test/build process remains at handoff.

The snapshot self-build is slower than the historical 186 snapshot sample
(98.24 versus 83.09 s), despite lower peak RSS (199744 versus 238464 KiB).
Some stock scores also move down while Box2D and Typescript improve. These
observations must not be described as a universal speedup or hidden by the
correctness passing-set recovery.
