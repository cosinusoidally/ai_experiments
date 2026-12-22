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

- 22 December 2026: imported the exact external source, then added the explicit
  modified-version/provenance notice. Added local selection to the nested
  experiment and representative matched benchmark workloads. Algorithmic
  optimization follows measured baseline bring-up.
