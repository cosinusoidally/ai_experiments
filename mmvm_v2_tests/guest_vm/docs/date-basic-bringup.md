# Basic Date bring-up, 30 December 2026

Baseline is contract 182: 81 Date-related Node-parity failures, including
portable-only setters/formatters and UTC methods with no standalone intrinsic.
The first unchanged eleven-file selection has three passes and eight failures
(`artifacts/date182-focused.log`). External tests and limits are unchanged.

The implementation reuses `date.js` calendar arithmetic as guest bytecode in
the private standard-library context. Numeric getTime/clock/construction fast
paths stay native; a small numeric setTime/TimeClip primitive updates the
existing internal Date slot. Public setters perform brand checking and ordered
argument conversion in guest frames, including conversion after NaN. ISO/UTC
formatting and generic toJSON also run as guest bytecode, not host callbacks.
Captured numeric and Date value primitives protect arithmetic/internal-slot
access from replacement of public Date/Math/Number methods. Constructor
fallbacks share the existing guest-constructor entry
protocol rather than inventing another callback path.

Contract 183 retains the existing fixed-UTC local-time policy. Real timezone/
DST discovery, permissive historical Date parsing, Unicode and unrelated
extensions are not part of this initial batch. Tests are selected from the
existing corpus; no per-feature micro-test collection is added. Focused gains,
core/GC/source-build checks and subsequent broad acceptance are recorded as
they complete, rather than inherited from the contract-182 image.

## Initial complete ECMA result

This section records the first candidate, not the final private-Date image.
The latter's first full run is **1225 pass / 104 fail (19 timeouts) / four
configured skips**, with 72 gains and one lost baseline watchdog pass.
See [contract 183 validation](full-cycle-183.md) for the current image,
filename-level comparison and outstanding acceptance checks.

The initial complete-ECMA candidate snapshot is **8,548,568 bytes**, SHA-256
`f99c9ea0b5df7d61aabeb48ff24864de6a1c8d44993113e3d8b21c09ace53be5`.
It adds 84,912 bytes (about 83 KiB) to the previous normal image. The ELF is
8,557,812 bytes, SHA-256
`2423eecfed91b198724e1c67aeaeb785562905df60f16032fa272926a5054749`.

On 30 December, the complete executable ECMA run finishes with **1226 pass /
103 fail (18 watchdog timeouts) / four configured skips / zero unrun**.
Exact comparison with contract 182 gives **72 gains and zero lost passes**.
Node overlap is **1192 common / 26 Node-only / 34 guest-only**; 71 gains close
Node gaps. All 1333 filename statuses are in matrix column
`standalone183_2026_12_30`, not inferred from totals.

Process wall time is 483.49 s, harness 483128 ms, peak RSS 264884 KiB,
zero swap. Prior full executable ECMA is 467.32 s / 264500 KiB: this run is
3.5% longer and uses 0.15% more peak RSS while executing additional formerly
unsupported Date work. That is a qualified comparison, not a broad neutrality
or improvement claim. Node-hosted portable core also passes all 15 guest
programs / 376 assertions and its embedding/heap/compiler checks.

Remaining Date-related **Node-passing** failures are exactly:

- `ecma/Date/15.9.4.2-1.js`: slash-separated dates with AM/PM.
- `ecma/Date/dst-offset-caching-1-of-8.js` through `8-of-8.js`: ten-second
  watchdog exhaustion. The first partition passed in the intermediate focused
  run but not this full run; the full run is authoritative here.
- `ecma_5/Date/timeclip.js`: pre-existing arithmetic boundary assertion,
  before invoking Date. No Date semantic workaround is applied.

The other 16 Node-only gaps are unchanged. Some additional Date corpus cases
also fail Node and are not parity requirements, including a time-only parsing
extension. Real timezone/DST discovery is still not implemented.

Receipts: `artifacts/date183-full-ecma.{log,stderr}` and
`artifacts/date183-node-core.log`. The source snapshot was present during this
initial complete ECMA conformance run; it is **not** a source-absent packaging
check. It has since been renamed away from the executable's input pathname
before Test262 and subsequent executable gates. Full-suite/platform acceptance
of contract 182 is not inherited by this candidate.

## Crash recovery and bare-runtime correction

After the machine interruption, all fourteen uncommitted source/document
files were recovered byte-for-byte from the backup into the clean checkout at
the same `750a8ca` base. The new checkout passes `git fsck`. Retained baseline
and initial ECMA snapshot hashes match their recorded values. Two late fixed
build outputs were empty after the crash and are not treated as evidence;
the corrected image is rebuilt from source with fresh output names.

The first complete Test262 run exposed **one regression**: 3291 pass / one
fail, `ch11/11.4/11.4.3/S11.4.3_A3.5.js`. Its no-argument `typeof Date()`
assertion observed an object in the *bare* inner test runtime, which does not
install the optional guest standard library. Call incorrectly fell through to
numeric construction when the Date callable had no guest implementation.
`executeIntrinsicCallKernel` now retains the existing semantic-adapter path
for this bare configuration; a library-installed Date Call enters the shared
guest-constructor protocol. No test/harness workaround or new host callback
is added. The standalone Test262 embedding and its adapters themselves run
as outer guest bytecode, not in an external JavaScript engine.

The rebuilt snapshot is **8,549,224 bytes**, SHA-256
`999bd3ec4a109d3def44906c12a99f53647bc320b590e5678a021a1550d8b7f2`;
the 8,558,468-byte ELF hash is
`8d8303c36e2fcb59ad591f427b2ff66257db88e19b096a51936ef312af7a7df2`.
Fresh hello and the exact failing Test262 case pass, with the executable's
input snapshot pathname absent. The complete confirmation now passes **3292 /
3292**, zero failures/timeouts/unrun: harness 344004 ms, process wall 344.52 s,
peak RSS 215912 KiB, zero swap, exit zero.
Receipts: `artifacts/date183-recovered-{build,typeof}.log`; the initial failed
run is retained as `date183-test262.{log,stderr}` rather than concealed.
The complete receipt is `date183-recovered-test262.{log,stderr}`.

The corrected executable also passes the bounded structural GC test: 30 audits,
169327 checked edges, 425 property-index audits, 57 binding-index audits and
86 collections, with maximum observed bump 515664 bytes under an 8-MiB cap.
Source runtime construction takes 19910 ms; workload plus checking takes
24670 ms. Receipt: `artifacts/date183-recovered-gc.{log,stderr}`.

The existing i386 js_min core suite passes all 15 guest programs / 376
assertions plus embedding, heap, kernel, predecoded and structured-compiler
checks, including unchanged net.js/node_web.js compilation. It takes 296.53 s,
peak RSS 257196 KiB, zero swap. The subsequent fresh js_min source build is
byte-identical to the rebuilt Node image: **115.14 s / 389084 KiB**, zero swap.
Earlier contract-182 js_min source-build wall time was 123.14 s, so this
unpaired observation shows no wall-time regression, but its peak RSS was
294852 KiB: the new sample is about **32% higher**, requiring investigation
before claiming memory neutrality. Receipts:
`artifacts/date183-recovered-jsmin-{core,build}.{log,stderr}`.

Genuine rebuilding from source through the corrected standalone executable
also matches the Node/js_min snapshot byte-for-byte: **94.95 s / 236224 KiB**,
zero swap. This is a real `guest_runner.js --vm-native --snapshot` run, not
copying the seed. The previous cycle recorded 94.05 s / 236944 KiB under the
snapshot launcher and 89.61 s / 237324 KiB under the executable; the unpaired
new measurement is near that time/memory range, not proof of a speedup.
Receipt: `artifacts/date183-recovered-self-build.{log,stderr}`.

## Numeric kernel ownership and build-host RSS investigation

The thirteen numeric/calendar routines are now in `date_kernel.js`, following
the existing number-formatting and memory-operation kernel modules. The shared
compiler binds their named constants/accessors; `aot/native_interpreter.js`
keeps clock access and dispatch integration. Shell and CommonJS loaders import
the same functions. The debug source registry includes the new canonical file.
No algorithm, handwritten machine-code sequence or compiler policy changes.

The extraction preserves **all 864488 x86 bytes exactly**, compared with the
corrected pre-extraction image. Node core passes 15 programs / 376 assertions;
the first extracted Node/js_min snapshots match. Its js_min build takes
110.12 s / 384732 KiB: slightly faster, but **not a fix** for the elevated
host-memory peak. Constants are subsequently moved to that module's single
catalog; generated kernel instructions still match exactly.

The final module snapshot SHA-256 is
`477e115c56350f7dc09b0e70705d08e5bdbf0b8e7ec2f4cace7b2509445301c5`;
its ELF hash is
`9c610027bacab400277927b59cdad3a3f87906f2c00c1bfac3f2961803a7eb65`.
Fresh Node core passes; genuine executable source rebuilding matches the
snapshot byte-for-byte in **93.28 s / 237052 KiB**, zero swap. Fresh js_min also
matches, **111.92 s / 383596 KiB**, zero swap. The snapshot is 8561216 bytes;
its ELF is 8570460 bytes. These are current-module checks, not a relabeling
of the earlier full ECMA/Test262 images. Receipts: `artifacts/date183-module-final-*`.

The same-boot, clean `750a8ca` source control takes **108.74 s / 294880 KiB**
under js_min and reproduces the old `9835485c...` snapshot exactly. The Date
candidate repeat is **112.79 s / 389168 KiB**, also reproducing its own image.
Thus the old recorded peak was not merely a reboot/machine-state difference:
the roughly 32% js_min build-RSS increase remains an explicit qualification.
No swap occurs; this is separate from the stable standalone-rebuild RSS.

The existing read-only process profiler now handles calloc heap bases which
are not page-aligned: pagemap seeks use whole pages and residency accounting
includes the base's page offset. Mmap-aligned targets retain the same arithmetic.
Both old/new js_min builds produce valid profiles and identical output bytes.
The old profile has 15 complete heap samples and the Date profile has 16.
Near the latter's peak, roughly 7.5 MiB is resident in the guest heap versus
roughly 356 MiB outside it. The increase occurs during host-side source
compilation, not retained Date objects or a large guest linear-memory payload.
The additional host allocations/collection cadence still need deeper
attribution; no forced host GC, guest GC threshold change or memory-release
system-call hack is introduced. Profiles perturb timing and are not scores.
Receipts: `artifacts/date{182,183}-jsmin-memory-aligned.{jsonl,log}` and
`date182-current-control.time` / `date183-recovered-jsmin-repeat.time`.

## Private primitives and distinct locale built-ins

Review before final acceptance found two public-library integration errors:
the three locale formatters had been installed as aliases of the corresponding
non-locale functions, and date parsing looked up public String character
methods. Both are corrected. The locale functions are distinct native-shaped
guest wrappers sharing the UTC implementation, while the specified GMT/UTC
alias remains the same function object. The arithmetic/parser module captures
character methods and the private bound-call primitive before application
mutation. Its portable host-module fallback uses the host's original methods.
No host language callback is added to the installed guest Date algorithms.

The existing `object_operations_integration.js` now covers Date primitive
isolation together with its property/descriptor scenarios. It fails on the
pre-fix standalone image and passes after correction. It temporarily replaces
String/Number globals, String character methods, Function.call, Date.getTime/
now and Math.floor/abs; Date parsing, construction, ISO/toJSON formatting and
Call still work. A finally block restores everything. Ordinary JSON.stringify
is checked after restoration; this does not claim unrelated JSON prototype
hardening. No new per-feature test file or external-corpus edit is introduced.

Fresh Node core passes all 15 programs / 376 recorded assertions, including
this workload in portable, native-JS and predecoded configurations. The rebuilt
standalone image also passes it, with its original snapshot input path absent.
Receipts: `artifacts/date183-date-isolation-before.log`,
`date183-isolation-core2.log` and `date183-private-objects.log`.

The new snapshot SHA-256 is
`38b077fb2c2dc9cc7607374d37f3bb6b4661d85d25b04643670585edf88271a4`;
the ELF hash is
`32accc2d328885b26736c38e56d113949212ff17116a40863c0e1ecc2fa25b46`.
These guest-library-only corrections do not change the numeric x86 algorithms.
Final fresh cross-host and suite validation is pending. Earlier module-image
results, including the cscript checkpoint below, are not relabeled.

## Completed pre-isolation-fix Microsoft source-build checkpoint

Microsoft WSH **5.7** in the supplied 32-bit Wine prefix builds the complete
module image from source in **627.385 s**. It matches the Node/js_min/Linux-self
snapshot byte-for-byte (`477e115c...5301c5`). Real source-process peak RSS plus
swap is **1127716 KiB + 0**, versus the earlier 1116604 KiB cscript sample
(about 1% higher). The monitor records 625 samples, zero target swap/thrashing
and at least 832480 KiB host memory available. No memory guard triggers.

Cscript Win32 packaging then takes **56.990 s**, peak RSS plus swap **59060
KiB + 0**. Its PE is byte-identical to independent Node packaging, SHA-256
`a0c14b838978167935d8413a6730fc97ae9d34bce3da93dff1726a3c7c6e8300`.
Receipts: `artifacts/date183-module-wsh{,-package}.{log,result.json,memory.jsonl}`.
These builds precede the private-character/locale-identity corrections above;
they prove that checkpoint, not the final source revision.

## Ownership details

`runtime.js` constructs the branded Date prototype and numeric primitives.
`date_kernel.js` implements the numeric slots, clipping and calendar kernels.
`vm.js::installStandardLibrary` captures private copies of numeric construction,
`getTime` and `setTime`, then executes `date.js` and `date_runtime.js` as
ordinary guest bytecode in the private library context. Temporary installation
globals are removed. Reachable guest closures keep the arithmetic/primitives
alive through normal GC edges; no new host-owned object registry is needed.

- A Date is an ordinary guest object with `ObjectClassFlags.DATE` and its
  existing hidden numeric `DateValue` property. No layout change or host Date
  object is introduced. The native brand/value accessor is
  `dateReceiverValueCellKernel`; borrowed methods reject non-Date receivers.
- Native numeric construction and getters retain their existing fast paths.
  Unsupported constructor operands enter the existing guest-constructor
  protocol, shared with RegExp. The guest implementation receives the internal
  Call/Construct marker, performs the prescribed conversions, and delegates
  the resulting number to the private numeric constructor.
- `dateTimeClipKernel` clips all numeric construction paths and the new
  `DATE_SET_TIME` primitive. Public setters validate `this`, capture the old
  time, convert supplied operands in order, compute the calendar result and
  update the slot. Optional operands beyond the method's prescribed count
  are not converted. A NaN operand does not skip later required conversions.
- `Date.UTC`, string parsing, ISO/human-readable formatting, legacy year
  methods and generic `toJSON` execute in guest frames. `toJSON` intentionally
  does not brand-check: it applies number-hint primitive conversion, handles
  nonfinite numbers, then reads and calls the receiver's `toISOString`.
- `Date.now` reads the existing platform clock service and returns integer
  milliseconds. Local getters/setters use the same calendar as UTC getters/
  setters under the retained fixed-UTC policy. Neither Intl nor a host date
  parser/timezone service is added.

The ISO parser supports reduced date components, signed six-digit years,
numeric offsets and range checking. A separate small path round-trips our
human UTC/local/date-only strings. Compact `+HHMM` offsets are a deliberate
compatibility extension; arbitrary historical date strings are not generally
accepted. The portable adapter retains its bootstrap callbacks, while the
installed public library runs the shared guest algorithms on both backends.
New standalone operations do not exit to those callbacks.

## Focused evidence (30 December)

- Contract-182 unchanged eleven-file control: 3 pass / 8 fail, 23.355 s.
- First candidate: 9 pass / 2 fail on the same selection, 24.657 s.
  Constructor object conversion, ordered setter conversion, ISO/JSON and
  the two borrowed-receiver cases gain passes. No old pass is lost.
- After expanded-year ISO parsing, own-string round trips and clipping every
  construction path, the 181-file Date-related selection completes with
  **167 pass / 14 fail (7 watchdog timeouts) / zero skip or unrun**, 128.626 s.
  Comparison by exact filename with `standalone182_2026_12_29` finds **69
  gained passes and zero lost passes** (98 retained passes). One gain is the
  first offset-cache partition completing within the unchanged watchdog;
  this is not evidence of timezone/DST discovery.
- Remaining focused failures at that point: slash-format legacy parsing;
  date-only human strings; compact numeric offsets; the seven watchdog
  partitions; time-only ISO extension; and `timeclip.js`. The last test
  fails its `8.64e15 + 0.5000000000000001` arithmetic assertion *before*
  reaching Date. It already fails on contract 182 and is not a reason to
  alter TimeClip semantics. Human date-only and compact-offset parsing are
  being added next; the time-only extension is not an ES5.1 requirement.

Receipts are ignored `artifacts/date182-focused.log`, `date183-focused.log`
and `date183b-dates.log`. These are intermediate images, not full acceptance
of the final source. The complete ECMA result and corrected-image regression
checks above supersede this intermediate selection; broader platform/stock
benchmark checks remain separate.

The module source-provenance/debug check also passes on both optimization
policies: 394 canonical functions, unchanged 864488 default / 558292 O0 code
bytes, 32464 / 25536 statement positions and 2895 / 3299 locals with safe
availability ranges. The new Date source owner is resolved through the normal
registry, not a debugger exception. Receipt: `artifacts/date183-module-debug.log`.
