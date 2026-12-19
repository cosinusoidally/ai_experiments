# ECMA receiver validation and constructor coercion

Work started 19 December 2026, from `cd0dd5d` / native contract 166.
This report records a bounded compliance batch, not a general Date bring-up.
Acceptance and filename-level matrix comparisons are complete; exact coverage
and limitations are recorded below.

## Baseline diagnosis

The existing default-budget ECMA runner under the unmodified Linux standalone
executable reproduces these failures without editing the external corpus:

- `ecma_5/misc/builtin-methods-reject-null-undefined-this.js` gets through
  its earlier Object/Array/String/Number checks, then reports that
  `Date.prototype.getTimezoneOffset.call(null)` did not throw TypeError.
  This is not evidence that every built-in listed in the test is broken.
- Both `ecma/TypeConversion/9.4-1.js` and `9.4-2.js` fail the same boxed-Number
  case: `new Date(new Number(Math.PI)).valueOf()` returns NaN instead of 3.
- `ecma_3/Statements/regress-642975.js` reaches its assertion: the match is
  expected in legacy `RegExp.lastMatch`, but that property is undefined.
  Its first reported failure is not a parse error after break/continue.
- The two strict files include destructuring bindings/parameters, beyond
  ES5.1. A whole-file failure does not establish missing standard catch-binding
  validation. No destructuring implementation is included in this batch.
- `ecma_3/Statements/regress-444979.js` times out on its generated 64000-
  statement switch; this run does not diagnose incorrect -0/0 comparison.
- `ecma/Expressions/11.2.1-1.js` reports missing legacy Date members, including
  getYear/setYear. It is not evidence of a general dot/bracket lookup failure.

Receipts: `artifacts/ecma-baseline-{focus,triage}.log`. These corrections to
the initial triage prevent expanding into extensions or unrelated parser work.

## Changes

### Branded native Date receiver access

The old timezone intrinsic returned zero without examining its receiver.
It now uses the same numeric Date dispatch as the existing native getters.
`dateReceiverValueCellKernel` checks the reference/object type, internal Date
brand, own value entry and numeric cell tag. It uses the existing own-entry
lookup/accessors rather than another manual private-property-list scan.
An inherited Date prototype is not proof of a Date internal slot, while
changing a genuine Date's public prototype does not remove its brand.

Invalid receivers raise a guest TypeError through the kernel's exception
machinery; no outer host VM supplies this operation. The call dispatcher
translates a successfully unwound instruction exception into its own named
`INTRINSIC_RESULT_EXCEPTION_HANDLED` protocol, rather than leaking an
instruction-loop resume code into call dispatch. The error string is held
in a named runtime-support slot. A valid invalid-Date value returns NaN;
valid finite Dates keep the existing UTC zero-minute-offset policy.

The Runtime adapter likewise validates a Date brand before the timezone
operation and propagates NaN. This is not a rewrite of every remaining
portable Date operation or its deferred calendar/formatting behaviour.

### Convert guest values before calendar arithmetic

`DateSupport` is a primitive arithmetic module; passing a guest record handle
to the implementation language's Number conversion cannot implement guest
ToPrimitive. The Date construction adapter now performs observable conversion
through `runtime.toPrimitive` / `runtime.toNumber` first. A single primitive
string follows the existing guest Date parser; a number follows TimeClip.
Multi-component arguments convert in order, ignoring arguments after the
seventh without conversion. Only primitive values reach `DateSupport`.

The component count is shared as `NativeIntrinsics.DATE_COMPONENT_COUNT`,
including native constructor clamping and public Date/UTC formal lengths.
No calendar library, locale/Intl support or host Date implementation is added.
The native primitive-number constructor path remains in place.

Existing standard-library coverage is extended in its current file, not a
new micro-feature suite: invalid receivers (including a prototype-only fake),
invalid-Date offset, boxed Number coercion and one observable valueOf call.
Node core passes 15 programs / 332 assertions (eight more assertions).

Native contract is 167 because the native code/runtime-support layout changes;
the standalone file format and heap record layouts do not change.

## Focused result and complete ECMA comparison

The focused standalone run passes all three initial targets: the receiver
test and both ToInteger files, with the unchanged default watchdog. Receipt:
`artifacts/receiver167b-focus.log`. This establishes three focused gains,
not by itself a full-suite total or a claim of no regressions.

The finalized shared-constant image completes the full default ECMA corpus:
**1111 pass / 218 fail (19 timeouts included) / four configured skips / zero
unrun**, all 1333 filename statuses accounted for. **Nine gained passes and
zero lost baseline passes**, compared with `function_arguments162_2026_12_11`:

- ecma/Date/15.9.3.8-1.js
- ecma/Date/15.9.3.8-3.js
- ecma/Date/15.9.5.22-1.js
- ecma/Date/15.9.5.22-8.js
- ecma/TypeConversion/9.4-1.js
- ecma/TypeConversion/9.4-2.js
- ecma_2/Exceptions/date-003.js
- ecma_2/Exceptions/date-004.js
- ecma_5/misc/builtin-methods-reject-null-undefined-this.js

All nine are Node-passing files. Node parity is now **1077 common / 141
Node-only / 34 guest-only passes**, against the recorded Node reference
column, not a newly run Node full suite. The extra Date passes are effects
of the bounded receiver/coercion correction, not a timezone/calendar project.

Full process **507.33 seconds / 250060 KiB**, harness **506984.708 ms**.
The preceding accepted observation was 502.69 seconds / 250056 KiB: about
0.9% more wall time, essentially identical peak, no throughput-gain claim.
Dynamic-function file 15.3.1.1-3 passes in 9850.887 ms; dictionary partitions
7/8 pass in 7467.730/8812.851 ms, while 1--6 remain watchdog failures.

Receipts: `artifacts/receiver167-full2-ecma.{log,time}`. PASS/SKIP lines and
FAIL lines are in separate output streams; both are included in the filename
comparison. An earlier attempt received SIGTERM before the suite summary and
has no accepted whole-suite result. The rerun uses a bounded detached process
supervisor, still one worker at a time, with unchanged per-test watchdogs.
The executable packaging input was renamed away during the rerun, not before
its initial launch; do not claim this particular full run as a before-launch
input-absence check. Later executable acceptance must start with it absent.

Snapshot SHA-256:
`b21d7c589a7190b638eb2a55c843262a9794e9f90bf851e9ad8bc22c026ae305`.
Full imported Test262 subsequently passes **3292/3292**, zero failures,
timeouts or unrun tests, with its unchanged limits and strict/sloppy policy.
Whole process **355.00 seconds / 214416 KiB**; harness **354403.823 ms**,
summed tests **332037.198 ms**. Receipt: `artifacts/receiver167-test262.*`.
Compared with the preceding 351.55-second observation, time is approximately
unchanged. No GC policy changed; the historical peak difference is not proof
of a memory-architecture improvement. Actual js_min, self-build and wider
regression checks are recorded below.

## Core suites, build identity and structural GC

Both Node and actual i386 js_min core suites pass **15 programs / 332
assertions**, including the eight added assertions in the existing library
file. Native fixtures cover ordinary and predecoded operands. The js_min
shell suite also passes CLI/eval, clean hello output, net/node_web/demo1/demo2
CLI paths and the three-context multiplexing example.

A fresh js_min source build takes **105.58 seconds / 300716 KiB**, versus the
previous 105.89-second / 300740-KiB observation. The genuine self-hosted
rebuild takes **87.65 seconds / 257108 KiB**, versus 89.30 seconds / 257044
KiB previously. No significant build regression is observed; these small
historical differences are not claimed as an architectural speedup.
Both outputs compare byte for byte with Node's b21d7c58 snapshot above.
Receipts: `artifacts/receiver167-{core-node,core-jsmin,jsmin,self}.*`.

The executable-hosted structural GC test passes 24 rounds, 30 audits,
167643 visited edges, 254 property-index audits and 57 binding-index audits
with the unchanged 8-MiB guest cap. It reports **86 embedding collections and
zero native-counter collections**; do not relabel those as native collection
coverage. A separate actual-js_min native collector run is in progress.
Receipt: `artifacts/receiver167-gc.log`.

The actual-js_min structural driver also passes the same audits/edge counts,
86 embedding collections, zero native-counter collections, peak observed
inner bump 521248 bytes and the same 8-MiB cap. Its workload/audit time is
41864 ms. Both structural drivers deliberately collect at checkpoints;
automatic native collection is a separate standalone workload gate, not
inferred from these numbers.

The application matrix passes **22/22 outcomes**, and the program matrix
passes **14/14 outcomes**, through both raw-snapshot and ELF launchers. Demos
1--8, garage/free-driving transitions, HTTP text/binary/index behaviour, FFI,
frontend compilation and contexts use their existing bounded drivers, with
actual packaging input absent for executable phases. Receipts:
`artifacts/receiver167-{apps,programs}/results.json`.

Existing Node debug-artifact build/packaging validation passes **10/10
checks**, including optimized/-O0 debug machine-code identity, renamed-output
determinism, mismatched-sidecar rejection and input-free executable hello.
This is not a fresh interactive-debugger or all-host debug run. Receipt:
`artifacts/receiver167-debug/results.json`.

The standalone workload (without the structural driver's embedding callbacks)
passes **24 rounds / 69 automatic native-counter collections**. The 8-MiB cap
above belongs to the structural drivers, not this standalone environment.
Receipt: `artifacts/receiver167-auto-gc.log`.

Fresh direct Node **v24.14.1** UTC ECMA completes **1218 pass / 111 fail /
four skips / zero timeouts/unrun**, **126.26 seconds / 162792 KiB**. All 1333
filename statuses match `node_utc_2026_11_22` exactly, so no duplicate reference
column is added. The fresh overlap is the same **1077 common / 141 Node-only /
34 guest-only**. Node runs without the guest VM, with its unchanged uncapped
per-test timeout policy. Its expected nonzero suite status reflects the 111
corpus failures, not a failed guest build. Receipts:
`artifacts/receiver167-node-ecma.{log,time}`.

A fresh Node source build takes **6.32 seconds / 315784 KiB** and still
reproduces b21d7c58. The retained contract-166 executable rebuilds those same
current sources in **88.72 seconds / 257060 KiB** and produces the identical
snapshot. The new self-build observation is about 1.2% faster with essentially
equal peak; these session-separated controls are not a large speedup claim.
All five snapshots (fresh Node, js_min, new self, old-seed rebuilding current
sources, original Node image) compare byte for byte. The image is **8305600
bytes**, including **825400 bytes** of kernel code, versus 8301312/824984 in
contract 166: 4288 more file bytes and 416 more code bytes for this correction.

At this intermediate checkpoint full-stock Octane, Microsoft cscript/Win32
packaging and mishmashvm acceptance had not yet completed. The subsequent
sections record their completed fresh runs. No C, demo, external
corpus, harness, skip or watchdog changes; generated artifacts are not tracked.

## Remaining-parity triage from the completed logs

The 141 Node-only files are not 141 independent missing ES5.1 features.
By path/content grouping, 77 are in Date directories, 45 in extension
directories, four are the deferred Unicode case/identifier files outside
those directories, and 15 are elsewhere. These are bookkeeping groups,
not a claim that directory names determine standards status: two remaining
Date exception files and the built-in inventory file sit outside Date paths.

Of the 45 extension-directory files, **36 mention `__proto__` directly**.
The failure logs repeatedly show an undefined `__proto__` result or a
prototype-dependent assertion. For example, the apparent addition/subtraction
and valueOf failures in `ecma/extensions/11.6.1-*`, `11.6.2-1.js` and
`8.6.2.1-1.js` construct their custom prototype with `this.__proto__ = ...`;
`10.1.6.js` similarly installs an inherited arguments property that way.
These are not evidence of separate broken arithmetic operations or another
Function.arguments restoration bug. A source mention alone does not prove
that implementing one accessor would make every such file pass.

The absent accessor is legacy Node/browser compatibility, not mandatory
ES5.1 behaviour or a SpiderMonkey-only facility. No `__proto__`, Proxy,
destructuring, legacy RegExp statics/compile or caller extension is added in
this batch. The matrix continues counting their Node passes in the target;
they are not reclassified as skipped or removed to improve the score.

The six dictionary partitions and the large generated switch remain concrete
non-Date Node-parity watchdog failures. Fixing their general execution/build
cost is separate from implementing new syntax or simply lengthening the
watchdog. The strict/destructuring, legacy RegExp.lastMatch and Date-inventory
examples diagnosed at the start likewise retain their actual classifications.

## Fresh Microsoft cscript source build and Win32 packaging

The supplied Wine prefix runs Microsoft Windows Script Host **5.7**, and the
loader trace confirms the **native Microsoft JScript DLL**, not Wine's
substitute. Existing Node/WSH host-memory, binary transport, no-clobber and
UTF-8 adapter checks pass; binary fixtures and their copies compare exactly.

- Fresh source build: **598.097 seconds**, actual cscript VmHWM **1092432
  KiB**, maximum private resident **1080664 KiB**, 597 samples, zero process
  and mapped swap, no memory-guard failure. Minimum host available memory
  **810516 KiB**. This measures the real scripting process, not Wine's launcher.
- Independent PE packaging: **49.216 seconds / 58392 KiB** actual process
  high-water, zero process/mapped swap, no guard failure.
- Cscript's snapshot compares byte for byte with all b21d7c58 images above.
  Node/cscript Win32 executables also compare byte for byte, SHA-256
  `3ad70e0b9790fc035fc247393c11570b5ddaf9b7e717bad5e3407d1ab005c560`.
  The cscript executable prints `Hello, world!` under Wine after its actual
  packaging input is renamed away.

Host-wide swapping is a separate observation: vmstat changes from 0/79 pages
in/out to 14/75757 across build/packaging. Other pages were swapped; this is
**not** a host-wide no-swap claim. Cscript's measured resident high-water does
not hide swapped-out cscript memory. The preceding accepted measurement was
629.310 seconds / 1090168 KiB: current elapsed is about 5% lower, peak 2264
KiB higher. No new build-memory policy or speedup attribution is claimed.

Receipts: `artifacts/receiver167-cscript-{build,package}.{log,result.json,memory.jsonl}`,
adapter/version logs and vmstat before/after files. The initial version-only
probe used `//nologo` without a script, which predictably exits nonzero; it
was corrected before the actual adapter/build run. No implementation change
or substitute scripting engine was needed. Full-stock Octane and mishmashvm
validation were pending at that stage. Octane results follow.

## Complete stock Octane sweep

**15/15 groups pass**, all process exits zero, serial fresh Linux standalone
processes, default maximum and unchanged external benchmarks. Actual ELF
packaging input is absent before every benchmark launch. No quick mode or
RegExp exclusion. Process wall sum **1201.25 seconds**. The preceding scores
are the contract-166 initial sweep, a historical comparison rather than a
fresh controlled speedup measurement. All scores are group overall scores,
including Mandreel's latency component, not just its primary sub-benchmark.

| Group | Contract 166 score | Contract 167 score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 91.9 | 91.4 | 3.52 | 23680 |
| DeltaBlue | 95.5 | 91.6 | 4.46 | 58880 |
| Crypto | 173 | 173 | 26.54 | 38016 |
| RayTrace | 222 | 221 | 12.55 | 59008 |
| EarleyBoyer | 431 | 431 | 28.69 | 59008 |
| RegExp | 3.14 | 3.14 | 523.33 | 59136 |
| Splay | 596 | 654 | 4.25 | 383104 |
| NavierStokes | 239 | 245 | 11.16 | 27392 |
| PdfJS | 979 | 1010 | 19.81 | 103420 |
| Mandreel | 320 | 334 | 128.32 | 448412 |
| Gameboy | 812 | 900 | 15.39 | 75520 |
| CodeLoad | 91.5 | 99.9 | 29.97 | 58880 |
| Box2D | 345 | 415 | 14.00 | 59008 |
| zlib | 513 | 558 | 274.22 | 60416 |
| Typescript | 1270 | 1358 | 105.04 | 308908 |

No correctness group is lost. Do not attribute all score differences or
lower Mandreel RSS to this small semantic change: earlier same-image controls
already show substantial variation. Typescript's peak is 16348 KiB higher
than the preceding initial sweep. The fresh retained contract-166 control
reproduces the higher peak: **308804 KiB**, versus new **308908 KiB** (104
KiB difference). Its Typescript score is **1372**, wall **104.41 seconds**,
versus new **1358 / 105.04 seconds**. Thus the apparent 16-MiB memory increase
against the old initial sweep is not a reproduced old/new runtime regression.
The roughly 1% score difference is not a speedup claim.

A fresh adjacent DeltaBlue old/new pair scores **101/100** (mean microseconds
65359.032/65909.691), rather than reproducing the historical 95.5/91.6 gap.
Together with the unchanged core/build timing, these controls do not show a
substantial new CPU/memory regression. Preserve the initial and control values
rather than substituting whichever run looks better. Receipts:
`artifacts/receiver167-octane-GROUP.{log,time}`,
`receiver167-control-Typescript.*`, `receiver167-control-DeltaBlue.*` and
`receiver167-repeat-DeltaBlue.*`.

## Windows feature checks and clean Linux mishmashvm bootstrap

All **nine newly gained ECMA files pass under Wine** using the independently
cscript-built PE, no packaging input present. Default per-test watchdog,
unchanged corpus and the existing Windows in-process harness. This is a
focused feature check, not a fresh full Windows corpus acceptance. Receipt:
`artifacts/receiver167-win-ecma-gains.log`.

Clean unmodified Linux `bootstrap.sh` passes with genuine SpiderMonkey in
**15.245 seconds** and the guest executable in **227.858 seconds / 229816
KiB**, at the default heap maximum. All eight generated objects match the
established goldens, and all four internal comparison messages say `OK`.
Only the exact eight generated outputs are moved recoverably before each
run, in the original checkout, without application source/config changes.
Receipts: `artifacts/receiver167-mish-linux-{reference,guest}/`.

Fresh Windows `bootstrap.bat` passes with genuine SpiderMonkey in **39.274
seconds** and the cscript-built guest executable in **273.256 seconds**.
The monitored guest processes peak at **234864 KiB**, with zero process or
mapped swap and no memory-guard failure. All eight object files are compared
byte for byte across all four clean reference/guest Linux/Windows runs,
not merely against printed comparison messages. All match. Receipts:
`artifacts/receiver167-mish-win-reference/`,
`receiver167-mish-win-guest-complete/` and
`receiver167-mish-win-memory-complete.result.json`.

Windows SDL tests **(2) and (16)** pass bounded input/continued-rendering/
normal-close checks, including `right`, `up`, `z`, `r` and **`i`** in test(16).
The helper restores the original external shell's bytes, mode and timestamps.
Linux test(0) exits successfully; Linux test(16) handles the same five keys,
prints another `fps: 32` after `keyup : i`, and closes normally with exit zero.
Receipts: `receiver167-mish-win-sdl-final/result.json` and
`receiver167-mish-linux-test{0,16}.log`.

Execution-environment interruptions are not counted as completed runs: an
earlier foreground Windows bootstrap was externally terminated and was rerun
under a bounded supervisor. Initial SDL attempts exited before opening a
window because the configured temporary directory was absent. Creating that
directory, without changing application source/configuration, resolves this;
both final SDL runs pass. No VM source fix was needed during acceptance.

These are Wine checks, not fresh physical XP/Windows runs or a full Windows
ECMA/Test262 repeat. Demo/application checks are bounded, not long GC soaks.
The previously parked rare Penguin incident is not claimed fixed. Actual
packaging snapshot inputs remain absent for executable acceptance, and no
generated binaries, receipts or corpus files are checked in.
