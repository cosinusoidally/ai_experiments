# Compiler scratch ownership cleanup

## Goal and invariant

This cleanup puts root-statement scratch-register lifetime under the compiler
statement list that owns it. It removes a scope wrapper from every recursive
statement compilation and two per-instance method assignments, then replaces
the allocated/free scratch stacks with one reusable register pool and cursor.
It does not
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

## Register pool

`temporaryRegisters` retains register numbers in allocation order, not guest
values or AST nodes. A negative `temporaryRegisterCursor` selects persistent
allocation. The root owner sets the cursor to zero before lowering and back
to negative afterwards. Scratch allocation returns the next existing pool
entry, appending one newly allocated register only when the pool is exhausted.
Releasing a root is constant-time; it does not move entries between arrays.

The old free stack returned registers in their original allocation order:
root completion reversed the allocated list onto a LIFO free list. If a root
used only part of that list, releasing it reconstructed the same order. The
pool cursor encodes that same sequence directly. Persistent allocations can
interleave without entering the pool; block allocation is likewise unchanged.
Thus reuse order, register identities and final frame dimensions must match,
not merely produce equivalent output on a small program.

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

The owner-only intermediate passes full ECMA with all 1333 exact baseline
statuses unchanged: 1102 pass / 227 fail (19 timeouts) / four configured skips /
zero unrun, 495.57 s / 266548 KiB. This is not a memory improvement over the
preceding shared-walker run (503.30 s / 250196 KiB). Its genuine self-build
also reproduces its Node image. Its queued Test262 run was deliberately
terminated at startup when the pool refinement was selected; it is not a
completed suite or a failure/regression receipt. Final acceptance must use
the pool-refinement image, not this intermediate image.

## Pool refinement (45cd37b): initial measurements

The final candidate passes Node core (15 guest programs / 324 assertions and
the embedding/compiler fixtures), and public/consuming comparisons of demos
1--8 plus compiler.js. The updated existing bytecode inspector can select
the bounded policy with `--execution --reuse-temporaries`. Seeded old/new
image comparisons on identical inputs agree on every reported code digest,
word count and frame dimension: compiler.js has 71 programs / 2025 register
slots; demo8.js has 141 programs / 4835 slots. These are compilation
diagnostics, not benchmark execution or a byte-for-byte metadata proof.

Node source build: **6.03 s / 317644 KiB**. Genuine self-build: **84.34 s /
239560 KiB**, with byte-identical output to Node. Preceding shared-walker
measurements were 5.94 s / 325384 KiB and 86.59 s / 256956 KiB respectively.
The self-build peak is 17396 KiB lower (6.8%) with 2.6% less elapsed time in
these serial observations; no universal throughput claim is made.

Image length: **8301576 bytes**. SHA-256:
`6a81f20476679e374d9fcca36f3f4cf8dcdfc222b16c8ecc600242dcb221b037`.
Native contract remains 165. Final-image corpus, Octane, cscript and
mishmashvm gates are still pending; the intermediate ECMA receipt is not a
substitute for them.
