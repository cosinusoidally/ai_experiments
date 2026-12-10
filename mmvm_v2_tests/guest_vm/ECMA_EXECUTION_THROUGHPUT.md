# ECMA execution throughput

## 2026-12-09: dictionary baseline and block-boundary cutover

Target: the six Node-passing dictionary-redefinition partitions still outside
the unchanged ten-second watchdog. Date, Unicode and language extensions are
not part of this batch. External tests and demos remain unchanged. Heavy
processes run serially; no threads or native-shell rebuilds are used.

The initial artifacts directory was empty except for its placeholder. A fresh
Node source build supplied the retained baseline image and executable. The
existing i386 js_min binary executes hello with the correct LD_LIBRARY_PATH.

### Fresh measurements

- Ordinary ECMA runner, partition 1, diagnostic-only 30-second watchdog:
  **PASS, 13588.580 ms test elapsed**; process **32.62 s / 185380 KiB**, exit 0.
  This demonstrates completion, not a pass under the normal watchdog. Startup
  and inner-runtime construction are outside the individual test time.
- Existing counts diagnostic: **175709177 instructions, 1825 native runs,
  one semantic exit**, **9638.820 ms native** out of **18579.429 ms diagnostic
  execution**. Profiling overhead means this is not a replacement for the
  clean elapsed measurement.
- Existing libc profil sampler, five seconds after two seconds of warmup:
  **352 native samples**. Interpreter dispatch 38.9%, frame entry 8.5%, call
  preparation 6.8%, membership 5.7%, flat concatenation 4.8%, property hints
  4.8%, named get 3.7%, cached own lookup 3.4%, indexed lookup 2.8% and return
  2.6%. These are exclusive samples of the inner kernel, not percentages of
  whole-process elapsed time. The sampler terminates the process; its run is
  not a correctness completion.

The results do not support repeated unsupported-call fallback as the main
problem. Nor do they justify treating a smaller register image as sufficient:
the workload executes about 176 million instructions and spends time across
dispatch, calls and properties.

### First architectural change

Bytecode now owns basicBlockLayout, shared by register packing and the
optimizer instead of maintaining three overlapping boundary scans. Handler
landing sites and handler/scope changes split local blocks. Actual with
programs and unknown operand schemas remain outside these optional analyses.

Adjacent single-definition/single-use copy coalescing can use handler-local
blocks without propagating any type fact across an exceptional edge. Producers
and copies must remain in one block; ordinary alias/evaluation safeguards and
constant/named-binding restrictions remain. Coercing copies stay excluded in
handler functions because a thrown conversion can expose the destination's
previous value even if it is a private compiler temporary. Numeric must-analysis still
declines handlers: a boundary set is not a full exception-edge CFG.

The unchanged descriptor helper compiles to the same **903 total registers**,
including **189 handler registers**, and its handler functions acquire no new
coalescing reductions. This first cutover removes duplicated control-flow
knowledge; it does **not** establish a dictionary speedup or new ECMA passes.

### Validation

The initial boundary candidate passes Node and native js_min core, including
both kernel operand modes, with **15 guest programs / 324 assertions** on each
host. Full imported Test262 passes **3292/3292**, zero failures/timeouts/unrun,
**322.52 s / 303480 KiB**. A Node source build takes **5.41 s / 329112 KiB**;
the snapshot shrinks by **1280 bytes**, and all **820779 native code bytes**
remain identical to the retained baseline.

Subsequent proof review tightened coercing-copy eligibility as described above
and gave the shared layout an explicit hasHandlers field. The preceding full
run is retained as evidence for that earlier candidate, not relabeled as final
acceptance. Final-source validation follows below.

Ignored receipts: artifacts/ecma-before*, ecma-inner-profile.log,
ecma-inner.symbols.json and ecma-boundaries-*.

## 2026-12-10: intrinsic family dispatch and JSON allocation

The first String helper extraction failed kernel compilation: floating-point
comparisons were incorrectly given integer expressions rather than supported
binary64 operations. It now uses the existing toNativeI32F64 conversion on the
double-only path. Integer indices never need floating-point conversion.

### Broader dispatch issue

An additional five-second inner-kernel sample during large JSON parsing has
466 samples: dispatch 41.0%, intrinsicCallKernel 20.2%, indirect string access
10.3%, frame entry 5.4%, String handler 5.2% and call preparation 4.7%.
Previously String operations reached their handler after visiting unrelated
object/math cases and calling the array handler. This is general intrinsic
dispatch overhead, not missing JSON syntax or repeated host semantic fallback.

Contract **154** replaces the runtime's minimum-arity tagged vector with an
INTEGER_VECTOR of compact call-policy words. NativeIntrinsics owns the arity
and handler-family metadata. After ordinary call forwarding, validation and
arity handling, String-handler operations dispatch directly to their existing
implementation/guest continuation. Their old late classifier is deleted.
Constructors and regexp replacement keep their distinct protocols.

Character reads have a separate kernel helper rather than traversing the
large String-method dispatcher. Tagged integer indices stay integer; doubles
use truncation without modulo wrapping, with explicit NaN handling. Large and
infinite indices therefore stay out of range. Non-Latin-1 results are independent
one-unit strings with initialized padding; allocation failure returns before
publication. Existing standalone language integration covers numeric bounds,
fractional/NaN indices and non-Latin-1 results. There is no handwritten native
code or new platform service.

### JSON parser work

The shared parser now dispatches keyword recognition by the first character,
avoiding three temporary keyword slices for every number. Array construction
keeps its own append index rather than making a callback to read the length
for every element. Decimal integer tokens accumulate directly while exact in
the consecutive binary64 integer range. Larger integers, fractions and exponent
forms still convert the original complete token; a rounded accumulator is
never reused for fallback. Negative zero is preserved.

The existing 12-file/908-assertion JSON integration passes on Node and the
standalone image. This is a general grammar/allocation change, not recognition
of a particular input size or corpus filename.

The large-array diagnostic still times out at 60 seconds both before and after
the initial JSON-only change. Peak RSS falls from 387884 to 352816 KiB, but an
incomplete workload does not establish throughput improvement or a new normal-
watchdog pass. The later native-dispatch change is measured separately.

### Validation in progress

Final-source Node core passes 15 programs / 324 assertions. Native js_min core
also passes 15/324 and all existing checks, **277.03 s / 281036 KiB**, exit 0.
Standalone language
integration, including FFI, eval, typed views and runtime isolation, passes.
The first character candidate builds under Node in 6.26 s / 324008 KiB; this
is an observation, not a controlled build-speedup claim.

Focused ordinary-watchdog results: dictionary 7/8 pass in **8438.955 /
9737.692 ms**, with **98929341 / 117387644 instructions**, respectively.
Partition 1 and the huge JSON case still time out under the unchanged default
watchdog. No new ECMA passes are established. The accepted complete matrix
remains the contract-153 1090/239 result until a fresh full comparison.
GC, cross-host/self-build and whole-suite checks follow serially.

### Committed checkpoint build identity

Checkpoint f202fa4 produces bit-identical snapshots from all three build hosts:

- Node: **5.94 s / 320512 KiB** peak RSS.
- Native js_min: **98.46 s / 398896 KiB** peak RSS.
- Genuine standalone self-build: **81.88 s / 400656 KiB** peak RSS.

All three files compare byte for byte. Their SHA-256 is
795e17e11c0c7525a8c25140623e7088a20ec6555295022b78657ca6461d4f77.
These are single-run observations, not a controlled speedup comparison.
The final checkpoint's full UTC ECMA run completes in **490.85 s /
381348 KiB**, with **1090 pass / 239 fail (20 timeouts) / four configured
skips / zero unrun**. Comparing every filename against the accepted
handler_packing_blocking_2026_12_04 matrix column finds **zero status changes**.
That existing column therefore also describes this checkpoint, without adding
another identical 1333-row column. Dictionary partitions 7/8 take **8055.160 /
9643.671 ms**; 1–6 still time out. Compared with the previous recorded
506.55-second run, this is a modest single-run difference, not an established
large throughput gain. Peak RSS is higher than that particular 341412-KiB run
but matches the other recent 381-MiB baseline observations; no memory reduction
is claimed.

Full final-source Test262 passes **3292/3292**, zero failures/timeouts/unrun,
exit zero, **395.26 s / 303184 KiB**. Harness time is 394649.726 ms and summed
test time 369269.744 ms. The four heavy lexical cases take 69.4–78.2 seconds;
the earlier boundary candidate took 58.9–63.3 seconds. This apparent slowdown
requires a retained-image control under current conditions; it is not accepted
as an unavoidable cost of the cleanup. An adjacent comparison of
S7.8.5_A1.1_T2 gives retained baseline **66214.689 ms** versus checkpoint
**64848.524 ms**, both passing (process 81.67/80.52 s, peak RSS
179460/179576 KiB). It does not reproduce the whole-run slowdown. Neither a
universal speedup nor an isolated regression is inferred from these samples.

Bounded structural GC passes **30 audits / 164187 edges**, including 254
property-index and 57 binding-index audits, 86 embedding collections, and an
8-MiB guest-heap cap. Process **39.17 s / 177280 KiB**, exit zero. Maximum
observed guest bump is 524008 bytes.

The existing bounded application matrix passes **22/22 outcomes**: Demo1–8,
net.js, node_web.js and node_hello.js through both the snapshot loader and the
freestanding executable. Demo8 exercises garage and free-drive autopilot;
servers check text/binary GET, HEAD, index/listing, redirects and errors as
applicable. The separate integration-program matrix passes **14/14 outcomes**
(seven programs through both launchers): structural GC, raw FFI, self-hosted
frontend, net.js compilation, native dependency graph, Demo8 I/O and context
multiplexing. Each matrix deletes its disposable packaging snapshot before
the executable phase and verifies unchanged executable bytes. These are
bounded acceptance runs, not long stability soaks or visual/performance proofs.
Receipts are artifacts/ecma154-{programs,apps}/results.json and per-job logs.
Full-stock Octane validation passes all fifteen groups, serially in fresh
processes, as recorded below.

### Full-stock Octane checkpoint measurements

One fresh executable process per group, unchanged stock iterations/warmup and
default heap, diagnostics enabled. No quick runs or rewritten inputs. Previous
scores are the 2026-12-04 handler-packing report, not an adjacent control.
Each completed row has exit zero and its ordinary benchmark correctness
checks. **All 15/15 groups pass**, including Mandreel and full RegExp.

| Group | Previous score | Checkpoint score | Seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 87.4 | 97.5 | 3.43 | 24064 |
| DeltaBlue | 86.1 | 100 | 3.49 | 55040 |
| Crypto | 157 | 176 | 25.87 | 42496 |
| RayTrace | 215 | 241 | 11.52 | 58880 |
| EarleyBoyer | 408 | 437 | 28.64 | 58880 |
| Splay | 608 | 644 | 4.26 | 382976 |
| NavierStokes | 246 | 245 | 11.12 | 28032 |
| PdfJS | 862 | 1079 | 18.95 | 180868 |
| Mandreel | 304 | 303 | 132.76 | 574896 |
| Gameboy | 785 | 785 | 17.57 | 83712 |
| CodeLoad | 91.2 | 96.5 | 30.65 | 83712 |
| Box2D | 370 | 363 | 16.05 | 58880 |
| zlib | 511 | 515 | 297.16 | 65408 |
| Typescript | 1259 | 1360 | 105.12 | 382984 |
| RegExp | 2.75 | 3.08 | 533.21 | 58880 |

PdfJS peak RSS rises from the previous 125272 KiB observation to 180868 KiB;
the control and subsequent fix are described below. Small score decreases are kept, not
rounded away or hidden by faster groups. No aggregate cross-process score is
invented. Receipts: artifacts/ecma154-stock-GROUP.log.

### Fix-forward: compiler analysis storage

Adjacent stock PdfJS controls confirm the memory regression: baseline
**124968 KiB / score 887**, checkpoint **180724 KiB / score 1009**. It also
reproduces at fixed quick-work settings: baseline **125120 KiB / 16.87 s**,
checkpoint **180772 KiB / 16.82 s**. Quick runs are used only to compare the
same work, not substituted for the stock results above. Retained boundary-only
and JSON-only images already reproduce it, excluding the later String
dispatch change as its origin.

Heap sampling shows compilation/analysis churn and retained free arena pages,
not an increasing live application graph. In one perturbed checkpoint sample,
occupied records total 26747416 bytes against 124833216 free bytes. Baseline
ends around 26–34 MiB occupied with a smaller touched arena. The optional
protected-function copy analysis had introduced significant temporary metadata
for programs such as PdfJS (120193 registers in ten protected functions).

The fix retains shared block analysis and handler-local optimization:

- Occurrence counts, definition counts, constant-register membership and PC
  relocation use the existing PagedTable integer storage. These are integer
  indices, not object property names or arbitrary boxed values. Pages grow
  geometrically and bound individual allocations; the ES3 fallback remains.
- WordBuffer.appendKnownRange copies unchanged bytecode spans without an
  ordinary temporary array per instruction. Packed inputs retain the native
  typed-array bulk-copy path; ordinary inputs copy directly.
- The read-only profiler now discovers heaps inside merged VMAs rather than
  silently producing zero samples. It verifies both immutable record headers,
  uses bounded reads over possible heap bases (16 MiB discovery cap), and
  reports unavailable mappings explicitly. It never scans the full reserved
  heap, changes GC or advises/unmaps pages.

The fixed candidate passes Node core **15 programs / 324 assertions** plus
existing integration checks. Node source build: **5.35 s / 320592 KiB**.
Fixed-work PdfJS passes in **15.26 s / 125068 KiB**, restoring baseline RSS
while keeping the architectural cutover. This is a focused working point,
not final whole-suite acceptance. All preceding full-suite/stock results are
for f202fa4, not relabeled as results for this newer fix. Final validation
follows serially. Receipts: artifacts/ecma-packed-analysis-* and the retained
PdfJS control/profile logs.

Post-fix full UTC ECMA: **1089 pass / 240 fail (21 timeouts) / four skips /
zero unrun**, **524.46 s / 335400 KiB**. The sole difference from the accepted
matrix is dictionary partition 8 hitting the ten-second watchdog. Keep this
raw run unaccepted, not relabeled as 1090 passes. An adjacent retained
f202fa4 control also times out (10030.123 ms), while the fixed candidate then
passes the same ordinary-watchdog test in **9830.711 ms**. This does not
isolate a new code slowdown, but demonstrates the inadequate performance
margin. No additional ECMA passes or robust margin claim is made. Full
Test262 now passes **3292/3292**, zero failures/timeouts/unrun, exit zero,
**355.57 s / 303352 KiB** (harness 354997.379 ms, tests 334875.031 ms).
The following receipts complete native-core/build validation; remaining
application/GC/Octane gates are tracked separately below.

Post-fix native js_min core also passes **15 programs / 324 assertions** and
all existing checks, **291.16 s / 292180 KiB**, exit zero (preceding single
observation 277.03 s / 281036 KiB). Final-source build receipts:

- Node: **5.35 s / 320592 KiB**.
- Native js_min: **108.48 s / 286728 KiB** (preceding 98.46 s / 398896 KiB).
- Genuine standalone self-build: **87.04 s / 275064 KiB** (preceding
  81.88 s / 400656 KiB).
- Adjacent retained f202fa4 executable building the same current sources:
  **91.18 s / 274816 KiB**. Its output is also byte-identical. This controlled
  runtime comparison does not show a self-hosted build slowdown; it does not
  establish a paired js_min timing result. Retain the higher observed js_min
  elapsed time rather than claiming no possible CPU tradeoff.

All four snapshots compare byte for byte, SHA-256
1c167333f0eea6085840ae83113ed1fc10c137d2388b4077074781d1829d2831.
The complete **820597-byte native code region is identical** to f202fa4;
this follow-up changes compiler scratch representation, not the native kernel.
Post-fix applications pass **22/22 outcomes** through snapshot loader and
source-snapshot-absent executable, including Demo8 garage/autodrive and all
three HTTP servers. This is bounded acceptance, not a long soak. GC and
Octane correctness gates continue serially.

### Final follow-up receipts and remaining work

- Structural GC: **30 audits / 164187 edges**, 254 property-index and 57
  binding-index audits, 86 embedding collections, maximum guest bump 524008
  bytes against the 8-MiB cap. **42.63 s / 177408 KiB**, exit zero.
- All **15/15 Octane groups pass post-fix quick correctness**, individually
  in fresh serial processes. Mandreel uses **575028 KiB**, essentially the
  previous observed peak. No quick score is reported. The earlier complete
  stock table above remains specifically the f202fa4 run.
- A post-fix **stock PdfJS** confirmation passes with **score 998**,
  mean **1014245.166015625 us**, **20.19 s / 123772 KiB**, exit zero.
  Adjacent retained baseline was score 887 / 124968 KiB; the intermediate
  regressed candidate was score 1009 / 180724 KiB. Thus the compiler-storage
  fix restores stock as well as fixed-work memory without losing the runtime
  improvement observed in these samples. Do not extrapolate one benchmark
  into a universal speedup.

All generated images, benchmark logs and profiling samples remain ignored in
artifacts/. No demo/external corpus/C source changes, threads, downloads or
native-shell rebuilds were used. The initial Linux working point did not repeat
Windows/cscript/mishmashvm checks. The subsequently requested fresh validation
is now complete in [FULL_VALIDATION_2026-12-10.md](../FULL_VALIDATION_2026-12-10.md):
all fifteen full-stock Octane groups pass on the fixed image, cscript snapshot
and PE identity pass, and clean Linux/Win32 mishmashvm bootstraps match all
eight reference objects. Original Windows shell restoration is hash-verified.
Older Wine Test262/ECMA/SDL receipts remain older, not newly rerun results.

**The ECMA throughput objective is not complete.** No new passes are claimed;
the accepted full matrix is still 1090/239, and the latest full candidate is
1089/240 with the single marginal watchdog case and controls recorded above.
Further work must improve general interpreter call/property/dispatch cost,
not increase the watchdog, hide failed runs or add corpus-specific behavior.
Compiler metadata compaction fixes a real memory regression and compilation
churn, but cannot by itself remove the roughly 176-million-instruction cost
of the first dictionary partition. No tests remain running for this checkpoint.
