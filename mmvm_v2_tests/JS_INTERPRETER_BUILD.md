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
with all ceilings unchanged. At this checkpoint its result is still pending;
never treat this line as evidence of a successful snapshot.

Later results must retain failures and safety stops rather than relabel this
as a successful build. If an image completes, compare it byte-for-byte with
the current ordinary build before testing its launcher/executable behavior.
