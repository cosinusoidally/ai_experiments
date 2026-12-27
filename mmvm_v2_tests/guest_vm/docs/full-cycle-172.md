# Contract-172 full-cycle completion

## Scope and inputs, 26 December 2026

VM source checkpoint: `f7d3893`; native contract 172, snapshot format 2.
Optional debug-location correction: `5c583e1`; the normal image is unchanged.
Validation tooling may change independently without changing the VM image.
Snapshot SHA-256:

```text
d7e6df932de08427d4413aebb3e10d5798ca709297b725d1521860efb0aab425
```

This work completes the full cycle requested after the
[caller checkpoint](legacy-function-caller.md). Completed same-image checks
are reused explicitly, not rerun or silently promoted to broader coverage.
All heavy jobs run serially. No internet, Python, corpus/demo edits, enlarged
heap or js_min rebuild is needed. Stop if i386 execution breaks. Windows
tests use the existing 32-bit Wine prefix, not the read-only XP image.

## Already completed and retained

The caller report identifies the corrected image's receipts:

- Linux executable full ECMA: 1148/181/four skips, no unrun or lost baseline
  passes; full imported Test262 3292/3292.
- Node/js_min core: 15 programs / 376 assertions each; Node/native structural
  GC: 24 rounds / 30 audits each.
- All 15 Octane quick-correctness groups, not stock scores.
- Stock Richards and Box2D old/new controls: current scores 99.4 and 416.
  These two completed current-image stock runs are reused in the executable
  full-suite score list; the remaining thirteen groups are freshly measured.
- All eleven bounded executable demo/server outcomes, source snapshot absent.
- Node/js_min/Linux-self source-build identity, plus a separately timed Node
  build, and normal snapshot-loader hello/two caller cases.

## Cycle gates (initial checklist; final disposition below)

- Full missing Linux executable language/core/JSON gates and thirteen stock
  Octane groups. Receipts: `artifacts/cycle172-exe/`.
- Full snapshot-launcher language/core/GC/JSON/application/Test262/ECMA and
  fifteen stock Octane groups, plus self-build identity. The disposable input
  is deleted on completion. Receipt prefix: `cycle172-snapshot`.
- Seven additional program outcomes under each launcher, reusing already
  completed structural GC where possible; native file/network/HTTP checks.
- Kernel debug/non-debug and optimization-mode equivalence, deterministic
  debug artifacts, cross-host debug builds and debugger acceptance on js_min
  and the guest executable.
- Node Windows packaging, Wine language/shell/ctypes/filesystem/network/HTTP
  checks, full Wine Test262, Windows source self-build identity.
- Genuine Microsoft cscript source build and packaging, real-process peak
  memory/zero-swap monitoring, snapshot/PE identity with independent Node.
- Clean original-tree Linux and Windows mishmashvm bootstraps, all eight
  reference object hashes, and bounded Linux test(0)/(16), Windows test(2)/(16)
  including input, continued rendering and normal close. No application
  source edits; preserve/restore any temporarily substituted Windows shell.

Failures and incomplete/guard-stopped runs remain recorded. An existing
watchdog boundary or corpus expectation is not converted into a passing
result by changing limits, skips or tests. Fix genuine regressions forward.

## Selecting missing gates without duplicate suite runs

The existing resumable `tools/validate_snapshot_exe_suites.js` now accepts
`--phase snapshot|exe` and `--only NAME,NAME`. Defaults still run both full
passes. Selected runs record `partialSelection`, their exact phase/job list,
and only claim those gates; they cannot masquerade as complete two-launcher
acceptance. Resume requires the same selection and image identities.

Use a fresh disposable copy of the known image, not the only retained copy.
Snapshot-only validation deletes it after all selected jobs; executable-only
validation deletes it before the first job. Job names are validated before
deletion. Existing snapshot-independence and no-mutation checks remain active.

Both selection modes pass real-hello smoke checks in
`cycle172-selector-{snapshot,exe}/`. Normal default behavior is preserved.
Per-job state, logs and metrics are saved immediately so a reboot does not
require repeating completed long benchmarks.

## Results

### Linux executable completion, 26 December, approximately 12:33 UTC

The selected missing gates in `artifacts/cycle172-exe/results.json` finish
with `accepted=true`: core, tokenizer, language, objects, automatic GC, JSON
and the thirteen remaining stock Octane groups all pass. The disposable source
snapshot is absent for every executable child. Together with the retained
same-image Richards and Box2D stock controls, **all fifteen stock groups pass**.
These are full benchmark runs, not the earlier quick-correctness samples.

Current executable scores (not an adjacent Node comparison):

| Group | Score |
| --- | ---: |
| Richards | 99.4 |
| DeltaBlue | 101 |
| Crypto | 179 |
| RayTrace | 232 |
| EarleyBoyer | 443 |
| RegExp | 3.24 |
| Splay | 574 |
| NavierStokes | 258 |
| PdfJS | 1020 |
| Mandreel | 343 |
| Gameboy | 891 |
| CodeLoad | 100 |
| Box2D | 416 |
| zlib | 572 |
| Typescript | 1313 |

### Completed snapshot-launcher queue, 26 December, 13:12 UTC

The independent queue finishes all selected jobs and deletes its disposable
input snapshot. Hello, alternate program, core (15 programs / 376 assertions),
84 tokenizer checks, language/object integration, automatic GC, twelve JSON
cases, all eleven applications, all fifteen stock Octane groups and genuine
source self-building pass. Self-building takes **89.35 s / 235168 KiB** and
produces the identical snapshot. Core takes **158.27 s / 340772 KiB**.

Full Test262: **3292 pass / zero fail / zero timeout / zero unrun**,
**348.81 s / 212336 KiB**, harness 348259.395 ms. Full ECMA:
**1148 pass / 181 fail (19 timeouts included) / four skips / zero unrun**,
**488.97 s / 246812 KiB**. These equal the retained executable totals, but
are **not identical sets of passing files**. The strict validator correctly
retains `accepted=false`: `ecma/FunctionObjects/15.3.1.1-3.js` reaches the
unchanged 10-second worker watchdog (10018.043 ms), whereas the executable
baseline passes at 9835.614 ms. Equal totals must not hide this difference.

An isolated snapshot-launched control on 27 December passes the unchanged test
at **9304.338 ms**, without increasing its watchdog. Whole command time is
32.74 s / 152576 KiB; that includes harness setup, not just the test body.
Receipt: `artifacts/cycle172-function-constructor-control.log`. This supports
a watchdog-boundary explanation, but does not rewrite the failed full-sweep
observation or turn its strict acceptance flag into a pass.

Snapshot stock scores / process wall seconds / peak RSS KiB:

| Group | Score | Seconds | KiB |
| --- | ---: | ---: | ---: |
| Richards | 103 | 3.33 | 23552 |
| DeltaBlue | 105 | 3.34 | 54144 |
| Crypto | 189 | 23.99 | 36992 |
| RayTrace | 245 | 11.29 | 58624 |
| EarleyBoyer | 461 | 26.57 | 58752 |
| RegExp | 3.05 | 537.78 | 58880 |
| Splay | 662 | 5.04 | 294528 |
| NavierStokes | 251 | 10.98 | 27264 |
| PdfJS | 985 | 20.27 | 105376 |
| Mandreel | 338 | 131.38 | 376716 |
| Gameboy | 914 | 15.26 | 56960 |
| CodeLoad | 102 | 29.26 | 58880 |
| Box2D | 424 | 13.66 | 58752 |
| zlib | 575 | 266.09 | 60160 |
| Typescript | 1304 | 109.21 | 271076 |

Receipts: `artifacts/cycle172-snapshot/results.json`, per-job logs/metrics and
the completed supervisor log. Platform/debug/program gates listed above are
still pending; no previous-contract Windows acceptance is promoted to a new
result. On 27 December, independent Node PE packaging passes all 17 checks
and embeds the expected snapshot unchanged.

### Cscript guard-stopped attempt, 27 December, approximately 11:35 UTC

The actual Microsoft cscript 5.7 source build completes lowering, assembly,
runtime construction and standalone preparation, but its unchanged zero-swap
guard terminates the process during binary output. **This attempt does not
pass and provides no snapshot/PE identity result.** Source-process observed
VmHWM is **1102152 KiB**, 595 samples, with **4788 KiB** maximum process and
mapped swap. Command time is **596.704 s**, minimum host available memory
**806796 KiB**. A binary-conversion helper is separately observed (20860 KiB
VmHWM); maximum aggregate resident-plus-swap is 1123012 KiB. The source
process's incomplete observed peak is not the finished build's requirement.

Receipts: `artifacts/cycle172-wsh-build.result.json`, `.memory.jsonl` and `.log`.
No guard, heap, OS setting or source was changed to obtain a pass. Lower-memory
Windows checks proceed with the independently Node-built PE; WSH remains an
outstanding gate until a separately recorded successful attempt.

On the user's clarification, a few MiB of cold swap is acceptable; the
requirement is no substantial memory regression and no swap thrashing. A
new attempt uses the monitor's explicit `--max-swap-kib 8192` option. The
default remains zero for existing callers. Both attempts remain recorded;
the first is not retroactively relabelled successful.

The monitor preserves each process's largest **simultaneous** RSS plus
`max(VmSwap, mapped Swap)` sample, and the largest simultaneous aggregate
across selected processes. It does not double-count the two swap views or
add RSS and swap peaks from different times. Major-fault counts and host
`pswpin`/`pswpout` page counters are also recorded. More than the allowed
aggregate target swap, less than 192 MiB host available memory, or at least
five seconds of sustained host swap-in **and** swap-out at 256 pages/second
while targets have swapped pages stops the run. Host-wide I/O is conservative
guard evidence, not proof that those I/O events belong to cscript.

For scale, contract 171's successful source process peaks at 1096384 KiB
with zero swap; the interrupted new source process's RSS-plus-swap peak is
1102152 KiB, **5768 KiB / 0.53% higher**. Its small swap allocation by itself
does not establish a meaningful regression. A completed new build is still
needed for the final comparison. An actual short-lived process probe verifies
the new report fields (`cycle172-memory-monitor-matched`); an earlier probe
matched no process because this Node version's comm is `MainThread`, not
`node`, and is correctly retained as unsuccessful.

### Windows Test262, 27 December, approximately 11:41 UTC

The already-running Node-built Windows executable finishes **3292/3292**,
zero failures/timeouts/unrun. Harness elapsed 363369.068 ms, test sum
334418.509 ms; actual guest process observed VmHWM **232032 KiB**, zero swap.
Receipt prefix: `artifacts/cycle172-win-test262`. Remaining platform and
application validation is held while the cscript memory retry is assessed.

### Completed cscript memory assessment, 27 December, approximately 11:52 UTC

The fresh retry **passes** and produces the same 8346720-byte source snapshot
as Node, js_min and genuine Linux self-hosting (SHA-256 above). Source process
631 samples; helper 20 samples; command time **633.068 s**. No VM allocator,
heap setting or OS configuration is changed. The explicit 8 MiB allowance is
unused: **all tracked processes have zero observed swap**.

- Source process kernel RSS high-water and maximum sampled RSS-plus-swap:
  **1102420 KiB** (1076.58 MiB). Compared with contract 171's successful
  **1096384 KiB**, this is **6036 KiB / 5.89 MiB / 0.55% higher**.
- Helper peak RSS-plus-swap: **20772 KiB**. Largest simultaneous aggregate
  RSS-plus-swap across the two tracked processes: **1123192 KiB**. The older
  report does not retain a comparable aggregate, so this aggregate is not
  miscompared with its source-only peak.
- Minimum host available memory: **880832 KiB**. Sustained swap-exchange
  guard duration: **zero**. Source major faults stay **1 to 1** across its
  samples; helper **0 to 0**. Host swap counters change by 331 pages in and
  37770 pages out; these are host-wide, not attributed to the build. They do
  not show target thrashing, and no sustained bidirectional exchange triggers
  the guard.

**Assessment:** the completed measurements do not show a significant cscript
memory regression. The initial interruption was a strict zero-swap-policy
failure, not evidence of a large increase in memory demand. The older
contract-171 cycle also records a zero-swap-guard interruption before its
successful retry. The 0.55% comparison uses historical rather than adjacent
controlled runs; it is not a precise allocator attribution. Source inspection
finds no record-size increase in the caller change, and the snapshot grows
only 12936 bytes (0.16%). No speculative VM memory fix is applied.

Receipts: `artifacts/cycle172-wsh-retry-build.{result.json,memory.jsonl,log}`;
snapshot `artifacts/cycle172-wsh-retry.snap` (may subsequently be renamed for
snapshot-independent PE acceptance). Remaining validation can now resume.

### Windows build, shell and HTTP completion, 27 December, approximately 11:55 UTC

Cscript Windows packaging succeeds in **46.723 s**. Source process peak
RSS-plus-swap **58508 KiB**, helper **20940 KiB**, simultaneous aggregate
**78980 KiB**, zero swap. Its PE equals the independent Node-built PE byte for
byte and passes all **17** structural checks. The packaging input snapshot is
renamed to `cycle172-wsh-retained.snap` before that executable runs hello.

Windows genuine source self-building succeeds in **87.455 s / 232236 KiB**
source-process RSS-plus-swap, zero swap. Its output also matches the common
snapshot SHA-256. Thus **all five source-build hosts** (Node, js_min,
Linux-self, Windows-self and Microsoft WSH) produce identical snapshots.
Receipts: `cycle172-wsh-pack`, `cycle172-wsh-pe*`, `cycle172-win-self`.

The Windows executable also passes shell/ctypes integration, raw MSVCRT
packaging (including rejection of an existing destination), and HTTP acceptance
with both explicit loopback and default all-interface binding: **106 checks
per mode**. The CRT-packaged PE is byte-identical as well. Receipts:
`cycle172-win-shell.log`, `cycle172-win-crt.log`, `cycle172-win-http{,-all}.log`.
These remain Wine results, not a fresh physical Windows XP or Win11 test.

### Original-tree mishmashvm completion, 27 December, approximately 12:06 UTC

Both full clean bootstraps pass at the default guest heap maximum: Linux
**246.062 s**, Wine **253.406 s** (bootstrap supervisor times). All eight
generated object hashes equal the reference goldens, and all eight retained
Linux/Windows output files compare byte-for-byte equal. Only the exact known
generated outputs are moved aside before each run. No application source or
configuration is edited. The original Windows `js.exe` is restored, including
its bytes/mode/timestamps; bootstrap receipt reports `shellRestored=true`.

Windows memory monitoring covers **15 guest processes**, peak simultaneous
RSS-plus-swap **205520 KiB**, zero swap. The historical contract-171 Wine
observation is 185204 KiB: retain this **20316 KiB / 10.97% higher** sample;
do not infer universal unchanged memory from the separate cscript result.
These are not adjacent controlled runs. Linux's memory selector accidentally
matches only the three initial `--no-ion` invocations, not later flag-free
shell calls. That receipt is explicitly **not** an end-to-end peak measurement;
this limitation does not invalidate its independent eight-file hash acceptance.

Bounded SDL acceptance also passes: Linux **test(0)** (5.504 s) and **test(16)**
(30.580 s); Wine **test(2)** (22.684 s) and **test(16)** (31.516 s). Both test(16)
runs acknowledge right/up/z/r/**i**, render after input, and exit zero after
normal window close. Wine test(2) accepts its key sequence and closes normally.
The configured temporary directory is recreated after reboot; its existing
configuration is unchanged. The Windows shell is restored after SDL tests too.

The optional SDL supervisor now supports `--linux EXE ROOT RECEIPTS`, sharing
the same input/observation/normal-close acceptance logic. Linux window discovery
selects the child PID, not an unrelated desktop window. The existing Windows
invocation still tests 2 then 16; Linux tests 0 then 16. Both modes are exercised
above before committing the tool change.

Receipts: `artifacts/cycle172-mish-{linux,win}/`, their `*-memory` reports,
and `cycle172-mish-{linux,win}-sdl/`. The application worktree remains clean.

### Additional Linux programs, I/O and packaging, 27 December, approximately 12:10 UTC

All **fourteen program outcomes** pass (seven each through the normal snapshot
loader and freestanding executable): structural GC audits, raw FFI, self-hosted
frontend, compilation of net.js, native compiler dependencies, demo8 runner I/O
and multiplexed runtime contexts. The source snapshot is deleted between the
two launcher halves. Receipt: `artifacts/cycle172-programs/`.

The executable passes shell/ctypes integration, large binary descriptor and
buffered file I/O (including unaligned interior spans), **6854** socket-boundary
checks, and HTTP acceptance on explicit loopback and default all-interface
bindings (**106 checks each**). Normal ELF packaging/launch acceptance passes
**61 checks**, including cross-host generation; production inputs are unchanged.
Receipts: `cycle172-linux-{shell,file,network,http,http-all}.log` and
`cycle172-elf-pack.log`.

The cross-host debug/optimization queue is in progress, receipt prefix
`cycle172-debug`. Node builds, sidecar/output rename determinism, damaged-sidecar
rejection, input-removal/no-mutation checks and Node/js_min debug snapshot plus
sidecar identity pass so far. No unfinished self-hosted/debugger gate is claimed
as passed at this checkpoint.

### Debug consumer failure and forward correction, 27 December, approximately 12:44 UTC

The entire original cross-host debug build/runtime matrix completes: normal,
`-g`, `-O0`, `-g -O0`, renamed outputs, js_min/self-hosted identities, a genuine
unoptimized-host rebuild, per-policy hello/core/GC/Richards and a debug-executable
core run with its source snapshot absent. Each core run passes 15 programs /
376 assertions. This does not by itself prove consumer variable locations.

The actual GDB consumer then finds a failure: at the initial condition in
`canonicalDecimalAsciiKernel`, initialized `negative` and `input` both appear
unavailable. Disassembly confirms the native stores precede the breakpoint.
The debug-location pass deliberately abandoned **all** optimized local coverage
when a function contained any inline call, even a later one. The increasingly
inlined formatter therefore invalidates the old whole-function assumption.
The assertion and the failure receipt are retained, not relaxed.

`aot/kernel_debug_locations.js` now treats inline expressions as conservative
ownership barriers at their containing statement. Earlier proven locations
remain available; subsequent explicit assignments may establish ownership.
Opaque inline bodies do not claim locals, and stale annotations are removed
before analysis. This is general dataflow handling, not a formatter-name or
breakpoint-specific exception. It changes debug metadata, not emitted code.

Fresh Node controls prove the normal snapshot remains **byte-identical** to
the fully tested image, and the unoptimized snapshot **and sidecar** remain
byte-identical too. Broad debug/non-debug code equivalence still passes:
optimized 831064 bytes / 386 functions, unoptimized 568981 bytes / 386 functions.
The optimized equivalence-check DWARF ELF payload describes 2839 locals with
safe ranges and is 1176280 bytes; the unchanged unoptimized ELF payload is
650796 bytes. Actual snapshot sidecars add their 88-byte binding container:
1176368 optimized / 650884 unoptimized bytes.

Fresh GDB acceptance with the corrected sidecar passes: initialized optimized
locals read as zero, uninitialized `count` remains unavailable, and source
disassembly, native/inline unwinding and entry/push/frame/return boundary checks
all pass. Earlier failure logs remain under `cycle172-debug`; corrected consumer
receipts are under `cycle172-debug-fixed` and `cycle172-debug-fixed-gdb.log`.
Normal-image language/application/platform results remain valid because their
image bytes are unchanged. Optimized debug cross-host identity is being refreshed;
kernel-debugger acceptance is still running, so neither is claimed yet.

### Completed debug consumers and reproducibility, 27 December, approximately 12:52 UTC

The corrected optimized snapshot **and sidecar** compare byte-for-byte equal
across fresh Node, js_min, genuine guest-self and renamed Node builds. Snapshot
SHA-256 `17f4479c2246014beb9cf24167685c26fe7e7fc928f248db68538d86d7bec3b0`;
sidecar SHA-256 `a6a9f422ca75ab74099ebb443aaa6a077921e8604aec6c4fff7d94b9012bb2c5`.
Fresh packaging of these corrected inputs under Node, js_min and the guest
also produces byte-identical debug executables (`cycle172-fixed-g-package-*`).
The fresh unoptimized Node snapshot and sidecar equal the original matrix's
outputs; those completed cross-host/runtime checks are reused explicitly, not
described as additional fresh builds after the metadata-only correction.

Actual GDB/objdump consumer acceptance passes **22 checks**, including safe
optimized initialized/uninitialized locals, source-interleaved disassembly,
native/inline unwinding, frame boundaries and no input/executable mutation.
Our kernel debugger passes under **both js_min and the standalone guest**,
against **both unoptimized and corrected optimized executables**. The bounded
GC workload is interrupted and resumed successfully in each debugger host.

The richer optimized metadata has a cost; this is not a no-cost debug change.
Locals with at least one safe range increase **294 to 2839**, while the actual
sidecar increases **872396 to 1176368 bytes**. New js_min `-g` source build:
**187.24 s / 401536 KiB**, versus the earlier **157.49 s / 393320 KiB**.
New guest-self `-g`: **127.11 s / 362352 KiB**, versus earlier
**111.96 s / 310244 KiB**. These unpaired samples retain their increased optional
debug-build time/memory rather than asserting parity. Normal production images
and their measured runtime behavior remain unchanged. Transient debug-analysis
storage is a possible future optimization, not silently excluded from RSS.

Before the metadata-only correction, every runtime-policy core log contains
the full **15 programs / 376 assertions** completion marker:

| Policy | Core seconds | Peak RSS KiB | Stock Richards score |
| --- | ---: | ---: | ---: |
| optimized | 151.49 | 340992 | 101 |
| optimized, debug binding | 152.70 | 341008 | 99.9 |
| unoptimized | 210.91 | 345488 | 64.0 |
| unoptimized, debug binding | 210.90 | 345432 | 62.4 |
| debug executable, snapshot absent | 159.45 | 341292 | not measured in this gate |

Those core results are retained on byte-identical execution payloads; the new
metadata correction is separately tested by the real consumers above. No full
ECMA/Test262/Octane rerun is needed for a proven unchanged normal image.
Receipts: `cycle172-debug/results.json` (10 builds, 17 runtime executions),
`cycle172-debug-fixed/exe-debug-acceptance.json`, `cycle172-kdbg-*`,
`cycle172-fixed-g-{jsmin,self,renamed}*`, and the equivalence/control logs.

### Windows focused corpus and JS-Interpreter, 27 December, approximately 12:57 UTC

Wine passes **51/51** files, zero failures/timeouts/skips/unrun: all 48 files
across the maintained Node/guest-passing matrix whose source mentions
`__proto__`, plus both caller files and the isFinite file. Harness time
27232.695 ms. Selection is retained alongside the log; an earlier five-file
extension-directory-only check is not misrepresented as the larger selection.
Receipts: `cycle172-win-all-prototype{.log,-selectors.json}`.

All **sixteen** standard JS-Interpreter case outcomes pass: four each on Node
and the guest executable, with the default upstream and local optimized
interpreter. Approximate total/load times in milliseconds: Node upstream
443/109, Node local 293/5, guest upstream 2750.624/1633.856, guest local
2801.111/1639.080. These small functional cases are not the optional long
nested-build or parser benchmarks; no upstream source is changed.
Receipts: `cycle172-js-interpreter-{node,guest,opt-node,opt-guest}.log`.

### Adjacent Windows TCC memory control, 27 December, approximately 13:01 UTC

The higher historical full-bootstrap RSS sample is investigated using only
the first TCC compilation under the retained, hash-verified contract-171 image
and the current contract-172 image, serially in the original source checkout.
This does **not** rerun either full bootstrap or modify application source.

| Image | Command seconds | Actual compile seconds | Peak RSS-plus-swap KiB | Swap KiB |
| --- | ---: | ---: | ---: | ---: |
| 171 | 87.339 | 35.174171 | 196040 | 0 |
| 172 | 84.843 | 35.175119 | 198332 | 0 |

The adjacent peak difference is **2292 KiB / 2.24 MiB / 1.17%**, not the
historical 10.97% comparison. Actual compile time is effectively identical.
This does not reproduce a large source-induced increase in the measured
peak-producing stage; the larger historical sample remains recorded rather
than erased or treated as a controlled regression. Both stage-one objects
are byte-identical, SHA-256
`080182b567eabf208f60fcba6182d9c7a11c5f2421398dec530bc9dded852004`.
The backed-up final compiler object is restored afterward, and **all eight
final reference hashes are verified again**. These stage-one controls are not
confused with the final self-bootstrap object. Receipts: `cycle172-tcc-control/`.

## Final disposition, 27 December 2026

The listed cycle gates are complete, including explicitly retained same-image
receipts. Full stock Octane passes all 15 groups on each Linux launcher;
imported Test262 passes 3292/3292 on each Linux launcher and Wine. All 22
bounded application and 14 additional program outcomes pass. Five-host normal
snapshot identity, Windows packaging/runtime, both original-tree bootstraps,
interactive SDL, GC, I/O/network and debug consumer gates complete.

One discovered consumer correctness issue is fixed forward in `5c583e1`;
normal snapshot bytes and executable instructions remain unchanged. There is
no newly demonstrated normal-runtime semantic regression. The ECMA strict
snapshot comparator **still has `accepted=false`**, for the explicitly retained
Function-constructor watchdog difference; full ECMA is **1148/181/four skips**,
not a claim that every corpus test passes. Filename-level differences, known
failures, configured skips, optional debug costs and unpaired timing/memory
observations are not hidden by summary totals.

No demo, external corpus, mishmashvm source, C source or OS setting is changed.
No generated artifact is checked in. The original Windows shell is restored,
including its mode and timestamps at the recorded millisecond precision, and
the application worktree remains clean. This is Wine acceptance and bounded
demo/stress validation, not a new physical-Windows test or a sustained-FPS/indefinite
stability guarantee. Optional very slow churn/nested-build experiments are not
part of this standard cycle. All heavy tests run serially.
