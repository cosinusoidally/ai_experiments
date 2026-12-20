# Guest VM

Guest VM is an ES5.1-target interpreter implemented in ES3-compatible
JavaScript. It runs under Node or the existing js_min shell and can build
a standalone i386 image that executes source and rebuilds itself without
an outer JavaScript VM. Kernel functions compile through shared IR to JS
or x86; ordinary application functions execute as guest bytecode.

The authoritative implementation guide is [docs/README.md](docs/README.md).
Start with [architecture](docs/architecture.md), then the topic you need:

- [Embedding API](docs/api.md): runtime/context ownership, budgets, callbacks,
  rooting, return values and teardown.
- [Contexts](docs/contexts.md): separate global bindings but shared mutable
  built-ins; context creation is not browser-style realm isolation.
- [Heap/data structures](docs/data-structures.md) and
  [execution/GC](docs/execution-and-gc.md): tagged cells, storage, addresses,
  ownership, automatic nonmoving collection and growth.
- [Compilation](docs/compilation.md): source/bytecode, kernel dialect,
  root-owned scratch pool and the two code backends. Kernel locals have
  ordinary mutable JS semantics; the old constant-local override mode is gone.
- [Self-hosting](docs/self-hosting.md): genuine source reconstruction,
  deterministic image format, build memory and launch-time rebinding.
- [Shell](docs/shell.md), [packaging](docs/snapshot-executable.md),
  [Windows](docs/windows-snapshot.md) and [cscript](docs/wsh-build.md).
- [Debug information](docs/kernel-debugging.md) and
  [kernel debugger](docs/kernel-debugger.md).
- [Commands/diagnostics](docs/maintenance.md) and
  [current validation](docs/validation.md).

## Run from mmvm_v2_tests

```sh
node guest_runner.js -e 'print(6 * 7)'

LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_runner.js --vm-native hello.js

./artifacts/js_runner.exe artifacts/snap hello.js
./artifacts/guest_vm.exe demo8_runner.js demo8.js --size 320x240 --fps 20
```

The last two commands require an already built compatible snapshot/executable;
[self-hosting](docs/self-hosting.md#reproduce-the-contract) and
[packaging](docs/snapshot-executable.md) describe construction. Do not rebuild
js_min to fix a missing library path. Images, executables, logs and temporary
web roots belong in ignored `artifacts/`, not in Git. Real arbitrary-address
FFI is unavailable on a stock Node host; demo8 requires native facilities.

Standalone load, eval, Function, filesystem and event-loop support execute
through guest code and native services; they do not require an outer JS VM.
Embedded execution can still use portable semantic fallbacks or explicit
callbacks. `--vm-no-host-calls` rejects explicit embedding transitions;
`--vm-log-host-calls` logs them and native call/construct fallbacks. Neither
is a complete audit of every semantic path. See
[the execution boundary](docs/execution-and-gc.md#standalone-behavior-is-stricter).

## Embed with one module load

```js
var VM = require("./guest_vm/guest_vm.js");
var vm = new VM();
try {
    var answer = vm.context.runEval("6 * 7", "example.js");
    if (answer !== 42) throw new Error("unexpected result");
} finally {
    vm.destroy();
}
```

On js_min replace the require line with:

```js
load("guest_vm/guest_vm.js");
var VM = GuestVM;
```

A bare VM does not install the runner's filesystem, module loader or timers.
The standard-library installation API, host-function protocol and explicit
guest roots are documented in [the API](docs/api.md). A host variable holding
a guest handle is not a collector root. Runtime destruction invalidates its
objects and native pointers.

## Tests and current status

```sh
guest_vm/tests/run_tests.sh both
./artifacts/guest_vm.exe test262_runner.js
TZ=UTC ./artifacts/guest_vm.exe ecma_tests_runner.js
./artifacts/guest_vm.exe octane_runner.js zlib
```

Run heavy jobs serially. The imported Test262 subset is not complete ES5.1
coverage; known ECMA failures remain and benchmark performance is workload
dependent. [Validation](docs/validation.md) identifies exact accepted source,
pass/fail counts, fresh versus historical gates and platform limits. The
[full-cycle report](docs/isfinite-full-validation.md) records the latest
complete corpus/Octane/cscript/mishmashvm checkpoint and build-memory figures.

The [three-context demo](demos/three_contexts.js) runs directly on Node or
js_min and prints 100 multiplexed calls before shutdown. For optional bounded
GC stress and heap introspection, use [maintenance](docs/maintenance.md) and
[the API](docs/api.md); stress instrumentation is not for benchmark scores.

`DESIGN.md`, `EMBEDDING.md`, `LINEAR_HEAP.md` and the original plans retain
historical migration material. They are not competing current specifications.
The pinned lexical data and its regeneration contract remain in
[UNICODE_IDENTIFIERS.md](UNICODE_IDENTIFIERS.md). The proposed 16-MiB build
is parked; no such mode or resource guarantee is implemented.
