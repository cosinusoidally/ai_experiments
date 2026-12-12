# Scoped compiler temporaries

## Goal and current status

Work started 12 December 2026, following the contract-165 execution work.
The accepted ECMA baseline is 1102 passes, 227 failures (19 timeouts), four
configured skips and zero unrun. The goal remains additional Node-parity
passes without changing the corpus, timeout policy or language semantics.
Date and Unicode remain deferred. This document records an experiment until
the full regression gates have completed; focused passes are not matrix gains.

The current dictionary CPU sample attributes 9.6% to frame entry and 8.4% to
bytecode-call setup. Frame entry copies the program's register template, so
unnecessarily reserved scratch slots cost both memory and initialization.
This is not evidence that all dictionary time is spent copying registers.

## Ownership model

The execution compiler already reuses statement temporaries, but previously
released them only after a root statement. An entire block, loop or try
statement therefore retained the temporary slots of all its child statements.

Each recursive statement now records a mark in the compiler's existing
temporary stack. It may allocate/reuse scratch registers above that mark.
After emitting the statement it returns only those slots to the free stack.
Parent-owned slots remain reserved until the parent finishes. Thus a loop's
iteration state, switch discriminant, pending return value and finally
completion state cannot be overwritten by the scratch slots of a child.
Bindings and preloaded constants still use persistent registers. Source
evaluation order, instructions, exceptional transfers and source locations
retain their semantics; register operands and frame dimensions can change,
as can the opportunities exposed to subsequent conservative packing passes.

`compileScopedStatement` wraps either the ordinary or eval-completion-aware
statement body. Recursive statement compilation uses the same wrapper in
both modes. No source-name-based special case, speculative liveness claim,
native instruction, host callback or new guest-heap record is introduced.
The later conservative register packer remains responsible for its existing
single-definition, basic-block-local transformations.

## Initial evidence

Compiling the unchanged dictionary support file with old and new compilers:

- 70 programs in both cases.
- Total register slots: 1088 before, 1010 after.
- Main `_runSinglePropertyPresentTest`: 94 slots before, 66 after.
- Node core suite: 15 guest programs, 324 guest assertions, plus existing
  embedding, compiler, memory and native-backend fixtures pass.
- Focused dictionary partitions 6–8 pass, but partition 6 is still close to
  the watchdog (9895 ms). Partitions 1–5 and the large-switch eval still time
  out. This does not yet establish an additional full-suite pass or speedup.

Those slot counts apply to the bounded-temporary compiler policy used by the
standalone bootstrap frontend. They do **not** describe the embedding's native
compiler policy in `executionCompilerOptions`, which retains distinct virtual
definitions for later packing. That policy produces 903 slots across the same
support file, with 49 in the main function (better than scoped reuse's 1010/66).
The experiment does not change that policy. Smaller bootstrap frames must not
be presented as smaller dictionary execution frames or a measured speedup.

## Required gates

Measure completed diagnostics, not only watchdog-limited results. Validate
full ECMA statuses by filename, full Test262, both core hosts, structural GC,
cross-host and genuine self-build identity/performance, bounded application
and program matrices, and stock benchmarks. Do not replace current results
with older contract-165 evidence. Retain failed experiments and memory/time
caveats. Generated images, logs and profiling sidecars stay in artifacts.
