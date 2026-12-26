# Legacy Function.arguments compatibility

This page retains the arguments feature's dated acceptance history. Current
ordinary function tails also include `caller`; see [caller compatibility](legacy-function-caller.md)
for its separate implementation, backend limitation and validation status.

## Scope, 2026-12-11

This is requested compatibility with ordinary non-strict functions in Node
and SpiderMonkey, not the standard local arguments binding. Strict functions
and bound functions retain their existing restricted properties. No host JS
language callback may supply standalone behavior.

## Current accepted result

Implementation: **56a6250, native contract 162**. Eight specific Node-parity
gains and zero lost baseline passes in the complete ECMA run: **1102 pass /
227 fail (19 timeouts) / four existing skips / zero unrun**. Imported Test262
remains **3292/3292**. Core, GC, all 22 bounded application outcomes, all 14
standalone program outcomes and all 15 Octane quick-correctness groups pass.
Fresh Node, js_min and genuine self-hosted builds produce identical snapshots;
an old-seed build of the same current sources produces identical bytes too.
The resource measurements and remaining scope limits are recorded below;
these results are not a claim of full ES5.1 compliance or fresh stock scores.

Local Node and SpiderMonkey black-box checks agree on the active behavior:

```js
function example(x) {
    x = 4;
    var captured = example.arguments;
    // captured[0] is the original incoming value, not 4.
    // captured !== example.arguments; captured !== arguments.
    captured[0] = 9;
    // This does not change x, arguments[0], or another example.arguments read.
}
example(2);
// example.arguments is now null.
```

Each active read needs a fresh detached Arguments snapshot of original
incoming values. It is not sufficient to return the mapped local arguments
object. Object/buffer values remain shared references; only the argument
container and its bindings are detached, not a deep copy of input objects.
Recursion must choose the innermost active invocation of the exact
function object, not another closure sharing its program. Snapshots retained
by user code must remain valid after return, exception unwinding and GC.
Descriptor queries must expose a nonwritable, nonenumerable, nonconfigurable
own data property, including its current value; strict access must still throw.

## Implementation (native contract 162)

Both guest function constructors now install the immutable own null property
for non-strict bytecode functions. Strict construction keeps its two poison
accessors unchanged. All ordinary functions link to one runtime-owned
immutable null PROPERTY tail, rather than allocating an identical 48-byte
record per function. It has no mutable successor, writable value or
configurable attributes. Every successful guest redefinition preserves its
state; active dynamic-value redefinitions are separately rejected. Both the
runtime root walk and the native support vector retain the shared record.

Frames gain named callable identity, incoming-argument count, descriptor
vector and descriptor-offset words. The fixed frame is now 64 bytes including
the heap header. Ordinary native calls borrow the caller's original argument
registers through a traced descriptor vector, without copying each actual.
The compiler already captures environment/global reads in temporary registers;
borrowed binding registers are nonescaping and cannot be changed by a nested
callee. The suspended caller therefore owns stable input values until return.
Closure/mapped-arguments mutation is covered by the expanded integration.
Call-source validation marks eligible register sources BORROWED_REGISTERS
once. Entry consumes that ownership protocol instead of repeating the bank
classification. KIND_MASK selects the underlying source kind independently
of the borrowed-ownership flag; it is an internal enum, not guest JS semantics.

Mutable apply lists and synthetic register banks without this guarantee copy
original value cells after the ordinary register bank. They are not executable
registers and do not increase frameRegisterCount. Strict activations retain
no original cells because introspection is forbidden. Both allocating and
cached entry calculate the same extent before publication. Portable frame
creation uses inline copies. Both collectors trace callable identity,
descriptor ownership, the caller and inline cells; borrowed originals remain
rooted through the caller's ordinary register bank. Cached FREE frames are
not treated as live activations.

Native reads first search the current frame chain for the exact function
object, then registered contexts' published chains. The nearest recursive
invocation wins. No active match yields null. A match reserves the complete
snapshot graph once, copies originals, installs ordinary length/callee data
properties, and marks the Arguments object as unmapped. It contains values
and the callable, not a frame reference. Retaining it cannot keep an invocation
active. The portable adapter follows the same policy over heap frames.

The shared immutable descriptor's identity selects the dynamic read; no
repeated key-string decoding, function-program inspection or name heuristic
is needed. Named lookup invokes this operation at the descriptor owner, including
inherited reads. Own-descriptor queries materialize the same dynamic value
without turning the property into an exposed accessor. Redefinition with a
value during an invocation is rejected: every read produces a distinct
snapshot, so no supplied object is SameValue with the dynamic current value.
Inactive null redefinition follows ordinary immutable-data rules. Standard
poison accessors now throw/unwind directly inside standalone named reads and
writes, rather than requiring portable fallback for their native callable.
The same predicate identifies the restricted native accessor in both paths.

## Validation and bring-up history

First complete checkpoint, contract 161c: **1102 pass / 227 fail (19
timeouts) / four existing skips / zero unrun**, 1333 selected / 1329 executed.
Exactly eight gains, zero lost baseline passes, versus the 1094-pass JSON
checkpoint. The gains are the six inactive FunctionObjects files,
ecma_3/Function/regress-85880.js and
ecma_5/extensions/arguments-property-access-in-function.js. The latter tests
the same requested Node/SpiderMonkey behavior, not an unrelated extension.
Matrix column: function_arguments_2026_12_11. Receipt:
artifacts/arguments161c-ecma-all.log.

Harness elapsed **512084.175 ms**, process **512.40 s / 381360 KiB**,
versus retained **469643.123 ms**, **469.94 s / 381356 KiB**. The large Function
case passes at 9962.174 ms; dictionary partitions 7/8 at 8363.592/9016.284 ms.
The increased time is recorded, not called performance parity. At that
checkpoint repeated ownership classification, standalone poison-setter
handling and broader acceptance were still outstanding.

Contract-162 follow-up implements both of those changes. The reproduced
sloppy-caller assignment to a strict function's arguments property previously
exited with unsupported SET_PROPERTY_CONST; it now catches TypeError entirely
inside the standalone VM. Expanded object integration additionally covers
bound-call input concatenation, bound restrictions, inherited reads, exception
unwinding and simultaneously live closures sharing one program. Node core
passes 15 programs / 324 assertions; standalone integration and all 19 focused
ECMA files pass. Large Function: 9679.054 ms. Native-root GC: 24 rounds / 65
collections, 0.85 s / 28288 KiB.

Final contract-162 full ECMA repeat (56a6250): **1102 pass / 227 fail (19
timeouts) / four existing skips / zero unrun**, with identical outcomes for
every file to the first checkpoint and zero lost pre-feature passes. Harness
481366.970 ms; process **481.67 s / 381360 KiB**. This is 6.0% faster than
the first implementation and 2.5% above the retained pre-feature wall time;
RSS is essentially unchanged. No universal performance-parity claim is made
from one comparison. Final matrix column function_arguments162_2026_12_11;
receipt artifacts/arguments162-ecma-all.log. The additional gates below were
run separately rather than inferred from these ECMA passes.

Final Test262 also passes **3292/3292**, zero failures/timeouts/unrun:
**355710.870 ms** harness, **334288.435 ms** summed tests,
**356.32 s / 303344 KiB** process. Retained pre-feature: 315.76 s /
303488 KiB. Heavy cases take 66605.907 / 66755.411 / 71982.372 / 67172.165 ms.
An adjacent retained contract-157 executable takes **68481.450 ms** for the
first case, versus the new image's **66605.907 ms**. The measured case does
not reproduce a slowdown, but this is not a whole-suite performance-parity
proof. Both raw totals remain visible. Receipts:
artifacts/arguments162-test262.log and arguments162-baseline-heavy-control.log.

### Fresh source builds and fixed-point identity

- Node: **6.56 s / 320044 KiB**, retained pre-feature 5.60 s / 327304 KiB.
- Existing js_min, with LD_LIBRARY_PATH: **109.58 s / 395940 KiB**, retained
  99.07 s / 321672 KiB. No shell rebuild. The higher host-build RSS is a
  resource caveat, not advertised as a memory improvement.
- New executable rebuilding from source: **90.33 s / 275312 KiB**, retained
  pre-feature source build 81.46 s / 275076 KiB.
- Adjacent old contract-157 executable building the **same current source**:
  **89.44 s / 275116 KiB**. Both perform source loading/parsing/lowering and
  assembly. New versus old seed differs by about 1% time and less than 0.1%
  peak RSS; this distinguishes runtime overhead from comparing different
  source revisions and historical conditions, without asserting universal
  performance parity.

All four outputs compare byte for byte, **8288304 bytes**, each with 16192
allocated 512-byte blocks: nonsparse, below 8 MiB, no compression. SHA-256:
`9f2c3fe0bef2e20b13f86f46705c0124897144dfc7581c5caa2d15d01a83f587`.
The original tested Node snapshot matches these outputs too. Receipts:
artifacts/arguments162-{node,jsmin,self,oldseed}-build.log.

### Remaining runtime/application gates completed

- **22/22** demo/server outcomes through C loader and executable: demos 1–8,
  net.js, node_web.js and node_hello.js. Includes demo8 garage/free-drive
  transitions, text, directory, default index and binary HTTP checks. This is
  bounded correctness, not a long soak or a new FPS benchmark.
- **14/14** standalone program outcomes, seven through each launcher,
  including structural GC, raw FFI, frontend/net compilation, native compiler
  dependencies, demo8 I/O and multiplexed contexts.
- Each application's actual packaging snapshot is deleted before the
  executable half. SourceAbsent is true in both completed results.json files;
  snapshot/executable input hashes stay unchanged.
- Existing js_min explicitly loading the matching native code with
  --with-snapshot passes expanded object integration: **6.08 s / 100424 KiB**.
  This is an explicit cached-code runtime check, separate from fresh builds;
  caching has not become default behavior.
- C snapshot loader passes the same integration: **0.29 s / 23552 KiB**.
- Fresh direct Node reference passes all 19 focused external files: **19/19**,
  zero failures/timeouts/skips, **1.74 s / 55904 KiB**.
- **15/15 Octane quick correctness groups**, each in a serial fresh process,
  including RegExp, Mandreel, PdfJS, zlib and Typescript. No new stock scores
  or Node-jitless score comparison is claimed.

Receipts are temporary artifacts/arguments162-apps/, arguments162-programs/,
arguments162-jsmin-integration.log, arguments162-loader-integration.log,
arguments162-node-reference.log and arguments162-quick-*.log.
No fresh Windows/cscript/mishmashvm run is claimed for this change. No C code,
demo or external corpus was changed. Function.caller, unrelated legacy
extensions, Date and Unicode were not implemented by this feature.

- Node core passes 15 programs / 324 assertions, including expanded object
  integration in portable, JS-kernel and predecoded JS-kernel modes.
- Standalone i386 object integration passes snapshot independence, original
  values despite formal mutation, extra actuals, recursion, mutable apply
  input, function identity, Arguments branding, descriptor values,
  redefinition rejection, retained results and strict restrictions.
- The original ecma_3/Function/regress-85880.js passes at 94.532 ms.
- Native-root GC workload passes 24 rounds / 65 collections under 64 MiB.
- Contract-161c core passes 15 programs / 324 assertions. The complete
  FunctionObjects directory plus both active-arguments files passes **19/19**;
  the large Function case is **9777.168 ms**, still close to its watchdog.
- Expanded structural GC passes 30 audits / 167613 edges within 8 MiB,
  maximum observed bump 3642856 bytes, 78 embedding collections,
  **31.33 s / 291356 KiB** for the Node diagnostic. Native workload:
  **0.88 s / 28288 KiB**, 24 rounds / 65 collections. Both retain a detached
  snapshot's original object across collections after its formal was cleared.
- The initial contract-161c Node image was 8287896 bytes (retained
  pre-feature: 8245200 bytes), still below 8 MiB without compression. No
  cross-host identity result was inferred from that initial build alone.
- The contract-159 full ECMA attempt was stopped after reproducing the lost
  large Function watchdog pass, rather than spending another full sweep on a
  known unacceptable candidate. No complete-suite result is claimed for it.
  Contract 160 shared the immutable descriptor but still lost that case.
  Contract 161 added the suspended-caller argument ownership described above;
  acceptance was then in progress. Whole-suite counts, identity and resource
  measurements were recorded separately as their gates completed.

Early receipts are deliberately not accepted as final: the first inactive
directory run printed 17 passes, but the integration's strict equality check
caught a constructor helper treating the new null tag as integer zero.
The existing kernel value-cell operations now include named setValueCellNull,
and construction preserves the requested null tag. A follow-up directory
run lost the marginal large Function case to the watchdog. The full run and
retained-image controls must determine performance acceptance; that failure
is not erased by the earlier pass. Historical receipts remain temporary under
artifacts/arguments158-* through arguments161*; final contract-162 receipts
are listed separately above. No generated artifacts are checked in.
