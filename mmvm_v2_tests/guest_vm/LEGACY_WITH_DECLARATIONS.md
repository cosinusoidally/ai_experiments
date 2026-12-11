# Legacy function declarations under with

## Scope and approach, 2026-12-11

Compatibility targets requested explicitly, with Date and Unicode postponed:

- ecma_5/Function/10.2.1.1.6.js
- ecma_3/Function/scope-001.js

Both pass the fresh direct-Node reference. Before the fix, the first throws
TypeError calling an undefined declaration; the second reports ten failed
scope/lifetime observations. External corpus files remain unchanged.

Variable-name collection already traversed with bodies, but function
instantiation deliberately stopped at with, and FunctionDeclaration statements
emit no executable code. Thus declarations either remained undefined or an old
global declaration stayed in place instead of capturing the entered scope.

The compiler now instantiates each with body's collected declarations after
ENTER_WITH. Nested with statements instantiate at their own entries, so their
closures capture the correct live object-environment chain. Closure creation
uses the ordinary MAKE_FUNCTION path and existing GC-traced environments.
One shared declaration emitter handles ordinary and with-entry instantiation.

Publication is separate from capture: the enclosing activation's variable
scope supplies the destination binding, with lexical depth accounting for
intervening with/catch scopes. Global declarations publish globally, not to
same-named properties of the with object. Local-name collection also traverses
with bodies. Sloppy eval retains the existing live-name publication policy
for its caller-owned variable environment; this change does not claim a new,
complete ES2015 Annex B block-function implementation or let/const support.

No new opcode, native ABI, C code, host-language semantics or test-budget
change is required. Native contract remains 154. Ordinary declarations retain
their previous scope-entry policy. With-free statement compilation adds no
declaration scan; with-specific work runs only while compiling with statements.

## Focused working point

- Both original files complete through the portable guest diagnostic.
- Fresh direct Node: **2/2 pass**.
- Native standalone ordinary ECMA runner: **2/2 pass**, 93.752/62.911 ms;
  process 19.12 s / 177408 KiB, exit zero. These are two newly passing target
  files, not a claim of a new complete-suite count.
- Node core: **15 programs / 324 assertions** and existing integration pass.
- Existing object-operations integration adds one end-to-end closure factory
  exercising independent escaping with environments, local publication and
  preservation of a same-named object property. Standalone integration passes.
- Node source image build: **6.41 s / 326272 KiB**, exit zero. Single-run
  timing is not a controlled build-performance comparison.

Full-suite and broader native/build validation follow serially. Raw receipts
and generated images remain ignored under artifacts/with-*.

## Full ECMA result

Full UTC executable run: **1092 pass / 237 fail (20 timeouts) / four skips /
zero unrun**, 1333 selected / 1329 executed, **497.09 s / 341284 KiB**.
Comparison of every filename establishes **exactly the two requested gains,
zero losses, no other status changes** versus the accepted 1090-pass baseline.
Dictionary partitions 7/8 pass at 7764.235/9527.487 ms. No watchdog or skip
change was used. The outcome matrix appends with_declarations_2026_12_11.
Node overlap is now 1058 common, 160 Node-only, 34 guest-only and 77 common
failures. These counts use the recorded whole-Node baseline; the two targets
were additionally rerun directly under Node for this change.

Full Test262 also passes **3292/3292**, zero failures/timeouts/unrun, exit zero:
**315.57 s / 303140 KiB**, harness 314950.552 ms, tests 294146.373 ms. The
imported manifest, harness, instruction limits and strict/sloppy policy remain
unchanged. Native core/build/application acceptance remains in progress.
