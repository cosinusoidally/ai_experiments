# isFinite full validation: contracts 170 and 171

## Superseding source correction: contract 171, 20 December

Source correction checked in as **`e25ea55`**. Validation completed **20 December
2026**, with receipts under `artifacts/cycle171-*`. Both core hosts pass
**15 programs / 372 assertions**. Both Linux launchers pass full Test262,
all 15 stock Octane groups, the applications/programs/GC/debug/I/O gates and
source self-building. Windows, cscript identity and both original-tree
mishmashvm bootstraps/SDL checks also complete. No baseline ECMA pass is lost.

There are two important qualifications: the strict launcher comparison retains
**`accepted=false`** for one watchdog-dependent ECMA outcome, and measured
performance varies. Exact results and clean old/new controls are below; a
completed cycle is not a claim of full ES5.1 compliance or universal speedup.

### Contract-171 build/guard checkpoint

Node, js_min and a genuine Linux self-build produce byte-identical snapshots:
`9ec57706371ac4fc58297475cdb58fcf0370055e7b1219aaa2f42f6aa9e9847f`.
Measured time / peak RSS: Node **5.59 s / 331940 KiB**, js_min
**101.55 s / 300344 KiB**, self-hosting **85.49 s / 234732 KiB**.
Normal ELF packaging passes 61 checks; Node's PE passes 17 structural checks.

The first fresh cscript attempt is **not a successful build**. Its memory
guard stops it during output at 585.935 s after observing **5588 KiB process
and mapped swap**. Observed cscript VmHWM is **1094068 KiB**, 578 samples,
minimum host available memory **841448 KiB**. This is an unfinished run's
observed peak, not the final memory requirement of a completed source build.
No source output or old contract-170 identity result is promoted to a pass.
Receipt: `artifacts/cycle171-cscript-build.result.json`.

System settings and the zero-swap guard are unchanged. Lower-memory validation
completed first; Windows runtime checks used the Node-built PE. A same-policy
cscript retry later completed successfully, with independent receipts and no
removal of the failed attempt. Completed supervisor logs are
`cycle171-validation-supervisor.log` and `cycle171-platform-validation.log`.

### Corrected-image snapshot acceptance and timing controls

The complete snapshot-path core passes 15 programs / 372 assertions,
168.72 s / 342356 KiB. All 11 application outcomes, tokenizer, standalone
language/object integration, 12 JSON cases and the 24-round automatic-GC
workload pass. Full Test262 passes **3292/3292**, zero failures/timeouts/unrun,
**376.97 s / 229248 KiB**. Full ECMA completes with **1145 pass / 184 fail
(20 timeouts included) / four skips / zero unrun**, matching the baseline totals.
Receipts: `artifacts/cycle171-suites/snapshot-*`.

The longer core/Test262 samples are retained rather than called improvements.
Initial short paired timing controls were **not isolated**: the queue advanced
to RegExp before its supervisor was paused, so the control processes overlapped
the first RegExp trial between approximately 14:47:31 and 14:47:47 UTC. Those
`cycle171-control-*` scores are excluded as performance evidence; the first
RegExp result is retained for correctness, not performance comparison.

The corrected procedure holds the queue and waits for its actual active child
to finish before starting another test. Clean serial controls give Richards
**89.1 old / 91.1 corrected**, DeltaBlue **90.9 old / 91.4 corrected**. These
do not reproduce a source-induced slowdown, but two controls are not proof
that every workload is unaffected. Receipts: `cycle171-clean-{old,new}-*.log`.
A separate clean serial RegExp run passes with score **3.07** under
`cycle171-clean-RegExp.*`; the queue is then resumed. Child `/usr/bin/time` measurements,
not a paused supervisor's inflated elapsed time, are used for performance.

The corrected full snapshot sweep passes **all 15 stock Octane groups**,
including PdfJS and Mandreel. This verifies the program-reservation correction
in the full queue, not just the initial isolated PdfJS trial. Snapshot-path
self-building also passes, **89.40 s / 235140 KiB**, producing the identical
source image. The disposable suite snapshot is then deleted before the
executable-only phase. Those completed gates are recorded below.

Snapshot Octane process measurements follow. RegExp uses the explicitly
identified clean repetition, not the overlapped first trial. Total process
wall time is **1260.11 s**, versus the historical contract-169 **1228.99 s**;
these are not adjacent controlled measurements. In particular, Typescript's
longer time and lower peak RSS are retained, not called a general improvement.

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 91.7 | 3.41 | 23424 |
| DeltaBlue | 91.5 | 4.39 | 58624 |
| Crypto | 166 | 27.69 | 37760 |
| RayTrace | 220 | 12.21 | 58752 |
| EarleyBoyer | 411 | 29.88 | 58752 |
| RegExp | 3.07 | 536.02 | 58752 |
| Splay | 652 | 5.11 | 294272 |
| NavierStokes | 247 | 11.12 | 27136 |
| PdfJS | 944 | 21.08 | 105192 |
| Mandreel | 321 | 136.46 | 376624 |
| Gameboy | 837 | 16.76 | 64896 |
| CodeLoad | 91.0 | 32.53 | 58496 |
| Box2D | 366 | 15.68 | 58752 |
| zlib | 529 | 289.53 | 59904 |
| Typescript | 1206 | 118.24 | 265688 |

The first snapshot sweep exposes a layout-sensitive program-adoption retry
loop while loading PdfJS. The queue is stopped, the stalled trial and bounded
profiles are preserved, and the construction transaction is corrected in
contract 171. Its first unchanged stock PdfJS run passes in 19.90 seconds,
score 1056, at the default maximum. See the
[transaction design and evidence](program-adoption-transactions.md).

### Executable-only language/application checkpoint

After deletion of `cycle171-suite.snap`, hello/alternate, core **15 programs /
372 assertions** (**160.97 s / 342608 KiB**), tokenizer, language/objects,
24-round automatic GC, JSON and **all 11 application outcomes** pass.
Full Test262 passes **3292/3292**, no failures/timeouts/unrun, **327.69 s /
228728 KiB**, with an observed zero process exit. Harness **327077.454 ms**,
summed tests **306370.416 ms**. Full executable ECMA/Octane and platform results
are recorded separately below, rather than inferred from these earlier gates.

Full executable ECMA subsequently completes with **1146 pass / 183 fail
(19 timeouts included) / four skips / zero unrun**, **499.19 s / 244884 KiB**.
There are no lost baseline passes. The only filename difference is
`ecma/FunctionObjects/15.3.1.1-3.js`, passing in **9244.150 ms**, rather than
timing out under the unchanged ten-second watchdog. Snapshot ECMA retains
its failure, so the strict same-status validator flags this launcher
difference for review. The difference is preserved, not hidden by replacing
either run. Node overlap is **1113 common / 105 Node-only / 33 guest-only**
for the executable, **1112 / 106 / 33** for the snapshot. Neither observation
is claimed as a new language feature.

### Complete executable Octane sweep

All **15/15 stock groups pass** in fresh serial executable processes, default
maximum, suite snapshot absent. Process wall sum **1268.69 s** (historical
contract 169: **1228.99 s**). No quick mode or benchmark modification.

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 96.0 | 3.34 | 23680 |
| DeltaBlue | 99.0 | 4.39 | 59008 |
| Crypto | 177 | 27.09 | 38272 |
| RayTrace | 222 | 12.82 | 59136 |
| EarleyBoyer | 416 | 29.82 | 58880 |
| RegExp | 3.00 | 546.09 | 59136 |
| Splay | 465 | 5.07 | 294784 |
| NavierStokes | 232 | 11.83 | 27520 |
| PdfJS | 939 | 21.25 | 105472 |
| Mandreel | 315 | 138.57 | 376952 |
| Gameboy | 866 | 16.38 | 65280 |
| CodeLoad | 101 | 29.87 | 59136 |
| Box2D | 413 | 14.04 | 59008 |
| zlib | 529 | 289.13 | 60288 |
| Typescript | 1193 | 119.00 | 282956 |

The historical Typescript score/time/peak is **1367 / 104.74 s / 290012 KiB**.
Both fresh launcher samples are slower, while peak RSS is lower; no universal
no-regression or improvement claim follows from the passing correctness gates.
Splay's executable score **465** is below snapshot **652**, despite similar
5.07/5.11 s whole-process times; its component throughput/latency scores are
retained. Gameboy peaks at 64896/65280 KiB, versus historical 57216 KiB.
Clean serial old/new controls run after platform gates to distinguish source
effects from historical/run variation; their exact results follow below.

Both full passes now finish. Executable self-building passes **96.65 s /
234856 KiB** and matches the same source-image hash. The strict validator's
raw result is **`accepted=false`**, with exactly one review reason:
`launcher file-status differences: ecma`. It names only the Function/eval
watchdog difference above, and reports no lost baseline passes. The tool's
result is not rewritten to true or presented as unqualified acceptance.
Review disposition: all baseline passing filenames are retained, and the
single differing file improves from timeout to pass on one launcher. There
is no new correctness regression in these completed runs. Exact launcher
status equality is not achieved; both observed outcomes remain in the logs
and matrix/report rather than changing limits or rerunning for a preferred
result. Those supplementary gates subsequently complete, as recorded below.

### Completed supplementary Linux gates and Windows self-build

All **14 additional program outcomes** pass across snapshot/executable paths,
with the second matrix's own input deleted before executable checks. Structural
GC passes **30 audits / 168003 edges / 254 property-index audits / 57 binding
index audits / 86 embedding collections**. The separate unchanged workload
passes **24 rounds / 69 automatic native-counter collections**.

Both shell/ctypes runs pass. Large binary file I/O passes; native Linux
networking passes **6854 checks**. HTTP acceptance passes **106 checks each**
for loopback and default/all-interface binding. Kernel debug equivalence and
deterministic source builds/package checks pass, followed by actual kernel
debugger acceptance under both js_min and the guest executable, including
interrupt/resume of the real GC workload. The Linux supervisor reaches its
`LINUX_JOBS_FINISHED` marker; no pending Linux test is inferred from an earlier
receipt.

Windows guest source self-building passes **100.070 s / 231548 KiB** actual
process VmHWM, 96 samples and zero observed process/mapped swap. Its snapshot
matches the Node/js_min/Linux-self hash above. Subsequent Wine Test262,
Windows/application/WSH results are recorded below. Receipts:
`cycle171-programs/`, `cycle171-{native-*,kernel-debug,debug-builds,debugger-*}.log`,
`cycle171-debug/results.json`, `cycle171-win-self.result.json`.

### Completed Windows, WSH and bootstrap gates

Full Wine Test262 passes **3292/3292**, no failures/timeouts/unrun,
**357.439 s / 232432 KiB** actual guest process VmHWM, 357 samples, zero
process/mapped swap. Harness **356773.235 ms**, summed tests **331227.659 ms**.
The 36 prototype files plus the isFinite ECMA file pass **37/37**. Direct
Windows numeric-global acceptance passes **29 assertions**. Shell/ctypes,
raw MSVCRT packaging/no-clobber checks and both HTTP bind modes pass; HTTP
acceptance is **106 checks per mode**. This is Wine acceptance, not a fresh
physical-XP or Win11 run, nor a full Windows ECMA sweep.

The guarded **cscript retry succeeds**, without changing system settings or
guard policy. Actual Microsoft cscript source-process VmHWM is
**1096384 KiB**, **618 samples**, **619.829 s**, zero observed process/mapped
swap, minimum host available memory **1083604 KiB**. Packaging takes
**48.840 s / 58608 KiB**, 48 samples, also zero swap. The earlier guard-stopped
attempt remains recorded above; its incomplete observed peak is not substituted
for this completed measurement.

All five independent source-build outputs (Node, js_min, Linux-self,
Windows-self, WSH) are **8,333,784 bytes** and share SHA-256
`9ec57706371ac4fc58297475cdb58fcf0370055e7b1219aaa2f42f6aa9e9847f`.
Node/WSH PE outputs are **8,376,320 bytes**, SHA-256
`34c92aa18feadec56b50b3c72ae7e5e4de694644ba9f86a0eba00d4fda824440`.
The WSH packaging input is renamed away before that executable runs hello.
Receipts: `cycle171-cscript-retry-{build,pack}.result.json`,
`cycle171-platform-validation.log`, `cycle171-win-*`.

Clean original-tree mishmashvm bootstraps pass at the default maximum on
Linux and Wine. All eight output hashes match the recorded reference goldens,
and retained Linux/Windows output bytes compare equal. Linux command time /
maximum observed actual guest-process RSS is **258.193 s / 192612 KiB**;
Wine **263.351 s / 185204 KiB**, 15 selected guest processes on each platform,
zero observed process/mapped swap. These figures monitor actual guest
processes, not just their Node/Wine supervisors.

The first Windows SDL attempt exits during configuration because the configured
temporary directory is absent after reboot. No VM error is reported. Recreating
that existing configured temp directory, without editing configuration or
mishmashvm source, lets both Windows **test(2) and test(16) pass**. Both take
input, continue rendering and close normally; test(16) acknowledges `i` and
renders afterward. The original shell is restored with its original hash,
mode and modification time. Linux **test(0) and test(16) also pass**; the
latter acknowledges right/up/z/r/i, renders afterward and exits zero after
normal window close (**29.243 s**, bounded, not a long soak). Both corrected
Linux launchers pass the direct **29 numeric assertions** and reject an
injected always-true isFinite implementation with process exit 3.
The failed setup receipt is
preserved in `cycle171-mish-win-sdl/`; retry receipts use the distinct
`cycle171-mish-win-sdl-retry/` prefix. Both full bootstrap receipts and eight
object comparisons precede this setup issue and do not need a second run.

### Completed isolated performance controls

The retained old contract-170 executable has SHA-256
`75e31c70f9684658abb25e04e53d6f8872b358434fb1b1f3c40e1822e1de5dd1`.
Each old/corrected pair runs serially after the application checks, without
another benchmark or build active. These controls do not replace full-sweep
results, and one pair is not proof of universal performance equivalence.

| Group | Old score | Corrected score | Old/corrected wall seconds | Old/corrected peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Typescript | 1315 | 1279 | 108.65 / 111.05 | 292392 / 287072 |
| Gameboy | 919 | 908 | 15.19 / 15.34 | 65280 / 65280 |
| Splay | 601 | 578 | 4.57 / 4.66 | 294784 / 294784 |

Typescript's adjacent score is **2.7% lower**, wall **2.2% longer**, peak RSS
**1.8% lower**. The larger historical full-sweep gap is not reproduced by this
pair, but the modest measured difference is retained. Gameboy's higher
historical RSS is already present in the retained old image; the pair's RSS
is identical. Splay's **3.8%** adjacent score loss is much smaller than the
snapshot/executable score difference, with equal peak RSS. Earlier clean
Richards/DeltaBlue controls and all raw full-sweep figures remain above.
There is no claim that every CPU/RSS measurement is unchanged or improved.

Receipts: `cycle171-final-retry-control-{old,new}-*.{log,time}` and
`cycle171-final-platform-retry.log`, which ends with
`ISOLATED_PERFORMANCE_CONTROLS_FINISHED`. Bounded Linux/Windows SDL and direct
numeric positive/negative receipts share the same distinct retry prefixes.

## Interrupted contract-170 history (not the current image)

The contract-170 receipts below remain valid for their exact source, but are
**not a completed full-cycle result** and are not acceptance of the new kernel.
The completed corrected-image cycle above supersedes them. No benchmark or
corpus failure is hidden by the interrupted queue.

Started **20 December 2026**, source commit `afd3f4a` (guest-owned `isFinite`).
Native contract **170**, standalone file format **2**, default guest maximum
**512 MiB**. This cycle supplements the focused
[implementation acceptance](global-isfinite.md).

**Historical partial scope:** the Windows source-build/packaging gate and
snapshot-path language/application gates below completed before the PdfJS
retry problem interrupted contract 170. Its remaining jobs were not accepted
on that image; the subsequent contract-171 jobs above are fresh results.
The comparison baseline is the preceding completed broad checkpoint,
[contract 169](post-gc-allocation-budget.md).

## Policy and comparison baseline

- Main-queue heavy jobs run serially; the one diagnostic scheduling mistake
  and excluded timing evidence are disclosed above. No workload, demo, external corpus or mishmashvm
  source is modified; no instruction limits, watchdogs or default skips change.
- Each complete language/Octane suite runs once per Linux launcher: the normal
  `js_runner.exe` loading a snapshot, then the embedded executable with that
  snapshot deleted. Additional receipts distinguish repetitions and diagnostic
  controls rather than silently replacing a result.
- ECMA comparisons use all **1333 exact filename statuses** in the checked-in
  `proto168_2026_12_19` matrix column, also verified unchanged by contract 169:
  **1145 pass / 184 fail (20 timeouts included) / four configured skips**.
  Known failures are not treated as new regressions or removed from totals.
- Octane uses every stock group, including RegExp and Mandreel, fresh serial
  processes and default limits. Contract 169's scores/timings/RSS are the
  historical reference; these are not adjacent controlled speed comparisons.
- The existing js_min binary is used with its Firefox library path, not
  rebuilt. Only the existing C snapshot loader is compiled for its normal
  launcher acceptance. Production executable packaging uses JavaScript, not
  a compiler/linker. No network downloads or new dependencies are used.

## Completed Windows source-build identity gate

The supplied 32-bit Wine prefix reports **Microsoft Windows Script Host 5.7**.
A genuine source build through `wsh_runner.js`, not a seed-copy operation,
produces the same snapshot bytes as independent Node/js_min/Linux-self builds:

- Size: **8,325,224 bytes**, ordinary non-sparse output.
- SHA-256:
  `eab317a1627c6ceb8d1ab917ec3f1a78eb0eafd725afb020ef6799f956238ce2`.
- Actual Microsoft cscript process: **599.277 s / 1097196 KiB VmHWM**,
  **597 samples**, zero observed process/mapped swap, no memory-guard failure.
  Minimum observed host available memory: **800204 KiB**. These are not Wine
  launcher RSS figures or a claim about all unrelated host processes.
- WSH PE packaging: **45.671 s / 58708 KiB VmHWM**, 45 samples, also zero
  observed process/mapped swap and no guard failure.
- Node and cscript Windows executables compare byte-for-byte. PE SHA-256:
  `079f73f20f5877c3e93564007ab0ed03f711110f0ca539ed3e92c7dd976af371`.
- Structural PE acceptance: **17 checks passed**. The cscript packaging input
  is renamed away before the Windows executable runs `hello.js` successfully.

Relative to contract 169's historical cscript sample, source time is
599.277 versus 633.715 s and peak RSS is 1097196 versus 1095916 KiB. Packaging
is 45.671 versus 45.711 s / 58708 versus 58664 KiB. These observations do not
indicate a material build/memory regression; one sample is not proof of a
general speedup.

Receipts: `artifacts/cycle170-cscript-{build,pack}.result.json`, their per-second
memory logs, and `cycle170-cscript-supervisor.log`. The packaging input remains
recoverable as `cycle170-cscript-retained.snap`.

## Completed packaging preflight

The existing packager/launcher supervisor passes **61 ELF/launch checks**,
including Node/js_min/loaded-snapshot/embedded-executable packager identity,
entry symbols, heap options, source locations and no-clobber behavior.
Receipt: `artifacts/cycle170-packager.log`.

## Completed snapshot-path language and application gates

These use the normal C loader and disposable `cycle170-suite.snap`, not an
embedding JS host. Every listed successful process has an observed zero exit.

- Core: **15 programs / 372 assertions**, **149.29 s / 343860 KiB** peak RSS.
  Tokenizer, standalone language and object integrations also pass.
- JSON: **12 pass / zero fail**. Automatic-GC workload: **24 rounds /
  69 native-counter collections**.
- All **11 application outcomes pass**: eight X11 demos at 320x240, including
  demo8 garage/free-drive-auto transitions, plus net/node_web/node_hello HTTP
  checks. HTTP coverage includes binary bytes, HEAD, escaped filenames,
  listing/index selection, redirects and error responses. These are bounded
  stability/input checks, not a claim that every demo sustains 20 FPS.
- Full imported Test262: **3292 pass / zero fail, timeout or unrun**,
  **325.37 s / 228768 KiB**. Harness 324781.322 ms; summed tests 301982.459 ms.
- Full ECMA: **1147 pass / 182 fail (18 timeouts included) / four skips /
  zero unrun**, **477.45 s / 249844 KiB**. **No lost baseline passes**.
  Two formerly watchdog-limited Node-passing files finish within the same
  unchanged limit this time: `ecma/FunctionObjects/15.3.1.1-3.js` and
  `ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js`. These are
  timing-sensitive observations, not additional isFinite language semantics.

Receipts: `artifacts/cycle170-suites/snapshot-{core,tokenizer,language,objects,
gc,json,apps,test262,ecma}.log`, corresponding timing files, and the nested
`snapshot-apps/results.json`. This interrupted first-launcher observation did
not replace the matrix; the fresh contract-171 full results now have their
own matrix column, `standalone171_2026_12_20`, and exact comparison above.

## Contract-170 interrupted checklist

These were pending when the original queue was stopped. They are retained
as historical scope, not current outstanding work; each has a fresh
contract-171 result above.

- Complete stock Octane and genuine self-build identity on the snapshot path;
  the complete corresponding embedded-executable suite/application pass.
- Both launchers' additional program/structural-GC matrix; direct shell/ctypes,
  large native file I/O and network integration; loopback/default-bind HTTP.
- Kernel debug/code-generation equivalence, deterministic debug artifacts and
  actual kernel debugger acceptance.
- Windows guest self-build identity, shell/CRT/network checks, imported
  Test262 and focused compatibility checks.
- Clean Linux and Windows mishmashvm bootstraps with all eight reference
  hashes and cross-platform object equality; bounded SDL input/rendering/close
  checks including Penguin's `i` key. Preserve and restore the existing shell.

The resumable Linux suite receipts are under `artifacts/cycle170-suites/`.
The supervisor removes its own disposable snapshot before the executable
phase; the independent retained build reference is not mutated.
