# Remaining historical ECMA Node parity work

## Scope and measurement (2026-12-01)

The target is the exact Node-passing file set in ECMA_TEST_RESULTS.tsv, not
equal totals. Date and Unicode implementation are postponed. Directory names
are not feature classification: Expressions/11.2.1-1 and TypeConversion/9.4-1
and 9.4-2 fail Date assertions, and the builtin receiver test mixes Date with
other classes. Four additional Date files live under Exceptions.

The contract-136 reference has 50 Node-only files outside Date/extensions
directories. Fresh serial reproduction of those 50 reports 50 failures,
including 14 watchdogs, in 162575.100 ms. Receipt: ignored
artifacts/parity-outstanding.log. No corpus, default timeout or harness changes.

## Implementation order

1. Shared parsing/RegExp escape correctness, global object references and eval
   declaration ownership. Preserve ordinary own-data global fast paths; route
   inherited/accessor/rejected writes through normal property operations.
2. Function binding ownership, declarations, and indirect-eval realms. Separate
   standard semantics from optional legacy introspection and newer syntax.
3. Numeric property enumeration and JSON serialization, retaining insertion
   order for ordinary string keys. Do not weaken assertions or special-case
   expected JSON text.
4. Profile the remaining resource failures: descriptor partitions, large JSON,
   large source eval, and large replacement results. Improve shared algorithms
   rather than increase limits or recognize test inputs.
5. Full ECMA exact pass-set comparison, Test262, core on both hosts, bounded GC,
   demo/server gates, all Octane quick groups and genuine cross-host self-build
   identity. Heavy workloads run serially. Record timing/RSS, including losses.

## Scope questions

Some Node-passing files use syntax outside ES5.1 (destructuring catch/formal
parameters and function declarations in conditional/with statements). Other
files use legacy function.arguments or RegExp.lastMatch introspection, or
require particular implementation-defined exception strings. Do not infer
that their directory placement makes these mandatory ES5.1 features. A user
scope decision is pending; tests remain executed and unchanged meanwhile.

## First shared fixes (contract 137, acceptance in progress)

- RegExp decimal escapes use the complete capture count, including forward
  captures; out-of-range decimal escapes decode legacy octal/identity literals
  instead of matching an empty nonexistent backreference. The capture scan
  skips escaped characters and character classes. One parser serves literal
  validation and guest execution; no host regexp parser is involved.
- Break/continue share restricted-production parsing with the correct regexp
  lexical goal following an explicit or inserted semicolon. A label does not
  change that goal. Parsing now succeeds in regress-642975; its separate
  RegExp.lastMatch dependency still fails.
- Global object references respect inherited descriptors. Cached own writable
  data remains direct; missing/accessor/read-only writes reuse named-property
  semantics, including strict errors and extensibility. Reads resolve inherited
  entries and getters rather than treating own-property absence as unbound.
- Sloppy eval declarations test own properties, not inherited membership, and
  reject creating a global binding on a non-extensible object.

Focused executable run: four new Node-parity passes, zero failures, 17201 ms
including setup: octal-001, adding-global-var-nonextensible-error,
proto-property-change-writability-set, regress-bug632003. This is not yet a
whole-suite acceptance claim. Node core passes 15 programs / 321 assertions.
Full contract-137 Test262 passes 3292/3292, zero failures/timeouts, 335.67 s /
578620 KiB. The bounded program/GC and all eleven demo/server gates pass.
The program gate was repeated with the actual source snapshot pathname absent;
the initial supervisor invocation named a different absent pathname and is not
used as evidence of removal-before-start for that gate.

## Declaration attributes and definitions (contract 138)

New indirect-eval global bindings are configurable, while script declarations
are nonconfigurable and existing var bindings preserve their attributes. Both
exhaustive indirect-eval files now pass (16394 ms including setup); 240 eval
Test262 files pass after the attribute correction.

The compiler additionally carries function-declaration names separately from
var names. Declaration instantiation reconfigures configurable accessors into
writable/enumerable data bindings without executing their setters. Incompatible
nonconfigurable descriptors throw TypeError. This is shared by context script
entry and direct eval. Adopted indirect-eval callables carry the same function
name list; the native continuation implements the same checks with guest heap
accessors and named result constants. Existing global entries use the shared
property index rather than a linear property scan for each declaration.

The five-file declaration selection passes, including function-definition-eval
(one further Node-parity gain). Node core passes again; all 607 Test262 files
under ch10/ch13 pass. Seven distinct focused gains are now demonstrated across
these checkpoints, not yet a new full ECMA matrix. The complete contract-137
Test262 receipt predates the contract-138 declaration follow-up; it must not be
misrepresented as a full run of the later image.

## Application versus implementation contexts (contract 139)

The remaining eval-01 failure came from eval used as an Array.map callback:
the guest library's private lexical global was mistaken for the application's
global. Library contexts now carry an IMPLEMENTATION flag in the existing
context-flags field. Context-sensitive eval/Function operations locate the
nearest application execution context, while the library frame keeps its
original private lexical global. No user globals are copied into library
contexts, and no per-context permanently rooted native callbacks are created.
Named context-field accessors are shared by portable code and kernel lowering.

Node core passes. The final context-field image passes eval-01 and both
exhaustive indirect-eval files, three of three, in 17096 ms including setup.
This demonstrates an eighth distinct focused Node-parity gain. Full final
matrix, broad regression and cross-host build measurements are still pending.

## Immutable named-expression environments (contract 140)

Function declarations no longer manufacture a mutable self-name activation
slot. Named function expressions instead capture a distinct immutable,
single-binding environment between the activation and the creation scope.
This preserves recursion and closure identity while allowing parameters, var
declarations and direct-eval locals to shadow the name. Strict assignment
throws TypeError; sloppy assignment leaves the binding intact. Named and
slot-based writes apply the same environment mutability policy.

The existing 80-byte PROGRAM record repurposes its old name-slot word into a
traced name-string reference; descriptors expose selfBindingName string/null.
Both collectors trace it. Native callable sizing/publication includes the
single-binding environment before exposing the callable. Ordinary functions
need no extra allocation, and no function activation writes a synthetic self
slot. The optional structured compiler declines the affected immutable scopes
rather than bypassing checks; normal bytecode execution supports them in both
backends. See data-structures.md and api.md for the updated internal descriptor.

The ninth distinct focused gain is strict/assign-to-callee-name.js. The target
selection (also eval-01 and function-definition-eval) passes 3/3; ch13 passes
230/230; Node core passes 15 programs / 321 assertions. All seven standalone
program gates pass. The existing bounded GC workload now retains a named
expression/callable/activation cycle; its repeat passes 30 audits / 149073
edges / 254 property-index audits / 84 embedding collections, maximum bump
455840 under the unchanged 8 MiB cap, with no detected corruption.

Fresh Node/js_min/genuine-self-build snapshots are bit-identical, 8138504 bytes,
SHA-256 924205f49c8e3da58d3f6265e455a02f927d00b3cf56744f2100cd0f2507ebe0.
Observed builds: Node 5.15 s / 336492 KiB; js_min 98.90 s / 389360 KiB;
self-hosted 82.83 s / 510648 KiB. These are unpaired observations. The earlier
target-test Node image predates removing an ignored extra compiler argument;
it is not byte-identical to these three final source-build receipts. Full
final suites remain pending; focused results do not replace the full matrix.

## Descriptor workload measurements (2026-12-01)

The first dictionary-redefinition partition still exceeds the unchanged
ten-second watchdog. A separate 60-second diagnostic completed in 13.51 s on
the contract-140 image. This is not an acceptance pass at the default limit.
Instruction instrumentation counted 175709013 guest instructions, 1987 native
runs and 171 language fallback exits. Of those exits, 170 were Function.call
from the JSON library's Boolean-unboxing probe and one was the test's load.
Fifty embedding collections each took approximately 59--60 ms with about
5.3 MiB live. Allocation and call setup therefore matter alongside dispatch;
this is not evidence that one missing intrinsic explains the whole timeout.

The existing single-threaded native profiler now accepts source-line metadata
for the inner interpreter compiled by the ECMA harness. For example, run
profile_native_vm.js with --direct-entry --executable --symbols pointing to a
new ignored output file, an executable image, a bounded sampling duration,
then guest_vm/tools/profile_ecma_entry.js --lines and the corpus-relative test
name. --counts instead reports instruction/exit counts. The parent samples
the actual inner code range, not the outer launch image. Source regions are
sampling attribution, not exact statement accounting; debug line generation
is optional and leaves normal suite execution unchanged. The canonical kernel
source inventory includes program_storage_kernel.js so these helpers also
have source provenance.

A bounded 536-sample diagnostic attributed 36.6% to interpreter dispatch,
13.2% to bytecode call setup, 6% to the own-property hint helper, 4.7% to frame
template copying and 4.5% to hasProperty. These are diagnostic observations,
not a new complete-suite result. The full acceptance matrix remains the
contract-136 run until a fresh complete run has finished.
