# ECMA parity triage after the JSON fixes

This is the historical contract-157 triage, not the current outstanding-test
list. Subsequent Function.arguments work reduced Node-only gaps from 158 to
150; those compatibility cases are implemented. Use
[current filename parity and limits](validation.md) and
[the result matrix](../../ECMA_TEST_RESULTS.tsv). Date/Unicode remain deferred;
do not infer 158 current gaps or seven still-missing arguments cases below.

## Baseline and scope, 2026-12-11

The accepted implementation is bcfc9fc (native contract 157). The full result
is 1094 pass / 235 fail, including 19 timeouts, with four existing skips and
zero unrun. This investigation adds no passes and does not replace that run.
The matrix's `json157_2026_12_11` and `node_utc_2026_11_22` columns identify
158 specific Node-passing files which the guest does not pass.

Directory names alone are misleading. Of those 158 files, 85 have Date paths
and 46 have extension paths. The other 27 are classified below. Neither the
external corpus nor its harness is changed to manufacture a pass.

- Seven standard-language performance cases: dictionary-redefinition
  partitions 1–6 in ecma_5/Object, and
  ecma_3/Statements/regress-444979.js (building and evaluating a large switch).
  These exceed the ordinary watchdog; this is not evidence of missing
  descriptor semantics or incorrect negative-zero switch matching.
- Seven legacy Function.arguments cases: ecma/FunctionObjects/
  15.3.1.1-1.js, 15.3.1.1-2.js, 15.3.2.1-1.js, 15.3.2.1-2.js,
  15.3.5-2.js, 15.3.5.3.js, and ecma_3/Function/regress-85880.js.
  These are not seven independent Function-constructor failures. They require
  inactive null or active arguments introspection, beyond the ES5.1 contract.
- Four additional Date-dependent files outside Date directories:
  ecma/Expressions/11.2.1-1.js, ecma/TypeConversion/9.4-1.js and 9.4-2.js,
  and ecma_5/misc/builtin-methods-reject-null-undefined-this.js. The first
  requires getYear/setYear; the conversion files use Date boxed-number input;
  the last reaches the Date receiver checks.
- Four postponed Unicode cases: ecma/String/15.5.4.11-3.js, -4.js and -6.js,
  and ecma_5/misc/unicode-identifier-1d17.js.
- Two strict-mode files requiring destructuring syntax in their sloppy
  variants: ecma_5/strict/12.14.1.js and regress-532254.js. ES5.1 catch and
  parameter grammar does not include those destructuring forms. Their
  Node-reference pass does not imply the guest needs that extension.
- ecma_3/FunExpr/fe-001.js depends on statement-position function declarations
  outside the ES5.1 statement grammar.
- ecma_3/Statements/regress-642975.js reads nonstandard RegExp.lastMatch.
- ecma_3/Exceptions/15.11.5.js compares exact engine-specific TypeError text;
  the guest does throw TypeError for the non-constructor.

Thus the immediate non-Date/non-Unicode standard-language target is general
execution throughput, not adding legacy introspection or modern syntax.
This classification is separate from a decision to add any extension.

## Fresh dictionary CPU samples

Two serial, bounded Linux samples used the unchanged first dictionary file
and the current executable, via profile_ecma_entry.js in-process. The sampler
waited three seconds after profiling began, then observed six seconds. It
stopped the child after sampling; neither sample constitutes a completed
test or an acceptance pass. Kernel compilation/preparation precedes the
sampling marker and is excluded from the sample percentages.

- First sample: 523 samples. Dispatch interpreter 39.6%; shared frame entry
  12.6%; bytecode call preparation 6.1%; hinted own-property lookup 4.6%;
  has-property 4.0%; Object.defineProperty implementation 0.8%.
- Second sample with source-line metadata: 521 samples. Dispatch interpreter
  37.0%; frame entry 11.1%; bytecode call preparation 5.8%; hinted lookup
  5.6%; has-property 5.0%; Object.defineProperty 1.2%. Register-template copy
  source region accounts for 3.3%. Line regions are approximate attribution,
  not exact statement timing.

Receipts are temporary artifacts/ecma158-dictionary-profile.log and
ecma158-dictionary-lines.log, with matching symbols JSON files. No generated
profile data is checked in. Reproduction from mmvm_v2_tests:

```sh
node guest_vm/tools/profile_native_vm.js --direct-entry --executable \
  --symbols artifacts/dictionary.symbols.json --after-seconds 3 \
  artifacts/guest_vm.exe 6 guest_vm/tools/profile_ecma_entry.js \
  ecma_5/Object/15.2.3.6-dictionary-redefinition-1-of-8.js
```

Use a fresh symbols pathname; the profiler deliberately refuses to overwrite
one. Add `--lines` after profile_ecma_entry.js for source-region attribution.
The executable must match the checked-out implementation. Node is only the
external diagnostic supervisor, not the standalone runtime dependency.

## Next implementation experiment and acceptance

Investigate call entry/return and dispatch together. Frame initialization
already uses a program-owned traced template and bulk copy; replacing it
with uninitialized or shared activation state would introduce GC and
recursion bugs. Parameter/receiver state must remain activation-owned.
Eliminate redundant invariant decoding or transfers through shared call
machinery rather than recognize the dictionary workload or alter its
reference algorithm. The samples do not yet prove a particular optimization.

Compare complete unchanged dictionary partitions against the retained image
serially, preserving the default ten-second acceptance watchdog. A longer
diagnostic run may measure progress but cannot substitute for a passing
default run. Preserve existing partitions 7/8 and the large Function cases,
which are close to the watchdog. At a stable candidate run one complete ECMA
sweep, Test262, GC, application/program gates, cross-host/self-build identity
and stock Octane; record both lost and gained specific passes and resource
measurements. No compiler or runtime changes have been accepted by this
profiling checkpoint.
