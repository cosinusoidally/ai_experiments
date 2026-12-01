# Dynamic identifier calls and with environments

## Scope (2026-12-01, contract 135)

This change repairs standard ES5.1 calls resolved through object environments.
It does not add Unicode casing, Proxy behaviour, block-function declaration
extensions, or other modern/SpiderMonkey syntax. Existing external corpora and
demo sources remain unchanged.

Previously the compiler emitted GET_NAME followed by a bare CALL. The value
lookup found the method, but the reference's implicit receiver was discarded.
Sloppy callees substituted their global object and strict callees received
undefined, instead of the with binding object. This affected ordinary methods,
borrowed branded builtin methods and calls made by direct eval.

## Reference evaluation

Dynamic identifier calls first emit GET_NAME_RECEIVER into a normal rooted
frame register. It walks environments from nearest to farthest. An object
environment tests HasProperty, including inherited/virtual properties, without
invoking getters. A matching declarative binding stops the search as well.
Only a matching object environment marked PROVIDE_THIS supplies a receiver.
An unresolved/global/declarative reference supplies undefined.

If a receiver was supplied, the compiler reads the function through the normal
GET_PROPERTY_CONST path on that original object. Getters therefore run once,
with the binding object as this, not the prototype owning the property. The
receiver and function stay rooted while getters and argument expressions run;
later deletion/replacement of the property cannot change the already-evaluated
call reference. Otherwise the existing GET_NAME path obtains the declarative
or global value. Its repeated binding probe invokes no user code in ES5.1;
the VM does not expose Proxy objects. Ordinary statically resolved calls are
unchanged. No per-call reference-pair object or multi-destination opcode is
introduced.

`EnvironmentFlags.PROVIDE_THIS` belongs to object environments created by with.
An auxiliary object used to store eval-added activation variables does not
acquire this flag and must not become an implicit receiver. Native object
scope entry publishes a normal zero-slot ENVIRONMENT with its parent and
binding object; scope exit pops the environment. Primitive ToObject/error
handling retains the existing guest semantic path. LEAVE_WITH is also the
existing generic lexical-pop instruction used by catch unwinding.

Both native lookup and receiver discovery use
environmentNamedSlotCellKernel for declarative activation layouts. Portable
getBindingReceiver uses the corresponding environment handles. Adoption of a
native zero-slot environment must discard any caller-supplied activation slot
map: the with environment cannot inherit the caller's local slot indices.
The Test262 closure-capture case exposed that adapter bug during bring-up.

## Direct eval and compatibility

CALL_EVAL has the same five-word layout and operand roles as CALL, but marks
the syntactic direct-eval candidate while retaining a real receiver register.
Only the actual intrinsic eval takes direct-eval semantics. An ordinary
function named eval in a with object receives that object normally. Member
calls and comma-expression aliases remain indirect eval. The historical -2
CALL marker is retained for existing ordinary direct-eval emission/embedders.

The opcode catalog, verifier, optimizer argument-list handling, register
allocator, portable interpreter, native dispatch and inspection tools all know
the new instructions. GET_NAME_RECEIVER names must be string constants.
The optional structured JS compiler declines these dynamic-reference programs
to the common interpreter instead of reintroducing host reference semantics.
No new host-language service, libc dependency, C code or thread is involved.

## Bring-up receipts

The initial receiver fix restores these five unchanged Node-passing files:

- ecma/ExecutionContexts/10.1.4-10.js
- ecma/ExecutionContexts/10.2.2-2.js
- ecma/Statements/12.10-1.js
- ecma/Statements/12.10.js
- ecma_2/Statements/try-006.js

ecma_5/Function/10.2.1.1.6.js additionally declares a function inside a with
statement block. That declaration form is outside standard ES5.1 grammar;
its legacy declaration-placement behaviour remains unfixed, executed and
reported, not skipped or used to justify adding an extension.

The first native scope-entry candidate passed 146/147 Test262 with files.
12.10-0-3.js exposed the incorrect adopted slot map described above; the fix
is forward, not a rollback of native scope handling. The corrected subset
passes 147/147 and Node core passes 15 programs / 321 assertions. Direct-exe
diagnosis also exposed the existing unsupported SET_NAME path; it still needs
native named-operation coverage before standalone with programs are accepted.
Full suite/per-file comparison, GC/apps, Octane and build identity are pending
at this work-in-progress stage. Ignored receipts use artifacts/with-*.
