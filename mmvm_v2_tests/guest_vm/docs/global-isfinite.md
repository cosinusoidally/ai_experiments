# Guest-owned global isFinite

Implementation note and **contract-170 focused acceptance record**. Current
contract-171 broad validation, including both Linux launchers, Wine and build
identity, is in the [full-cycle report](isfinite-full-validation.md).

Native contract 170 fixes a root-shell coverage gap: `isFinite` previously
existed only as an embedding callback. A direct standalone invocation failed
with unsupported CALL, although nested corpus harnesses could service that
callback and obtain the right answer. Passing those harnesses did not prove
that the standalone global was implemented.

`number_runtime.js` now supplies `__guestIsFinite`, and `vm.js` installs it
through the existing guest-builtin mechanism. Installation attaches the
implementation to the original callable in place: replacing only the library
context's binding would leave already-created application contexts and the
runtime's global template pointing at the callback-only function.
Its implementation is
ordinary guest bytecode executed by the same interpreter as other guest code;
it is not a new host service or benchmark-specific native shortcut. The public
callable retains builtin metadata, including its one-argument `length`.

The implementation captures the existing private numeric conversion helper.
That helper performs number-hint ToPrimitive followed by primitive ToNumber.
Custom conversion methods, getters and exceptions execute in guest frames.
The argument is converted once, then tested for NaN and either infinity.
Replacing public `Number`, `isNaN` or `Function.prototype.call` cannot replace
this captured internal operation. The minimal runtime's original portable
callback remains available before the guest standard library is installed,
as with other guest-backed builtins; standalone execution uses the installed
guest implementation and needs no callback for this operation.

Regression coverage extends the existing broad standard-library workload,
not a separate microfeature test. Direct executable acceptance must also run
the workload: nested harness passes alone are not sufficient evidence.

The contract number changes to reject stale native build artifacts. Neither
the linear-heap record layout nor the standalone file format changes.
No new intrinsic identifier or kernel dispatch case is needed: the existing
`GUEST_BUILTIN` representation carries the traced implementation closure.

## Acceptance, 20 December 2026

- Both core hosts, Node and the existing i386 js_min binary: **15 programs /
  372 assertions**, including 25 added checks in the existing broad workload.
- Direct Linux executable: all **29 numeric-globals assertions** selected
  unchanged from the start of `tests/language/standard_library.js` pass.
  This includes primitive/boxed inputs, omitted arguments, one-time ordered
  object conversion, preservation of a thrown object, and replacement of
  public conversion functions. Extra direct checks pass for call/apply and
  TypeError when both conversion methods return objects.
  A negative control replacing `isFinite` with an always-true function is
  rejected at the undefined-input assertion with exit 3, not reported as a pass.
- Full imported Test262 under the Linux executable: **3292 pass / zero fail /
  zero timeout / zero unrun**, **331.20 s / 213144 KiB** peak RSS. Harness
  elapsed time: **330678.007 ms**; summed tests: **309286.510 ms**. Corpus,
  harness, strict/sloppy policy and limits are unchanged. This individual run
  is below contract 169's 358.64 s / 230020 KiB, not a controlled speedup claim.
- Focused ECMA: **two pass / one existing fail**. `GlobalObject/15.1.2.7.js`
  and `Statements/12.10-1.js` pass; `Expressions/11.2.1-1.js` retains its
  missing legacy Date-method failures. These exact file statuses match the
  existing matrix; no ECMA file gains or new full-ECMA result are claimed.
- Node, js_min and a genuine self-hosted source build produce byte-identical
  **8,325,224-byte** snapshots, 1,352 bytes above contract 169. SHA-256:
  `eab317a1627c6ceb8d1ab917ec3f1a78eb0eafd725afb020ef6799f956238ce2`.
  Node: **5.91 s / 321000 KiB** peak RSS; js_min: **107.03 s / 300336 KiB**;
  self-hosted: **89.63 s / 245276 KiB**. These are individual samples, not
  adjacent controlled performance measurements.

The packager's input `artifacts/snap` was moved away before direct executable
acceptance and was retained as `artifacts/finite170-final.snap`. These are
temporary receipt paths, not a promise that the artifacts survive cleanup.
The generated executable at that checkpoint did not depend on a separate
snapshot.

The **entire** standard-library fixture is not a passing direct-root test:
after the fixed numeric globals it reaches an existing unsupported
`new Number` operation inside a Date assertion (line 205). Other standalone
constructor/error-form gaps, including unsupported construction of a
non-constructible builtin, are not fixed by this change. Core-suite acceptance
must not be confused with full direct-root ES5.1 compliance.

Receipts are ignored temporary files under `artifacts/finite-*`: core logs for
both hosts, native focused/extra/whole-fixture logs, ECMA focused output,
full Test262 output/timing, and the three source-build logs/timings.
At this focused checkpoint, broad Octane, demo, Windows/cscript and
mishmashvm results were still those of contract 169. The subsequent
[contract-171 full cycle](isfinite-full-validation.md) reran those gates on
the corrected source; the older numbers here are not promoted to that image.
