# Call argument ownership cleanup

Design checkpoint, 1 January 2027. This is a proposed follow-on cleanup, not
an accepted performance result or a new public embedding API.

## Current duplication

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

## Candidate boundary

1. Resolve/validate a register-list descriptor once. Compiler-created immutable
   integer lists remain integer lists; mutable tagged lists retain their
   compatibility validation. Do not create a cached expanded copy.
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

## Validation

Use the unchanged ECMA descriptor files for the targeted measurement. Existing
core/embedding, legacy arguments, apply/bind/constructor and structural-GC
coverage supplies semantic/lifetime checks; do not add a collection of opcode
microtests. Compare exact full ECMA passing sets, imported Test262, all stock
Octane groups, demos/servers, five-host build identity, debugger consumers and
clean original-tree Linux/Windows application bootstraps in the final frozen
cycle. No external test/demo edits, timeout changes, new skips or larger heap.
