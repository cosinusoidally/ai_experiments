# Dynamic identifier calls and with environments

## Current scope

The reference/with changes originated
in contracts 135–136; direct/indirect guest eval continuations followed in
147–148. Read the semantics below as the current design and the later receipts
as historical checkpoints. Current compatibility and complete accepted
results are in [validation.md](validation.md), not those earlier receipts.

This implementation handles standard ES5.1 calls resolved through object environments.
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
binding object; scope exit pops the environment. Contract 136 also boxes
primitive inputs in the native kernel and rejects null/undefined with a guest
TypeError before publishing a scope. LEAVE_WITH is also the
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

## Historical bring-up receipts

Current reference audit: 2026-12-04. The reference-evaluation contract above
still applies; native direct/indirect eval compilation is now implemented
through the guest compiler continuations described in
[execution-and-gc.md](execution-and-gc.md#execution-context-this-and-eval).
Current full-suite results are in [validation.md](validation.md). The receipts
below describe older steps, not the remaining native eval feature set.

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
diagnosis also exposed the existing unsupported SET_NAME path; the follow-up
below adds native named-operation coverage before accepting standalone with
programs. Full-suite acceptance was pending at that intermediate checkpoint.
Ignored receipts use artifacts/with-*.

## Native named-operation follow-up (contract 136)

The same binding-object resolver now serves named reads, writes, typeof and
delete. It can return a property binding object without requesting implicit
this; eval-added variable objects therefore remain distinguishable from with
receivers. Declarative cells use the common slot lookup. Named property
operations reuse the ordinary property kernels and guest continuations:
setters/getters, inherited descriptors, rejection and deletion do not acquire
a second independent implementation. typeof uses a private guest continuation
so getter completion precedes conversion, without invoking a host service.

Property continuations obtain instruction widths from the shared opcode catalog
rather than assuming four words. Static property callers pass widths derived
from Bytecode.WIDTHS; named operations consult the shared runtime layout vector.
This keeps a runtime metadata query off the existing ordinary-write path.
GET_NAME/SET_NAME/TYPEOF_NAME are
three words; ordinary property operations are four. Getter/setter returns and
sloppy rejected writes must resume at the right successor. Constant keys stay
rooted in the program, and binding objects remain reachable through the frame's
environment chain; scratch operands are borrowed only until callee entry.

Focused acceptance: five target ECMA files pass, all 147 Test262 with files
pass, and Node core passes. A direct executable diagnostic also exercises
inherited method getters, deletion during argument evaluation, captured with
closures, a custom function named eval, accessor get/set/typeof/delete,
primitive boxing and null rejection. It passes without a nested embedding.

At this historical contract-136 checkpoint, nonempty direct eval still required
the embedding path and native-only CALL_EVAL could report unsupported. That
gap was subsequently addressed by contracts 147/148: direct and indirect eval
enter the installed guest compiler, then the normal frame-entry machinery.
Direct eval retains the lexical environment; it is not replaced with indirect
eval. Bare embedders without an installed guest compiler still have their
portable compilation boundary. See the current execution reference above.

First full ECMA observation: 1075 pass / 254 fail (26 timeouts) / four skips,
zero unrun; 549.78 s / 529668 KiB. Six semantic gains, but dictionary partition
8 crossed the ten-second watchdog after its prior 9.87-second pass. The raw
`with_initial_2026_12_01` matrix column retains that failure. The width API was
then refined as described above, preserving ordinary setters' static width.
Focused partitions 7/8 pass in 8237.638 / 9540.832 ms; this does not replace
the full-run failure. The full repeat reports the same 1075/254 (26 timeouts),
four skips and zero unrun, in 554.55 s / 529660 KiB. Partition 8 again times
out (10022.197 ms); a fresh focused baseline passes in 9995.389 ms. The
six semantic gains are retained, but this watchdog loss remains explicitly
recorded in both raw columns, not declared repaired by focused retries.

Broader contract-136 receipts: full Test262 3292/3292, zero failures/timeouts,
327.74 s / 578756 KiB; all fifteen Octane quick correctness groups pass;
all seven standalone program gates and eleven demo/server gates pass with
the source snapshot pathname absent. The bounded GC gate completes 30
audits, 145271 checked edges, 254 property-index audits and 84 embedding
collections, maximum bump 460168 under an 8 MiB cap, without corruption.
Node and js_min core both pass 15 programs / 321 assertions, plus shell
command-line checks and three-context multiplexing. Node, js_min and genuine
self-hosted builds produce bit-identical **8104496-byte** snapshots, SHA-256
`544ef7210ba256a4008b04420f21dcae44f28aabdb4afcf0238f6a973371df1c`.
Build observations: Node 5.29 s / 328888 KiB, js_min 100.42 s / 388456 KiB,
self-hosted 82.91 s / 508968 KiB. Pre-change values: 5.36 s / 336316 KiB,
97.20 s / 383728 KiB, and 83.80 s / 502844 KiB respectively. Snapshot growth
is 43064 bytes (0.53%); js_min time grows about 3.3% in these unpaired runs,
while Node and self-hosted time do not. No fresh Wine/WSH/mishmashvm run or
full-stock Octane performance comparison is claimed by this checkpoint.
