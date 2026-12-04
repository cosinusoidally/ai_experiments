# Handler-local register packing

Work in progress, 2026-12-04. Target: the six remaining Node-passing
descriptor dictionary partitions that exceed the unchanged ten-second
ECMA watchdog. Date, Unicode, legacy function introspection and non-ES5
syntax are not implementation targets for this step. No corpus changes.

## Measurement and design

The accepted matrix has 162 Node-only passes. Filename grouping gives 87
Date-related paths, 44 extension-directory files, four Unicode/localeCompare
files, eight large standard workloads, and 19 files needing content review.
That last group is not 19 new standard-language features: five also exercise
Date; seven require legacy Function.arguments; three exercise sloppy
statement/block function-declaration extensions; one reads RegExp.lastMatch;
two include destructuring; and one compares an implementation-specific error
message. The eight large workloads are six dictionary partitions, the huge
JSON array parser test and the generated long-switch test. These observations
classify existing outcomes; they do not add skips or alter the parity target.

The accepted executable completes dictionary partition 1 correctly with a
diagnostic 60-second watchdog in 15074.640 ms; this does not replace its
default-watchdog failure. A five-second native sample attributes 12.2% to
frame entry and 4.9% to call preparation, versus 1.1% to descriptor definition.
Full register-template copying is part of entry cost. The existing register
allocator rejects every function containing any handler, leaving the main
descriptor helper at 242 registers. It already knows how to share storage
between single-definition temporaries used solely in one basic block.

Extend that same conservative analysis, not the runtime representation:

- Split basic blocks at handler landing PCs and after handler pushes/pops.
- Split after environment exits too. Catch uses LEAVE_WITH for environment
  exit; rejecting that opcode previously excluded catches even without with.
- Keep functions containing actual ENTER_WITH outside packing for now.
- Keep every named binding, constant and hinted register private, unchanged.
- Keep every register accessed in multiple blocks private, even if more
  advanced exception-edge liveness could prove it reusable.
- A temporary may share a slot only when it has one definition, no read
  before that definition, and every access lies in the same block.

An exceptional transfer enters at a handler's block boundary. A value read
in the handler and elsewhere therefore stays private. If a temporary is
read only in that handler block, its definition must precede every read in
that block; arriving at the block start cannot bypass it. Abrupt transfers
do not return into the middle of a protected block. Named catch bindings
live in environments, not hidden scratch registers. No extra exception-edge
dataflow, source rewrites, initialization elision or GC-root changes are
assumed. Instruction PCs and execution order are unchanged.

Initial inspection reduces the main property-present helper from 242 to 49
registers, and all seven handler functions from 607 to 189. The candidate
snapshot is 8207232 bytes versus 8234672 (27440 bytes smaller). Node core
passes 15 programs / 324 assertions. Default-watchdog diagnostic selection
retains passes for partitions 7/8 (8691.779 / 9944.232 ms), while partition 1
still times out. With an explicitly longer diagnostic watchdog it completes
in 14925.761 ms versus the control's 15074.640 ms. This is a modest timing
difference, not the required large performance gain or a new accepted pass.

Native counters for partition 1 report 175709177 instructions, about 10.28 s
native time out of 19.69 s total instrumented execution, 1825 native runs,
one semantic exit and 51 embedding collections. The fallback is not repeated
on every descriptor operation. Profiling perturbs execution; these times do
not replace clean stock timings or normal-watchdog acceptance. The register
change alone does not resolve the larger instruction/collection cost.

## Validation policy

Measure actual register counts and unchanged test completion before claiming
a performance gain. Run the existing higher-level core and exception suites,
full ECMA/Test262, Octane and bounded GC/application checks serially. Verify
snapshot identity and self-host/js_min build performance. Default watchdogs
and accepted outcomes remain authoritative; longer diagnostic runs are
explicitly labeled. Do not overwrite historical raw failures with retries.

## Supervisor overhead found during acceptance

The first full candidate Test262 run passes 3292/3292 in 344.54 s /
303468 KiB (previous unpaired observation 312.91 s). A fresh retained-image
lexical control is required before attributing that difference to this change.
The first full ECMA run loses the previously passing large-formal-parameter
test to the watchdog; this candidate is not yet accepted as no-regression.

Process inspection initially showed roughly 12% cumulative CPU for the Linux
ECMA supervisor. That includes runtime setup and must not be described as
12% spent polling: no windowed polling-only CPU measurement established that.
Its guest-executed ten-millisecond waitpid/usleep loop nevertheless repeatedly
enters the interpreter despite having no useful work. Replace
that polling with libc poll on the existing result pipe. A result, crash/EOF or
deadline wakes the parent; EINTR retries use the remaining original deadline.
The worker still executes in the same fork-isolated heap, serially, under the
same watchdog. No threads, extra workers or test-specific shortcuts. Waitpid
reaps the finished worker and preserves native signal/exit diagnostics.
Linux's bounded single result write fits PIPE_BUF, then closes and exits
without executing more test code. Windows uses its existing separate process
adapter, unchanged. Test262's harness is unchanged.

Test this supervisor change on both retained and candidate executables, then
repeat full ECMA because it changes supervision. The earlier full run remains
a raw observation rather than being replaced with selected retries.

The completed original-supervisor candidate run records 1088 pass / 241 fail
(22 timeouts) / four skips / zero unrun, 534.18 s / 335268 KiB. The only
accepted losses are FunctionObjects/15.3.1.1-3.js and dictionary partition 8,
both watchdogs. No new semantic failure; no gained files. Its raw column is
`handler_packing_polling_2026_12_04`, not the accepted baseline. Peak RSS is
lower than the preceding 381476 KiB observation, but controlled memory/build
measurements are still pending.

With the blocking supervisor, retained/candidate selected timings are
9554.064/9650.818 ms for the large-formal test, and 9032.635/8850.326 ms for
dictionary partition 7. Both still time out on partition 8. Consequently the
watchdog gap is not unique to the candidate, but adequate headroom is not yet
established. A five-millisecond-budget run kills and reaps each of two array
tests and continues, confirming timeout continuation without changing defaults.

A fresh retained executable takes 66764.884 ms for Test262 lexical test
S7.8.5_A1.1_T2, versus candidate 62964.116 ms in the full run and the older
retained observation 57227.663 ms. This does not establish a universal speedup;
it demonstrates why the older full-suite timing alone cannot isolate the
compiler's performance impact. No Test262 harness change was made.

The second full ECMA run (blocking supervisor) completes with **1090 pass /
239 fail (20 timeouts) / four skips / zero unrun**, **506.55 s / 341412 KiB**.
The accepted pass/fail filenames are restored, with zero gains. Raw matrix
column `handler_packing_blocking_2026_12_04` retains all outcomes. Dictionary
7/8 pass in 8225.341/9575.575 ms and the large-formal test in 8750.042 ms.
Partitions 1--6 still time out. Compared with the preceding accepted full run
(497.46 s / 381476 KiB), this is 1.8% more elapsed time and 10.5% lower
observed peak RSS, not proof of a universal speedup. Source snapshot path is
absent. The extra full run was needed because the supervisor changed and the
first candidate had watchdog losses; it was not a gratuitous unchanged rerun.

## Cross-host and genuine self-build checks

Fresh Node, genuine guest-under-itself and existing js_min builds produce
byte-identical **8207232-byte** snapshots, SHA-256
`09530ff820a9e2bf4b5a2f829ff95debafe7c5bd12cda1ab480c2bcdeba014ea`.
No seed-copy shortcut, native-code cache, increased heap maximum or rebuilt
js_min binary. Measured source builds:

- Node: **5.50 s / 325728 KiB** (preceding 5.38 s / 314112 KiB).
- Genuine self-build: **84.04 s / 400380 KiB** (preceding 88.48 s / 399316 KiB).
- js_min: **103.64 s / 398464 KiB** (preceding nearby lazy control
  103.74 s / 398580 KiB; earlier 108.14 s is also retained in its work log).

These are observations, not paired universal speedup claims. Self-build and
js_min elapsed time show no observed slowdown here; Node peak RSS is higher
by 11616 KiB and is not represented as an across-host memory reduction.
Bounded integrations and Octane acceptance completed below.
No fresh cscript or mishmashvm rerun is implied by this checkpoint.

## Bounded integration acceptance

Both snapshot-loader and source-absent executable paths pass all seven program
gates (14 checks) and all eleven demo/server gates (22 checks). This includes
structural GC, raw FFI, self-hosted compilation, multiplexed contexts, demo8
dependencies/I/O, demos 1--8 with mode changes, and HTTP binary/HEAD/index/
redirect/error handling. The driver deletes its input snapshot between phases;
the executable's original packaging snapshot path is absent too.

The executable structural GC run completes 24 workload rounds and 30 audits
over 164187 edges, 254 property-index and 57 binding-index audits, 86 embedding
collections, with an 8 MiB guest cap. Maximum observed bump is 522216 bytes.
No long seven-minute demo8 endurance run, threading or parallel heavy jobs.

All fifteen Octane quick groups pass, including RegExp, Mandreel/latency,
Gameboy, Box2D, zlib and TypeScript. These are correctness checks, not stock
scores. Fresh stock Splay, CodeLoad and full Mandreel are recorded below.
Receipts: `artifacts/ecma-handler-{programs,apps}/`, `-quick-*`, `-stock-*`.

Full stock Mandreel completes at **339**, **121.87 s / 575072 KiB**, versus
the preceding 339 / 122.43 s / 575092 KiB. Mean iteration 11419153.259 us,
latency score 779. CodeLoad completes at **101**, matching its preceding score.
Splay's first score is **636**, mean 20481.346 us, latency score 1018,
**4.10 s / 382976 KiB**. That lower stock score is retained. Three alternating
retained/candidate repetitions (round 2 reverses order) give:

- Retained: **645, 683, 691**, geometric mean **672.697**.
- Candidate: **714, 682, 738**, geometric mean **710.962**.

These short windows do not consistently reproduce a regression; they also do
not establish a universal speedup. All six runs exit zero, and all earlier
lower scores remain visible. Receipts: `artifacts/ecma-handler-splay-*`.
The native interpreter's 820779 code bytes are exactly identical to the
preceding image; the changes affect compiled guest register allocation and
the separately loaded Linux ECMA supervisor, not x86 dispatch code.

## Accepted checkpoint and remaining work

Implementation checkpoint `0ca023f` has complete Linux language-suite and
bounded integration acceptance, all fifteen Octane quick groups, three
selected full-stock groups, and byte-identical Node/js_min/genuine self-hosted
source builds. That initial checkpoint did not yet claim a new full-stock
all-group sweep or fresh Windows acceptance. The subsequent
[complete cross-platform validation](../HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md)
now adds fresh cscript/Node PE identity, a bit-identical Windows self-build,
full Windows Test262, all 1090 Linux-passing ECMA files in Wine, clean
mishmashvm bootstraps and application checks, and all fifteen full stock
Octane groups. The parked intermittent Windows Penguin failure is not
explained or claimed fixed by this acceptance cycle.

The original goal of gaining the six remaining dictionary passes is not
achieved: the accepted ECMA set is still 1090 passes, with unchanged
1056 common / 162 Node-only / 34 guest-only overlap. This checkpoint reduces
register and observed ECMA memory pressure, removes periodic supervisor
polling, and makes the remaining workload classification explicit. Further
work must address execution/compilation throughput rather than introduce
extensions, relax watchdogs, specialize the corpus, or claim tiny frame-copy
savings solve the larger problem. Date and Unicode remain postponed.

Ignored receipts use `artifacts/ecma-next-*` and
`artifacts/ecma-handler-packing-*`. No generated files are committed.
