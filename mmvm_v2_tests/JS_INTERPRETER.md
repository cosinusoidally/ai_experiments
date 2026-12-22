# JS-Interpreter integration harness

The unmodified local JS-Interpreter copy runs under the freestanding guest VM.
The harness follows its documented source setup: load **acorn.js**, then
**interpreter.js**, construct `Interpreter`, and use its public execution API.
It never loads/builds `acorn_interpreter.js`, runs Closure Compiler, invokes
Python, downloads dependencies or writes into the external checkout.

This is an initial four-case integration suite, not an upstream conformance
suite or proof that every JS-Interpreter feature works on the guest VM.

### Selecting a local alternative interpreter

The shared four-case harness accepts `--interpreter FILE` on both hosts:

```sh
node js_interpreter_runner_node.js --interpreter js_interpreter_stub.js
./artifacts/guest_vm.exe js_interpreter_runner.js --interpreter js_interpreter_stub.js
```

Without this option, it still loads the original external
`../../js_tests/JS-Interpreter/interpreter.js`. `--directory PATH` continues
to select the external source directory: Acorn always loads from there, and
the interpreter also loads from there unless explicitly overridden. Option
order does not affect that resolution. The Node wrapper resolves relative
file paths from `mmvm_v2_tests`; run the guest invocation from that directory
too. No package.json, npm packages or external-source edits are needed.

The alternative is loaded **instead of**, not after, the external interpreter.
It is an ES3-compatible classic script exporting the constructor as
`this.Interpreter`. It can use the already-loaded `this.acorn`. It must meet
the same constructor/callback, run/step/appendCode, property/native-function
bridge and completion-value contract exercised by the existing cases.

`js_interpreter_stub.js` is a local skeleton documenting that interface.
It deliberately throws an actionable not-implemented error: selecting it
must report failures and exit nonzero, not pretend to pass or delegate
execution to Node/the guest host. Default case execution, output checks,
timings, selection, repetition and fail-fast behavior are unchanged.
`--list` and `--help` still return before loading either interpreter.

The optional local modified copy is `js_interpreter_opt.js`; see
[local interpreter provenance, benchmarks and changes](JS_INTERPRETER_OPT.md).
`--benchmarks` selects representative optional workloads instead of the four
default correctness cases, and can be combined with `--interpreter FILE`.

Selection also applies to `js_interpreter_guestvm_node.js`,
`js_interpreter_build_node.js`, the bounded `js_interpreter_build_guest.js` /
`js_interpreter_build_guest_monitor.js` experiments,
`js_interpreter_acorn_self_node.js` and `js_interpreter_serialize_node.js`.
The profiling experiments retain their explicitly documented external inputs.
The local implementation's optional `runSteps(limit)` API permits bounded
batches without per-node debugger overhead; `--batch-size N` exercises it in
the shared controller and `--batch` selects it for the self-parse experiment.
All defaults still select the external implementation. See the local
implementation document for API details and measured/rejected candidates.

22 December 2026 validation: the unchanged default interpreter passes all
four cases on direct Node and the native guest executable. Explicitly selecting
the external interpreter also passes on both hosts (Node additionally passes
two repetitions, eight cases). Selecting the local stub reports zero passes,
four failures and a nonzero exit on both hosts; Node fail-fast reports one
failure and three not run. Missing `--interpreter` arguments are rejected,
and `--help` advertises the option. No VM implementation or external library
changes were required.

For architectural tradeoffs, measured bottlenecks and proposed improvements,
see the [JS-Interpreter architecture review](JS_INTERPRETER_REVIEW.md) and
[CPU profiling report](JS_INTERPRETER_PROFILE.md). These review the external
library; they are not proposed changes already applied to our guest VM.
The separate [supervised snapshot-build experiment](JS_INTERPRETER_BUILD.md)
documents its host adapters, safety limits, progress receipts and build status,
including a bounded build running under the native guest executable.

## Layout and invocation

Run from `mmvm_v2_tests`. The default external source location is
`../../js_tests/JS-Interpreter/`, alongside the other read-only test inputs.
The path is relative; `--directory PATH` selects another local copy.

With a compatible standalone guest executable:

```sh
./artifacts/guest_vm.exe js_interpreter_runner.js
./artifacts/guest_vm.exe js_interpreter_runner.js fibonacci append-step
```

The ordinary snapshot launcher can invoke the same program:

```sh
./artifacts/js_runner.exe artifacts/snap js_interpreter_runner.js
```

Direct Node comparison, **without the guest VM**, uses the same controller
and cases:

```sh
node js_interpreter_runner_node.js
node --jitless js_interpreter_runner_node.js
```

For a new local image using the existing build tools and fresh output names:

```sh
node guest_runner.js --vm-native --snapshot artifacts/js-interpreter.snap
node guest_vm/tools/snapshot_to_exe.js artifacts/js-interpreter.snap artifacts/js-interpreter-guest.exe
./artifacts/js-interpreter-guest.exe js_interpreter_runner.js
```

The packager refuses to overwrite an existing executable. Node is one build
host, not an execution dependency of the resulting image. The shared harness
also runs through `js_min.exe guest_runner.js --vm-native`; configure the
existing shell's `LD_LIBRARY_PATH`, not an rpath or a shell rebuild. For
example, an explicit compatible interpreter-code image avoids rebuilding
the kernel for a hosted check:

```sh
LD_LIBRARY_PATH=../../firefox-1.0.8/lib \
  ../../mmvm_v2/artifacts/js_min.exe guest_runner.js --vm-native \
  --with-snapshot artifacts/js-interpreter.snap js_interpreter_runner.js
```

## Cases and result contract

`js_interpreter_cases.js` is the shared, ES3-compatible registry. Its source
strings execute **inside JS-Interpreter**, itself running on the selected
outer engine; they are not directly evaluated by Node or the guest compiler.

| Case | Checked behaviour |
| --- | --- |
| `hello` | `run()`, result 42 and exact output through an exposed native-function print wrapper |
| `fibonacci` | Functions, loops, array operations and the exact 16-term result |
| `collections` | Closures, prototypes, an accessor, array polyfills, catch/finally, JSON and a capturing RegExp |
| `append-step` | `run()`, `appendCode()` and `step()` preserve one interpreter's state and produce 2 then 42 |

Every case constructs a new JS-Interpreter instance, including its normal
polyfill parsing/initialization. Only the two outer library scripts are loaded
once per harness invocation. The harness checks completion values and any
expected print output; successful loading or a zero-assertion execution is not
enough. The append case additionally requires actual stepping progress.

All cases run by default. Exact case-name selectors and `all` are accepted;
overlapping/duplicate selectors run each selected case once in registry order.
Both entry points accept the same flags:

- `--list`: list selected cases without loading the external libraries.
- `--repeat N`: run the selection N times with new interpreter instances
  (integer 1 through 1000).
- `--fail-fast`: stop after the first case failure. Default behaviour continues.
- `--summary-only`: suppress progress/passing rows, retaining failures/totals.
- `--directory PATH`: override the external source directory.
- `--help`: print usage without loading the suite.

By default the harness prints source-load progress, RUN, output and PASS/FAIL
rows. Passing rows include constructor/setup, execution and total milliseconds.
The summary includes selected cases, repetitions, pass/fail/not-run counts,
library-load time and total harness time. A failed case reports its phase and
available exception stack, continues unless fail-fast was requested, and
causes a nonzero final exit. Invalid selectors or required source-load errors
abort setup with a nonzero exit. No case is silently skipped.

These initial cases are synchronous. Unexpected pending asynchronous work is a
failure, not a passing or repeatedly polled result. The harness does not yet
cover asynchronous APIs, DOM demos, serialization, or broad Date/Unicode
behaviour. Remaining Date/Unicode VM work stays parked.
Cases share one outer process; the initial harness has no per-case OS isolation
or wall-clock watchdog. It can continue after a caught case exception, not
after an outer VM crash or an uninterruptible call. The registered workloads
are trusted and finite; this is not an arbitrary untrusted-program service.

## Execution boundary and RegExp policy

Both runners select the external library's documented **REGEXP_MODE = 1**.
This is runtime configuration, not an edit to its source. JS-Interpreter calls
its outer engine's synchronous RegExp operations: the guest RegExp engine in
the freestanding guest, V8 in direct Node. No Worker/thread or inner Node `vm`
service is used. Mode 1 has **no RegExp timeout isolation**; use trusted bounded
cases, not untrusted patterns or programs that may loop forever.

The direct Node adapter uses built-in `fs`, `path` and `vm` only to load the
classic outer scripts into a fresh global environment, without CommonJS
`module`/`exports` redirecting Acorn's export. It does not load any guest-VM
implementation or replace JS-Interpreter's parser/dispatch with Node eval.
The guest runner uses its ordinary `load` implementation and guest services.

To extend coverage, add a named end-to-end entry to the shared registry with
source and an expected completion value/output. Keep one shared controller,
unchanged external sources and the same configuration on both engines.

## Acceptance and initial measurements, 21 December 2026

All four cases pass on:

- The freestanding Linux guest executable (native contract 171).
- The hosted js_min/native guest using the explicit compatible snapshot above.
- Direct Node, with and without `--jitless`.

The guest repeated selection passes **12/12** (`--repeat 3`). Listing,
deduplicated selection and summary-only modes pass on both direct Node and
the executable. In-memory negative controls deliberately change our hello
case's expected value, not JS-Interpreter: both engines report **3 pass /
one fail / zero not run** normally, **zero pass / one fail / three not run**
with fail-fast, and nonzero exit in either mode. This verifies that a bad
result is not reported as a successful suite.

One fresh-process sample per engine, same four cases:

| Outer engine | Process wall seconds | Peak RSS KiB | Harness elapsed ms | Library load ms |
| --- | ---: | ---: | ---: | ---: |
| Direct Node | 0.28 | 67520 | 218.000 | 7.000 |
| Direct Node `--jitless` | 0.28 | 55784 | 234.000 | 5.000 |
| Freestanding guest | 2.66 | 59008 | 2345.223 | 1625.656 |

These small cold integration trials are **not benchmark scores or a general
JIT/jitless performance comparison**. Process time includes launcher startup;
harness time starts after reading its controller/registry and includes loading
the external source. Setup includes Acorn parsing and normal interpreter
polyfill initialization; execution time excludes that constructor work.
Guest source loading includes its own parsing/compilation, not only file I/O.
The clock is the outer engine's Date clock and has its available resolution.
The three-repeat guest invocation takes 3860.524 ms inside the harness; it
reuses loaded library code, not prebuilt interpreter instances.

No VM fix is needed for these cases. The newly built snapshot is byte-identical
to the previously validated contract-171 image (SHA-256
`9ec57706371ac4fc58297475cdb58fcf0370055e7b1219aaa2f42f6aa9e9847f`).
No full ECMA/Test262/Octane or Windows cycle is claimed for this new harness;
the existing VM source and compatibility version are unchanged.

The two loaded external files have the same SHA-256 before and after testing:

```text
6146ec5e6d71caa6c5a6c117002278389db27cf5855609301b8d66d4cac46b96  acorn.js
9ee1e02e128c1890c766f417daa1877734463933fafd84c0c9cfe29bf553f8d6  interpreter.js
```

Temporary receipts use `artifacts/js-interpreter-*`, including separate Node,
jitless, guest, hosted, repeat and negative-control logs. They are ignored,
not guaranteed to survive cleanup, and are not dependencies of either runner.

## Node and guest-shell interpreted Acorn comparison

### Can JS-Interpreter execute the guest VM implementation?

The optional bounded probe is:

```sh
node --max-old-space-size=384 js_interpreter_guestvm_node.js
```

This is an optional experiment, not part of the default four-case suite.
On 21 December 2026 the initial run **without** a function-source bridge
parsed and loaded, but could not construct/run the VM:

- The original Acorn parser accepts all 53 original modules named by the
  public shell bootstrap, totaling 3024740 source bytes, in 381 ms.
- JS-Interpreter constructs its execution image of those concatenated module
  texts by 953 ms, and executes module initialization by 1061 ms.
- The next step is a portable `new GuestVM(...)` and intended `run("6 * 7;")`.
  Construction fails after 59344 outer steps with
  `SyntaxError: <kernel>:1:28: expected expression`.
- Cause: unmodified JS-Interpreter's Function.prototype.toString wrapper
  (`interpreter.js:805`) returns the literal `function() { ... }`, not actual
  function source. Our kernel compiler uses function.toString to obtain its
  input (`guest_vm/aot/kernel_compiler.js`, `compileGraph` and
  `compileKernelFunction`); the placeholder's ellipsis is invalid input.
- Whole diagnostic process: 1.18 s wall, 1.32 s user CPU, 0.21 s system CPU,
  182312 KiB peak RSS. This is time to an identified failure, not execution
  performance for a working VM-inside-JS-Interpreter.

The probe uses the public bootstrap's dependency order and concatenates
original module text, rather than changing modules or forwarding GuestVM calls
to Node. It tests the portable storage/JS backend, not native x86 execution.
Parsing is done by the same native outer Acorn used by normal JS-Interpreter
construction; this is not a claim of Acorn interpreting itself while parsing
the VM. The subsequent module execution and attempted VM construction really
are interpreted. No dependency on host typed arrays blocks this stage: the
portable memory layer has an ordinary-array fallback.

That original receipt is `artifacts/js-interpreter-guestvm-probe.{log,time}`.

#### Experiment-local function-source polyfill: successful execution

The current probe installs a Function.prototype.toString source bridge **only
inside this experiment's JS-Interpreter instance**. It is not added to
`js_interpreter_polyfills.js` or any general harness. A parser wrapper records
original source strings and function spans in a Node-owned WeakMap keyed by
function AST nodes, before the library changes locations for eval/polyfills.
The native wrapper installed through JS-Interpreter's existing API returns
the original source slice for an interpreted function; non-function receivers
raise TypeError, absent metadata errors explicitly, and native functions get
a native-code representation rather than an invented interpreted body.
Source strings are retained by reference, not copied once per function.

This lets our kernel compiler obtain its genuine input source and generate
its JS backend normally. Generated Function-constructor code is parsed and
executed by JS-Interpreter, not compiled/executed directly by Node on the
probe's behalf. It is still a host-assisted source-introspection experiment,
not a claim that stock JS-Interpreter supports source-preserving toString.

The bounded run now **passes**:

- All 53 original modules parse, then their initialization is interpreted.
- The portable guest VM constructs, compiles and executes
  `var answer = 6 * 7;` using its own parser/compiler/interpreter and heap.
- Reading `innerVM.runtime.getGlobal(innerVM.context, "answer")` gives **42**;
  the probe checks it and destroys the VM. Ordinary `VM.run()` returns
  undefined for script completion, so it is not used as the result assertion.
- 61 function-source requests (including the displayed source preview),
  65270966 outer interpreter steps; construction milestone at 32.017 s and
  checked result at 32.476 s from the start of the probe's parse phase.
- Whole process **32.56 s wall**, **32.74 s user CPU**, **0.38 s system CPU**,
  **306708 KiB peak RSS** (299.5 MiB). These are one run's observations,
  dominated by VM construction, not an application throughput benchmark.

The probe keeps a cooperative 60-second execution limit and the documented
384 MiB V8 old-space limit (not a hard total-RSS limit). Current receipts:
`artifacts/js-interpreter-guestvm-source-probe.{log,time}`. No native x86
execution, full guest standard-library/application coverage, or broader
Function.toString conformance is established. Neither the external
JS-Interpreter sources nor any guest VM implementation modules were modified.

#### Existing guest fixtures and measured nesting overhead

The same experiment has a `--core` mode, using six **unchanged existing**
guest fixtures rather than adding language micro-tests. It constructs one
portable VM, then creates and destroys a fresh context for each fixture.
The direct control uses the same runtime/context policy, heap options
(2 MiB initially, 16 MiB maximum), sources and assertions. Normal project
suite execution uses its own isolation policy; this is an explicit experiment,
not a replacement for that suite. Source introspection remains local to this
one probe; no general harness or VM source changes are involved.

Run serially from `mmvm_v2_tests`:

```sh
node --max-old-space-size=384 js_interpreter_guestvm_node.js --core
node --max-old-space-size=384 js_interpreter_guestvm_node.js --core --direct
node --jitless --max-old-space-size=384 js_interpreter_guestvm_node.js --core --direct
```

On 21 December 2026, all paths pass the same **116 assertions in six files**:

| Existing fixture | Assertions | Direct Node | VM inside JS-Interpreter on Node | Nested/direct |
| --- | ---: | ---: | ---: | ---: |
| `language/arithmetic.js` | 11 | 9.271 ms | 1691.843 ms | 182x |
| `language/for_loop.js` | 3 | 4.539 ms | 1329.479 ms | 293x |
| `language/functions_objects.js` | 37 | 52.254 ms | 15856.009 ms | 303x |
| `language/object_control.js` | 24 | 33.272 ms | 10230.165 ms | 307x |
| `language/closure_fallback.js` | 7 | 16.241 ms | 10515.750 ms | 647x |
| `buffer/buffer_guest.js` | 34 | 9.032 ms | 4008.164 ms | 444x |

The fixtures cover functions, closures, objects, accessors, control flow,
explicit guest collection and Buffer allocation, shared slices, indexed
access, binary reads/writes and overlapping copy. The guest VM supplies these
semantics itself; native JS-Interpreter typed-array APIs are not substituted
for guest buffers. The smoke result 42 is checked as well.

| Measurement | Direct Node JIT | Direct Node jitless | VM inside JS-Interpreter, outer Node JIT |
| --- | ---: | ---: | ---: |
| Whole-process wall time | 0.51 s | 0.64 s | 76.97 s |
| User CPU time | 0.56 s | 0.59 s | 76.22 s |
| System CPU time | 0.06 s | 0.03 s | 0.49 s |
| Peak RSS | 82908 KiB | 57752 KiB | 321588 KiB |
| Six-fixture phase, excluding VM construction | 125.403 ms | 260.076 ms | 43632.240 ms |

Startup and fixture execution must not be conflated: the nested run reaches
constructed-VM at 32.600 s from its parse-phase start, while the direct JIT
control loads/constructs in 323.513 ms (jitless 332.220 ms). The clocks enclose
different host-loader work, so these startup milestones are descriptive,
not isolated constructor CPU measurements. The six-fixture phase includes
context creation/destruction, parsing/compilation, assertions and collection
on every path. It is approximately **348 times slower** nested than direct
JIT, or **168 times slower** than direct jitless. Whole-process overhead is
about 151x and 120x respectively, including setup. Peak RSS is 314.1 MiB
nested versus 81.0 MiB direct JIT / 56.4 MiB direct jitless; this includes
JS-Interpreter, source/AST metadata and its source registry, not just the
guest heap.

The nested run finishes in 161430604 outer steps with 61 function-source
requests. `--core` has a cooperative 120-second execution cap, while the
default smoke mode retains 60 seconds. Progress prints at roughly five-second
intervals; budget checks remain every 50000 outer steps. These are single
cold-process samples of a bounded correctness workload, not steady-state
application throughput or a measurement of the native x86 guest interpreter.
There is no claim that the full guest suite, Test262, Octane or applications
have been run under this nesting arrangement.

Receipts: `artifacts/js-interpreter-guestvm-core.{log,time}`,
`artifacts/js-interpreter-guestvm-core-direct.{log,time}`,
`artifacts/js-interpreter-guestvm-core-direct-jitless.{log,time}`, and
`artifacts/js-interpreter-guestvm-core-comparison.json`.

#### Explicit startup, compilation and execution boundaries

The newer phased benchmark supersedes the earlier milestone-derived timing
for separating costs. `js_interpreter_guestvm_workload.js` is one ES3 driver
used by **both** the direct and nested paths. It calls the same GuestVM APIs,
with the same options, smoke warm-up and fixtures. On the direct path Node
executes this driver; on the nested path JS-Interpreter executes it. The
experiment-only source bridge remains only in `js_interpreter_guestvm_node.js`.

Host monotonic-clock `phaseBegin`/`phaseEnd` callbacks surround exactly:

- **VM startup:** `new GuestVM(...)` only, after implementation modules load.
- **Context creation:** `jsRuntime.createContext()`, separately per fixture.
- **Compile:** `testContext.compile(source, filename)`; includes parsing,
  compilation and program registration, but no execution of that test.
- **Execute:** `testContext.runProgram(program)` using already compiled code.
  This includes normal execution entry/global binding setup, assertions,
  explicit test collections and any lazily initialized runtime support.
- **Cleanup:** context destruction and final VM destruction, separately.

The split is equivalent to the existing `run` API, whose `start` calls
`startProgram(compile(...))`; it does not change VM semantics. Marker calls
add small host/interpreter-boundary overhead. They only timestamp operations;
they never run the guest VM on behalf of JS-Interpreter. Reports and progress
printing are outside the timed operation windows. This is wall-clock phase
timing, not a claim of per-phase CPU attribution.

Fresh serial Node v24.14.1 measurements on 21 December 2026, all passing
six fixtures / 116 assertions:

| Phase | Direct Node JIT | Direct Node jitless | Inside JS-Interpreter, outer Node JIT |
| --- | ---: | ---: | ---: |
| Guest VM startup, excluding module loading | **230.990 ms** | **233.442 ms** | **31515.904 ms** |
| Six context creations | 0.966 ms | 3.862 ms | 1212.510 ms |
| Test-program parsing/compilation | **44.975 ms** | **57.818 ms** | **10303.909 ms** |
| Test-program execution, already compiled | **90.667 ms** | **177.473 ms** | **30275.021 ms** |
| Six context destructions | 0.134 ms | 0.132 ms | 1.516 ms |

Startup is about **136x** slower nested than direct JIT. After startup and
context creation, test compilation is about **229x** slower and execution
about **334x** slower. Combined compile + execution is 40.579 s nested versus
135.642 ms direct JIT, about **299x**, without including startup or context
management. The nested/direct-jitless execution ratio is about **171x**.
These are the requested separated costs, not the earlier all-in fixture
phase's 348x ratio. Differences between old and new observations also include
measurement variation and the now-matched pre-fixture smoke warm-up.

Execution-only detail (context setup and compile excluded):

| Fixture | Direct Node JIT | Inside JS-Interpreter |
| --- | ---: | ---: |
| `language/arithmetic.js` | 2.786 ms | 658.925 ms |
| `language/for_loop.js` | 1.348 ms | 856.445 ms |
| `language/functions_objects.js` | 40.838 ms | 11198.764 ms |
| `language/object_control.js` | 19.692 ms | 7258.336 ms |
| `language/closure_fallback.js` | 19.272 ms | 8267.771 ms |
| `buffer/buffer_guest.js` | 6.731 ms | 2034.780 ms |

Nested host preparation is **not** guest VM startup: loading Acorn and
JS-Interpreter takes 7.102 ms; reading and separately checking the original
modules with Acorn takes 468.277 ms; constructing the outer JS-Interpreter
(including its parse of the bundle and builtin initialization) takes
917.992 ms; interpreting guest VM module definitions takes 133.957 ms.
Direct Node module loading is separately 83.515 ms (jitless 75.683 ms).
There is also a separately timed smoke run: 1.621 ms direct JIT, 2.844 ms
direct jitless, 483.363 ms nested. None of these is included in the table's
startup or test compile/execute rows.

Whole-process wall times remain distinct: **0.52 s** direct JIT, **0.60 s**
direct jitless, **75.42 s** nested. Peak RSS: **75536 KiB**, **57884 KiB**,
**320784 KiB** respectively. These are process-wide peaks, not per-phase
memory readings. Runs are single cold-process observations, not statistical
confidence intervals or native x86 backend performance measurements.

Use the same three `--core` invocations above. Structured timing reports:
`artifacts/js-interpreter-guestvm-phased-{direct,direct-jitless,nested}.json`.
Matching process receipts:
`artifacts/js-interpreter-guestvm-phased-{direct,direct-jitless,nested}.{log,time}`.
Phase totals are also printed, and successful reports reject incomplete or
mismatched timing phases. No source changes to the guest VM or external
JS-Interpreter were needed, and the general harness remains untouched.

### Running JS-Interpreter inside itself

`node js_interpreter_nested_node.js` is an optional Node-only self-interpretation
probe, with a cooperative 120-second limit checked every 50000 outer steps.
It executes the complete original Acorn and JS-Interpreter sources inside
an outer JS-Interpreter, then constructs an inner interpreter for
`var message = "Hello, world!"; print(message);` and runs it. The flags
polyfill is installed inside the interpreted realm as well; regex mode is
synchronous at both interpreter levels. No external source is modified.

The 21 December 2026 Node v24.14.1 run passes: it reports implementation
loaded, inner interpreter constructed, `Hello, world!`, and inner execution
complete. It takes 6434756 outer steps, 19.15 seconds whole-process wall time,
and 142160 KiB peak RSS (138.8 MiB). This demonstrates a working nested
hello-world case, not comprehensive validation of every API under nesting.
Logs/timing: `artifacts/js-interpreter-nested-node.{log,time}`.

The native outer Acorn parser is guarded during execution. The only allowed
inputs are the two fixed coercion helpers `this.toString();` and
`this.valueOf();`, used by JS-Interpreter's native object-coercion bridge;
338 such helper parses occur. All other outer-parser inputs are rejected.
Consequently the inner target and constructor's standard-library polyfills
are parsed by interpreted Acorn, not delegated to Node's parser. The outer
interpreter's initial source parse and construction occur before this guard.
This is nested interpretation on Node, not a standalone/self-hosted native
runtime: primitive operations ultimately still use the outer engine.

### Pre-execution serialization example

#### Pre-execution image of JS-Interpreter itself

The same harness supports this larger image without nested execution:

```sh
/usr/bin/time -v node js_interpreter_serialize_node.js self-build
/usr/bin/time -v node js_interpreter_serialize_node.js self-verify
```

`self-build` runs Acorn and JS-Interpreter directly on Node, constructing an
interpreter whose saved program consists of our flags polyfill, unmodified
Acorn source, unmodified JS-Interpreter source, and a final synchronous-regex
configuration statement. It does not call `step()` or `run()` on that program
or create a further interpreted interpreter. The normal outer interpreter's
builtin initialization still occurs during construction. The saved program's
`Interpreter` binding remains undefined at the pre-execution boundary.
The standard demo `print` host binding is registered for consistent restore.

On 21 December 2026, default Node v24.14.1 generated the image from
247569 bytes of combined source (247555 UTF-16 code units):

- Compact image: `artifacts/js-interpreter-self.image.json`, **3908943 bytes**
  (3.73 MiB), with 32739 object records.
- Readable image: `artifacts/js-interpreter-self.image.pretty.json`,
  **6453581 bytes** (6.15 MiB).
- Exact combined program: `artifacts/js-interpreter-self.js`.
- Counts and phase timings: `artifacts/js-interpreter-self.image-report.json`.
- Generation: **1.05 s wall**, **1.00 s user CPU**, **0.17 s system CPU**,
  **166208 KiB peak RSS** (162.3 MiB), 111% measured process CPU utilization.
  This is the stock Node runtime's total process accounting; the harness
  creates no threads or workers and runs no tasks in parallel.
- Approximate harness phases: load host 8 ms, construct/parse 175 ms,
  serialize graph 502 ms, stringify both representations 201 ms, write files
  61 ms. Phase times exclude some reporting/traversal and process startup.

The records comprise 27294 AST nodes, 3866 arrays, 927 null-prototype maps,
244 pseudo-objects, 234 ordinary objects, 148 native-function references,
13 scopes, 12 regexes and one execution state. This is a complete logical
execution-state image, including builtins/polyfills, not a compact AST-only
format. Peak RSS includes both JSON representations, graph records, original
ASTs and source, and Node itself; it is not the minimum memory for image loading.

`self-verify` is a **separate process**: it initializes an empty interpreter,
disables its parser, restores the saved graph and checks the unstarted state.
It reserializes the restored graph and requires byte-identical compact JSON.
It never runs the saved implementation. Verification passed in **1.40 s wall**,
1.32 s user CPU, 0.19 s system CPU, with **191508 KiB peak RSS** (187.0 MiB).
That larger verification peak is separate from generation. Measurement logs
are `artifacts/js-interpreter-self-{build,verify}.{log,time}`. These are single
observations and all generated files remain ignored artifacts.

Guest-shell comparison attempt (21 December 2026): the harness now has a
shell adapter using `read/load/print` and libc `fopen/fwrite/fclose` for explicit
UTF-8 output. Self-image files use `artifacts/js-interpreter-self-guest.*`,
leaving Node reference images untouched. The artifact directory must exist.
Invocation is `artifacts/js-interpreter-guest.exe js_interpreter_serialize_node.js
self-build` (or `self-verify`, after a successful build).

The first guest build, **before the encodeURI harness polyfill**, was blocked:
the unchanged external serializer calls
`encodeURI(loc.source)` in `demos/serialize.js:453`. The standalone guest has
no native implementation for that global: `installURIFunction` in
`guest_vm/runtime.js` assigns `NativeIntrinsics.NONE` to `encodeURI`, unlike
`encodeURIComponent`, `decodeURI`, and `decodeURIComponent`. The native CALL
therefore exits with opcode 23 / detail 20 (`CALL_REJECT_INTRINSIC_ID`). This
is not an exhausted maximum heap. It failed after 12.12 s wall, 11.93 s user
CPU and 0.11 s system CPU, with 75392 KiB peak RSS. No image was produced;
that attempt established no successful performance or image-equality result.
The VM and external serializer were left unchanged.
Diagnostic output is `artifacts/js-interpreter-self-guest-build.{log,time}`.

After installing the user-approved harness-only `encodeURI` polyfill, both
build and restore/reserialization complete. Fresh serial measurements on
21 December 2026, with the same updated combined source on both hosts:

- Node build: **1.12 s wall / 1.02 s user CPU / 0.21 s system CPU**,
  **167256 KiB** peak RSS (163.3 MiB).
- Guest build: **37.11 s wall / 36.42 s user CPU / 0.36 s system CPU**,
  **219136 KiB** peak RSS (214.0 MiB).
- Node restore and graph reserialization: **1.44 s wall**, 1.30 s user CPU,
  0.18 s system CPU, **193996 KiB** peak RSS (189.4 MiB).
- Guest restore and graph reserialization: **50.27 s wall**, 49.64 s user CPU,
  0.39 s system CPU, **258616 KiB** peak RSS (252.6 MiB).
- Node phases: construct/parse 174 ms, graph serialization 523 ms, JSON
  stringification 196 ms, output 83 ms. Guest: 1121 ms, 21713 ms, 9689 ms,
  1229 ms respectively. Whole build is about 33.1 times slower on the guest.
  The external serializer uses its optional ES6 `Map` on Node and its existing
  array/indexOf fallback on the ES5.1 guest; these are stock library paths,
  not a controlled same-algorithm performance comparison.

Each host produces 32834 records from the same 248532 source bytes.
**The self-image dumps are not byte-identical:** Node compact image 3919659
bytes, readable 6471665; guest compact 3921756, readable 6476278. Recursive
comparison identifies exactly **148 differences**, all `props.name`: Node's
names are strings, the guest's values are encoded undefined. In
`interpreter.js:2726`, `createNativeFunction` reads `nativeFunc.name`, which
the guest does not currently supply. All remaining graph data, including
record ordering/references, matches; no fields were removed or normalized.
Each host separately passes byte-identical restore/reserialization. This is
not a claim of cross-host image identity. No Function.name workaround or VM
change was applied. Differences are saved in
`artifacts/js-interpreter-self-host-differences.json`; current run logs/timing
are `artifacts/js-interpreter-self-{node,guest}-{build,verify}-polyfill.{log,time}`.

#### Hello-world image

Run `node js_interpreter_serialize_node.js` for an optional Node demonstration
of the local library's unmodified `demos/serialize.js`, as described in its
`docs.html` serialization section. This is unrelated to guest VM snapshots.
The example writes:

- `artifacts/js-interpreter-hello.js`: the target source.
- `artifacts/js-interpreter-hello.image.json`: the full pretty-printed image.
- `artifacts/js-interpreter-hello.image-report.json`: counts and verification.

The target is `var greeting = "Hello, world!"; print(greeting);`. The script
loads our flags polyfill, original Acorn, original interpreter, and original
serializer into a Node classic-script realm. It registers a native `print`
binding, then constructs `new Interpreter(source, initializer)`. Construction
parses the user program and initializes builtins/polyfills; no user `step()`
or `run()` occurs before `serialize(instance)`. The serializer returns an array
of typed object records, which the harness writes using `JSON.stringify`.

In the 21 December 2026 run this array has 4089 records: 2562 AST nodes,
761 null-prototype maps, 353 arrays, 244 pseudo-objects, 148 native-function
records, 13 scopes, 6 ordinary objects, 1 regex and 1 execution state.
The compact representation is 380623 bytes; the indented file with final
newline is 650165 bytes. Builtin polyfill ASTs account for much of this size.
Record indices are references, not memory addresses: `{"#":4072}` refers to
array entry 4072. Record 0 holds roots; its `stateStack` points to 4071, whose
single entry is state 4072. That state has `done:false`, global scope 32 and
program AST 4073. Program body array 4074 contains the two target statements.
String-literal node 4079 holds `"Hello, world!"`.

To verify a real round trip, the harness creates a fresh realm and a fresh
interpreter from an **empty** source, registering identical host bindings in
the same order. It reads the image from disk and calls
`deserialize(JSON.parse(text), freshInterpreter)`, then `run()`. The target
outputs exactly `Hello, world!`; no output occurred before serialization or
during deserialization. The outer parser is replaced by a throwing guard
after the empty interpreter is initialized, proving the restore/run does not
reparse the target.

This is a logical interpreter-state graph, **not** bytecode, native code or
a standalone executable. It includes ASTs, scopes, interpreted objects and
execution state. Native functions are represented by IDs and must be supplied
again by a compatible initialized interpreter. The serializer requires the
uncompressed sources and depends on their internal layout; it is not a stable
cross-version format. Its native wrappers must belong to the serializer's
realm (the harness constructs them there). Builtins still initialize in the
fresh interpreter, so this demonstration does not establish a startup-speed
benefit or a fully self-contained image. No guest execution or library changes
are involved in this Node-only demonstration.

### Optional self-parsing benchmark

The follow-up [CPU profiling report](JS_INTERPRETER_PROFILE.md) explains why
the original default-context Node JIT/jitless comparison is only about 1.9x.
Most notably, avoiding Node's contextified global wrapper with the explicit
Node-only `--plain-global` diagnostic option reduces interpreted self-parsing
to 5.46 s (JIT) / 17.34 s (jitless), with identical AST JSON. Default behavior
is unchanged. The report includes weighted CPU samples, GC observations,
source hot spots, commands and limitations; the original measurements below
remain historical results, not relabeled plain-global timings.

`js_interpreter_acorn_self_node.js` measures the larger case where the target
is Acorn's complete original source, not the small syntax fixture. Run the two
modes in separate processes, serially, for independent peak-RSS measurements:

```sh
/usr/bin/time -v node js_interpreter_acorn_self_node.js direct
/usr/bin/time -v node js_interpreter_acorn_self_node.js interpreted
cmp artifacts/acorn-self-direct.ast.json artifacts/acorn-self-interpreted.ast.json
```

On 21 December 2026, Node v24.14.1 with its default JIT enabled parsed the
75382-byte source (75368 UTF-16 code units). Direct parse/serialization took
65.962 ms; interpreted parse/serialization took 15753.872 ms, about 239 times
longer. Separate complete processes took 0.14 s / 62116 KiB peak RSS and
15.99 s / 154552 KiB peak RSS respectively. RSS includes Node, loaded code,
interpreter state and AST/JSON allocations; it is not isolated AST storage.
The interpreted run took 11129454 steps including Acorn initialization.
Both JSON outputs are byte-identical (1117911 JSON bytes, plus a trailing
newline in each file). These are single cold-process observations, not a
statistically aggregated benchmark. Neither mode modifies external sources,
and no guest-VM execution is involved in these Node measurements.

Repeating both modes serially with Node v24.14.1 `--jitless` on the same day:
direct parse/serialization 70.657 ms, whole process 0.17 s, peak RSS 50760 KiB;
interpreted parse/serialization 29857.659 ms, whole process 30.12 s, peak RSS
141708 KiB. The interpreted run again executes 11129454 steps. Both AST JSON
files match each other and the earlier JIT-enabled outputs (SHA-256
`ea94c319e7c158f4b93a48a7aada95caae0b3b1cf1815151095ecbf2e140cf7b`).
Thus the long interpreted workload is about 1.90 times slower without the
outer Node JIT; the short direct parse is about 1.07 times slower in these
single cold runs. Logs/timing files use `artifacts/acorn-self-*-jitless.*`;
the AST filenames are reused by the benchmark.

The same script also supports a guest shell, run from `mmvm_v2_tests`:

```sh
artifacts/js-interpreter-guest.exe js_interpreter_acorn_self_node.js direct
artifacts/js-interpreter-guest.exe js_interpreter_acorn_self_node.js interpreted
```

The shell path uses `read/load/print`, not Node filesystem or VM emulation.
It prints one `AST JSON: ` record on successful completion; capture stdout
to retain it. Node continues writing its original AST files, so shell runs
do not overwrite the Node reference outputs.

On 21 December 2026 a freshly built current guest executable completed the
direct case: parse/serialization 1887.376 ms; whole process 3.88 s; peak RSS
74880 KiB. Its captured `artifacts/acorn-self-guest-direct.ast.json` matches
the Node JSON byte-for-byte. The initial interpreted case, before the harness
polyfill described below, did **not** complete:
it was terminated after 315.31 s, with peak RSS 58880 KiB. Its last progress
record exceeded 24 million steps, versus 11129454 for the completed Node
case. No interpreted AST was produced, so neither correctness nor a completed
execution-time comparison can be claimed for this guest self-parsing case.
That run was not a valid slowdown measurement; no guest VM implementation
changes were attempted. Logs and measurements are in
`artifacts/acorn-self-guest-{direct,interpreted}.{log,time}`. The successful
small-fixture guest comparison below is a separate, less demanding test.

#### Cause of the incomplete guest self-parsing run

The follow-up investigation on 21 December identifies a host API compatibility
gap, not a measured 315-second parsing workload. This JS-Interpreter revision
uses the post-ES5 `RegExp.prototype.flags` property. In its unmodified
`interpreter.js`, `populateRegExp` clones literal regexes with
`new RegExp(nativeRegexp.source, nativeRegexp.flags)`. The ES5.1 guest does
not expose `flags`, so cloning a global regex silently loses its `g` flag.

Acorn's `lineBreak` regex is global. While skipping its first block comment,
`skipBlockComment` repeatedly calls `lineBreak.exec(input)` to count newlines.
Without the global flag the clone returns the same first newline forever.
Temporary harness tracing showed guest `tokPos` stuck at 86 while
`tokCurLine` reached 19546 after one million steps. Node had already progressed
past that comment at 50000 steps. This explains both the excess steps and
stable low memory usage; the earlier nested run was looping, not just slow.

A direct diagnostic confirmed: guest original `.global === true`,
`typeof original.flags === "undefined"`, clone `.global === false`, repeated
match index 1 with `lastIndex` 0. Node reports `flags === "g"`, clone global,
match indices 1 then 3 then no match on the same two-newline input.
Diagnostic logs are `artifacts/acorn-self-regexp-diagnostic-{guest,node}.log`;
temporary bounded state traces are `artifacts/acorn-self-{guest,node}-trace.log`.
The tracing code was removed after diagnosis. No runtime fixes or external
source modifications were applied; `flags` itself is not an ES5.1 requirement.

#### Harness compatibility polyfill

All JS-Interpreter harnesses now load `js_interpreter_polyfills.js` in the
outer realm before loading Acorn and JS-Interpreter. Where the outer host has
no own `RegExp.prototype.flags` descriptor, it installs a non-enumerable,
configurable getter that constructs the flags string from `global`,
`ignoreCase` and `multiline`, in canonical `gim` order. Existing native
accessors, including Node's, are left untouched. This is explicitly an
ES5-flags subset: it does not add support for newer regex flags or modify the
guest VM. It lets this JS-Interpreter revision clone ES5 regexes correctly
without modifying the external library or altering its parsing algorithm.

The same helper also temporarily replaces outer-host `encodeURI` when
`typeof get_dlsym === "function"` identifies an MMVM/guest FFI host. Checking
for an absent function would not work: the standalone guest exposes the
function but cannot execute its implementation. The shim calls the supported
`encodeURIComponent`, then restores the eleven reserved URI characters
`; / ? : @ & = + $ , #` from their percent escapes. It preserves encoding of
literal percent signs, delegates UTF-8 and malformed-surrogate handling to
`encodeURIComponent`, and leaves Node's native `encodeURI` untouched. This is
only a test-harness compatibility layer, not a guest VM implementation fix;
remove the explicit replacement when standalone encodeURI is implemented.

The shim matches native Node values/exceptions for 142 diagnostic inputs:
all ASCII characters individually, reserved URI syntax, literal percent
escapes, non-ASCII and supplementary characters, malformed surrogate strings
and primitive coercions. Receipt:
`artifacts/js-interpreter-encodeuri-polyfill-check.log`. Both hosts also pass
all four baseline JS-Interpreter cases after this addition, and Node's
hello-world serialization round trip still passes. This does not replace
the full ECMA/Test262 URI tests or prove exhaustive URI compliance.

The polyfilled guest self-parsing run on 21 December 2026 completes:
parse/serialization **143759.340 ms**, whole-process wall time **147.53 s**,
peak RSS **127104 KiB** (124.1 MiB). It executes **11129454 steps**, exactly
matching Node. The captured output
`artifacts/acorn-self-guest-interpreted.ast.json` is byte-identical to the
direct Node, interpreted Node and direct guest reference outputs; its SHA-256
is `ea94c319e7c158f4b93a48a7aada95caae0b3b1cf1815151095ecbf2e140cf7b`.
Logs/timing are `artifacts/acorn-self-guest-interpreted-polyfill.{log,time}`.
Compared with the earlier Node observations, guest parse/serialization is
about 4.81 times slower than jitless Node and 9.13 times slower than JIT Node.
These remain single-run measurements, not a statistical performance study.

Post-polyfill validation also passes all four baseline JS-Interpreter cases
on both direct Node and the guest executable, plus the small syntax-fixture
JSON comparison on both hosts. External Acorn/interpreter source hashes are
unchanged. No VM implementation or snapshot regeneration was required for
the polyfill.

### Small syntax fixture comparison

This optional follow-up runs directly under Node or the guest executable.
The historical filename is retained. It is separate from the four baseline
cases in the shared harness. Run from `mmvm_v2_tests`:

```sh
node js_interpreter_acorn_node.js
node js_interpreter_acorn_node.js path/to/program.js
artifacts/js-interpreter-guest.exe js_interpreter_acorn_node.js
```

The default target is [js_interpreter_samples/syntax.js](js_interpreter_samples/syntax.js):
a **33-line / 1150-byte ES5 program** with a function declaration, strict
directive, object/getter and array literals, RegExp literal, for loop,
if/continue, switch/break/default, try/catch/finally, throw/new, compound
assignment, updates, a conditional expression and a callback/closure. It
produces **170 AST nodes across 30 distinct node types**, reported by the
comparison. The fixture is parsed, not executed as an application.
Both paths use the same local unmodified Acorn source and options
`{ecmaVersion: 5, locations: true, ranges: true}`:

1. Acorn executes directly on the selected outer VM and parses the target.
2. JS-Interpreter parses and **interprets the complete original Acorn source**,
   then its public `appendCode` API adds a call to that interpreted parser.
   The target text is a string argument; it is not parsed by the outer parser
   as part of the appended invocation.
3. The interpreted parser serializes its AST inside JS-Interpreter. Its JSON
   string must match the directly produced JSON exactly: no location stripping,
   key filtering or normalization. This checks serialized syntax, not live
   object identity or runtime state. RegExp `value` serializes as `{}` in
   standard JSON; Acorn's `raw` and `regex` fields retain the literal spelling,
   pattern and flags. The earlier live-RegExp comparison was removed at the
   user's request; its guest discrepancy remains uninvestigated, not fixed.

Both hosts print `DIRECT AST:` and `INTERPRETED AST:` before validation, so
redirected logs retain both dumps even on mismatch. Node additionally writes
the pretty JSON files named below. The guest uses shell `read/load/print`
instead of Node's `fs/vm` APIs. No guest runtime changes are needed.

The 21 December 2026 JSON-only verification passes on both Node and
`artifacts/js-interpreter-guest.exe`, each with 247263 interpreted parsing
steps and zero outer-parser calls during execution. Representative
parse/serialization times are 478.590 ms on Node and 2794.169 ms on the guest.
All four direct/interpreted, Node/guest JSON dumps match byte-for-byte.

Outer Acorn necessarily parses JS-Interpreter's initial/appended programs.
During each **interpreted execution** phase, however, the comparison replaces
outer Acorn.parse with a throwing diagnostic guard and restores it afterward.
The successful run records **zero calls to outer Acorn.parse during execution**;
the inner parser is not a native forwarding wrapper. This guard changes no
external file. Synchronous RegExp mode remains the same documented policy as
the ordinary harness.

The 21 December 2026 larger-program Node run succeeds: both pretty-printed AST
files are **121715 bytes** and compare byte-for-byte:

- `artifacts/js-interpreter-acorn-direct.ast.json`
- `artifacts/js-interpreter-acorn-interpreted.ast.json`

Both complete ASTs are also printed to stdout. One diagnostic observation:
direct parse/serialization **8.859 ms**; JS-Interpreter construction
**92.011 ms**; interpreted library initialization **16.389 ms / 2491 steps**;
appended-invocation compilation **2.503 ms**; interpreted parse/serialization
**445.477 ms / 247263 steps**. Whole process **0.68 s / 80100 KiB** peak RSS.
These cold measurements separate initialization from parsing, are not a general
performance benchmark, and do not predict guest-VM execution time.

The earlier one-variable probe (2854-byte AST, about 29 ms interpreted
parse/serialization) is superseded as the default by this broader fixture;
it is not the measurement for the 33-line program.

The step loop provides progress every 50000 steps and a cooperative 120-second
diagnostic bound, not preemption of a blocking native operation. The two
external source-file hashes above are unchanged after this check. The optional
comparison and its output do not build or load the minimized bundle, run a
compiler or require Python. Its AST outputs/logs remain ignored artifacts.
