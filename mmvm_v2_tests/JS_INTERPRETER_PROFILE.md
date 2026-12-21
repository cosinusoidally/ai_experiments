# JS-Interpreter on Node: self-parsing CPU profile

21 December 2026, Node v24.14.1. This measures the unmodified Acorn source
executed inside the unmodified JS-Interpreter, parsing Acorn's own source.
The target is 75382 UTF-8 bytes, 75368 UTF-16 code units. All measured runs
finish in 11129454 interpreter steps, including library initialization.
No guest VM implementation, external library or default harness behavior was
changed. Runs are serial; the harness starts no workers or parallel tests.

## Findings

The original approximately 1.9-times JIT advantage is reproducible, but is
partly a property of our Node harness. It loads classic scripts in
`vm.createContext({})`, whose contextified global object adds substantial
overhead to this global-heavy interpreter. An opt-in controlled alternative,
`vm.createContext(vm.constants.DONT_CONTEXTIFY)`, retains a separate realm
and the same external scripts but avoids the contextified global wrapper.
On this workload it lowers JIT execution to 5.46 seconds and jitless execution
to 17.34 seconds, making the JIT advantage about 3.18 times.

This is evidence of a harness cost, not proof that all remaining interpreter
cost is caused by the same mechanism. It is not a change to JS-Interpreter's
algorithm, and does not eliminate Node/native runtime dependence.

## Timing and RSS

Original default-context runs with CPU sampling and GC tracing enabled:

| Outer Node | Parse/serialize | Whole process | Peak RSS |
| --- | ---: | ---: | ---: |
| JIT | 16.244 s | 16.60 s | 160784 KiB |
| jitless | 29.880 s | 30.18 s | 148688 KiB |

These agree reasonably with the preceding unprofiled observations of 15.754 s
and 29.858 s. Profiling/tracing overhead and run-to-run variation are not
subtracted.

Controlled plain-global runs, **without CPU sampling or GC tracing**:

| Outer Node | Parse/serialize | Whole process | Peak RSS |
| --- | ---: | ---: | ---: |
| JIT, `--plain-global` | 5.459 s | 5.66 s | 158156 KiB |
| jitless, `--plain-global` | 17.343 s | 17.56 s | 142360 KiB |

An additional sampled plain-global JIT run takes 5.846 s parse/serialize,
6.07 s whole-process, 165944 KiB peak RSS. These are single observations, not
statistical confidence intervals. `--plain-global` is an explicit Node-only
diagnostic option, requires `vm.constants.DONT_CONTEXTIFY`, and leaves the
default context and guest-shell behavior unchanged.

All completed modes produce byte-identical AST JSON, including locations,
ranges and raw literal fields. SHA-256 including the output newline:
`ea94c319e7c158f4b93a48a7aada95caae0b3b1cf1815151095ecbf2e140cf7b`.

## What the CPU samples show

Self time is the weighted time attributed to the sampled leaf frame;
inclusive time includes descendants and must not be summed across functions.
The profile includes startup and final output, though execution is about
97.6% inclusive of the default-context profiles.

| Function | JIT self | jitless self | JIT plain-global self |
| --- | ---: | ---: | ---: |
| `Interpreter.step` | 41.63% | 40.43% | 24.92% |
| Harness `execute` loop | 9.56% | 5.97% | 16.48% |
| `Interpreter.setProperty` | 13.86% | 12.10% | 16.20% |
| `Interpreter.stepCallExpression` | 6.17% | 6.43% | 7.51% |
| `Interpreter.pseudoToNative` | 3.04% | 2.19% | 7.21% |
| Garbage collector | 1.06% | 0.56% | 3.04% |

Percentages in the faster run can increase even when absolute cost decreases.
For example, sampled `step` self time falls from approximately 6.86 seconds
to 1.50 seconds. `setProperty` falls from approximately 2.28 seconds to
0.97 seconds. Default jitless `step` self time is approximately 12.18 seconds.

Default-JIT source-position samples highlight `interpreter.js:435`, `:436`
and `:452`: save, assign and restore `Interpreter.currentInterpreter_` on
every step. The dispatch at `:438` is another hot position. These repeat
global/static accesses and dynamic calls millions of times; the plain-global
experiment changes their surrounding host context without modifying their
source. Position samples are counts, not an exact instruction-cost breakdown,
and optimized/inlined/native operations can be attributed to their caller.

Other costs are genuine interpreter machinery: `setProperty` checks receivers,
strict mode, descriptors, string/array rules and prototype behavior;
`stepCallExpression` handles argument evaluation, receiver selection, call
frames and scope setup. The AST is still interpreted operation by operation:
V8 does not compile the interpreted Acorn program as ordinary direct JS.
AST-result conversion/serialization is visible but not the dominant cost.
No optimization/deoptimization trace was taken, so these results do not
justify claiming repeated deoptimization or megamorphism as the root cause.

## GC is not the main explanation

GC tracing reports 73 events / 149.10 ms summed reported pause time with JIT,
and 76 events / 146.64 ms with jitless. These are reported pauses, not all
concurrent/background GC CPU. The independent sampled GC times are about
174.9 ms and 169.6 ms. Neither is large enough to explain the runtime gap.
Allocation work charged to ordinary JS/runtime frames is not thereby ruled
out; what is ruled out is attributing most runtime to observed GC pauses.

## Reproduce

From `mmvm_v2_tests`, with the local external JS-Interpreter checkout present:

```sh
node --cpu-prof --cpu-prof-dir=artifacts --cpu-prof-name=acorn-self-jit.cpuprofile --trace-gc js_interpreter_acorn_self_node.js interpreted
node --jitless --cpu-prof --cpu-prof-dir=artifacts --cpu-prof-name=acorn-self-jitless.cpuprofile --trace-gc js_interpreter_acorn_self_node.js interpreted
node js_interpreter_acorn_self_node.js interpreted --plain-global
node --jitless js_interpreter_acorn_self_node.js interpreted --plain-global
node --cpu-prof --cpu-prof-dir=artifacts --cpu-prof-name=acorn-self-plain-jit.cpuprofile js_interpreter_acorn_self_node.js interpreted --plain-global
node guest_vm/tools/summarize_node_cpu_profile.js artifacts/acorn-self-jit.cpuprofile
```

Use `/usr/bin/time` around each command for separate process CPU/RSS
measurements. The checked-in summary tool weights samples by `timeDeltas`,
aggregates matching function/location frames and avoids double-counting
recursive frames in inclusive totals. It prints JSON; redirect it to an
artifact to save it. It does not modify profiles or source files.

Current raw profiles are `artifacts/acorn-self-{jit,jitless,plain-jit}.cpuprofile`.
Summaries are `artifacts/acorn-self-{jit,jitless,plain-jit}-profile-summary.json`.
Default runs use `artifacts/acorn-self-profile-{jit,jitless}.{log,time}`;
plain runs use `artifacts/acorn-self-plain-{jit,jitless}.{log,time}` and
`artifacts/acorn-self-plain-profile-jit.{log,time}`. None is checked in.
