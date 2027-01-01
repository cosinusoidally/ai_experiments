# Native ownership of portable-created call returns

Candidate contract 197, 1 January 2027. Full validation is in progress;
the measurements below are not completed acceptance.

## Boundary being corrected

The portable interpreter can prepare an ordinary call or compile direct eval
and initialize its callee frame. It then hands that frame to native execution.
Previously its return-mode header remained zero: native RETURN had to yield
back to the portable interpreter to decode the result, pop/free the frame,
copy the result into the caller and resume native execution again. This
was a second ownership transition even though the native engine already
implements those ordinary return semantics.

In the large Function-constructor corpus test, the earlier diagnostic counts
8000 CALL_EVAL exits, 16040 native entries and 16038 frame synchronizations.
The expensive parsing/compilation path is still separate, but an extra return
boundary is not required by it. This correction does not cache eval source,
results, ASTs or caller-specific resolution, and does not add a special case
for the test.

## Publication and lifetime

`makeFrame` accepts an explicit native-return handoff from ordinary CALL and
direct eval. Only with a native interpreter and a real caller does it install
`FrameReturnModes.CALL`, through the named `setFrameReturnMode` accessor.
It does so after initializing/spilling the callee registers. The existing
fallback-step publication writes the caller's continuation PC before native
execution resumes. No new heap record, field or allocator is introduced.

The native engine owns result-cell copying, context restoration and frame
retirement on RETURN, using the same path as native-created ordinary calls.
The heap-owned continuation introduced in 195 remains authoritative when
native execution has retired a frame that still has a portable mirror.
Mirrors must be synchronized at semantic/inspection boundaries before use;
their presence is not a root for retired frame storage.

Root entries keep their embedding return boundary. Constructors keep their
existing portable receiver-return handling: this change does not mark them
as ordinary calls. Host-call suspension, budgets, exception semantics and
the portable-only interpreter are unchanged. Return modes are one enum,
not a bit set; shared definitions in `heap_records.js` now supply both
portable handoff and native compiler bindings, rather than duplicating IDs.

## Measurements and rejected dispatch experiment

- Node core passes 15 programs / 376 assertions and integration checks.
- The unchanged Function-constructor diagnostic, with all 67 shared harnesses
  prepared, completes in 8108 ms; earlier balanced observations were about
  9--10 seconds. Its total guest instruction count remains 253218.
- Dictionary partition 6 completes in 9840 ms with the same 154844079 guest
  instructions. This is still close to the normal ten-second watchdog; it
  is not a claimed substantial speedup for the native-heavy workload.
- Before the return correction, a fully indexed-dispatch candidate takes
  10529 ms for dictionary partition 6 and 9517 ms for the Function case.
  The earlier indexed diagnostic changed only the outer interpreter, leaving
  nested VM compilation balanced. Neither observation justifies promotion;
  production dispatch remains balanced. The experiment is not retained as
  an implementation change.

These focused runs use the diagnostic 20-second worker bound, not the normal
watchdog verdict. The complete executable ECMA preflight, exact accepted-186
passing-set comparison, all remaining suites/demos, structural GC, genuine
self-build identity/performance and Windows/cscript/application gates remain
to be recorded on this source before final acceptance.

The completed 197 executable preflight is **1227 pass / 21 fail (15 timeouts)
/ 85 skips / zero unrun**, **431.54 s / 221092 KiB**. FunctionObjects passes
at 7889 ms; dictionary partition 6 still times out at 10026 ms. This is one
recovered pass versus 196, no other changed filename verdicts, and still one
lost accepted-186 pass. All filenames remain in `standalone197_2027_01_01`.
The return correction is not claimed to resolve the native-heavy regression.
