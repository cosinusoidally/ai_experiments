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

Full Test262, final image cross-host identity and application/performance
checks remain in progress at this checkpoint; subsequent results are added
below rather than inherited from contract 167.
