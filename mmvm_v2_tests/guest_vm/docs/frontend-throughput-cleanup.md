# Frontend throughput cleanup, 12 December 2026

## Scope and acceptance

This follows the validated native-contract-165 execution checkpoint. Native
record layouts and generated interpreter code are unchanged; the work is in
the ordinary ES3-compatible parser/compiler and its compiler-owned buffers.
The `batch166` artifact stems are experiment identifiers, not a claim that
the native contract has changed. Baseline ECMA is 1102 pass, 227 fail (19
timeouts), four configured skips and zero unrun. Compare exact filenames,
not only totals. Date/Unicode, external tests and demos remain unchanged.

The first goal is the remaining ordinary execution-timeout cases. A completed
diagnostic without a watchdog is not a passing default suite test. Broader
regression gates, including build performance, are required before acceptance.

## Measurements and architectural changes

The initial dictionary sample still shows frame entry/call setup as material
costs. [Scoped statement ownership](scoped-compiler-temporaries.md) reduces
scratch slots for the bounded bootstrap compiler. The embedding's distinct-
definition policy remains unchanged because it packs that workload better.

The large-switch test `ecma_3/Statements/regress-444979.js` contains a generated
case with 64000 update statements. Inner-engine CPU sampling misses most of
its cost: the self-hosted embedding compiles eval through the outer guest VM.
Outer guest-stack sampling identifies parser, emitter and register-packing
frames. No host Node language engine executes the test. Threading is unused.

Completed retained-control diagnostic: **13615.205 ms**. The early parser/
scoped-temporary candidate takes 13034.063 ms. Detailed phase measurements
then locate about 3.17 s in parsing, 7.85 s in lowering/optimization, 1.10 s
in verification and 0.19 s in registration. Child phase measurements are
inclusive: do not add optimizer time to lowering time.

The resulting changes are:

- Parser dispatch selects the current token's lexical class before testing
  statement keywords or member/call suffixes. Identifier-led statements no
  longer call every keyword predicate. Grammar/strictness/regexp decisions
  are unchanged; there is no test-pattern recognizer.
- `Compiler.emit` uses fixed operands and the shared opcode width schema.
  It emits directly into its owned word buffer, adjacent to source-location
  recording and patching. It does not instantiate a variadic Arguments
  object and send it through TypedArray.set per instruction. WordBuffer still
  owns growth and general bulk appends/copying; there is no duplicate fixed-
  instruction write implementation. Packed and ordinary-array output share
  the producer path. Compiler.emit is an internal compiler operation, not
  the embedding execution API.
- The shared basic-block layout supplies sorted starts as well as its
  deduplicated map. Sequential analyses use a boundary cursor, while integer
  block construction iterates starts directly. The handler/with boundary
  policy remains shared; no exceptional-edge proof is relaxed. This change
  alone has only a small measured effect and is not advertised as a large win.
- Variable/local/function declaration collection shares one statement-only
  walker instead of three duplicated traversals. Script compilation requests
  both outputs together. Strict/sloppy eval supplies a private declaration
  summary as compile's third argument, avoiding a rescan after scope setup.
  With bodies contribute variable names but do not hoist their function
  objects out of the live object environment. Nested function bodies retain
  their own declaration environments; ordering and name deduplication stay
  unchanged. The summary is not stored in the executable program or guest
  heap format. Public compile callers need not supply it.
- The existing optional eval phase diagnostic now reports bytecode optimizer
  and register-packer child times. It adds no normal execution instrumentation.

## Candidate diagnostic results

The final candidate's instrumented diagnostic completes in **11596.904 ms**,
14.8% below the uninstrumented retained diagnostic. This is not an adjacent
instrumentation-matched throughput claim; confirm with normal corpus runs.
The unchanged instruction count is **706252**; compiled word count **1024095**,
constants **14**, registers **16** across the two evals. Phases:

- Parsing: 3197.114 ms.
- Lowering (including optimizer): 6278.057 ms.
- Bytecode optimizer (child): 3581.509 ms.
- Register packing (optimizer child): 3193.740 ms.
- Verification: 1082.097 ms.
- Registration: 192.642 ms.

The core Node suite passes, including all 15 guest programs / 324 guest
assertions and existing memory, embedding and native/backend fixtures. Node
source build: **5.48 s / 316280 KiB**, versus prior 5.63 s / 317312 KiB.
The full corpus and broader gates are pending; no new ECMA pass is claimed.

## Remaining work

The large eval still exceeds ten seconds. Register analysis is now a major
remaining cost; any further change should preserve its conservative
exception/lifetime proofs rather than skip packing or increase timeouts.
Porting the analysis's bounded integer workspace to the shared kernel dialect
is a possible next architectural step, not implemented in this checkpoint.
First finish the full current regression gates and record actual gains/losses.
