# Legacy function declarations under with

Status: COMPLETE for the requested compatibility change and the validation
scope listed below. **Two new ECMA passes, zero lost baseline passes**.
Final native contract 155; no tests remain running. Full ECMA/Test262 receipts
precede the predecode-only correction; identical default-mode native code and
the final native/core/build/application checks are explicitly recorded below.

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
change is required by the declaration fix (initial native contract 154).
Ordinary declarations retain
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

## Predecoded-operand bug found by broader native validation

The expanded existing integration passes portable and ordinary native modes,
but initially fails native predecode mode. This is retained as a caught failure,
not treated as passing core acceptance. The original core runner printed only
an opaque guest object; it now formats guest error fields and operand mode.

ENTER_WITH, GET_NAME_RECEIVER, dynamic/global lookup fallback, SET_NAME,
TYPEOF_NAME and the non-own global-store path used the global bytecode-offset
scale accessor even though the schema leaves their operands as register
indices. Replacing those sites with instructionRegisterCellAddress lets the
canonical opcode/operand schema choose the representation at compile time.
GET_LOCAL/SET_LOCAL also use that accessor for explicit schema ownership.
Remaining legacy-scale sites were audited: they belong to families whose
register operands are actually predecoded. No run-time representation branch,
new opcode or physical heap assumption is added.

Native contract is now **155** to reject stale code-only predecoded caches;
standalone file format remains unchanged. Focused native predecoded integration
passes after the correction. Final Node core, including the expanded integration
in all three configurations, passes **15 programs / 324 assertions**. Final
Node build is **6.28 s / 318692 KiB**.

All **820597 default-mode native code bytes compare identical** to the image
used for the full 1092-pass ECMA and 3292-pass Test262 runs above. Those runs
are not relabeled as runs of the later cache contract. Final js_min core and
build/application validation continue serially.

## Final native core and build identity

Final js_min core passes **15 programs / 324 assertions**, including the
expanded object integration in ordinary and predecoded native modes and the
existing kernel/embedding/GC checks: **278.57 s / 272940 KiB**, exit zero.
The previously caught predecode failure is fixed, not skipped.

- Final Node source build: **6.28 s / 318692 KiB**.
- Final js_min source build: **105.47 s / 297504 KiB**.
- Genuine final-image self-build: **85.99 s / 274908 KiB**.

All three outputs compare byte for byte, SHA-256
326440be5ceb98cf9563c9d06e32af08c0ea4deffa544d571d41db94a3dd8155.
These are single-run measurements, not a claim of a universal performance
gain. The existing js_min binary was used with LD_LIBRARY_PATH, not rebuilt.
No C source was changed; the unchanged js_runner loader was compiled for
the two-launcher application acceptance harness. Application checks follow.

Final bounded application matrix passes **22/22 outcomes**: Demo1–8 and
net.js/node_web.js/node_hello.js through both loader and executable. The
disposable packaging snapshot is deleted before the executable phase; image
bytes remain unchanged. Demo8 exercises garage and free-drive autopilot. These
are bounded checks, not long stability soaks. Receipt: artifacts/with-apps/.
Structural GC and the final quick Octane sweep continue serially. Earlier
full-stock/cscript/mishmashvm receipts remain results of the preceding source
checkpoint, not relabeled as fresh validations of this change.

## Final remaining gates

- Structural GC passes **30 audits / 164187 edges**, including 254 property
  index and 57 binding-index audits, 86 embedding collections, maximum bump
  524008 bytes against the 8-MiB cap: **39.74 s / 177408 KiB**, exit zero.
- All **15/15 quick Octane groups pass**, each in a fresh serial process,
  including Mandreel, CodeLoad, zlib, Typescript and RegExp. These are
  correctness receipts, not new full-stock scores. Receipts: with-quick-*.log.
- The final Win32 executable passes both unchanged target files under Wine:
  scope-001.js **66.000 ms**, 10.2.1.1.6.js **44.003 ms**, zero failures/skips,
  process **27.40 s**, exit zero. It runs directly from artifacts/; no original
  shell or mishmashvm file is substituted or modified for this check.

No Date/Unicode implementation, external corpus, demo or C source changes
were made. Full-stock Octane, cscript and mishmashvm bootstraps were not rerun
for this change; their preceding checkpoint reports retain their actual scope.
The with_declarations_2026_12_11 matrix column preserves every file's full-run
outcome; the two new Node-passing compatibility files are not hidden behind
numerical offsets from guest-only passes.
