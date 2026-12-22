# Supervised snapshot-build experiment under JS-Interpreter

This is an optional experiment, separate from the normal guest VM build and
the default JS-Interpreter tests. It must not change guest VM modules or the
external JS-Interpreter checkout. JS-Interpreter executes the ordinary
`guest_runner.js` and loaded build sources; no compiler or VM operation is
forwarded to the outer engine. In the completed Node-hosted variant, Node
supplies only host memory, source access, filesystem I/O, clocks, GC and
supervision. A separate [bounded native-guest-hosted experiment](#bounded-build-under-the-native-guest-executable)
now runs the build far enough to measure compiler progress and estimate time.

## Invocation and boundary

From `mmvm_v2_tests`, with a new output name under the existing `artifacts/`:

```sh
node js_interpreter_build_node.js artifacts/NEW.snap
```

The external implementation remains the default. To use the attributed local
single-file alternative, add `--interpreter js_interpreter_opt.js`; the same
selector is accepted by the bounded native-guest supervisor described below.
See [local implementation and measurements](JS_INTERPRETER_OPT.md). When the
selected implementation provides `runSteps`, build adapters use finite
execution batches for progress and safety checks instead of entering public
debugger stepping for every AST node. Source-loading-only trials retain exact
single-step stop boundaries. Batched progress counts AST transitions, which
must not be confused with the older public-step counts in historical results.

To check only the interpreted exit adapter, without loading/building the VM:

```sh
node js_interpreter_build_node.js artifacts/NEW-check.snap --check-exit
```

That check intentionally produces receipts but no snapshot; it verifies that
an interpreted `quit(0)` reaches the supervisor as successful termination.
Normal builds require an actually published output as well as exit success.

The supervisor starts one Node worker with a 512 MiB V8 old-space limit.
The worker loads original `acorn.js` and, by default, `interpreter.js` into a plain-global
Node realm and executes `js_interpreter_build_bootstrap.js` inside
JS-Interpreter. That interpreted adapter implements the existing
`GuestVMWSHHost` / `GuestVMWSHMemory` interfaces. The names are existing
compatibility hooks, not a claim that the host is Microsoft WSH. They select
the already-supported cross-build/deferred-symbol path without modifying
guest_runner or adding fake Node module execution.

`load` uses JS-Interpreter's Function constructor and calls the result with
the global root and explicit shell arguments, following the existing WSH
loader convention. The Function.toString source registry is local to this
experiment. Native callbacks do not execute loaded modules or generated
kernel code in Node. Code generation and all guest heap/record algorithms
remain interpreted.

The existing host-memory interface uses compact sparse 64-KiB Node Buffer
pages, with byte/LE-word read/write, range copy and fill. This avoids representing
every backing byte as a JS-Interpreter property. WeakMap storage is keyed by
the interpreted allocation's `pages` owner: freeing/replacing that owner
releases its backing when the host collects it. These are generic byte-memory
primitives, not shortcuts for guest VM allocation, collection or compilation.
Snapshot output is assembled/read by interpreted code and passed as bounded
binary strings to the host writer. Output is fully written to a newly owned
temporary file and published without overwriting an existing destination.

## Safety and progress

The supervisor samples `/proc` every 250 ms and stops the worker if:

- Worker RSS exceeds **768 MiB**.
- System available memory falls below **512 MiB**.
- The worker has any mapped swap.
- The attempt reaches one hour.

The worker also checks a **440 MiB host JS-heap-used ceiling** every 50000
JS-Interpreter steps. On crossing it, the current adapter requests a full
outer Node GC and stops if live usage still exceeds the ceiling; it does not
raise the limit to accommodate garbage. These limits are stop conditions, not guarantees that
no allocation can transiently overshoot a limit. The separate supervisor can
stop the worker even while it is inside a long native parser/host call.
Only one heavy build worker is active. Node's own internal runtime threads
are not used by the harness to parallelize guest execution.

Every approximately five seconds, progress reports interpreter steps, elapsed
time, the most recent build message, source reads/bytes, function-source
requests, the current interpreted source position/snippet, Node heap/external
memory and process CPU usage. Changing locations and step counts establish
activity, not a reliable global completion percentage. Ordinary runner build
messages supply phase boundaries for later runtime estimates.

For output `artifacts/NEW.snap`, diagnostic files are:

- `artifacts/NEW.snap.experiment.log`: build milestones and progress.
- `artifacts/NEW.snap.experiment.memory.jsonl`: 250-ms memory samples.
- `artifacts/NEW.snap.experiment.result.json`: exit/stop reason, observed RSS
  peak, elapsed time and last progress checkpoint.

Never infer success solely from an existing file: require a zero worker exit,
no supervisor stop, a completed image, and byte comparison with an independently
built normal snapshot. A killed writer may leave its own ignored partial file;
it never replaces a valid final image. Generated artifacts are not checked in.

## Bring-up log

21 December 2026:

- Initial adapter attempt was manually terminated after 51.3 s, with about
  295 MiB observed RSS and no output. An adapter-only argument-forwarding bug
  passed the `load` function's local arguments rather than the global shell
  arguments. That attempt was not a snapshot build result.
- Corrected adapter attempt uses output `artifacts/js-interpreter-built-2.snap`.
  It reaches the ordinary snapshot path (`guest VM source loading: 1322 ms`)
  and proceeds through native kernel source parsing. At about 100 s it has
  passed 150 million outer steps, RSS about 330 MiB, no swap and over 1.5 GiB
  system memory available. This is progress only, **not a completed build**.
- No external source or guest VM implementation changes have been made.

The corrected second attempt reached assembly and stopped safely at the
original pre-GC heap guard after **441.991 s**, 597320 KiB observed peak RSS,
no mapped swap and over 1.3 GiB system memory available. Its last ordinary
checkpoint was 840450000 steps. It completed source parsing/fingerprinting
in **167338 ms** (parse 122824, fingerprint 44495), lowering in **164740 ms**
(384 reused / zero reparsed functions), and JS backend compilation in
**6525 ms**. No snapshot was produced. These are useful completed-phase
measurements, not a whole-build runtime.

The adapter was then improved to request outer GC before declaring the heap
budget exhausted. The third attempt uses `artifacts/js-interpreter-built-3.snap`
with all ceilings unchanged. It **generated a complete, independently verified
standard snapshot**, as detailed below.

## Completed image and comparison

21 December 2026, Node v24.14.1 with its default JIT, all heavy runs serial:

| Measurement | Build executing inside JS-Interpreter | Normal Node build |
| --- | ---: | ---: |
| Wall time | **2253.503 s** (37 min 33.5 s) | **6.72 s** |
| Peak RSS | **605892 KiB** (591.7 MiB), sampled kernel VmHWM | **315744 KiB** (308.3 MiB), process time tool |
| Snapshot length | **8333784 bytes** | **8333784 bytes** |

The observed wall overhead is approximately **335x**. This is one cold run per
host, not a statistical benchmark. The JS-Interpreter result includes ordinary
compiler construction, genuine x86 assembly and complete target runtime
preparation: no existing image or generated code was copied in as a shortcut.
Node provides byte storage and I/O, not execution of the compiler/VM algorithms.

Completed phase timings (runtime construction includes the nested kernel
phases; do not sum it with those rows):

| Phase | Inside JS-Interpreter | Normal Node |
| --- | ---: | ---: |
| Source loading | 1.164 s | 0.104 s |
| Parse + fingerprint native kernel | 169.445 s | 0.327 s |
| Lower native kernel | 168.467 s | 0.534 s |
| Compile JS execution backend | 6.847 s | 0.166 s |
| Assemble x86 kernel | 101.621 s | 0.976 s |
| Runtime construction, aggregate | 486.045 s | 2.320 s |
| Install guest environment | 77.469 s | 0.402 s |
| Prepare standalone runtime | **1418.236 s** | **3.135 s** |
| Serialize/normalize/write image | 269.730 s | 0.640 s |

The final serialization row includes 16.072 s normalizing free payloads;
optional string-backing sharing is disabled on both hosts. Most time is spent
preparing the target runtime, not writing the file. The last pre-exit ordinary
progress sample at 2249.620 s records 4066600000 outer steps, 135 source reads,
6434458 source bytes read, and 832 source requests. It also records 2238.646 s
user CPU / 7.008 s system CPU, but those are **checkpoint**, not exact final
whole-process CPU measurements. No final child CPU measurement was captured
for this run. Normal Node measured 7.44 s user / 0.55 s system CPU.

The memory supervisor recorded 8995 samples, no mapped swap, and a minimum
system MemAvailable of **1233540 KiB** (about 1.18 GiB). RSS stayed below the
768 MiB ceiling. One explicit threshold GC reduced heapUsed from 462715104
bytes to 350541888 bytes, permitting assembly to continue within the same
440 MiB live-heap limit. The monitored peak includes the outer interpreter,
source/AST/IR, emulated memory and I/O; it is not the target snapshot's minimum
runtime memory requirement.

### Exact identity and execution validation

The independent ordinary build was:

```sh
node guest_runner.js --vm-native --snapshot artifacts/js-interpreter-reference.snap
cmp artifacts/js-interpreter-reference.snap artifacts/js-interpreter-built-3.snap
sha256sum artifacts/js-interpreter-reference.snap artifacts/js-interpreter-built-3.snap
```

`cmp` passes. Both SHA-256 values are:

```text
9ec57706371ac4fc58297475cdb58fcf0370055e7b1219aaa2f42f6aa9e9847f
```

The interpreted build's file has 16280 allocated 512-byte blocks (8335360
allocated bytes), so the 8333784-byte image is not sparse. It was packaged
with the unchanged standard tool and executed as a normal i386 program:

```sh
node guest_vm/tools/snapshot_to_exe.js artifacts/js-interpreter-built-3.snap artifacts/js-interpreter-built-3.exe
./artifacts/js-interpreter-built-3.exe hello.js
./artifacts/js-interpreter-built-3.exe -e 'print("snapshot check: " + (6 * 7));'
./artifacts/js-interpreter-built-3.exe js_interpreter_runner.js
```

Outputs: `Hello, world!`, `snapshot check: 42`, then all four JS-Interpreter
cases pass with zero failures/unrun. This is focused interoperability, not a
new full ECMA/Test262/Octane/demo cycle; the VM implementation is unchanged,
and the image is identical to the normal build.

### Important exit-status qualification

The full third attempt's raw worker exit is **1**, not zero. After writing
the complete image and cleaning up, unmodified guest_runner calls `quit(0)`;
the initial experiment adapter implemented quit by throwing an ordinary Error
and incorrectly reported success as a failure. The final log explicitly says
`wrote standalone snapshot ...` followed by `Error: experiment exit 0`.
Do not rewrite the original `.result.json` as a successful process receipt.

The adapter now uses a dedicated host exit signal, distinguishes zero/nonzero
requests and requires published output for normal build success. A separate
`--check-exit` run passes with worker exit **0** and no image, verifying this
control-flow boundary through the actual interpreted adapter. The expensive
full build was **not** repeated solely to get a new zero-exit receipt: image
identity and executable checks independently validate the file already built.
This is a successful image-generation result with a documented, corrected
wrapper-exit bug, not a claim of a fresh zero-exit full build on the final
adapter revision.

Receipts beyond the third attempt's `.experiment.*` files:

- `artifacts/js-interpreter-reference.{log,time}`.
- `artifacts/js-interpreter-exit-check.snap.experiment.{log,result.json}`.
- `artifacts/js-interpreter-built-3.smoke.log`.

Guest VM modules, guest_runner, and external Acorn/interpreter sources remain
unchanged throughout. Only experiment files and documentation were added or
updated. The compatibility bridges are not installed in the general harness.

Later results must retain failures and safety stops rather than relabel this
as a successful build. If an image completes, compare it byte-for-byte with
the current ordinary build before testing its launcher/executable behavior.

## Bounded build under the native guest executable

For the follow-up direct-parser investigation, see
[Acorn performance on the native guest VM](JS_INTERPRETER_ACORN_GUEST_PROFILE.md).
It separates direct Acorn execution from this nested build and identifies
full-heap GC, temporary-root retention and remaining execution costs.

21 December 2026. The next experiment puts the native guest executable at the
bottom, rather than Node:

```text
native guest executable
  JS-Interpreter (original Acorn + interpreter sources)
    guest_runner.js + ordinary guest VM build sources
      compiler / assembler / target-runtime preparation
```

This is now running far enough to measure real builder progress. It is **not
a completed snapshot build**. The bounded adapter deliberately disables image
publication; it must not be left running as though it were a validated full
build host.

### Reproduction

Run from `mmvm_v2_tests`, with fresh artifact names:

```sh
# Ordinary build of the bottom executable, not the nested experiment:
node guest_runner.js --vm-native --snapshot artifacts/js-interpreter-outer.snap
node guest_vm/tools/snapshot_to_exe.js artifacts/js-interpreter-outer.snap artifacts/js-interpreter-outer.exe

# All build computation takes place in that guest executable. Node only
# supervises the child and reads Linux /proc for safety/measurements:
node js_interpreter_build_guest_monitor.js artifacts/js-interpreter-outer.exe artifacts/NEW-trial.snap 300
```

The executable can run the ES3 experiment adapter directly, without Node:

```sh
./artifacts/js-interpreter-outer.exe js_interpreter_build_guest.js artifacts/NEW-trial.snap 300
```

Use the supervised form for safety: the direct invocation lacks independent
RSS/system-memory monitoring and cannot interrupt a long outer parser call
until control returns. Both accept a trial duration of 1–600 seconds. The
cooperative time check is made at progress checkpoints; the supervisor kills
the child at the requested duration plus 30 seconds if necessary. It also
samples every 250 ms and stops on RSS above 768 MiB, less than 512 MiB system
MemAvailable, or any child VmSwap. Trials run serially, with no execution
threads or parallel build workers.

`js_interpreter_build_guest.js` reuses the existing interpreted
`js_interpreter_build_bootstrap.js` and existing WSH-named cross-build hooks.
It does not pass its raw FFI into the interpreted realm: doing so would select
the wrong host path and could execute generated code instead of interpreting
the compiler. Its filesystem callbacks use the bottom guest's existing
facilities; sparse byte/word/copy/fill callbacks use libc-allocated 64-KiB
pages and the bottom guest's peek/poke operations. These callbacks implement
byte storage, not guest VM allocation/GC/compilation algorithms.

The experiment-only Function.toString bridge attaches non-enumerable source
span metadata to parsed function nodes. It retains the original source text
and offsets, not separate copied source strings for each function. The outer
guest does not supply WeakMap, so this avoids introducing a strong registry
of interpreted allocation owners.

Two limitations are intentional for this bounded measurement:

- Native pages are retained until trial shutdown, rather than reclaimed when
  an interpreted owner becomes unreachable. A 64 MiB total-page ceiling is
  enforced; all allocated pages are released in `finally` on cooperative exit
  (and by process teardown on forced exit). No owners are rooted by the native
  pointer list. This policy is **not a proposed full-build lifetime design**.
- Binary input and snapshot publication report explicit unsupported-service
  errors. The real source-loading and compiler paths are exercised, but this
  adapter does not yet provide the full Node experiment's output services.

This JS-Interpreter revision internally calls ES6 `Array.from` on array-like
arguments. The bottom ES5.1 VM lacks it. The adapter installs only the one
array-like-argument form needed here, in its own outer experiment process;
it does not claim iterable/mapping support or modify the general harness.
It also loads the already documented harness flags/encodeURI shims. No guest
VM module, external Acorn or external interpreter source was modified.

### Measured progress and time estimate

The ordinary bottom snapshot is the same 8333784-byte image as the prior
validated build, SHA-256
`9ec57706371ac4fc58297475cdb58fcf0370055e7b1219aaa2f42f6aa9e9847f`.
i386 execution passed before starting the experiment.

The first successful bounded run (`js-interpreter-guest-trial-3.snap` prefix):

- Clean cooperative stop, exit **0**, after **303.159 s** process wall time;
  requested budget 300 s. No image produced, as intended.
- **2,510,000 JS-Interpreter steps**, 57 source reads,
  **3,109,681 UTF-16 source code units**, five Function.toString requests.
  Code units are not claimed to be UTF-8 file bytes.
- The builder's source-loading phase completed in **108894.503 ms**. Subsequent
  locations moved through `tokenizer.js`, `parser.js`, and `kernel_compiler.js`
  parsing/lowering routines, while source-request counts increased from one
  to five. This is compiler execution, not merely a source-load smoke test.
  Whole main-kernel compilation/runtime preparation had not completed.
- Peak sampled kernel VmHWM **398748 KiB** (**389.4 MiB**), 1209 memory samples,
  zero mapped swap, minimum system MemAvailable **1434272 KiB** (1.37 GiB).
  No trial native pages had been allocated yet; later byte-memory/output
  phases therefore are **not validated by this run**.
- Last CPU sample at 302.928 s: **30062 user ticks / 77 system ticks**.
  This host reports `CLK_TCK=100`, giving **300.62 s user / 0.77 s system**
  at that checkpoint. These are sampled values, not exact final process CPU
  totals. The worker was CPU-bound, not waiting on I/O or swapping.

Step throughput is phase-dependent. One early interval is only about 1000
steps/s; later it rises to roughly 26000–31000 steps/s. Between 234.154 s /
510000 steps and 302.973 s / 2510000 steps, the average is **29062 steps/s**.
The previous complete Node-hosted JS-Interpreter build took approximately
4.0666 billion steps. Dividing that count by the later measured rate gives
**38.9 hours**; the observed later interval range suggests roughly **36–43
hours**. This is a throughput extrapolation, **not a completion prediction**:
later phases, GC, native-memory services and memory limits may change it
substantially. Budget **one to several days**, not five hours, for an
unoptimized complete attempt after completing the adapter's missing services.
The earlier estimate obtained by scaling the unrelated Acorn self-parse
benchmark is not reliable for this much larger workload.

The experiment demonstrates genuine forward progress but also a substantial
large-workload performance problem. It does not establish its root cause or
claim that a full build fits the default guest heap. Investigating that issue
would be a separate VM-performance task; no VM changes were made here.

The final adapter also reports the first five requested function names/source
lengths, and reads existing JS-Interpreter scopes to report an active
tokenizer's input filename, index, length and percentage where available.
That percentage describes **one parser input**, never whole-build completion.
It does not execute the tokenizer or modify its state to obtain progress.

The follow-up telemetry run (`js-interpreter-guest-trial-4.snap` prefix)
requested 150 s and stopped cooperatively with exit **0** after **150.451 s**.
It recorded **1,015,000 steps**, three function-source requests, 57 source
reads and **398436 KiB** peak RSS, with no swap. Source loading took
**113868.276 ms**. The `propertyCloneKernel` parser input advanced from
**23/1907 code units (1.21%)** at 123.749 s to **762/1907 (39.96%)** at
129.142 s and **1498/1907 (78.55%)** at 134.496 s. Execution then moved
through compiler validation/lowering routines and onto
`packedPropertyCloneKernel`; the final tokenizer checkpoint was **588/1429
(41.15%)**. This verifies actual input advancement and transition between
functions, not just repeated execution at different source lines.

The first requested function was `initializerKernel` (406 source code units),
followed by `propertyCloneKernel` (1891) and `packedPropertyCloneKernel`
(1413), all from `guest_vm/aot/record_initializer.js`. Parser input lengths
include the compiler's source wrapper and therefore differ from raw function
source lengths. Neither bounded run completed the main native interpreter
kernel or produced a snapshot. The second run also demonstrates substantial
early timing variation: it reached the second function much sooner than the
first run. This reinforces the limits of whole-build extrapolation.

For a trial output prefix `artifacts/NAME.snap`, receipts are:

- `artifacts/NAME.snap.guest-experiment.log`: build/function-source/progress
  messages, source locations/snippets and the cooperative-stop marker.
- `artifacts/NAME.snap.guest-experiment.memory.jsonl`: RSS/VmHWM, swap,
  MemAvailable and sampled child CPU ticks.
- `artifacts/NAME.snap.guest-experiment.result.json`: exit/stop reason, peak
  RSS, minimum available memory, last progress, and whether a file appeared.

Two initial adapter-only attempts failed after about two seconds at the
unsupported Array.from call in JS-Interpreter's Date constructor. One also
hit unsupported native error-stack formatting while reporting the first
failure; the adapter now prints String(error) instead. Both failures remain
in their receipts and are not successful build measurements.

### Separating source parsing from interpreted initialization

The approximately two-minute source-loading time above includes Acorn parsing,
the experiment's source-metadata traversal, file reads and interpreted module
initialization. It must not be described as two minutes of JS-Interpreter
dispatch overhead. Acorn and the metadata traversal run directly on the outer
guest VM; they are not themselves interpreted by JS-Interpreter in this phase.

For an attributed, source-loading-only run:

```sh
node js_interpreter_build_guest_monitor.js artifacts/js-interpreter-timing-outer.exe artifacts/js-interpreter-source-timing.snap 300 --source-loading-only
```

Use a compatible ordinary executable, packaged with the existing snapshot
tools as above. The duration argument is still a safety ceiling, not a request
to continue after loading. This mode stops immediately after the inner runner's
`guest VM source loading:` message, before runtime construction starts. It
requires a completed timing report for monitor success; reaching only the time
budget is not a successful source-loading measurement.

The measurement window starts at the callback announcing
`load guest_vm/guest_vm.js` and ends on entering the callback that receives
`guest VM source loading:`. This closely follows, but is not identical to,
the runner's own clock window: it excludes parsing the initial guest_runner
script and the small amount of runner setup before that first module load.
Preparation of the outer executable and JS-Interpreter is excluded too.

Wall-clock timers separately accumulate calls to the original Acorn parser,
the following source-metadata traversal, source reads, remaining experiment
host callbacks and progress reporting. Read time is subtracted from callback
time to avoid double counting. The unaccounted remainder is interpreted loader
and module initialization plus remaining harness/clock/bookkeeping costs.
It is **not** a measurement of pure dispatch overhead versus useful module
work: both are inside JS-Interpreter execution. Ordinary builtin operations
invoked by the interpreter are in this remainder too. GC and descheduling are
charged to whichever timed category contains them; these are wall times,
not sampled CPU attribution. Clock/callback boundary bookkeeping introduces
small measurement overhead and boundary error.

The log emits `SOURCE LOADING TIMING` with millisecond category totals and
the monitor copies it into `sourceLoadingTiming` in the result JSON. The
read/code-unit/step counters in that record are cumulative through the end
of loading, rather than deltas for the narrower timing window.

22 December 2026, one fresh serial native-guest-hosted run:

| Source-loading category | Wall seconds | Share of measured window |
| --- | ---: | ---: |
| Acorn parsing, directly on outer guest VM | 55.713 | 56.33% |
| Experiment source-metadata traversal, directly on outer guest VM | 31.956 | 32.31% |
| Source-read callbacks, including host decoding/allocation | 5.928 | 5.99% |
| Interpreted loader/module initialization and unmeasured harness | **5.286** | **5.35%** |
| Other experiment callbacks and progress reporting | 0.015 | 0.01% |
| Total attributed loading window | **98.898** | **100%** |

Rounded percentages need not sum exactly to 100%. The residual's 5.286 s
includes useful interpreted initialization as well as interpretation machinery
and unmeasured harness overhead. It is not a claim that dispatch overhead alone
costs 5.286 s; that overhead is only part of this bucket. Conversely, the
55.713 s parser category is **Acorn running on the outer guest**, not the
nested VM's parser running under JS-Interpreter. The 31.956 s metadata category
is specific to this experiment's Function.toString source bridge and accounts
for nearly a third of the measured loading window.

The inner runner's own slightly narrower source clock reported **98.265 s**.
Whole-process wall time was **101.405 s**, with exit **0**, a complete timing
report, and no runtime construction or snapshot output. The bottom snapshot
remains byte-identical to the prior normal image (SHA-256
`9ec57706371ac4fc58297475cdb58fcf0370055e7b1219aaa2f42f6aa9e9847f`).
Peak VmHWM was **382144 KiB (373.2 MiB)**, with no child swap and minimum
system MemAvailable **1513500 KiB**. The final sampled CPU values were 10009
user ticks / 46 system ticks (100.09 s / 0.46 s on this 100-Hz host), not exact
final process CPU totals. The run recorded 53771 interpreter steps, 57 source
reads and 3109681 source code units through the end of loading.

Receipts use
`artifacts/js-interpreter-source-timing.snap.guest-experiment.{log,memory.jsonl,result.json}`.
The lower total than the previous 109–114 s observations is a fresh-run
variation, not evidence of an optimization: no VM/library algorithms were
changed. Timing is scoped to source loading only, and does not revise the
full snapshot-build estimate. Syntax/whitespace checks and a short ordinary
bounded-run smoke check accompany this experiment-only instrumentation;
no new full VM conformance/performance cycle is implied.
