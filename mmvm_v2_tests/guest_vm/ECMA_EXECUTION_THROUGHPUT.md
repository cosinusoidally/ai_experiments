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
