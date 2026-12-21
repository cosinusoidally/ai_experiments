# Supervised snapshot-build experiment under JS-Interpreter

This is an optional experiment, separate from the normal guest VM build and
the default JS-Interpreter tests. It must not change guest VM modules or the
external JS-Interpreter checkout. No compiler or VM operation is forwarded to
Node: JS-Interpreter executes the ordinary `guest_runner.js` and loaded build
sources. Node supplies only host memory, source access, filesystem I/O, clocks,
GC and supervision.

## Invocation and boundary

From `mmvm_v2_tests`, with a new output name under the existing `artifacts/`:

```sh
node js_interpreter_build_node.js artifacts/NEW.snap
```

To check only the interpreted exit adapter, without loading/building the VM:

```sh
node js_interpreter_build_node.js artifacts/NEW-check.snap --check-exit
```

That check intentionally produces receipts but no snapshot; it verifies that
an interpreted `quit(0)` reaches the supervisor as successful termination.
Normal builds require an actually published output as well as exit success.

The supervisor starts one Node worker with a 512 MiB V8 old-space limit.
The worker loads original `acorn.js` and `interpreter.js` into a plain-global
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
