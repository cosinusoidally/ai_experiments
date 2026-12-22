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
