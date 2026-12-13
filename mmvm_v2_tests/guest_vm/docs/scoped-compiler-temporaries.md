# Scoped compiler temporaries

## Goal and current status

Current implementation follow-up: [compiler scratch ownership](compiler-scratch-ownership.md).
The root-only policy below is retained, but its per-recursive-call scope
wrapper and allocated/free stacks have been removed. The root list owns a
single reusable register-number pool and cursor. This page retains the
rejected nested-recycling experiment and its measurements as history.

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

## Rejected nested-recycling experiment

The execution compiler already reuses statement temporaries, but previously
released them only after a root statement. An entire block, loop or try
statement therefore retained the temporary slots of all its child statements.

The initial experiment made each recursive statement record a mark in the compiler's existing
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

## Initial experimental evidence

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

## Root-scope refinement, 13 December 2026

Fresh paired controls reproduce a Typescript RSS increase with aggressive
nested recycling: **326848 KiB** versus retained **308328 KiB** (score
1504 versus 1472). Small raw compiler counts did not predict final allocation
behaviour. For Richards, the experimental compiler emits the same instruction
and MOVE counts but uses **400** register slots across 39 programs versus
retained **388**. Early reuse creates multi-definition virtual registers that
the conservative packer must pin; those slots cannot participate in its
single-definition lifetime proof and may retain references until frame exit.

At this intermediate checkpoint the scope-management helper was retained,
but only the root owner released
scratch slots. Nested statements keep their definitions distinct for packing.
No benchmark-specific branch, extra compiler option, skipped analysis or GC
threshold change is introduced. Persistent bindings/constants remain private.
The separate distinct-definition embedding policy is unchanged.

This refinement reproduces **every Richards instruction word and frame
dimension** of the retained compiler (39 programs, 388 registers). Its
Typescript result is **1472 / 96.98 s / 308808 KiB**, close to retained
**1472 / 97.24 s / 308328 KiB**, rather than the experimental extra 18 MiB.
The Node core suite passes. Full corrected-checkpoint gates subsequently
completed and are recorded in [the frontend throughput worklog](frontend-throughput-cleanup.md).
Earlier whole-suite results apply to the nested-recycling experiment, not
automatically to the refinement. The later pool cleanup has its own
acceptance receipts in the scratch-ownership page linked above.
