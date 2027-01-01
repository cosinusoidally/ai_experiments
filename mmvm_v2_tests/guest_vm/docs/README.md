# Guest VM documentation

Guest VM targets ECMAScript 5.1 and is written in ES3-compatible JavaScript.
Its restricted implementation kernel compiles through shared IR to JavaScript
or i386 machine code. Applications normally run as interpreted guest bytecode;
a standalone snapshot or executable needs no outer JavaScript engine.

The VM is **not fully ES5.1 compliant**. Passing the imported Test262 subset
does not establish complete language or built-in coverage. Basic Date support
is now being expanded in [the Date bring-up](date-basic-bringup.md); real
timezone/DST support and remaining Unicode work are still outside that batch.

## Start here

Read [architecture](architecture.md) for the execution and ownership model.
Then choose the guide for your task:

| Task | Current reference |
| --- | --- |
| Embed the VM; schedule, root values and tear down | [Embedding API](api.md) |
| Understand shared built-ins and context lifetime | [Contexts](contexts.md) |
| Change values, objects, arrays, strings or record layouts | [Data structures](data-structures.md) |
| Change calls, exceptions, roots, allocation or GC | [Execution and GC](execution-and-gc.md) |
| Change the application or kernel compiler | [Compilation](compilation.md) |
| Build or understand a deterministic standalone image | [Self-hosting](self-hosting.md) |
| Package an image as Linux ELF or Windows PE | [Executable packaging](snapshot-executable.md) |
| Run scripts, tests and diagnostics | [Commands and maintenance](maintenance.md) |
| Use shell globals, source actions or ctypes | [Shell environment](shell.md) |
| Debug compiled kernel source and locals | [Debug information](kernel-debugging.md), [kernel debugger](kernel-debugger.md) |
| Build/run on Windows or Microsoft WSH | [Windows](windows-snapshot.md), [networking](windows-networking.md), [WSH](wsh-build.md) |
| Find the owner of an operation or a known design limitation | [Source map](documentation-map.md) |
| Check demonstrated coverage, failures and measurement scope | [Validation](validation.md) |

Examples run from `mmvm_v2_tests`. Preparing the sibling Firefox files and
building js_min are covered by the [project README](../../README.md).
An existing js_min needs its library path set, not a rebuild.

## Current implementation and acceptance

Current source native interpreter contract: **196**. Standalone file format: **2**.
The active-limit placement working point (189) has focused core, structural-GC
and self-build checks. The full 191 cycle is rejected for four lost ECMA
watchdog passes and resource regressions. The 192 ownership correction recovers
those four files in a full executable run, but one different descriptor test
now times out (1227 pass / 21 fail / 85 skips), and Mandreel loading stalls.
Neither candidate is accepted. The 193 forward correction restores the complete
executable passing set with [compound exception entry](exception-entry-transactions.md),
but a classification lookup cliff remains. The 194 candidate uses existing
paged integer membership rather than a property dictionary; its complete
snapshot phase passes, including a 120.09-second Mandreel run, but executable
dictionary partition 6 still hits the watchdog. The 195/196 candidates introduce
[heap-owned budget continuations](native-budget-continuations.md); core,
supplementary/structural GC and focused descriptor checks pass; genuine
self-building is byte-identical. Full and
platform validation remain pending. See
the [batch report](ecma-general-recovery.md), including rejected allocator
candidates and the [argument ownership cleanup](argument-register-ownership.md).
The [general VM/parity batch](ecma-general-recovery.md) has completed both
Linux launcher queues: ECMA **1228 pass / 20 fail / 85 skips**, two gains and
no lost baseline passes, imported Test262 **3292/3292**, all fifteen stock
Octane groups, core/GC and bounded demos/servers. Both genuine self-builds
and the existing js_min source build reproduce the Node image. Remaining
cross-platform/application gates are in progress; these partial results do
not replace the completed contract-184 cross-platform cycle below.
The [completed contract-184 cycle](full-cycle-184.md) covers both Linux
launchers, all fifteen stock Octane groups, imported Test262 on Linux/Wine,
GC, bounded demos/servers, debugger consumers, clean application bootstraps
and five-host source-build identity including Microsoft cscript. Node/cscript
PE executables also match. Confirmed full ECMA is **1226 pass / 22 fail /
85 configured skips**, one restored historical pass and no lost baseline
passes. The initial full-run timeouts and its `accepted=false` verdict remain
recorded alongside a separate complete confirmation; they are not erased.

The [recovery](performance-regression-recovery.md) lowers js_min build RSS
26.8%; adjacent CPU controls are neutral. Higher historical core RSS, small
watchdog margins, unpaired timing differences and the cscript sampling scope
are explicit qualifications, not a universal improvement claim.
Contract 183's [Date design](date-basic-bringup.md) and
[historical validation](full-cycle-183.md) retain that earlier image's results.
These version numbers describe compatibility, not language compliance.
The earlier [watchdog-workload cleanup](watchdog-workloads.md) completed its
[contract-182 validation cycle](full-cycle-182.md): both Linux launchers,
Linux/Wine Test262 3292/3292, all fifteen stock Octane groups, structural GC,
five-host source-build identity, packaging/debugger consumers and clean
Linux/Windows application bootstraps/SDL inputs. Full ECMA is 1154 pass /
175 fail / four configured skips: one gain and no lost contract-178 passes.
Performance/memory qualifications and six outstanding watchdog workloads are
explicit in that report. The contract-178 history below is not relabeled.

Contracts 173--175 add [legacy accessor definitions, RegExp result state,
in-place recompilation and conditional declarations](property-compatibility-batch.md).
Their intermediate focused/core checks and candidate full ECMA run are
recorded separately from the final contract-178 validation below.
Contract 176 adds role-based optional prototype indexing and shared in-place
index deletion repair; see the same batch report for measurements and scope.
The [contract-176 report](full-cycle-176.md) retains its five-host build identity,
memory observations and the direct-accessor failure that stopped its queue.
The [contract-177 report](full-cycle-177.md) tracks the generic call-entry
correction and replacement validation; earlier receipts are not relabeled.
Contract 178 moves prototype index preparation behind positive cache probes
and shares the ancestor traversal. The [historical cycle](full-cycle-178.md)
records its adjacent performance controls and completed two-launcher Linux
queue: Test262 3292/3292, ECMA 1153 pass / 176 fail / four configured skips,
all fifteen stock Octane groups, bounded demos and identical self-rebuilds.
The ECMA passing set gains five tests with zero lost baseline passes. Wine
Test262, five-host source-build identity (including cscript), packaging,
Linux/Windows clean mishmashvm bootstraps and bounded SDL including `i` also
pass. Performance qualifications remain explicit; historical debugger-consumer
checks below are not relabeled as current-image checks.

Contract 172 adds [legacy function caller introspection](legacy-function-caller.md).
The [27 December 2026 full-cycle report](full-cycle-172.md) records the
completed checks, exact images, failures and measurement qualifications.
An optional debug-location correction improves optimized variable coverage
without changing the normal snapshot or executable instructions. In brief:

- Node and js_min core suites: 15 programs / 376 assertions each.
- Imported Test262: 3292/3292 on both Linux launchers and under Wine.
- Full stock Octane: all 15 groups on each Linux launcher.
- Full ECMA: 1148 pass / 181 fail / four configured skips on each Linux
  launcher, with zero unrun but differing watchdog-sensitive passing sets.
- All 22 application and 14 additional program outcomes, GC, I/O, networking
  and kernel-debugger checks complete.
- Node, js_min, Linux-self, Windows-self and Microsoft cscript source builds
  produce identical snapshots; Node/cscript PE outputs also match. Completed
  cscript peak RSS-plus-swap is 1102420 KiB, zero swap (0.55% above the prior
  successful sample); the first strict-guard interruption is retained too.
- Clean Linux/Wine mishmashvm bootstraps preserve all eight reference hashes;
  bounded interactive checks include `i`, continued rendering and normal close.

One ECMA file passes within the watchdog on the executable but times out on
the snapshot path; another dictionary file passes only on the snapshot run.
The strict comparator therefore retains `accepted=false`. The executable
preserves the previous contract's passes and gains the two caller files.
Performance differences and adjacent controls remain explicit, including the
larger optional debug-build cost. Do not infer universal speedup, physical-Windows
acceptance or sustained demo FPS from these results. See
[validation](validation.md) before making a coverage or performance claim.

The optional structured compiler's activation limitation remains documented
in the caller report. Earlier [guest-owned isFinite](global-isfinite.md),
[transactional program adoption](program-adoption-transactions.md), and
[contract-171 acceptance](isfinite-full-validation.md) reports retain their
dated diagnoses and measurements; they are not relabelled as new runs.

## Operation-specific references

- [Property storage and policy](property-unification.md),
  [semantic continuations](semantic-unification.md) and
  [with/dynamic references](with-references.md).
- [Call setup](call-setup-refactor.md), [binding indexes](binding-name-index.md)
  and [number conversion](number-conversion.md).
- [Strings and RegExp](regexp-and-string.md).
- [Windows mishmashvm compatibility](windows-mishmashvm.md).

## History and proposals

[The documentation map](documentation-map.md#reference-versus-history)
distinguishes current references from plans, worklogs and measured checkpoints.
Original plans and dated reports stay in place so links and evidence remain
useful. Their old versions, timings and then-pending tasks are not current
defaults or a new validation run.

The proposed 16-MiB self-build, realm isolation and the other unimplemented
architectural changes are not available modes. Date/Unicode work is also
parked. Read [design limitations](documentation-map.md#current-architectural-limits)
and [build-memory limits](self-hosting.md#build-memory-and-resource-limits)
rather than interpreting a plan as an implemented guarantee.

The [20 December documentation review](documentation-review.md) records this
docs-only pass, its source/example checks and the validation it did not rerun.
