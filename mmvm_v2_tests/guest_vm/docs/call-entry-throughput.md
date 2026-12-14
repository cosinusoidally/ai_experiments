# Call-entry throughput, 13--14 December 2026

Status: final reduced implementation passes acceptance, native contract 166;
standalone file format remains 2. The investigation below deliberately
retains rejected candidates and intermediate pending-gate notes. The final
sections supersede those notes, not their measurements. No interpreter
parameter-copy rewrite or new ABI was accepted.

## Scope

Step 1 targets the ordinary interpreter call/frame-entry cost exposed by the
dictionary-redefinition ECMA partitions. Keep the ten-second watchdog, default
heap maximum, corpus, demos and harness semantics unchanged. Date and Unicode
remain deferred. Use general call machinery, not application recognition.

## Evidence and design

A six-second native-PC sample of partition 1, after two seconds of warmup,
collected 531 samples. Interpreter dispatch accounted for 33.1%, frame entry
10.0%, bytecode-call preparation 7.3%, hinted own-property lookup 6.6%, flat
string concatenation 4.5%, HasProperty 3.8% and bytecode return 3.2%. These are
exclusive PC samples, not an inclusive guest stack profile. A call-only
improvement cannot eliminate the other costs.

Ordinary CALL/RETURN already switch frames inside native dispatch. There is
no per-call host transition to remove. The first, rejected variant:

- Resolves the parameter destination address domain once per entry: either
  the frame's register bank plus its binding map, or environment cells.
- Separates supplied and missing formals, decoding the ordinary register
  source protocol once before its transfer loop. Parameter slots remain
  canonical binding IDs; arbitrary nonidentity maps remain supported.
- Keeps ARRAY/apply sources on their existing accessor, preserving holes and
  mapped arguments. Missing duplicate formals still overwrite earlier actuals
  with undefined. Original-argument retention, receiver boxing, construction,
  frame ownership and publish-last rules are unchanged.

There is no new heap record, persistent per-call cache, platform dependency,
host language fallback, bytecode format or hand-written assembly. The native
implementation contract advances from 165 to 166; the standalone format and
record layouts remain unchanged.

## Native call instruction selection

The x86 backend previously evaluated every argument into EAX, then pushed
EAX, including literals and allocated machine registers. The reduced candidate
selects PUSH immediate and PUSH register for these operands. Stack homes and
computed expressions retain the ordinary
emitter. Calls in operands still select the original ordered evaluation and
stack-store route: cdecl slot order does not authorize reversing JS side
effects. The -O0 route retains its existing instruction selection.

Named assembler operations track temporary argument words separately from
callee-save PUSHes. The assembler and backend share the named frame-argument
base displacement as a scalar constant, without a per-operand helper call.
Existing debugger decoding covers these instructions.
There are no raw byte sequences at interpreter or backend call sites.

The combined candidate also selected PUSH memory and rewrote parameter entry.
Its native kernel dropped from 835765 to 814388 bytes (21377 bytes, 2.56%).
That is a code-size result, not proof of a CPU speedup. A later adjacent
dictionary diagnostic measures 11432.771 ms versus control 11548.043 ms;
the slower absolute control than earlier runs demonstrates why comparing
nonadjacent observations would be misleading. All execute 175704884 test
instructions.

## Rejected experiments and initial measurements

Uncapped, uninstrumented inner-test diagnostics of partition 1 execute the
same 175704884 instructions. They are not watchdog acceptance results.

- Retained baseline: 10765.861 ms; adjacent control 10728.841 ms.
- Moving parameter transfer into a separate native helper: 10824.389 ms;
  rejected because the extra call boundary offsets the saved work.
- Keeping normalized transfer in frame entry: 10624.429 ms. Roughly 1%
  better in these observations, not a substantial or statistical speedup claim.
- An identity-binding-map cache flag: 10638.466 ms; rejected. It adds
  invalidation/state complexity without measurable benefit over the simpler
  entry. No such flag remains in the candidate.
- Splitting template initialization and mutable argument-list validation into
  cold helpers: 10868.300 ms; also rejected. Smaller inline front doors did
  not improve the measured test. The original preparation/validation remains.

The normalized-transfer-only selection passes dictionary partitions 6–8;
1–5 still time out. Partition 6 takes 9876.638 ms, close enough to the limit
that a fresh full-suite result is required before claiming a gained pass.

That first full run did **not** confirm the extra pass. It reports 1101 pass /
228 fail (20 timeouts included), four skips and zero unrun, 501.67 s / 250068
KiB. Exact comparison changes only `ecma/FunctionObjects/15.3.1.1-3.js` from
PASS to a ten-second timeout; dictionary partitions 1–6 still time out.
This is an unaccepted candidate result, not a replacement baseline.

Adjacent isolated controls for that Function/eval test pass: retained image
9104.400 ms, normalized-transfer candidate 8962.730 ms. With all 67 shared
suite harnesses preloaded, the existing diagnostic worker (20-second watchdog)
completes in 9270.997/8857.367 ms respectively, both 253218 test instructions.
These diagnostics do not erase the full-run failure. Final instruction-
selection candidate acceptance still requires a fresh full corpus result.

## Validation

Heavy jobs run serially. Compare complete ECMA filename outcomes against the
accepted 1102-pass/227-fail/four-skip baseline, not just totals. Run imported
Test262, existing core/native integration, bounded structural GC, application
and program gates, full Octane, and source-build identity/performance before
final acceptance. Historical Windows/cscript/mishmashvm receipts are not fresh
validation of this candidate. Results will be appended as gates complete.

### Initial final-image source-build checks

Node, js_min and genuine self-hosted source builds produce byte-identical
snapshots, SHA-256
`b98fb49749f88a55340411dbc549c57fda4b02f74b6faa78960f9f307e84a551`.
Node: 7.23 s / 321000 KiB. Self-host: 92.89 s / 255968 KiB. js_min:
110.25 s / 300420 KiB. These exceed the preceding historical wall times;
an adjacent retained-image control rebuilding the same current sources is
needed before attributing the difference to call implementation versus host
variation. Self-host peak also exceeds the preceding historical 239560 KiB;
do not claim a memory improvement from smaller code alone.

The completed instruction-selection image passes imported Test262:
3292 executed / 3292 pass / zero fail, timeout or unrun; 368.09 s / 214368 KiB.
Both Node and js_min core hosts pass 15 guest programs / 324 assertions,
including actual i386 native integration in both operand modes. Existing
hello, net/node_web CLI, demo CLI and multiplexing checks pass. Bounded GC
stress passes all 24 rounds with 69 native-counter collections. These gates
completed before the next machine restart; no processes remained to resume.
The full instruction-selection ECMA run after restart reports **1101 pass /
228 fail (20 timeouts included), four skips, zero unrun**, 513.23 s / 250044
KiB. It has
exactly the same filename outcomes as the parameter-transfer-only run: the
sole loss against the accepted matrix is the Function/eval test above. No
new pass is claimed. A fresh complete retained-image control and adjacent
source-build controls investigated that acceptance blocker.

### Combined candidate rejected, after restart

The fresh complete retained image reproduces the accepted **1102 pass / 227
fail (19 timeouts included), four skips, zero unrun**, 506.84 s / 250068 KiB.
All 1333 filenames match the accepted matrix. Function/eval passes at 9671.500
ms. The candidate's sole loss is therefore still a blocker, not an accepted
baseline change or a corpus skip.

Adjacent genuine builds of the same current sources take 88.58 s / 256964
KiB on the old image and 88.72 s / 256956 KiB on the combined candidate.
Both reproduce the Node snapshot byte for byte. There is no meaningful build
speed or RSS win. Historical-to-current RSS differences must not be presented
as an old/new runtime difference: the adjacent controls have equal peaks.

Remove the parameter rewrite, its private helper, PUSH memory, the extra
memory-encoding dispatch helper and per-operand frame-displacement function.
The interpreter source is back to the accepted algorithm. Retain only simple
immediate/register instruction selection, with shared scalar ABI displacement.
This reduced candidate requires its own gates; the combined candidate's
completed checks are explicitly not final acceptance of the reduced patch.
No final acceptance or fresh Windows result yet.

### Reduced candidate with function-entry alignment

Simple register/immediate selection without alignment still times out on the
focused Function/eval test; an adjacent old-image control passes in 9834.569 ms.
This result rejects treating fewer instructions as an automatic speedup.

The next candidate aligns optimized native function entries to 16 bytes,
using original-i386 NOP padding before the function label. Calls skip that
padding; -O0 retains its old layout. Code bases are already 16-byte aligned
in mmap installations and snapshots. This is a uniform layout policy, not a
benchmark-specific function preference. It tests code-layout sensitivity;
the preceding evidence does not establish alignment as the diagnosed cause.

Focused Function/eval passes in 9696.225 ms; Node core passes 15 programs /
324 assertions. Node source build takes 6.25 s / 315960 KiB. Kernel code is
824984 bytes versus 835765 in the accepted image (10781 fewer, 1.29%); total
snapshot size is 8301312 bytes versus 8301576 (264 fewer). Source/build data
and padding absorb most of the machine-code saving in total file size.
Snapshot SHA-256:
`b8da7c845f2131515a612d3ba8c020db1bda245860eae1c12a44997af5831dfb`.

Full ECMA now passes the filename-comparison gate: **1102 pass / 227 fail
(19 timeouts included), four configured skips, zero unrun**. All 1333 filename
statuses match `function_arguments162_2026_12_11` exactly. No gained or lost
pass. Function/eval passes in 9832.241 ms. Whole run: 502.69 s / 250056 KiB,
versus the adjacent control's 506.84 s / 250068 KiB. This roughly 0.8%
difference is small, not a significant throughput improvement or proof of
alignment as the cause of the earlier failure. Node parity remains 1068
common / 150 Node-only / 34 guest-only passes.

Further completed gates for this reduced candidate:

- Imported Test262: **3292/3292**, zero failures/timeouts/unrun; 351.55 s /
  230628 KiB. Fresh retained-image control: **3292/3292**, 354.81 s / 230724
  KiB. Thus the historical-to-current 16 MiB RSS increase also occurs with
  the unchanged old image; it is not a measured old/new runtime regression.
- Actual js_min core: 15 programs / 324 assertions, native i386 in both
  operand modes, CLI/eval, net/node_web/demo CLI and multiplexing checks pass.
  Node core had already passed the same program/assertion suite.
- Bounded GC: 24 rounds / 69 native-counter collections pass corruption
  checks; no demo is substituted for this stress workload.
- Node, js_min, genuine self-build and retained-image rebuilding current
  sources produce identical snapshots, all SHA-256 b8da7c845f2131515a612d3ba8c020db1bda245860eae1c12a44997af5831dfb.
  Node: 6.25 s / 315960 KiB. js_min: 105.89 s / 300740 KiB.
  Adjacent old/new self-builds: 87.76/89.30 s and 257024/257044 KiB.
  The roughly 1.8% slower new observation is not described as a build gain;
  peaks are equal. A substantive build-speed improvement is not established.
- All 22 application and 14 program outcomes pass through the existing
  snapshot loader and freestanding executable. Actual packaging input
  `call-aligned.snap` is absent; each matrix also deletes its supplied
  snapshot input before executable phases. Demos 1--8, HTTP text/binary/index
  checks and context examples are covered by the existing bounded drivers.
- Existing Node debug-artifact build/packaging checks pass all ten checks:
  optimized/-O0, debug/nondebug machine payload identity, deterministic
  renamed outputs, mismatched-sidecar rejection and input-free execution.
  No fresh all-host debug build, Windows/cscript or mishmashvm claim.

## Full stock Octane and repeat controls, 14 December 2026

The reduced candidate completes **15/15 full-stock groups**, with all process
exits and benchmark results successful. Fresh processes run serially, with
the actual packaging input absent. No workload, timeout, heap maximum or
benchmark source changes. Initial sweep results follow; scores are higher-is-
better, time is whole-process wall seconds, and RSS is KiB from `time -v`.
The old control is the retained contract-165 executable, not a rebuild with
the candidate's compiler. Its RegExp score below is historical, explicitly
not a fresh control; all other control groups were rerun in this session.

| Group | Old score | Candidate score | Candidate seconds | Candidate RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 75.5 | 91.9 | 3.38 | 23680 |
| DeltaBlue | 77.6 | 95.5 | 4.51 | 59008 |
| Crypto | 170 | 173 | 26.70 | 38144 |
| RayTrace | 218 | 222 | 12.43 | 58880 |
| EarleyBoyer | 427 | 431 | 28.85 | 58880 |
| RegExp | 3.37 (historical) | 3.14 | 524.63 | 59136 |
| Splay | 582 | 596 | 4.46 | 382976 |
| NavierStokes | 236 | 239 | 11.51 | 27520 |
| PdfJS | 975 | 979 | 19.68 | 103276 |
| Mandreel | 321 | 320 | 127.67 | 509652 |
| Gameboy | 856 | 812 | 16.99 | 75520 |
| CodeLoad | 97.7 | 91.5 | 32.43 | 59008 |
| Box2D | 419 | 345 | 16.53 | 58880 |
| zlib | 574 | 513 | 298.33 | 60288 |
| Typescript | 1447 | 1270 | 111.72 | 292560 |

These numbers do not establish universal performance parity. Repeats test the
apparent losses rather than removing inconvenient initial results. Adjacent
old/new Splay pairs score 715/706 and 735/742; Box2D scores 427/421. Candidate
zlib repeats at 577 (old 574), so its initial 513 is not reproduced. Candidate
Gameboy/CodeLoad/Typescript repeats score 768/86.1/1273. Subsequent adjacent
old/new Gameboy scores are **824/872**, CodeLoad **91.9/90.6**. Typescript
old/new scores are **1242/1179**, then a reverse-order pair gives new/old
**1308/1294**. Thus its observed pairwise difference ranges from roughly
-5.1% to +1.1%; a consistent double-digit loss is not reproduced, nor is a
speedup established. Pair RSS is essentially equal (308816/308944 KiB in
the first Typescript pair). Preserve these less favorable measurements;
do not describe this as a universal throughput improvement. Raw receipts:
`artifacts/call-octane-*`, `call-control-octane-*`, `call-repeat-*` and
`call-pair-*`, `call-final-pair-*` and `call-reverse-pair-*`.
Correctness gates pass; the later sections complete cross-platform acceptance.

## Fresh Microsoft cscript source build and packaging

Microsoft Windows Script Host 5.7 with the supplied native Microsoft JScript
engine passes the existing binary/UTF-8 adapter checks. Its fresh source
snapshot compares byte for byte with the independently rebuilt Node image,
and with js_min and genuine Linux self-build images above. This is a source
build, not loading or copying a seed snapshot.

- Source build: **629.310 seconds**, actual cscript process high-water
  **1090168 KiB**, maximum private resident **1078368 KiB**. All 628 samples
  have zero process and mapped swap; no memory-guard failure. Minimum host
  available memory is **763984 KiB**.
- Independent Win32 packaging: **48.167 seconds / 58580 KiB** actual process
  high-water, zero process/mapped swap, no guard failure.
- Node/cscript PE files compare byte for byte, SHA-256
  `869d4bd0d82e3d508fa5243d43bcbe8ee44c96b42280bf2cf05a8563aef7f7a6`.
  The cscript-produced executable prints `Hello, world!` under Wine.
- The host did swap other pages: `/proc/vmstat` changes from 0/2119 to
  8/22093 pages in/out across build and packaging. Thus zero cscript swap
  must **not** be described as zero machine-wide swapping. The measured
  resident peak does not hide swapped-out cscript memory.

Receipts: `artifacts/call-cscript-{build,package}.{log,result.json,memory.jsonl}`,
the before/after vmstat files and adapter logs. The preceding accepted
cscript measurement was 590.689 seconds / 1088096 KiB: the new observation
is about 6.5% slower and 2072 KiB higher, not a WSH performance improvement.

## Clean Linux mishmashvm bootstrap

The unmodified full `bootstrap.sh` runs twice, serially in the original
checkout: genuine supplied SpiderMonkey reference **16.546 seconds**, then
the candidate standalone guest **255.380 seconds / 229820 KiB**. Default
heap maximum; only the eight generated outputs are moved recoverably first.
All four in-tree `OK` messages appear. All eight generated outputs (four
objects and their `.new` counterparts) match the established golden SHA-256
hashes and compare byte for byte between fresh reference and guest runs.
The external worktree remains clean. Receipts:
`artifacts/call-mish-linux-{reference,guest}/`.

## Clean Windows bootstrap and bounded SDL input

The supplied genuine Windows SpiderMonkey reference completes `bootstrap.bat`
in **23.673 seconds**. Its js.exe SHA-256 is
`e0ea478780584e2ef1c862af07a21a845dd8ff6d10faef699afa80e324c415c5`.
The independently cscript-built guest completes the same clean bootstrap in
**251.837 seconds** (memory-supervisor wall **251.936 seconds**). Actual
guest process high-water and aggregate selected peak are **234912 KiB**,
with 15 sequential selected processes, zero process/mapped swap, no guard
failure and minimum host available memory **1629396 KiB**.

All four internal `OK` messages appear. All eight outputs match the goldens
and compare byte for byte across **all four fresh bootstraps**: Linux/Windows,
genuine SpiderMonkey/guest. No application edits, alternate workspace or
larger heap maximum. Receipts: `artifacts/call-mish-win-{reference,guest}/`
and `artifacts/call-mish-win-memory.*`.

- Linux test(0) exits normally and prints `Hello world 100`.
- Linux test(16) creates the expected Penguin SDL scene. The window is
  identified using its actual process PID before injecting right/up/z/r/i
  through the existing X11 driver. Corresponding keydown/up messages and
  subsequent 36--37 FPS output appear; normal WM_DELETE_WINDOW closes with
  exit zero. The bounded run is about 45 seconds, not a multi-minute soak.
  Receipt prefix: `artifacts/call-mish-linux-test16`.
- Windows tests(2)/(16) pass the existing bounded input/continued-rendering/
  normal-close supervisor in **20.817 / 32.293 seconds**, both exits zero.
  Test(16) includes right/up/z/r/i and post-input frame output.
  Receipt: `artifacts/call-mish-win-sdl/result.json`.

The substituted external Windows shell is restored byte for byte, mode and
mtime unchanged (original SHA-256
`3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c`).
That pre-existing shell is an older guest, **not** the genuine SpiderMonkey
reference. The mishmashvm worktree remains clean. The Windows executable's
actual packaging input `call-cscript.snap` is renamed away before application
checks; Linux executable matrices also remove their real packaging inputs.

## Acceptance and remaining work

The accepted change is limited to effect-free optimized native call argument
instruction selection, one shared stack-frame argument offset, and uniform
optimized function alignment. It removes 10781 kernel-code bytes (1.29%)
while preserving both argument evaluation rules and -O0. Native contract is
166; no heap-record layout, public calling convention, C, application,
benchmark, corpus or harness changes. Generated images/logs are temporary,
not checked-in build inputs.

No lost ECMA baseline passes, imported Test262 failures, Octane correctness
failures, bootstrap object differences or reproduced application regressions
were found in the completed coverage. **No new language-feature passes**:
ECMA still has 227 failures (including 19 timeouts), four configured skips
and 150 Node-passing files outstanding. The imported Test262 subset is not
a complete ES5.1 compliance claim.

This is **not a significant measured throughput improvement**. Full ECMA and
Test262 differ by less than 1% from fresh controls; self-build is 1.8% slower
in one adjacent observation with equal peak. Suspect Octane scores required
controls/repeats; Typescript's two adjacent comparisons range from roughly
-5.1% to +1.1%. Cscript time is worse than the prior historical measurement.
Do not replace that evidence with a universal performance-parity claim.
Larger call/frame/lookup costs identified at the beginning remain future
work; the rejected parameter-copy rewrite is not quietly retained.

All heavy jobs run serially. Full ECMA (~8.4 minutes), Test262 (~5.9), stock
Octane (including ~8.7-minute RegExp and ~5-minute zlib), cscript (~10.5),
four clean external bootstraps, and targeted old/new performance controls
explain the long validation window. Full corpus suites were not rerun after
documentation-only edits. No threads, parallel heavy jobs or long demo8
soaks are used. No fresh physical Windows, full Windows ECMA/Test262,
Windows self-build, all-host debug or interactive kernel-debugger validation
is claimed; those remain separately dated historical coverage.
