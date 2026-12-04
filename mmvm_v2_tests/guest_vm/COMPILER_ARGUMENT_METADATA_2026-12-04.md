# Lazy compiler argument-list metadata, 2026-12-04

## Approach

Create the compiler-private `ArgumentListTable` only when lowering the first
CALL/CONSTRUCT register list. Previously every paged compiler allocated it,
even for programs without calls. An unused table retains five objects:
the table, two `PagedTable` objects, and two initially empty page directories.
No typed data page has yet been allocated in that case.

Keep the existing length-prefixed integer stream, constant indices,
canonical empty argument list, accessor APIs, optimizer rewrites and runtime
adoption. Public/plain descriptors retain array-valued argument constants.
There is no new storage format, native opcode, GC layout, cache, host-language
fallback, application-specific path or native contract-version change.
Native contract 153 remains valid. Windows investigation remains parked.

The common argument-emission path reads its table once into a local. Only
an absent table needs to check paged policy and allocate on first use.
All logical consumers already use `Bytecode.constantAt`/`setArgumentList`;
the optional table is not an execution-time argument array.

## Allocation measurement

The existing inspector gained `--paged`, enabling the private compiler
representation explicitly and reporting its argument metadata:

```text
node guest_vm/tools/inspect_bytecode_optimization.js --execution --paged guest_vm/aot/native_interpreter.js
node guest_vm/tools/inspect_bytecode_optimization.js --execution --paged guest_vm/compiler.js
node guest_vm/tools/inspect_bytecode_optimization.js --execution --paged demo8_runner.js
```

- Native interpreter: 287 programs; allocated argument tables **287 → 267**;
  empty tables **20 → 0**. Argument words stay **24,515** and register totals
  stay **9,074** for this unchanged source.
- Compiler: 71 programs; tables **71 → 58**; empty tables **13 → 0**.
  The compiler source itself changes, so its argument words change from
  1,396 to 1,397; do not claim bytecode equivalence for an edited source.
- Unchanged demo8 runner: 316 programs; tables **316 → 280**; empty tables
  **36 → 0**. Argument words stay **2,981**, register totals **5,703**.

Together these samples eliminate **69 unused tables / 345 objects**.
This is an object-allocation count, not an estimated RSS saving. Single
Node inspector timing observations are not scored compiler benchmarks.
No demo or external corpus source was edited.
For call-free programs, logical constant reads also avoid the unsuccessful
argument-table lookup before reading the ordinary constant slot.

An attempted sparse eval profile through the process-isolated ECMA harness
reported zero instrumented compileEval calls. It did not observe the worker's
compiler path and is excluded as an allocation/performance measurement. The
temporary unproductive profiling change was removed; no harness change or
profiling dependency remains.

## Build/core checkpoint; broader verification in progress

Before editing compiler.js, fresh serial default builds produced identical
snapshots, matching the accepted contract-153 image:

- Self-hosted executable: **89.74 s / 399,512 KiB** peak RSS.
- Existing js_min with LD_LIBRARY_PATH: **97.95 s / 398,580 KiB** peak RSS.
- SHA-256: `7cfde1bb892fd6485d75053975c292d237921ef854626fb5f06a74a84175821b`.

Initial candidate Node core validation passes **15 guest programs / 324
assertions**, alongside tokenizer/compiler/heap/embedding checks and existing
unchanged net.js/node_web.js compilation checks. No new language micro-tests
were added.

The js_min core suite also passes **15 programs / 324 assertions**:
**277.89 s / 285,692 KiB**. The earlier accepted checkpoint recorded 262.41 s /
281,756 KiB; these are not a nearby paired core control, and this is not
presented as a measured core-suite speedup.

Fresh candidate source builds produce byte-identical **8,234,672-byte**
snapshots across Node, js_min and genuine self-hosting:

- SHA-256: `102ce4b90fa7738a5c5ea9050c0bfe88ed1e92456323593fa924740e402d3d13`.
- Node: **5.38 s / 314,112 KiB** peak RSS.
- Self-hosted: **88.48 s / 399,316 KiB**, versus the fresh 89.74 s /
  399,512 KiB baseline. This is a small unpaired observation, not a large win.
- First js_min candidate: **108.14 s / 398,600 KiB**, versus 97.95 s /
  398,580 KiB baseline. The slower result is retained, not silently discarded.

To investigate that js_min difference, only the compiler strategy was
temporarily restored to its exact original eager code for one isolated build,
then lazy allocation was reinstated for the adjacent comparison. No other
tests ran against the temporary control. Both outputs matched their respective
expected old/new snapshots exactly:

- Nearby eager control: **103.78 s**, user 102.32 s, sys 1.19 s,
  peak RSS **398,392 KiB**.
- Nearby lazy control: **103.74 s**, user 102.94 s, sys 0.65 s,
  peak RSS **398,580 KiB**.

There is no observed total build slowdown in this adjacent pair. Eager's
97.95→103.78 s variation demonstrates why the initial pair alone cannot
isolate a regression. Preparation is 67.559 s eager versus 65.385 s lazy,
while other phases vary in the opposite direction. Do not extrapolate this
one pair into a universal performance-neutrality claim. The repository is
back on the lazy implementation; no baseline switch or control option was
added to production code.

The image grows **408 bytes**, reflecting additional compiler source/bytecode.
The savings target transient compilation allocation, not a smaller runtime
argument representation or a substantial persistent snapshot reduction.

Full ECMA now completes with **1090 pass / 239 fail (20 timeouts included) /
four existing skips / zero unrun**, **497.46 s / 381,476 KiB**. Every one of
the 1333 per-file statuses matches the preceding accepted checkpoint. Matrix
column `lazy_arguments_2026_12_04` preserves the result. Node overlap is
unchanged: 1056 common / 162 Node-only / 34 guest-only.

The preceding full run was 518.74 s: this complete observation is about 4.1%
faster. Dictionary partitions 7/8 pass in 8385.417 / 9077.491 ms versus
9118.118 / 9812.516 ms. FunctionObjects/15.3.1.1-3.js passes in 8920.836 ms
versus 9911.885 ms. These unpaired observations improve watchdog margin;
they are not represented as a controlled universal interpreter speedup.

Full Test262 passes **3292/3292**, zero failures, timeouts or unrun, exit
zero: **312.91 s / 303,360 KiB**. Harness elapsed 312259.473 ms, summed test
time 292266.776 ms. The preceding checkpoint was 359.77 s: this full-run
observation is about 13.0% faster. No test policy or harness changed; this is
not a controlled universal speedup claim.

Full stock Mandreel passes: score **339** (previously 311), **122.43 s /
575,092 KiB**. All fourteen non-RegExp stock benchmark groups now complete;
RegExp quick correctness also passes (the full RegExp score remains parked).
Application, cscript and clean mishmashvm bootstrap acceptance are complete
below. The parked intermittent Windows Penguin issue remains unresolved;
successful bounded acceptance does not claim to explain that older failure.

### Octane performance investigation

These are complete stock scores, not instrumented profiling scores. The
preceding recorded checkpoint is provided for context, not as a controlled
pair. Higher is better.

| Group | Previous checkpoint | Lazy metadata |
| --- | ---: | ---: |
| Richards | 96.3 | 98.8 |
| DeltaBlue | 103 | 101 |
| Crypto | 181 | 179 |
| RayTrace | 250 | 237 |
| EarleyBoyer | 457 | 434 |
| Splay | 744 | 616 |
| NavierStokes | 267 | 240 |
| PdfJS | 964 | 885 |
| Mandreel | 311 | 339 |
| Gameboy | 888 | 827 |
| CodeLoad | 109 | 101 |
| Box2D | 423 | 404 |
| zlib | 540 | 551 |
| Typescript | 1292 | 1451 |

Do not discard the lower scores: fresh retained-baseline controls initially
also scored higher (Splay 742, NavierStokes 269, PdfJS 970). A subsequent
serial, alternating-order comparison found:

- Round 2, candidate then baseline: NavierStokes **265 / 265**;
  Splay **669 / 769**.
- Round 3, baseline then candidate: NavierStokes **268 / 268**;
  Splay **769 / 769**.

The Splay deficit is therefore not consistently reproduced, and the clean
adjacent NavierStokes comparisons show parity. This is not a claim that all
performance variation has been explained. An interrupted round 1 is not a
complete comparison and is excluded. Receipts preserve every observation.

Read-only diagnostics establish that old/new interpreter machine code is
byte-identical (820779 bytes). All 37 actual compiled NavierStokes bodies
also have identical instruction-word digests and register counts. Live heap
sampling observed no collections during either NavierStokes run; large array
cell alignment was the same. Consequently no speculative padding, dispatch
change or benchmark-specific workaround was applied. Diagnostic runs perturb
timing and are not substituted for stock scores. The existing inspection
tools now optionally expose actual compiled-code digests, sampled frame and
register-bank addresses, and vector cell addresses through named accessors.

### Bounded application and structural checks

Both launcher paths pass all eleven applications (22 checks): demos 1--8,
net.js, node_web.js and node_hello.js. The HTTP checks include binary content,
HEAD, directory indexes, redirects, missing files and unsupported methods.
Demo8 exercises garage and free-drive autopilot transitions. This is bounded
functional acceptance, not a long-run frame-rate benchmark.

Both paths also pass all seven integration gates (14 checks): structural GC,
raw FFI file access, self-hosted frontend, net.js compilation, native dependency
compilation, demo8 runner I/O and multiplexed contexts. The snapshot-side GC
check completes 30 audits over 164190 edges, 254 property-index audits and
57 binding-index audits with 86 embedding collections and an 8 MiB heap cap.
All executable checks run after the driver's input snapshot is deleted;
the executable's original packaging snapshot path remains absent as well.
Receipts: `artifacts/lazy-arguments-app-check/` and
`artifacts/lazy-arguments-program-check/`.

### Fresh Microsoft cscript acceptance

Microsoft WSH 5.7 builds the snapshot from source in **572.281 s**, versus
the preceding 586.442 s observation. Actual cscript-process VmHWM is
**1194900 KiB**, versus 1193780 KiB previously; this is essentially unchanged
memory usage, not a claimed RSS reduction. Across 570 samples both VmSwap and
mapped Swap remain zero. Minimum host-available memory is **707352 KiB**;
the 192 MiB safety reserve is never breached. No other heavy job runs beside it.

The fresh cscript snapshot compares byte-for-byte equal to the Node, js_min
and genuine self-hosted builds: **8234672 bytes**, SHA-256
`102ce4b90fa7738a5c5ea9050c0bfe88ed1e92456323593fa924740e402d3d13`.
Each host separately packages its own snapshot; cscript and Node Win32
executables also compare byte-for-byte equal, SHA-256
`8818c4ada56eee5c415743135d2689a43c2a60e26cfccca85a218de3801cce9c`.
Cscript packaging takes **46.516 s**, actual process VmHWM **59044 KiB**,
with zero swap. Receipts: `artifacts/lazy-arguments-cscript-{build,package}.*`.

### Clean mishmashvm bootstrap acceptance

The unmodified Linux `bootstrap.sh` completes in **253.077 s**, peak RSS
**358940 KiB**, using the default 512 MiB heap maximum. Previous observation:
248.901 s / 359012 KiB. All eight generated ordinary/`.new` object files
match the established reference SHA-256 manifest; all four in-tree comparisons
report OK. Only those generated outputs were moved aside before building,
with recoverable backups retained in the receipt directory. No compiler input,
application source or supplied DLL was changed. Receipt:
`artifacts/lazy-arguments-mishmash-linux/`.

The fresh cscript-produced Win32 executable runs the unmodified
`bootstrap.bat` in **259.126 s**, versus the preceding 262.876 s observation.
Again all eight ordinary/`.new` objects match the established manifest.
The original Windows js.exe is restored and independently hash-checked after
both bootstrap and SDL acceptance. Input snapshots are moved away from their
packaging paths before executing either platform's application checks.
Receipt: `artifacts/lazy-arguments-mishmash-windows/`.

Bounded Windows SDL tests 2 and 16 both pass, including `i`, normal close and
exit zero (24.351 / 34.539 s). This is one routine acceptance cycle, not a
renewed investigation or explanation of the explicitly parked intermittent
Penguin failure. Receipt: `artifacts/lazy-arguments-mishmash-windows-sdl/`.

Linux test 0 completes with the expected native C/FFI markers (`f1(): 0`,
`Hello world 100`, `second`, `main`). Linux test 16 accepts right/up, undo,
reset and `i`; subsequent FPS output is 37 and 36, followed by normal
WM_DELETE_WINDOW close and exit zero. These are short functional observations,
not a seven-minute endurance run or a controlled application performance claim.
Receipts: `artifacts/lazy-arguments-mishmash-linux-test{0,16}*.log`.

### Acceptance conclusion

No previously passing ECMA/Test262 outcome was lost; all fourteen selected
stock Octane groups complete and the parked full-RegExp score is not claimed.
The complete language suites were each run once for this candidate, not
repeated wholesale during diagnostic work. Additional runs were confined to
the specific performance controls described above, bounded integrations and
cross-host builds. Compiler metadata changes preserve runtime representation
and native contract 153; no demo, external corpus, mishmashvm source or C
implementation changed. The benefit is avoiding empty transient metadata
graphs, not a demonstrated large overall CPU or memory reduction. Earlier
low Octane measurements remain visible and should inform future performance
tracking rather than being erased by the later matching pairs.

The reusable standalone-suite supervisor also had an obsolete exact
12-program core completion string. Its check now uses the suite-owned
completion prefix and still requires a successful process exit; the core
suite itself owns and verifies its current 15 programs/324 assertions.
No individual test or corpus harness assertion was weakened or removed.

The full ECMA run was restarted early to move the executable's original
snapshot path out of the way before launch. Its initial partial receipt is
retained as `lazy-arguments-ecma-setup-aborted.*`, excluded as a completed run.

Receipts remain ignored under `artifacts/lazy-arguments-*`. No generated
snapshot, executable, raw log or external test source is checked in.
