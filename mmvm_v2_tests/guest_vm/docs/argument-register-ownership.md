# Call argument ownership cleanup

Implementation checkpoint, 1 January 2027, candidate native contract 194.
Focused validation is in progress; this is not broad acceptance or a new
public embedding API.

## Previous duplication

Compiler-created call-site register lists already use immutable INTEGER_VECTOR
records. Native execution nevertheless materializes and retains a second,
tagged VALUE_VECTOR through `integerVectorExecutionCache`. Intrinsics then
either use `programArgumentCellKernel` or decode that private tagged layout
themselves, including repeated tag-validation loops. Ordinary callee entry
and borrowed original-argument reads also assume that execution copy.

The copy is an implementation convenience, not JavaScript-observable state.
Its existence ties consumers to one physical representation and adds traced
allocations at first use. Mutable descriptor arrays supplied through existing
embedding/forwarding paths are a different protocol and must stay supported.
Actual argument values, apply arrays and register-index lists must not become
interchangeable merely because all currently have vector-shaped storage.

## Implemented boundary

1. Resolve/validate a register-list descriptor once. Compiler-created immutable
   integer lists remain integer lists; mutable tagged lists are validated
   and normalized into an invocation-owned packed list. Do not attach a
   cached expanded copy to program metadata.
2. Use one named register-index reader and the existing argument-value-cell
   reader. Replace handwritten descriptor offsets/tag decoding in intrinsics
   with those interfaces. Length comes from the common vector length field.
3. Callee entry and borrowed original-argument lookup consume the same
   resolved descriptor. Ownership remains with the program/caller graph;
   no interior cell address survives a callback or collection.
4. Keep apply/value-list semantics separate. Holes, mapped arguments, receiver
   normalization, duplicate formals and strict/sloppy lifetime rules do not
   change. Constructor and bound-call forwarding use the same readers.
5. Existing cache-layout words may remain zero/reserved during the cutover;
   do not unnecessarily change the snapshot record format or remove tracing
   support required by an older self-hosting seed.

This aims to remove a representation and duplicate decoding, not introduce
another call fast path, tune assembly, add a JIT or specialize a workload.
Code should become shorter and consumers easier to read. CPU benefit is not
assumed: measure the dictionary workload and ordinary benchmarks, retain
only a design with decent performance, and preserve build/GC/debug behavior.

All resolved register lists have one representation, INTEGER_VECTOR. Native
callers use the existing named `integerVectorValue` accessor and
`programArgumentCellKernel`. The checked `frameIncomingArgumentCell` uses
`Records.integerVectorValue`; its native counterpart uses the corresponding
kernel field accessor. No separate polymorphic index-reader algorithm or
lazy-compiled record-reader service is necessary. Compatibility validation
and normalization happen at `argumentRegisterVectorKernel`, not throughout
the consumers.

The legacy integer-vector execution-cache word is kept zero in new records
and still traced/read by compatibility inspectors. Its layout is not repurposed.
Temporary bound/apply value banks remain tagged value vectors; their register
lists and forwarded tails are packed integer vectors. No source-level syntax or
JavaScript argument semantics changes. Date's existing argument consumers
are adapted to this boundary without adding Date features.

The intermediate 190 version was 265 net lines smaller than contract 189.
It retained two representations behind a common reader; the final boundary
normalization above is simpler. Its rebuilt snapshot had zero expanded
argument views (contract 186's seed has 43 views, 2248 bytes), shrinking from
8608256 to 8595304 bytes. That modest seed measurement is not a claim of
large runtime RSS savings. Its direct Node core, snapshot construction and
executable hello passed, but its targeted dictionary run gained no files:
partitions 1--6 timed out and 7--8 passed. Adjacent no-watchdog partition-6
diagnostics were 10854/10612/10766 ms on 186/189/190, all semantically
complete; these are not normal-watchdog acceptance passes. Candidate 191
is being rebuilt/tested separately; it does not inherit those results.

Candidate 191 subsequently passes direct Node core (15 programs / 376
assertions), fresh snapshot construction and executable hello. Its seed is
**8579984 bytes**, with **864248 kernel bytes**, versus contract 189's
8608744/866072. This is a modest footprint reduction, not an asserted broad
CPU gain. The full executable queue begins at 02:38 UTC on 1 January against
the exact contract-186 baseline. Snapshot SHA-256:
`f90cff4d51a8b280fbe0a4726bb7bcb45dba1db3d1f593be981cab631b527f98`.

## Adoption, not invocation: 192 forward correction

The complete 191 queue is **not accepted**: four previously passing ECMA
files time out, stock benchmark resources worsen, and self-build RSS rises.
See [the complete results](ecma-general-recovery.md#complete-191-executable-queue-rejected-0238--0319-utc).
The missing ownership boundary is explicit in the source: noncompact runtime
registration still chooses ARRAY metadata, and self-hosted adoption installs
call lists through the ordinary constant setter. Consequently the new call
boundary repeatedly packs compiler-produced lists as if they were mutable
embedding inputs. Keeping readers simple does not justify that allocation.

192 normalizes argument-only compiler metadata during both registration and
adoption, independent of compact-storage policy. `Bytecode.argumentOnlyConstants`
owns the existing classification: CALL/CALL_EVAL/CONSTRUCT list constants
qualify unless also read by CONST. Runtime registration delegates to it;
the compiler exposes the same function to self-hosted adoption. There is one
classification implementation (the initial 192 version scans each program once),
not a code scan for each constant or invocation.

The private builder ABI adds
`__guestVMProgramSetArgumentList(callable, constantIndex, registerList)`:

- Input is verified dense integer register metadata, not an ordinary value
  constant. Each register must be within the target program's register bank.
- Resolve constant storage and reserve/construct the packed list before
  publication. No native collection/callback occurs mid-construction; a failed
  reservation retries the unchanged builder instruction.
- Publish the packed reference and invalidate the program register template.
  The portable adapter resolves constant storage before creating an otherwise
  unrooted packed result, so a later expansion cannot collect that result.
- The source descriptor array remains separate. A constant also used as a
  JavaScript value keeps the ordinary setter/reference semantics, including
  its mutable compatibility path. No public JavaScript array is frozen.

The native interpreter implements the builder operation directly. The callback
in Runtime defines the portable adapter contract, not a host-VM language
dependency in standalone execution. Stable intrinsic IDs are appended, never
renumbered, and the record/snapshot layout is unchanged.

Initial 192 checks pass direct Node core, source build and executable hello.
A four-file regression retest restores FunctionObjects (8799 ms) and the huge
JSON array (7365 ms), but dictionary 6/8 still time out in that combined run.
An adjacent single-file partition-8 control passes on both retained 186
(8191 ms) and 192 (7921 ms). These are focused observations, not acceptance.
The final frozen 192 executable queue begins at 10:17 UTC against the exact
1228-pass contract-186 baseline, with no timeout or scope changes.

## Validation

Use the unchanged ECMA descriptor files for the targeted measurement. Existing
core/embedding, legacy arguments, apply/bind/constructor and structural-GC
coverage supplies semantic/lifetime checks; do not add a collection of opcode
microtests. Compare exact full ECMA passing sets, imported Test262, all stock
Octane groups, demos/servers, five-host build identity, debugger consumers and
clean original-tree Linux/Windows application bootstraps in the final frozen
cycle. No external test/demo edits, timeout changes, new skips or larger heap.

## Measured follow-up: bound the classification workspace

The full 192 queue reveals a Mandreel loading regression. A late native
profile spends 93% of CPU in property lookup; read-only guest-frame samples
at 85 and 90 seconds both locate `argumentOnlyConstants` at bytecode PC 142.
The helper creates an `ordinaryValues` dictionary for every CONST, merely
to subtract that set from the much smaller call-metadata candidate set.
This duplicates a large generated constant pool in an unrelated dictionary.

The forward correction keeps only candidates: first scan calls, then scan
CONST instructions and delete any matching candidate. A mixed constant is
excluded whether its CONST appears before or after the call. Both adoption
routes still use the same classifier; no corpus detection, persistent cache,
special compiler mode or additional semantic representation is introduced.
The two linear scans replace an unnecessarily large transient dictionary.

Full stock Mandreel completes again: score **354**, **148.66 s / 395992 KiB**.
The accepted 186 observation is 341, 128.21 s / 377284 KiB. Thus scored
execution recovers, but loading/RSS still require attention; this is not a
complete resource acceptance. The previously interrupted attempt and all
full-queue results remain in [the recovery report](ecma-general-recovery.md).

Separately, the descriptor diagnostic has an allocation retry cliff. Both
images execute 68276100 measured bytecodes; counter-enabled 186/192 runs
take 7267/37343 ms and 708/175471 entries. Counter-free workers with the
same 67 shared harnesses take 5483 ms / over the diagnostic 20-second limit.
Counters perturb collection policy, so they are not acceptance timings.
The extended existing opt-in allocation log shows repeated 96-byte and
56-byte requests at one CALL PC/frame, matching a message-bearing error
object and lexical catch environment. The separate allocate/error/unwind
sequence must be treated as one exception-entry allocation transaction,
not fixed by increasing the watchdog or heap. The subsequent 193
[exception-entry transaction](exception-entry-transactions.md) fixes that
cliff and restores the complete accepted ECMA passing set.

## Indexed membership, not a property dictionary

The complete 193 run restores the accepted ECMA passing set and all stock
Octane groups, but Mandreel still spends 572 seconds in total despite normal
scored execution. Reducing the dictionary to candidates is not enough when
its optional property hash cannot be allocated. This frontend workspace is
keyed by nonnegative constant numbers, not arbitrary guest property names.

194 uses the existing `PagedTable(true)` for zero/one membership. CALL-family
operands set their constant index to one; a subsequent CONST scan clears a
matching entry. Both consumers use `get(index)`. Pages remain bounded and
sparse, with unboxed integer storage where the host supports it; ordinary
constants do not allocate pages merely to record their absence. There are no
transient decimal string keys, hash dependency, new heap record type,
compiler provenance flag, extra verifier walk or special workload branch.
Mixed mutable constants and unknown-width fallback keep their existing policy.

Full stock Mandreel now completes in **117.28 s / 384004 KiB**, score **357**,
versus the accepted 186 observation of 128.21 s / 377284 KiB. RSS remains
about 6.6 MiB higher, not a claimed reduction against that baseline. The
193/194 native kernel payloads are byte-identical, 865720 bytes: this changes
the data structure used by guest-executed frontend code, not machine-code
instruction selection. Portable/core and complete gates follow separately.

The VM's general optional-property-index behavior under pressure is still an
architectural limitation. Using the right representation for private integer
metadata does not claim to fix arbitrary large guest dictionaries.
