# Heap-owned continuations at native budget yields

Implementation plan, 1 January 2027; not completed acceptance.

The 194 snapshot phase passes all gates, but executable dictionary partition 6
hits the unchanged watchdog. The full failed filename result is preserved.
The next cleanup targets an ownership boundary, not corpus scope or limits.

## Existing cost

`Execution.resume` calls `synchronizeNativeFrames` after every native slice.
That can adopt a program, copy its bytecode and build environment metadata
simply to return a budget result. `result` then walks and republishes those
frames. The native heap already contains the continuation and its context
roots. A diagnostic partition-6 run executes 154844078 measured bytecodes in
1582 native runs: 8378 ms native execution, 12282 ms total. Recorded frame
synchronization is 361 ms; this does not attribute all remaining time to
synchronization, and opcode profiling changes collection behavior.

## Intended ownership

- Keep one numeric native continuation frame at a budget yield. Resume from
  that heap frame without adopting a program/environment mirror first.
- A native-running lease reads the engine's current frame for collectors and
  diagnostics. Publish the input frame before entry-side allocation, so the
  engine never exposes a previous execution's frame during that lease.
- Native frame/context records remain authoritative. A budget result must not
  republish stale mirror contexts or spill stale register arrays.
- Materialize a frame view only for a semantic/host-call boundary, explicit
  inspection, exception handling, snapshot serialization or abort. Keep the
  existing portable semantics; do not add another interpreter backend.
- Root traversal follows the authoritative native frame once, which traces
  its callers/environments/registers. Preserve embedding-only constructor
  receiver roots separately; do not turn stale environment mirrors into roots.
- Mirror reuse must validate the canonical program identity without
  dereferencing an old program's potentially reclaimed heap record. Native
  frame addresses can be reused for different invocations.

## Required checks

Audit all Execution.frames consumers, including context selection, legacy
function introspection, root verification, diagnostics and snapshot entry.
Preserve constructor returns, cross-context roots and abort cleanup. Use the
existing core/context/embedding and bounded structural-GC tests before full
passing-set checks. Compare the unchanged descriptor workload and build
performance; remove no watchdog or instruction cap. All broader Linux,
Windows/cscript, application and build-identity gates still need completion
on the final source. This plan does not claim a measured speedup in advance.
