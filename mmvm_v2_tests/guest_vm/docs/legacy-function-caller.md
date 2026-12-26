# Legacy function caller compatibility

## Scope and current validation, 26 December 2026

Native contract 172 adds the legacy `caller` property of ordinary non-strict
bytecode functions. This extends the existing activation-based
`Function.arguments` implementation; it is historical Node/SpiderMonkey
compatibility, not a claim that ES5.1 requires this extension.

The two previously failing external files now pass in the focused Linux
executable run:

- `ecma_5/extensions/function-properties.js`
- `ecma_5/extensions/function-caller-skips-eval-frames.js`

The portable Node-hosted core suite passes 15 programs / 376 assertions.
Four added assertions in the existing standard-library fixture cover active
caller identity, descriptor/read agreement, inactive null and strict caller
hiding. The imported files are unchanged. Full ECMA subsequently completed
with no lost baseline pass; exact counts and other pending gates are below.

## Representation and execution

Ordinary functions already share an immutable null-valued `arguments`
PROPERTY tail. That tail now points to one additional runtime-owned immutable
`caller` PROPERTY. Neither property is writable, enumerable or configurable.
The additional property is shared across ordinary functions: there is no new
per-function property allocation or per-call caller snapshot.

`allocateImmutableNullProperty` accepts an optional immutable successor.
Both successor and key are traced through the authoritative record graph.
The runtime root walk retains the caller record and its constructing key;
the native support vector retains the caller record for standalone execution.

These are dynamic data-property values, not guest accessors. Ordinary reads,
own-descriptor queries and SameValue validation during descriptor redefinition
resolve the value from activation records rather than returning the stored
null placeholder. Existing restricted accessors on strict/bound functions
are unchanged.

Accepted SameValue redefinitions are validated no-ops: both execution paths
return before storing the dynamic value into the shared record. The existing
GC stress setup performs an active redefinition through a calling function,
and each structural audit verifies that the caller template still contains
null. The standard-library integration covers active redefinition as well.

The shared function-identity lookup selects the innermost active invocation
of the exact callable, not another closure with the same program. Caller
resolution walks its heap-frame caller chain, skipping eval programs and
native implementation frames. The first ordinary bytecode caller is returned,
unless its program is strict, in which case null is returned. An inactive
function or invocation without an ordinary caller also returns null.

The native kernel reads the traced heap fields through named accessors and
writes the result directly to the destination value cell. This operation
allocates no guest object and calls no host language implementation. Portable
execution uses the same record fields and flags. No demo or external test
source is changed, and Date/Unicode work remains parked.

## Optional structured compiler limitation

An initial integration placement also exercised this new behavior through
the optional structured/threaded compiler. Its generated calls do not retain
the ordinary interpreter's heap activation chain, so active caller inspection
does not work there. This is a separately recorded backend limitation, not
a passing result or a claim of full support on that backend. The existing
structured compiler regression fixtures still pass unchanged; the new
introspection coverage belongs to the standard-library fixture used by the
portable and native interpreters.

The contract bump rejects old native code/support-vector combinations. It
does not change snapshot file format or add host callbacks.

## Receipts and remaining gates

Ignored receipts use `artifacts/ecma-caller-before.log`,
`artifacts/ecma172-caller.log`, `artifacts/ecma172-final-caller.log`,
`artifacts/ecma172-core-node2.log`, and `artifacts/ecma172-final-*`.
The first portable-core attempt (`ecma172-core-node.log`) retains the
structured-compiler limitation; it is not counted as successful acceptance.
Initial-candidate full ECMA completed as `ecma172-full.log` / `.time`: **1150 pass / 179 fail
(18 timeouts) / four configured skips / zero unrun**, 490.19 s / 245008 KiB.
Every one of 1333 filename statuses was compared with contract 171: four gains,
zero losses, no missing files. Both target files pass in the full run.

The other gains are recorded separately, not attributed to caller semantics:
dictionary partition 6 finishes in 9838.583 ms, very close to the unchanged
ten-second watchdog. Date `15.9.5.4-1.js` also passes, but the old-image
control fails when `TIME_NOW` has fractional milliseconds and the constructor
clips them. This is a clock-value-sensitive observation, not a Date fix.
Date and Unicode remain parked.

The matrix column `caller172_2026_12_26` records these actual outcomes:
1117 common Node passes / 101 Node-only / 33 guest-only. A repeat need not
retain the two incidental gains. Overall time is slightly below the preceding
499.19 s executable observation and RSS is essentially unchanged (244884 to
245008 KiB); these unpaired samples do not establish a throughput improvement.

That candidate also passes all **3292 Test262 files**, zero failures/timeouts/
unrun, 335.40 s / 211096 KiB (`ecma172-test262.log` / `.time`). Source review
then found the SameValue storage issue described above. The corrected image
is `ecma172-stable.exe`; final-image corpus runs use `ecma172-stable-*`
receipts. Initial results are not relabeled as acceptance of the correction.

Broader performance, build-identity and platform results remain the dated
contract-171 baseline until explicitly rerun; no fresh Windows/WSH acceptance
is claimed.

### Corrected-image ECMA run

`ecma172-stable-ecma.log` / `.time` completes with **1148 pass / 181 fail
(19 timeouts) / four configured skips / zero unrun**, 538.53 s / 241812 KiB.
All 1333 filename statuses were compared with contract 171: exactly the two
caller gains, zero lost passes, zero missing files. Both incidental gains
from the first candidate revert to their historical failures. Current matrix
column: `caller172_stable_2026_12_26`; overlap is **1115 common / 103 Node-only
/ 33 guest-only**.

Do not infer a 9.9% CPU regression from the two wall times. The initial run
uses 456.51 s user + 29.71 s system = 486.22 s CPU; the corrected run uses
445.62 + 42.54 = 488.16 s CPU (approximately +0.4%). Wall time grows from
490.19 to 538.53 s, mostly additional off-CPU time. These observations do not
identify every scheduling/system cause or establish universal performance
parity; they do distinguish CPU work from wall-clock delay. The final-image
Test262, GC and js_min core checks are queued serially.
