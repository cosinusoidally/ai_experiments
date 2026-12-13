# Compiler scratch ownership cleanup

## Goal and invariant

This cleanup puts root-statement scratch-register lifetime under the compiler
statement list that owns it. It removes a scope wrapper from every recursive
statement compilation and two per-instance method assignments. It does not
change the register allocator, object representation, language semantics,
native kernel, GC policy or snapshot format.

The existing bounded compiler already releases scratch registers only after
a whole root statement. Nested blocks, loops, handlers, switches and replayed
finally bodies must keep their definitions distinct until the CFG packer
processes them. Bindings and preloaded constants remain persistent. Each
nested function has a separate Compiler and separate scratch state.

Previously `compileStatement` was replaced by `compileScopedStatement`, which
saved/restored activity and called a second selected method for every nested
statement, even though only the root call could release anything. Now the
`compile` root loop activates scratch allocation, lowers the complete root
statement, then releases its scratch list. Ordinary recursive lowering calls
the ordinary method directly. Eval selects the completion-aware method once;
its recursive calls still propagate completion values exactly as before.

This preserves the successful root-only policy, rather than returning to
early recycling of nested definitions. A failed compilation is discarded;
there is no new recovery/reuse contract for a half-compiled Compiler instance.

## Acceptance plan

Run heavy jobs serially with the default heap maximum. Keep unchanged tests,
watchdogs, skips and benchmark workloads. Do not modify external corpora,
demos, mishmashvm sources or C code.

1. Node core and consuming/public compiler equivalence on unchanged demos
   and the compiler itself; compare generated execution words and frames
   against the retained image using the existing introspection tools.
2. Full ECMA with exact baseline filename comparison, then full imported
   Test262. Record elapsed time, RSS and all known failures, not just totals.
3. Node/js_min/genuine self-host source-build snapshot identity, both host
   core suites, debug machine-code identity, bounded structural GC and all
   snapshot/executable application/program acceptance checks. Remove actual
   packaging inputs before executable application checks.
4. Full fifteen-group stock Octane run, including Mandreel and RegExp. Record
   individual correctness markers, scores, time and RSS; run fresh adjacent
   controls if an apparent regression needs attribution.
5. Confirm Microsoft cscript in the supplied Wine prefix, construct a fresh
   source snapshot and package Win32 under cscript, comparing both outputs
   byte for byte with Node/js_min/self-build. Monitor the actual cscript
   process high-water RSS and swap, with the existing low-memory guard.
6. Clean full mishmashvm bootstraps in its original checkout on Linux and
   Wine. Preserve generated outputs, compare all eight object hashes against
   the established goldens, restore any substituted Windows shell, and run
   bounded SDL/input tests including test(16). Stop on hash inconsistencies.

Results below must distinguish completed gates from pending ones. The
preceding broad receipts in frontend-throughput-cleanup.md do not validate
this candidate automatically. No speedup or memory reduction is assumed.

## Initial checks, 2026-12-13

- Node core: 15 guest programs / 324 assertions plus compiler/embedding
  fixtures pass.
- Public versus consuming compiler comparison with temporary reuse: demos
  1--8 and compiler.js agree.
- Full ECMA and candidate source build started. Remaining gates pending.
