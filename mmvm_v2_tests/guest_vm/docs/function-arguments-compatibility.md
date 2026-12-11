# Legacy Function.arguments compatibility

## Scope, 2026-12-11

This is requested compatibility with ordinary non-strict functions in Node
and SpiderMonkey, not the standard local arguments binding. Strict functions
and bound functions retain their existing restricted properties. No host JS
language callback may supply standalone behavior.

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
object. Recursion must choose the innermost active invocation of the exact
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

## Validation in progress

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
The increased time is recorded, not called performance parity. Further work
will remove repeated argument-ownership classification during call setup and
complete standalone poison-setter handling. Broad remaining validation and
the final performance acceptance are still outstanding.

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
receipt artifacts/arguments162-ecma-all.log. Test262 and remaining broad gates
continue serially, not inferred from these ECMA passes.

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
- The source image is 8287896 bytes (retained pre-feature: 8245200 bytes),
  still below 8 MiB without compression. No cross-host identity result is
  inferred from this initial Node build alone.
- The contract-159 full ECMA attempt was stopped after reproducing the lost
  large Function watchdog pass, rather than spending another full sweep on a
  known unacceptable candidate. No complete-suite result is claimed for it.
  Contract 160 shared the immutable descriptor but still lost that case.
  Contract 161 adds the suspended-caller argument ownership described above;
  acceptance is in progress. No new whole-suite count, performance-parity or
  cross-host build-identity claim is made yet.

Early receipts are deliberately not accepted as final: the first inactive
directory run printed 17 passes, but the integration's strict equality check
caught a constructor helper treating the new null tag as integer zero.
The existing kernel value-cell operations now include named setValueCellNull,
and construction preserves the requested null tag. A follow-up directory
run lost the marginal large Function case to the watchdog. The full run and
retained-image controls must determine performance acceptance; that failure
is not erased by the earlier pass. Receipts remain temporary under
artifacts/arguments158-* and arguments159*; none is checked in.
