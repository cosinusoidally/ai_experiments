# Running, debugging and maintaining the VM

Commands and API references below describe the current implementation.
Latest completed acceptance and known failures are in
[validation.md](validation.md), not the old cleanup reports. The latest
documentation refresh is docs-only; it does not rerun those gates.

Commands below run from `mmvm_v2_tests`. They use existing local binaries and
the read-only sibling `js_tests` checkout. No npm, Python or downloads are
required. See the project README for preparing Firefox/js_min files; do not
rebuild js_min because its shared library path is missing.

The standalone native interpreter uses a 32-bit i386 word/pointer ABI.
Packaging supports Linux ELF and Windows PE32; see
[Windows support and limitations](windows-snapshot.md). Node can be a 64-bit
build host; that does not change the target. This does not promise an x86-64
launcher or a particular historical kernel/libc combination. If existing
i386 executables stop running in the environment, stop
and diagnose that execution failure rather than introducing emulation.

## Entrypoints and command-line options

```sh
# Portable embedding on Node; not the same as direct Node application execution.
node guest_runner.js program.js argument1

# Native kernel inside the existing js_min shell.
LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_runner.js \
  --vm-native program.js argument1

# Standalone application, with no outer JavaScript host.
./artifacts/js_runner.exe artifacts/snap program.js argument1
```

The runner parses options **before the first positional program filename**;
remaining arguments belong to the program. Repeatable `-e SOURCE` and `-f FILE`
actions execute in order before that positional file, in one global execution
environment. `--` ends option parsing. Unsupported source-action options are
rejected. The runner installs guest `arguments` without the positional filename
and a Node-like `process.argv` through its environment. Unified standalone
images also expose `scriptArgs` and ctypes without hiding Node globals.
See [shell execution](shell.md).

Ordinary `guest_runner.js` options:

| Flag | Effect |
| --- | --- |
| `--vm-native` | Kernel interpreter: i386 on js_min, generated JS on Node. |
| `-g` | Canonical native-kernel provenance and separate bound DWARF sidecar; requires `--snapshot`, rejects `--with-snapshot`. |
| `-O0` | Build native kernels with stable named stack homes, without optional inlining/register residency/slot reuse/forwarding/fusion/tail frames. Independent of `-g`. |
| `--vm-predecode` | Native interpretation with predecoded operand mode; build/load mode must agree. |
| `--vm-threaded` | Structured-JS compilation. On js_min the non-native runner already enables it; bare VM constructors do not. |
| `--snapshot FILE` | Build a generic standalone image before opening the optional application; implies native mode. Explicit, never an automatic disk cache. |
| `--shell` | Legacy build no-op: the standalone environment exposes both shell and Node-compatible APIs. |
| `--snapshot-share-string-backings` | Enable the optional final backing-sharing pass; disabled by default. |
| `--no-snapshot-share-string-backings` | Explicitly disable that final pass; does not disable interning or source slices. |
| `--no-ion` | Accepted as a no-op for shell-script compatibility; this VM has no IonMonkey tier. |
| `-e SOURCE` | Execute inline source as a script named `-e`; repeatable, sharing the global environment. |
| `-f FILE` | Execute a file in action order without ending option parsing. |
| `--with-snapshot FILE` | Reuse interpreter code in an embedded VM; not equivalent to launching the saved standalone environment. |
| `--skip-snapshot-hash` | Accepted with `--with-snapshot`; current loader does not re-fingerprint source anyway. |
| `--vm-max-heap-mib N` | Integer maximum from 64 to 1024 MiB; initial runtime limit remains the runner default. |
| `--vm-gc-stress` | After bootstrap, lower embedding threshold to 256 and enable native stress interval when native mode is present. |
| `--vm-profile` | Opcode/function/native profiling. |
| `--vm-profile-duration MS` | Positive duration; requests finite instruction slices and stops at a checked slice boundary, not a hard wall-time preemption. |
| `--vm-trace-exceptions` | More exception diagnostics. |
| `--vm-verify-heap` | Extra native heap/index verification. |
| `--vm-no-host-calls` | Reject explicit embedding callbacks; not all portable intrinsic/semantic fallbacks. |
| `--vm-log-host-calls` | Log explicit embedder calls/constructs and native call/construct fallbacks; not every FFI operation or semantic exit. |
| `--vm-native-samples` | Specialized sampler for a self-hosted standalone build; rejects ordinary Node/js_min usage without standalone metadata. Not normal execution mode. |

Snapshot output can omit the program. Without snapshot output, provide a
program or a source action (`-e`/`-f`). `--snapshot` and `--with-snapshot`
cannot be combined.
The runner's allocation threshold is 16384 before the optional stress setting,
different from the bare Runtime default.

The C launcher itself accepts only `IMAGE program.js [arguments...]`; it does
not parse the JS runner's options. To use the already-loaded standalone
runner's limited options:

```sh
./artifacts/js_runner.exe artifacts/snap guest_runner.js \
  --vm-native --vm-profile demo8_runner.js demo8.js
```

That fast path accepts `--vm-native` (already native), `--vm-profile`,
`--vm-gc-stress`, the `--no-ion` no-op and `-e`/`-f`/`--` source-action parsing.
It rejects other VM-build options, including changing predecode mode at launch.
A request to rebuild via `--snapshot` deliberately selects the full
source-reloading build path instead. Do not document all ordinary-runner
flags as available to this fast path. See [self-hosting](self-hosting.md).

There are three distinct argument layers:

- The C loader consumes its own filename and IMAGE. The packaged launcher
  consumes only its own executable filename.
- Native bootstrap can consume `--vm-max-heap-mib N` before creating the live
  heap. This changes the reservation, not the file or a hard RSS cap.
- The resident source runner handles shell source actions and program args.
  Naming `guest_runner.js` as the program selects its limited reuse path or,
  with `--snapshot`, the genuine source-build path. A build-time `-O0` cannot
  retroactively change an existing outer kernel; suite wrappers may create
  their own inner runtime and forward its optimization choice separately.

## Tests and what they prove

The default project suite covers both embedding hosts, language/Buffer
workloads, heap/AOT internals, command-line smoke paths and multi-context
scheduling:

```sh
guest_vm/tests/run_tests.sh both
```

For a kernel front/middle-end change, start with the existing broad compiler
and backend integration checks alone, on both hosts:

```sh
node guest_vm/tools/check_kernel_compiler.js
LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_vm/tools/check_kernel_compiler.js
```

This entry point reuses `kernel_compiler_test.js`; it does not define another
language micro-test suite. Node checks shared IR/JS and macro output; js_min
also executes the generated i386 code. It is not a claim that unrelated full
corpora or graphical paths were rerun.

The serial launcher acceptance supervisor accepts an explicitly disposable
snapshot input. In executable-only mode it records that image's identity and
deletes the input **before the first gate**; resuming the same command uses
its saved report and does not require recreating the input. For example:

```sh
cp artifacts/snap artifacts/acceptance-input.snap
node guest_vm/tools/validate_snapshot_exe_suites.js \
  artifacts/acceptance-input.snap artifacts/guest_vm.exe artifacts/acceptance \
  --phase exe
```

Keep the original image elsewhere if needed. This deletion is a deliberate
property of the test supervisor, not the snapshot converter or executable.
The converter never mutates its input. `--only NAME,NAME` selects explicitly
partial gates; reports retain that scope. Heavy jobs run serially.

Bounded GC audits check graph integrity without a long graphical run:

```sh
node guest_vm/tests/gc_stress.js
LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_vm/tests/gc_stress.js
./artifacts/js_runner.exe artifacts/snap guest_vm/tests/gc_stress_workload.js
./artifacts/guest_vm.exe guest_vm/tests/gc_stress.js
```

The embedding stress driver performs structural edge/property-index audits;
the standalone workload exercises surviving data with native collections.
The full structural driver also runs inside the standalone executable as
shown; it constructs and checks its own bounded runtime. The latest program
matrix runs 24 rounds/30 structural audits with an 8-MiB test-heap cap.
Embedding-collection counts and native-counter counts are different; a zero
native counter does not mean the mixed workload never collected.
Neither driver proves all possible lifetimes safe. The snapshot gate verifies
program/environment independence, Node/js_min identity, actual standalone
source rebuild and the byte-identical fixed point:

```sh
guest_vm/tests/run_standalone_snapshot_test.sh both
```

External suite commands use existing wrappers; do not modify the corpora:

```sh
./artifacts/js_runner.exe artifacts/snap test262_runner.js
TZ=UTC ./artifacts/js_runner.exe artifacts/snap ecma_tests_runner.js --verbose
TZ=UTC node ecma_tests_runner_node.js --verbose
./artifacts/js_runner.exe artifacts/snap octane_runner.js zlib
node --jitless octane_node_runner.js zlib
./artifacts/guest_vm.exe js_interpreter_runner.js
node js_interpreter_runner_node.js
```

The [JS-Interpreter harness](../../JS_INTERPRETER.md) loads the two unmodified
external source scripts and runs a shared small end-to-end selection. It is
not the minimized bundle or a full upstream conformance suite. Its Node entry
point runs without the guest VM; both use the same synchronous RegExp policy,
expected results and per-case timing/summary contract.

Default ECMA selection has four documented slow exclusions; timeouts are
failures, not passes. Imported Test262 coverage does not contain all built-in
chapters. Octane quick correctness and stock timed runs are different
contracts. A stock suite score is not a process wall-time ratio. Follow the
wrapper documentation when selecting full sweeps or explicit subsets.
Run memory-heavy jobs serially on the current machine. No multithreading is
needed to measure or improve the interpreter.

For the full stock Octane matrix, run each group in a fresh serial process:

```sh
for suite in Richards DeltaBlue Crypto RayTrace EarleyBoyer Splay \
  NavierStokes PdfJS Mandreel Gameboy CodeLoad Box2D zlib Typescript RegExp
do
  ./artifacts/guest_vm.exe octane_runner.js "$suite"
done
```

Check the score/correctness markers as well as process status: a shell's
error reporting can otherwise look like a successful invocation. Do not use
quick runs as stock scores or overlap this sweep with cscript/other suites.
Latest [full scores/time/RSS and controls](isfinite-full-validation.md),
[source-build memory](self-hosting.md#build-memory-and-resource-limits),
[cscript commands](wsh-build.md) and [mishmashvm procedure](windows-mishmashvm.md)
have separate scope; a successful Linux run is not a new Windows corpus run.

The [Object-operation cutover audit](../../OBJECT_OPERATIONS_VALIDATION_2026-11-06.md)
is historical. Current combined acceptance is in [validation.md](validation.md).
The broad property integration runs with stock Node, guest_runner or a
standalone image:

```sh
node guest_vm/tests/object_operations_integration.js
./artifacts/js_runner.exe artifacts/snap guest_vm/tests/object_operations_integration.js
./artifacts/js_runner.exe artifacts/snap guest_runner.js --vm-native --vm-gc-stress guest_vm/tests/object_operations_integration.js
```

To isolate the existing native interpreter integration without defining another
micro-test suite, use tools/check_native_interpreter.js --predecode, optionally
with --allocation-stack, on Node or js_min. Preserve the fixture's 256 KiB cap.
When a corpus harness reloads VM/library source, run a reference image from its
matching source checkout: old images combined with current on-disk libraries
are not a valid baseline comparison.

The [2026-11-05 cleanup validation](../../PROPERTY_CLEANUP_VALIDATION_2026-11-05.md)
records that earlier checkpoint, not current counts or feature gaps. Consult
[the current acceptance summary](validation.md)
before deciding whether a failure is known. One green smoke test is not the
current complete status.

### 2026-11-21: unmapped mishmashvm keyboard input

Historical correction and receipts; current platform/application acceptance
is linked above. Its contract-110 counts and timings are not current baselines.

Penguin Puzzle (`test(16)`) passes an undefined keyCode for unmapped SDL keys,
including `i`. Its `key in currentlyDownKeys` must test the name `"undefined"`,
not exit the standalone interpreter with unsupported opcode IN. Native
membership and named bracket access now share primitive-name conversion using
the rooted runtime strings for undefined, null and booleans. No host callback,
allocation, SDL workaround or modification to mishmashvm is involved.

SET_PROPERTY retains canonical register indices in optional predecode mode;
its numeric dispatch and register accesses use canonical value-cell accessors,
not the offset-decoding accessor used by predecoded GET_PROPERTY. Contract 110
invalidates older executable kernels. Rebuild snapshots/executables to receive
the fix; changing the source checkout cannot patch an already built image.

Acceptance so far: unchanged Penguin Puzzle accepts repeated `i`/other keys and
closes cleanly in optimized and -g -O0 standalone ELF builds, with approximately
31--33 FPS before/after on this host. Core suite passes both native-JS operand
modes: 12 programs / 321 assertions, including the added event-key map coverage.
Full optimized standalone Test262 verification passes 3292/3292, with zero
failures/timeouts/unrun tests, in 365.85 s (512660 KiB peak RSS). Temporary
receipts live under `artifacts/mish-i-*` and are not checked in; the run history
is in [TEST262_STATUS.md](../../TEST262_STATUS.md).
Fresh snapshot construction under js_min (97.11 s, 380208 KiB peak RSS) and
the standalone guest itself (82.72 s, 479756 KiB peak RSS) both complete with
outputs byte-identical to the Node-built snapshot. These timings are current
measurements, not an isolated before/after build-performance comparison.

## Diagnostics

The Linux outer-VM profiler can optionally print heap-published guest call
stacks at its sampling stops. This identifies embedding work which a nested
VM's native counters do not measure. The decoder reuses `Heap`/`HeapRecords`
field accessors, validates the snapshot/engine/mapping, and reads only the
required remote words and short source previews. It does not copy the heap,
run target code, or require binutils/gdb. These are saved call-site PCs, not
the live CPU's exact bytecode PC. It is Node-based supervisory tooling, not a
VM runtime or build dependency.

```sh
node guest_vm/tools/build_profile_image.js --vm-native --snapshot artifacts/profile.snap
node guest_vm/tools/snapshot_to_exe.js artifacts/profile.snap artifacts/profile.exe
node guest_vm/tools/profile_native_vm.js --executable --after-seconds 25 \
  --guest-frames artifacts/profile.snap --symbols artifacts/profile.snap.symbols.json \
  artifacts/profile.exe 5 guest_vm/tools/profile_ecma_entry.js --run \
  ecma_5/JSON/parse-mega-huge-array.js
```

Use an in-process profiling entry as above. Sampling a forking test supervisor
would inspect the waiting parent, not the worker which executes the test.
The supervisor pauses its single child, reads `/proc/PID/mem`, resumes it,
and terminates it after the bounded sample. This is diagnostic CPU attribution,
not a correctness completion or an ordinary-watchdog acceptance run.

- `inspectHeapRecord`, `inspectExecution` and `inspectNativeFrames` expose
  bounded, structured state without arbitrary guest coercion; see [API](api.md).
- `tools/inspect_native_exit.js` stops at an unsupported native instruction
  with opcode/file/PC filters and bounded value/record descriptions. It
  supports standalone use; read its header for the different host invocations.
  Its rejection details use the same `NativeInterpreter.CallDiagnostics`
  catalog as kernel bindings and profile output, not a positional name list.
  Dynamic property reads/writes, deletion and membership print labelled
  receiver/key cells; addition prints left/right cells. Inspection is bounded
  and does not invoke user getters or coercion methods.
  `NativeInterpreter.describeCallRejectReason(code)` formats named simple
  reasons and encoded payloads; intrinsic/value-tag/heap-type payloads include
  enum names when known. Composite pair/GC payloads remain numeric rather
  than dereferencing potentially corrupt guest values. The raw code protocol
  used by the standalone entry stub is unchanged.
  `NativeInterpreter.sourceLocation(program, pc)` returns filename/line/column
  from available program metadata; unavailable positions are zero, not an
  invented line 1. This does not create missing source maps for adopted code.
- `tools/run_ecma_diagnostic.js` adds focused ECMA exception/imported-prototype
  and instruction diagnostics. It is optional tooling, not a VM dependency.
- `tools/inspect_kernel_build.js`, `inspect_native_exit.js` and the profiling
  tools help distinguish frontend, lowering, assembly, allocation and guest
  execution time. `retainNativeBuildIR` is opt-in because build IR is normally
  released after compilation.
- `tools/build_profile_image.js` can expose kernel/build information under
  the supported build hosts. Generated captures belong in ignored artifacts.

An “unsupported opcode CALL” diagnostic means the kernel declined that call
case. Inspect intrinsic ID/reject reason, frame/program and allocation flag;
do not infer that all calls or all of that intrinsic are unimplemented.
Diagnostic reason bases are named constants in source. Do not add numeric
reason offsets at call sites without a shared name.

Location-rich portable programs can report filename/line/column. Adopted
programs retain a compact traced debug record. The standalone source runner
requests statement PC/line/column capture; low-level frontend compilation
defaults to filename/default position unless capture is requested. This is
not a separate shell-versus-Node image policy. Standalone unsupported exits print a bounded guest
frame backtrace using this metadata. An already-unwound exception cannot
recover its original frames this way: this is not throw-time `Error.stack`
capture. The API must not promise uniform full stack/location metadata across
all paths.

## Change checklist

1. Identify whether the operation exists in portable Runtime, a guest library,
   a native kernel helper or several of these. Preserve semantics on every
   supported route, including strictness, descriptors, coercion callbacks,
   negative zero and holes.
2. For new heap fields, add named accessors/constants and all tracing edges,
   native marking, snapshot normalization/rebinding and introspection. Keep
   raw offsets inside layout/memory modules, not scattered semantic code.
3. Root temporary graphs before allocation; publish frames before spills.
   Reacquire property descriptors after a callback/mutation. Never share a
   free span between portable and native allocator indexes.
4. Check both kernel backends and cross-host image identity. The old shell's
   `Function.toString()` is a decompiler and has historically changed source
   binding structure; a Node-only image comparison cannot detect that.
5. Bump `HeapRecords.NativeInterpreterContractVersion` for executable
   incompatibility; update image format/loader validation if the file ABI
   changes. Ordinary loading does not rebuild a source fingerprint to save
   you from a stale contract version.
6. Run bounded correctness/GC gates, then relevant live integrations and
   controlled stock benchmarks/builds. Compare filenames, not just total pass
   counts. Preserve the old working image/source tree for paired comparisons.
7. Update these docs, status histories and known limitations. Check in working
   code regularly. Keep logs, binaries, images and generated build products
   under ignored `artifacts/`, not in version control.

Useful invariants are explained in [execution and GC](execution-and-gc.md).
Do not repair a VM regression by changing a demo or special-casing a corpus
filename. Do not claim a planned representation migration has landed merely
because its infrastructure exists.
