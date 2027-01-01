# Heap-owned continuations at native budget yields

Implemented candidate contract 196, 1 January 2027; not completed acceptance.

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

## Implemented boundaries

`Execution.nativeContinuationFrame` holds the suspended heap frame;
`nativeRunning` scopes native entry and its immediate bookkeeping.
`nativeFrameRoot()` reads the engine frame during that lease and the saved
continuation otherwise. NativeInterpreter publishes its input frame before
any entry-side allocation. Its existing low-level run signature is retained;
program/context metadata arguments are not needed to resume a heap frame.

Budget exits update instruction accounting and return without constructing a
frame view. `result`/`spillFrames` do not overwrite heap-owned contexts or
registers. The shared root visitor traces the continuation frame, which owns
its real callers, environments and values, plus embedding-only constructor
receivers retained by boundary frames. It does not root retired native frame
or environment mirrors. No heap schema or native opcode is added.

`materializeNativeFrames()` is used by semantic exits, exception handling,
abort, execution inspection and snapshot serialization. Legacy context/caller
introspection and debug frame-mark verification also request it. Raw native
stack sampling remains a read-only heap view without decoding whole programs.
`frameMirrorMatches` checks the current canonical program identity instead of
dereferencing an old mirror's potentially reclaimed program address. Reused
mirrors still refresh all invocation-specific environment/context/PC fields.

## Working-point evidence

- Portable core: 15 programs / 376 guest assertions and integration checks.
- Matched counter-free, full-harness descriptor partition 6: **9419 ms**, same
  154844079 total instructions. This is a diagnostic completion under its
  20-second bound, not the normal watchdog passing-set verdict.
- Counter-enabled diagnostic: **11917 ms**, 154844078 measured bytecodes,
  1582 measured runs; native 8401 ms. Frame synchronizations fall from
  **1600 / 361 ms** to **53 / 13 ms** (including preparation). Total time
  improves from 12282 ms, about 3%; do not claim the removed mirror work
  accounted for the entire nonnative gap or a large overall speedup.
- Supplementary snapshot/executable matrix: **14/14 outcomes**. Structural
  GC on each launcher passes 30 audits, 168523 edges, 425 property-index and
  57 binding-index audits, 86 embedding collections, 8-MiB cap, maximum bump
  514664 bytes. These counts describe the checked graph, not a frozen schema
  assertion. FFI, frontend/net compilation, native dependency/demo8 I/O and
  the multiplexed three-context example also pass with input snapshot deleted
  before the executable half.

Receipts: `artifacts/parity195-{node-core,dict6-run,dict6-counts}.log` and
`artifacts/parity195-programs/`. Full ECMA/Test262/Octane/demo, cross-platform
and genuine source-build identity/performance remain pending. The failed 194
executable pass set stays recorded; it is not replaced by these focused checks.

## Scalar scheduler handoff

The private `NativeInterpreter.runFrame(frame, budget)` returns the exit kind
and leaves all result fields in the engine record. Execution reads instruction
accounting there and resumes a budget continuation directly. Only a semantic
exit needs `describeRunResult(reason)` and a materialized frame view. The
existing low-level `run(frame, program, budget, context)` delegates to those
operations and still returns a new result object whose fields callers may
retain. No result object is silently reused or exposed as a mutable cache.
The pointed-to guest cells retain their existing lifetime rules.

196 portable core passes 15 programs / 376 assertions. Counter-free full-harness
partition 6 completes in 9699 ms; the counter-enabled observation is 11995 ms
with unchanged measured bytecodes/runs and 53 synchronizations / 12 ms. This
does not establish an extra speedup over 195's 11917 ms. Structural GC passes
the same bounded audits, edges and collection counts. Genuine source rebuilding
is byte-identical, **90.15 s / 200368 KiB**; 195 also rebuilt identically at
90.66 s / 215264 KiB. Neither is full-suite/platform acceptance. Receipts use
the `artifacts/parity196-` prefix.

The subsequent full default-watchdog executable ECMA preflight fails its
passing-set gate: 1226 pass / 22 fail, including 16 timeouts, 85 configured
skips and zero unrun, in 445983 ms. Function-constructor case
`ecma/FunctionObjects/15.3.1.1-3.js` and dictionary redefinition partition 6
lose accepted-186 passes to the unchanged watchdog. The complete filename
matrix is retained in `standalone196_2027_01_01`; focused diagnostic passes
above do not supersede this result. Further broad acceptance is pending a
forward correction, not a timeout increase.
