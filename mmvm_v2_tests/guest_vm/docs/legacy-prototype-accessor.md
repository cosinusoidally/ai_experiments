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

## Validation in progress

- Node core: **15 programs / 347 assertions**, including the 15 added assertions.
- Initial standalone focused corpus: **36/36**, zero failures/timeouts.
- Full ECMA/Test262, final image build identity and application/performance
  checks are not yet complete at this intermediate checkpoint.
