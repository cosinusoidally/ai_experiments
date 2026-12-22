# Local modified JS-Interpreter

`js_interpreter_opt.js` is a **modified version**, maintained locally for
performance on the guest executable without regressing Node performance. It
is not presented as an unmodified upstream distribution. The original Neil
Fraser copyright, author attribution and Apache-2.0 notice are preserved in
the source header. The complete upstream license is included as
`js_interpreter_opt.LICENSE`. Later substantial changes must keep these
notices and this explicit modified-version identification.

## Provenance and boundary

Copied on 22 December 2026 from the user-provided external
`../../js_tests/JS-Interpreter/interpreter.js`. Before local modifications,
both files had SHA-256:

```text
9ee1e02e128c1890c766f417daa1877734463933fafd84c0c9cfe29bf553f8d6
```

The external file remains untouched, and is still the default implementation
in the harnesses. Its original copyright is **Copyright 2013 Neil Fraser**,
SPDX **Apache-2.0**. No new copyright owner or upstream version identifier is
invented for this local copy. Acorn is still loaded from the external source
directory; it has not been copied or modified for this work. No npm packages,
Closure Compiler, Python, guest VM implementation changes or new native
support are required.

## Selecting the local implementation

Shared correctness cases, directly under Node or a native guest executable:

```sh
node js_interpreter_runner_node.js --interpreter js_interpreter_opt.js
./artifacts/guest_vm.exe js_interpreter_runner.js --interpreter js_interpreter_opt.js
```

Replace `guest_vm.exe` with the name of your existing guest executable.
Run from `mmvm_v2_tests`. Leaving off `--interpreter` uses the original external
interpreter, never the local copy.

The same selector now reaches the nested-VM experiment:

```sh
node js_interpreter_guestvm_node.js --interpreter js_interpreter_opt.js
node js_interpreter_guestvm_node.js --core --interpreter js_interpreter_opt.js
node js_interpreter_build_guest_monitor.js artifacts/guest_vm.exe artifacts/NEW-trial.snap 150 --interpreter js_interpreter_opt.js
```

The last command executes the real nested guest builder under the selected
interpreter on the bottom guest executable, with the existing bounded-trial
memory/time limits. `--source-loading-only` can be combined with it. It is
still a progress-only build adapter, not a complete snapshot-output host.
The phased Node nested-VM report includes the implementation path; a local
selection gets a filename suffix so it does not overwrite the default report.

## Representative benchmarks

```sh
node js_interpreter_runner_node.js --benchmarks --repeat 3
node js_interpreter_runner_node.js --benchmarks --repeat 3 --interpreter js_interpreter_opt.js
node --jitless js_interpreter_runner_node.js --benchmarks --repeat 3 --interpreter js_interpreter_opt.js
./artifacts/guest_vm.exe js_interpreter_runner.js --benchmarks --interpreter js_interpreter_opt.js
```

`--list`, individual case selectors, `--repeat`, `--fail-fast` and existing
per-case setup/run/total timings work with benchmarks too. The optional
registry in `js_interpreter_benchmarks.js` contains numeric loop dispatch,
closure calls, object/array allocation and prototype methods, getters/method
calls, and an interpreted Acorn mixed-syntax parse. It is distinct from the
unchanged default four-case correctness registry. All five cases check their
results; Acorn's summary check is not a full AST equality test. No benchmark
program is delegated to the outer host for execution.

An initial proposed implicit-coercion workload exposed an existing guest-host
gap with **the original external interpreter**: `leftValue + rightValue` at
external `interpreter.js:4077` cannot invoke the pseudo-object's user-defined
conversion on that host (unsupported opcode 7, diagnostic 4117). Its failed
receipt is retained as `artifacts/jsi-opt-baseline-guest.log`. This is not an
optimization regression. The common matched registry uses explicit user
conversion-method calls and getters instead; fresh matched baseline results
use `jsi-opt-reference-*`. No VM fix or implicit-coercion support is claimed.

Run heavy trials serially. Treat single-run timings, especially short Node
samples, as noisy; compare warm repetitions as well as startup and do not
trade correctness, Node throughput or memory safety for a guest-only score.

## Change log

All interpreter implementation remains in **one file**,
`js_interpreter_opt.js`. Separate harnesses, documentation and the license are
not interpreter modules or runtime dependencies of that file beyond its
existing external Acorn dependency.

- 22 December 2026: imported the exact external source, then added the explicit
  modified-version/provenance notice. Added local selection to the nested
  experiment and representative matched benchmark workloads. Algorithmic
  optimization follows measured baseline bring-up.
- 22 December 2026, first measured optimization checkpoint:
  - Store unbound step handlers and supply their receiver at dispatch.
  - Allocate private getter/setter side maps lazily. Descriptor reads return
    undefined for absent accessors, and install/delete/redefinition paths
    handle empty maps. Embedders must not assume these private fields are
    eagerly allocated dictionaries.
  - Scope the active-interpreter context around `run()`, while retaining
    single-step and nested/exceptional restoration. Keep ordinary dispatch
    cleanup outside the hot per-node finally path; exceptional cleanup still
    uses finally.
  - Extend the existing hello/collections integration cases to check native
    bridge re-entry, nested exceptions and accessor descriptor lifecycle.
  - Add interpreter selection to the full Node build adapter, self-parsing
    benchmark and serialization demo as well. Custom self-parse/serialization
    outputs get a filename suffix instead of replacing default references.

### First optimization checkpoint measurements

One serial process per implementation/host, three benchmark repetitions;
execution-only medians below exclude the separately reported setup time.
These are small samples, not statistical confidence bounds. External source
and guest VM image are unchanged.

| Workload | External on guest, ms | Local on guest, ms | Time reduction |
| --- | ---: | ---: | ---: |
| numeric-loop | 1985.589 | 1809.632 | 8.9% |
| closure-calls | 1963.947 | 1808.058 | 7.9% |
| object-array | 3701.280 | 3275.582 | 11.5% |
| accessor-methods | 215.921 | 200.028 | 7.4% |
| acorn-parse | 740.474 | 633.307 | 14.5% |

| Workload | Node JIT external/local, ms | Node jitless external/local, ms |
| --- | ---: | ---: |
| numeric-loop | 301 / 216 | 568 / 423 |
| closure-calls | 312 / 231 | 533 / 448 |
| object-array | 610 / 472 | 1037 / 888 |
| accessor-methods | 35 / 24 | 66 / 47 |
| acorn-parse | 122 / 75 | 210 / 153 |

All 15 benchmark executions pass on each host/implementation. Overall
three-repeat harness times are 30.551 / 28.045 s guest, 4.893 / 3.706 s Node
JIT and 7.956 / 6.581 s jitless. Startup, collection and warmup variation are
included in those overall values, unlike the median execution table.

The larger Acorn self-parse uses public `step()` calls, not only `run()`:

| Host | External parse/serialize | Local parse/serialize | External/local peak RSS, KiB |
| --- | ---: | ---: | ---: |
| Native guest | 138.866 s | 130.069 s | 127104 / 126976 |
| Node JIT, plain-global realm | 4.966 s | 5.043 s | 158600 / 146904 |
| Node jitless, plain-global realm | 16.923 s | 16.835 s | 141108 / 97992 |

The guest improves approximately 6.3%; Node JIT is approximately flat with a
1.6% slower single sample, and jitless approximately flat. Do not claim a
measured large Node speedup for this workload or a statistically established
regression from that one pair. The guest AST JSON is exactly equal between
implementations at 1116000 code units. The ordinary four correctness cases
pass on both implementations/hosts, including added bridge and descriptor
checks. The local Node-hosted portable-VM core probe passes six existing files
and all **116 assertions** in 65.865 s; its constructor phase is 26.860 s.
The earlier unchanged-copy startup/smoke probe constructor took 31.141 s;
different fixture-preparation phases mean this is descriptive, not a precise
isolated speedup estimate.

The unchanged external serializer successfully restores/runs a local hello
image in a fresh Node realm without reparsing the program. Both the Node
builder's selected-interpreter exit check and a selected-interpreter native
guest builder progress check exit successfully. These are not completed new
snapshot builds and do not validate the full multi-hour nested build.

Receipts use `artifacts/jsi-opt-reference-*`, `jsi-opt-final-*`,
`jsi-opt-self-*`, `jsi-opt-core-final-dispatch-node.log`,
`jsi-opt-serialize-*`, `jsi-opt-builder-exit.*`, and
`jsi-opt-final-builder.*`. Intermediate `unbound`, `lazy` and `context`
receipts retain earlier candidates; the final table uses `final-*` and
`reference-guest-three`, not the initial failed implicit-coercion workload.

Additional reproduction:

```sh
./artifacts/guest_vm.exe js_interpreter_acorn_self_node.js interpreted --interpreter js_interpreter_opt.js
node js_interpreter_acorn_self_node.js interpreted --plain-global --interpreter js_interpreter_opt.js
node --jitless js_interpreter_acorn_self_node.js interpreted --plain-global --interpreter js_interpreter_opt.js
node js_interpreter_serialize_node.js hello --interpreter js_interpreter_opt.js
node js_interpreter_build_node.js artifacts/NEW.snap --interpreter js_interpreter_opt.js
```

The last command requests an actual full Node-hosted nested build and can be
long-running. `--check-exit` selects only its quick adapter check. Broader
dispatch/transition architecture work follows this measured checkpoint;
none of the figures above is claimed for an untested later refactor.

### Shared transition engine and execution batches

The broader local architecture now separates **one AST transition**
(`advanceStep_`) from its execution policy. All existing AST-type handlers
remain shared; there is no second evaluator or host-evaluated program path.

- `step()` preserves debugger-visible stepping and its bounded hidden
  polyfill work using a lean single-step driver. It shares the AST handlers,
  task scheduler and exception semantics with the batch driver, not an extra
  per-node cursor call. Routing it through that helper regressed the full
  Acorn self-parse on Node jitless by approximately 15%, so that candidate
  was rejected.
- `run()` executes the shared engine inside a batch-wide exception/context
  boundary. It does not count instructions or perform finite-budget arithmetic
  on every node. Public `step` overrides remain observable, including changes
  from callbacks during execution.
- `runSteps(limit)` executes a bounded number of AST transitions, returning
  `{steps, done, paused, waiting}`. The limit is a positive integer or Infinity.
  It can yield at a hidden polyfill transition, unlike public debugger step.
  If public step is overridden, the budget counts calls to that override.
  Completion can require one additional zero-step batch to observe the done
  program state. A waiting/paused batch is not a completed program.
- Actual interpreted throws are distinguished from failures in task preparation
  or post-dispatch checks. `STEP_ERROR` resumes the same engine; real errors
  propagate after restoring the active-interpreter context.

Each batch owns a two-boolean cursor (`inHandler`, `executed`), with no
AST/scope/stack references. Nested runs have independent cursors and restore
the outer active-interpreter context. Bounded runs check/count transitions;
unbounded `run()` avoids that arithmetic. Neither path creates a second set
of language handlers.

This distinction removes per-node exception setup on the ordinary batched
path without changing the language handlers. The first generic implementation
still counted/checked Infinity during `run()` and lost guest performance;
the accepted direction separates that bookkeeping rather than keeping a
Node-only improvement. Intermediate receipts retain that candidate too.

The optional `--batch-size N` harness mode exercises this API, including a
one-transition-at-a-time correctness run. It requires an implementation that
provides `runSteps`; the default external interpreter does not. The existing
default harness continues to use `run()`. The self-parse experiment's optional
`--batch` uses the API when available and retains its original public-step
fallback otherwise. Its parse guard still prevents forwarding interpreted
Acorn's parsing to the host. Full/bounded build and nested-VM probes use
batches when available; source-loading-only measurements keep exact public
single-step stop boundaries before runtime construction.

Step counts from batched probes are **AST transitions**, not the earlier
public-step currency that can hide several polyfill transitions in one call.
Do not directly reuse the old 4.07-billion-public-step full-build extrapolation
with a new batched transition rate. Phase wall times remain comparable.

The shared engine passes all four integration cases on Node and guest,
including native re-entry/exception/step-hook checks. Both hosts also pass all
four with batch size one. Serialization/restore and both selected-interpreter
builder adapter checks pass. The six-file portable-VM probe passes 116
assertions in **58.917 s**, with a **23.912 s** VM-construction phase and
24.035 s compiled-program execution phase, on Node. The guest self-parsing
batch produces exactly the same AST JSON as the external implementation.
Measured parse/serialize times are **129.798 s** guest, **4.523 s** Node JIT
plain-global batch, and **4.892 s** Node JIT using public stepping. These are
initial single observations, not a whole-snapshot-build speedup claim.

Receipts use `jsi-opt-batch2-*`, `jsi-opt-batch-api-*`,
`jsi-opt-batch-core-node.log`, `jsi-opt-batch-native.*`, and
`jsi-opt-batch-serialize.log`. This section will be supplemented as the
cross-host architecture/allocation work is validated.

### Rejected frame-reuse experiments

Neither the per-kind terminal-state pool nor a single pending terminal-state
slot improved the matched guest benchmark. The pool took 30.898 s, a scratch
slot took 30.121 s, and an owner-bound allocation variant took 29.728 s versus
29.348 s with reuse disabled in the same variant. Earlier dispatcher-only
measurements were 27.262 s. These are short serial observations with host
variation, not precise causal percentages; importantly there is no convincing
benefit to justify the extra allocation policy and state-identity rules.

All of that experiment's pools, scratch state, host detection and allocation
flags were removed. Evaluation states still use the original constructor and
ordinary object lifetimes on both hosts. Public stack inspection retains the
original identities. Future architectural allocation changes should eliminate
work rather than add per-transition policy checks without measured gains.

### Batch-driver checkpoint, 22 December 2026

Fresh serial comparison against the unmodified external implementation, three
repetitions of all five result-checked benchmarks. The columns below are
median execution times, excluding each repetition's construction/setup:

| Workload | Guest external/local, ms | Node JIT external/local, ms | Node jitless external/local, ms |
| --- | ---: | ---: | ---: |
| numeric-loop | 2117.046 / 1749.498 | 322 / 182 | 575 / 407 |
| closure-calls | 2039.052 / 1820.476 | 343 / 203 | 545 / 413 |
| object-array | 4015.962 / 3668.631 | 670 / 363 | 1042 / 732 |
| accessor-methods | 230.461 / 199.256 | 50 / 24 | 66 / 48 |
| acorn-parse | 799.218 / 686.342 | 117 / 76 | 204 / 142 |

All 15 executions pass for each host/implementation. Overall harness time,
including case setup and the separately reported initial library
load, is 32.871 / 29.031 s guest (**11.7% less time**), 5.251 / 2.990 s Node
JIT (**43.1% less**) and 8.185 / 5.954 s jitless (**27.3% less**). These
compare the whole local implementation against external, not the marginal
effect of batching alone. They are not confidence bounds or a claim of a
similar speedup for a full nested snapshot build. The guest gain is useful
but still modest; larger gains will need deeper evaluation/state changes.

The local measurement precedes deletion of two unused cursor fields and its
unused hidden-step tracking argument; those deletions change no execution
policy. Correctness validation after cleanup includes one-transition batches,
native bridge re-entry, dynamic step hooks, exceptions and asynchronous
yield/resume. A batch must preserve the suspended activation and restore the
outer interpreter on both sides of the async bridge.

Receipts: `artifacts/jsi-opt-dispatch-{guest,node,jitless}.log` and
`artifacts/jsi-opt-dispatch-reference-{guest,node,jitless}.log`.

The final nested portable-VM run completes six fixtures and **116 assertions**,
with 163762040 AST transitions and 63.887 s of interpreted workload execution.
VM construction accounts for 25.532 s, fixture compilation 9.078 s and fixture
execution 26.449 s. The older 58.917 s trial above remains a historical sample;
it is not silently replaced or used as a precise marginal comparison. The
final Node jitless public-step Acorn self-parse takes 17.625 s (115028 KiB peak
RSS), avoiding the rejected generic-cursor candidate's approximately 19.7 s.
Its fresh external comparison is 17.184 s: the local single-step sample is
2.6% slower, not a measured single-step speedup. This small difference is
distinct from the large regression of the rejected generic-cursor candidate
and from the batched benchmark gains. It remains a performance watchpoint.
A second serial pair is 17.202 s external / 17.185 s local, effectively
equal, with exactly equal AST JSON. Taken together these two pairs show
approximately flat public-step performance, not a robust speedup or evidence
of a repeatable 2.6% slowdown. Repeat receipts have `-repeat` suffixes.
Hello serialization restores/runs in a fresh realm without parsing the target;
the selected Node builder's `--check-exit` adapter check also passes.

These tests exercise the modified interpreter, not a fresh validation of every
guest VM demo, ECMA or Octane benchmark. Guest VM implementation, snapshot and
external interpreter sources are unchanged by this optimization work.

The final guest-executable Acorn self-parse completes in **129.897 s** for
parse/serialization, **133.832 s** overall, with **135424 KiB** peak RSS. Its
complete 1116000-character AST JSON equals the external/reference AST exactly,
including initialization and 11316976 counted AST transitions. The historical
external run is 138.866 s / 127104 KiB: approximately 6.5% less parse time,
but this local observation has a higher RSS high-water mark. These separate
samples do not establish a memory improvement; keep measuring both time and
memory on larger workloads. The host parser is explicitly forbidden during
interpreted target execution, so this is not a delegated parsing result.

The final selected-interpreter native-guest builder trial exits successfully
at its requested bounded progress checkpoint (3.342 s wall time, 59080 KiB
observed peak RSS, zero swap). It reaches `guest_vm/bytecode.js` after 5000
AST transitions. It deliberately produces no snapshot and does not validate
full build completion. The existing source-only adapter still uses debugger
steps to preserve its exact boundary. Receipts use
`jsi-opt-dispatch-self-*`, `jsi-opt-dispatch-core-*`,
`jsi-opt-dispatch-nested-core.log`, `jsi-opt-dispatch-serialize.log`,
`jsi-opt-dispatch-builder-exit.*`, and `jsi-opt-dispatch-native.*`.
