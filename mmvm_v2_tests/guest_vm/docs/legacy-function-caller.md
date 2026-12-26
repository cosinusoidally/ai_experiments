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

## Completed Linux validation

Source checkpoint: `f7d3893`, contract 172. Final-image receipts use
`artifacts/ecma172-stable-*`.

- Full ECMA: **1148 pass / 181 fail (19 timeouts) / four existing skips /
  zero unrun**, 538.53 s / 241812 KiB. All 1333 filenames compared with
  contract 171: exactly the two caller gains, zero lost passes or missing
  files. Matrix: `caller172_stable_2026_12_26`.
- Node overlap: **1115 common / 103 Node-only / 33 guest-only**. Remaining
  groups: 81 Date, five Unicode, seven large watchdog workloads, six other
  compatibility/diagnostic cases and four post-ES5.1 files.
- Imported Test262: **3292/3292 pass**, no failures/timeouts/unrun,
  358.63 s / 228388 KiB; harness 357701.274 ms.
- Node and actual js_min core: **15 programs / 376 assertions** each.
  js_min takes 298.64 s / 312936 KiB; its existing binary is used with
  LD_LIBRARY_PATH, not rebuilt.
- Structural GC passes on Node and inside the executable: **24 rounds /
  30 audits** each, including the shared-template invariant. Guest heap cap
  stays 8 MiB; maximum observed bump is 3663000 bytes Node / 523520 bytes
  native. Node: 30.33 s / 291096 KiB; native: 43.10 s / 138368 KiB.
- All **15 Octane quick-correctness groups** pass in serial fresh processes,
  including RegExp, Mandreel, PdfJS, zlib and Typescript. This is not a new
  full-stock sweep or score comparison against Node.
- Two serial stock controls against the retained contract-171 executable
  are approximately flat: Richards **98.4 / 99.4**, Box2D **418 / 416**
  (old/new). These are single pairs, not confidence bounds or universal
  performance equivalence.
- All **11 bounded executable application outcomes** pass: demos 1–8,
  net.js, node_web.js and node_hello.js. Source snapshot was deleted before
  these runs; these are bounded smoke/input/rendering/HTTP checks, not long
  stability soaks.
- The ordinary C snapshot loader, compiled from unchanged source, passes
  hello and both focused caller files. No C source or demo was modified.

### Build identity and performance

Fresh Node, js_min and genuine self-hosted source builds produce identical
snapshot bytes. A separately timed Node rebuild also matches. SHA-256:

```text
d7e6df932de08427d4413aebb3e10d5798ca709297b725d1521860efb0aab425
```

- Node: **5.91 s / 321172 KiB**, versus historical 5.59 s / 331940 KiB.
- js_min: **101.99 s / 301480 KiB**, versus 101.55 s / 300344 KiB.
- Genuine self-build: **86.57 s / 235036 KiB**, versus 85.49 s / 234732 KiB.

These are individual observations, not causal speedup/memory-reduction
claims. No larger heap, disk cache, threads or native support was added.
The disposable `ecma172-stable.snap` was removed for executable independence;
bit-identical js_min, self and measured-Node copies remain in artifacts.

ECMA wall time needs qualification: the initial candidate uses 456.51 s
user + 29.71 s system = 486.22 s CPU; the corrected run uses 445.62 + 42.54 =
488.16 s CPU (approximately +0.4%). Wall time grows from 490.19 to 538.53 s,
mostly additional off-CPU time. These measurements do not identify every
scheduling/system cause or establish universal performance parity.

### Earlier candidate and limits

The first candidate passed full ECMA at 1150/179/four skips and full Test262
at 3292/3292 before the SameValue storage guard. The extra Date/getTime and
dictionary-partition-6 gains did not repeat on the corrected image. The old
Date control fails when TIME_NOW has fractional milliseconds and the
constructor clips them; dictionary 6 first passes at 9838.583 ms, near the
unchanged ten-second watchdog. Neither is claimed as a semantic fix.
Initial results remain in the separate matrix column and status log.

Ignored receipts include `ecma172-full.*`, `ecma172-test262.*`,
`ecma172-stable-*`, `ecma172-native-gc.*`, `ecma172-quick-*`,
`ecma172-control-*`, `ecma172-loader-*`, `ecma172-apps/`,
and the three source-build logs/time files. The original structured-compiler
failure remains in `ecma172-core-node.log`, not counted as acceptance.

No fresh Windows/WSH, mishmashvm, physical-XP/Win11, all-suite full-stock
Octane, or complete debugger-cycle result is claimed. Their latest complete
multi-platform acceptance remains the dated contract-171 baseline.
