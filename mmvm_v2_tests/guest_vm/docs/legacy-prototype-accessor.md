# Legacy prototype accessor

## Scope and working checkpoint, 19 December 2026

The compatibility target is the configurable, non-enumerable `__proto__`
accessor on `Object.prototype`, as provided by both Node and the supplied
SpiderMonkey C45.8.0 shell. This is historical browser compatibility, not an
ES5.1 requirement. It does not add object-literal `__proto__` syntax or any
other extension merely because a corpus file is in an extensions directory.

The preceding contract-167 matrix identifies 36 Node-passing, guest-failing
extension files mentioning `__proto__`. All 36 pass in a fresh SpiderMonkey
process per file, using the existing assertion capture and verification.
The initial contract-168 executable also passes **all 36**, with its packaging
input snapshot renamed away. Receipts are ignored temporary files:
`artifacts/receiver167-proto-spidermonkey.json` and
`artifacts/proto168-focused.{log,err}`. The latter run takes 22724.462 ms
including harness preparation. Final full-corpus acceptance is recorded below
when complete; 36 focused gains alone are not a new whole-suite count.

## Implementation

`runtime.js` installs real getter/setter function objects and an ordinary
accessor descriptor. Own-property shadowing, deletion and descriptor queries
therefore use the existing property machinery, not a special property-name
branch. Getter/setter public lengths are zero/one. The setter checks its
receiver first, ignores a prototype other than object/null, and treats a
primitive receiver as a no-op. The getter borrows primitive wrapper prototypes.
Null/undefined receivers throw TypeError.

The setter accepts an unchanged link even on a non-extensible object. Otherwise
it rejects non-extensible receivers, mutation of Object.prototype's immutable
link, and cycles. It validates the entire proposed chain before publication.
Null severs the link; object/function/array and other supported exotic record
types use their existing prototype fields.

The portable interpreter uses the runtime callbacks. The native interpreter
recognizes the shared intrinsic IDs in both explicit calls and accessor
invocation. `legacyPrototypeAccessorKernel` implements the native operation;
`intrinsicPropertyAccessorKernel` connects it to ordinary Get/Put. Errors use
guest exception allocation/unwinding, not host language calls. The descriptor
and functions are guest heap records and remain visible to ordinary GC tracing.
The executable contract is bumped to **168**; no heap layout changes.

Inherited property resolution walks current prototype links. Entry caches are
guarded own-property caches, not retained ancestor answers, so changing a link
does not require a global cache flush. The existing language test exercises
repeated lookup from one site before/after mutation, rejection without partial
mutation, primitive receivers and descriptor metadata. No demo or external
corpus file is changed.

## Full ECMA and core results, 19 December 2026, approximately 20:10 UTC

- Node and actual i386 js_min core: **15 programs / 347 assertions** each,
  including the 15 added assertions and native fixtures in both operand modes.
- Initial standalone focused corpus: **36/36**, zero failures/timeouts.
- Final-image full ECMA: **1145 pass / 184 fail, including 20 timeouts /
  four configured skips / zero unrun**, 1333 files, 1329 executed.
  **505.35 seconds / 250184 KiB**, versus contract 167's 507.33 s / 250060 KiB.
- Filename comparison: **36 gains / two lost historical passes**. All 36
  targeted files pass in the full run as well as the focused run. The matrix
  column is `proto168_2026_12_19`; no focused retry replaces a full-run status.
- Direct-Node overlap: **1112 common / 106 Node-only / 33 guest-only**. The
  former Node-only count was 141. The two losses have different explanations:

  - `ecma_5/extensions/getOwnPropertyNames-__proto__.js` requires the name to
    be absent from Object.prototype's own names. Fresh Node and SpiderMonkey
    both fail it, as does the guest with its real accessor. This conflicts
    with the other corpus test requiring an own accessor descriptor. It is
    executed and counted as failed, not skipped or specially hidden by the VM.
  - `ecma/FunctionObjects/15.3.1.1-3.js` times out at the unchanged 10-second
    watchdog. It constructs 2000-parameter functions and repeatedly evaluates
    strings. A serial diagnostic pair using 30 seconds passes in **9845.301
    ms old / 9759.923 ms new**; a further new-image default-limit repeat times
    out. These measurements do not establish a new throughput regression,
    but neither erase the full-run timeout nor claim a robust default pass.

Full receipts: `artifacts/proto168-ecma.{log,time}`. Both stdout and stderr
are needed for per-file records. Controls:
`proto168-{node,sm}-enumeration-control.log`,
`proto168-eval-{old,new}-control.{log,time}` and
`proto168-eval-default-repeat.{log,err}`. The 30-second diagnostic changes no
default policy, corpus or harness. The source snapshot is absent before the
executable acceptance begins.

Full imported Test262 also passes **3292/3292**, zero failures/timeouts/unrun,
unchanged policies. **344.32 seconds / 230756 KiB**, harness 343729.224 ms,
summed tests 321729.781 ms. The previous observation was 355.00 s / 214416 KiB;
the earlier contract-166 peak was 230628 KiB. Record the higher peak against
the immediate predecessor without claiming a new GC-policy change or a proven
throughput improvement. Receipt: `artifacts/proto168-test262.{log,time}`.

At that checkpoint, cross-host identity and application/performance checks
were still in progress; the following sections record their fresh results
rather than inheriting acceptance from contract 167.

## Host decompiler portability correction

The first js_min source snapshot did not match Node: only the accessor helper
changed code size, by 16 bytes. `inspect_kernel_build.js --source NAME` now
reports the actual host-supplied function text used by lowering. It exposed
the old host's decompiler printing both `tag` and `prototype` locals under
the name `prototype`. A small direct-host probe reproduces this, including
when both declarations are at function entry. Ordinary function execution
still produces the expected probe results; this is an observed function-source
representation defect, not evidence that the guest tag representation is wrong.

The helper now uses the more descriptive `receiverTag` and
`prototypeReference`. No C, build-host or compiler exception is added. Fresh
Node/js_min snapshots compare byte for byte, SHA-256:

`380d3a19e3e56cfa3ff7cc8472cb3a8f781298506727f69b63ea4e0a2008772b`

Size: **8325496 bytes**. Their complete x86 code region is **827880 bytes**
and is byte-identical to the earlier Node image used for the full ECMA,
Test262, core and application runs above. Those whole-suite receipts precede
the local-name correction; do not relabel them as freshly repeated final-image
runs. Final-image focused/application checks and self-host identity are
refreshed separately. The original packaging input is renamed away before
executable acceptance. Receipts: `proto168c-*` under ignored artifacts.

This also documents a remaining architectural limitation: building kernel
source through the host's `Function.toString()` depends on that host faithfully
representing local bindings. AST canonicalization removes harmless formatting
differences, not incorrect merged names. The new source inspection command
and cross-host byte-identity checks make such failures diagnosable; a future
authored-source extraction design should remove this dependency rather than
accumulate compiler name special cases.

## Final-image checks completed so far

The genuine self-hosted source build reproduces the same 380d3a19 snapshot
in **83.26 s / 239600 KiB**, versus the preceding 87.65 s / 257108 KiB.
This is a measured non-regression, not a universal performance claim. Final
focused ECMA repeats **36/36**, no failures/timeouts/skips, 20360.095 ms.
The direct standalone GC workload passes **24 rounds / 69 automatic native
collections** and verifies surviving data, separately from structural-driver
embedding collections. Receipts: `proto168c-self-build.{log,time}`,
`proto168c-focused.{log,err}`, `proto168c-auto-gc.log`.

The pre-rename image passes the complete **22 application / 14 program**
snapshot/executable outcomes. The final renamed image additionally repeats
all **11 executable application / seven executable program** outcomes, input
snapshot absent before launch. This includes demos 1--8, garage/free-drive
input, text/binary/index HTTP service, frontend/native dependency checks,
contexts and structural GC. Structural audit: 24 rounds, 30 audits, 168003
edges, 254 property-index audits, 57 binding-index audits, 86 embedding
collections, maximum bump 521576 bytes under an 8-MiB guest cap. Native-counter
collections in that driver are zero; the separate direct workload above
accounts for the 69 automatic native collections. These are bounded checks,
not long demo soaks. Receipts: `proto168{,c}-{apps,programs}/results.json`.

## Full stock Octane, final image

All **15/15 groups pass**, fresh serial Linux executable processes, default
heap maximum, no quick mode or workload edits, actual packaging input absent.
Process wall sum: **1228.20 seconds**, versus 1201.25 seconds previously.
The complete sweep is retained, including lower scores and higher peaks:

| Group | Contract-167 score | Contract-168 score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 91.4 | 98.2 | 3.33 | 23808 |
| DeltaBlue | 91.6 | 103 | 3.42 | 54144 |
| Crypto | 173 | 184 | 25.31 | 38144 |
| RayTrace | 221 | 243 | 11.41 | 58880 |
| EarleyBoyer | 431 | 465 | 25.61 | 58880 |
| RegExp | 3.14 | 3.01 | 540.93 | 59008 |
| Splay | 654 | 649 | 4.13 | 383104 |
| NavierStokes | 245 | 225 | 12.80 | 27520 |
| PdfJS | 1010 | 974 | 19.83 | 103404 |
| Mandreel | 334 | 317 | 129.60 | 509528 |
| Gameboy | 900 | 841 | 16.53 | 75520 |
| CodeLoad | 99.9 | 93.2 | 32.04 | 59136 |
| Box2D | 415 | 371 | 15.53 | 58880 |
| zlib | 558 | 546 | 280.61 | 60288 |
| Typescript | 1358 | 1331 | 107.12 | 351720 |

Historical runs are not controlled performance pairs. Adjacent retained-old /
new controls give:

- NavierStokes **241 / 245**, wall **11.58 / 11.22 s**, RSS **27392 / 27520
  KiB**: does not reproduce the initial 225 score as a patch slowdown.
- Mandreel overall **325 / 330**, wall **125.76 / 124.40 s**, RSS **509612 /
  509696 KiB**: reproduces the higher RSS on the old image too, rather than
  establishing a 61-MiB patch-induced increase against the earlier 448412 KiB.
- Box2D **388 / 384**, both **15.02 s / 59008 KiB**: does not reproduce the
  initial 11% historical score gap.

RegExp's measured 3.14-to-3.01 difference is not hidden. Typescript's higher
initial RSS is confirmed by the adjacent control: old **1323 / 107.68 s /
308940 KiB**, new **1322 / 107.66 s / 384744 KiB**. This is a real validation
problem, not dismissed as noise. Read-only profiles find almost equal final
occupied/live bytes but about 44 MB more free heap span in the new run.
The [post-GC allocation-budget correction](post-gc-allocation-budget.md),
contract 169, addresses the general pressure policy rather than special-casing
the extension or benchmark. Its separate report records reduced peaks and
ongoing full acceptance; do not claim contract 168 has no memory regression.
Receipts: `artifacts/proto168c-octane-GROUP.{log,time}` and
`proto168c-control-{old,new}-GROUP.{log,time}`. No control replaces an initial
sweep result. Microsoft cscript/Win32 build identity results follow.

## Microsoft cscript and Win32 identity

The final Microsoft cscript source build passes in **646.133 s / 1094284
KiB** actual process high-water RSS, 641 samples, zero selected-process or
mapped swap, minimum host available 853644 KiB, no guard failure. This is
about 8% longer than the preceding 598.097 s / 1092432 KiB; the measured
increase is not omitted or called a speedup. Kernel compilation/assembly
phases are longer in this run; this is not an adjacent controlled WSH pair.

Its snapshot matches Node/js_min/self-hosting byte for byte (380d3a19 above).
Node and cscript PE outputs also match byte for byte, SHA-256:

`bde982fc4d0c2110a3d2474cff80278c973cbe8bb76f2109f438531653288c6f`

Microsoft cscript PE packaging: **48.902 s / 58508 KiB**, zero observed
process/mapped swap and no guard failure. Both independently packaged PE
files pass Wine hello with actual packaging input paths absent. No binary
or generated build receipt is tracked. Source receipt:
`artifacts/proto168c-cscript-build.result.json`; packaging:
`proto168c-cscript-pack.result.json`. This is not a fresh physical-Windows
run or a repeated full Windows corpus. All **36 focused prototype files pass
under Wine** with this cscript-produced executable, 21486.466 ms, no failures,
timeouts or skips. Receipt: `proto168c-win-focused.{log,err}`. The Typescript
memory control is recorded above; it motivates the subsequent contract-169 fix.
