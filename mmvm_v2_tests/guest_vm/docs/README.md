# Guest VM documentation

Guest VM targets ECMAScript 5.1 and is written in ES3-compatible JavaScript.
Its restricted implementation kernel compiles through shared IR to JavaScript
or i386 machine code. Applications normally run as interpreted guest bytecode;
a standalone snapshot or executable needs no outer JavaScript engine.

The VM is **not fully ES5.1 compliant**. Passing the imported Test262 subset
does not establish complete language or built-in coverage. Date and Unicode
work remain **parked**; this documentation review does not resume them.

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

Current native interpreter contract: **172**. Standalone file format: **2**.
These version numbers describe compatibility, not language compliance.

Contract 172 adds [legacy function caller introspection](legacy-function-caller.md).
Full Linux ECMA gains two files with zero lost passes (1148/181/four skips).
Imported Test262, Node/js_min core, structural GC, all 15 Octane quick groups,
three-host build identity and all 11 bounded executable demo/server outcomes
pass. The optional structured compiler's activation limitation is documented
there. Windows/WSH, mishmashvm and the complete stock Octane sweep were not
rerun for 172. The complete multi-platform acceptance below remains the dated
contract-171 result, not a claim that every gate has been rerun for 172.

The [20 December 2026 full-cycle report](isfinite-full-validation.md) records
the completed checks and exact images. In brief:

- Node and js_min core suites: 15 programs / 372 assertions each.
- Imported Test262: 3292/3292 on both Linux launchers and under Wine.
- Full stock Octane: all 15 groups on each Linux launcher.
- Full ECMA: snapshot 1145 pass / 184 fail / four configured skips;
  executable 1146 pass / 183 fail / four skips, with no unrun tests.
- All 22 application and 14 additional program outcomes, GC, I/O, networking
  and kernel-debugger checks complete.
- Node, js_min, Linux-self, Windows-self and Microsoft cscript source builds
  produce identical snapshots; Node/cscript PE outputs also match.
- Clean Linux/Wine mishmashvm bootstraps preserve all eight reference hashes;
  bounded interactive checks include `i`, continued rendering and normal close.

One ECMA file passes within the watchdog on the executable but times out on
the snapshot path. The strict comparator therefore retains `accepted=false`;
no baseline passing file was lost. Performance differences and clean paired
controls remain explicit. Do not infer universal speedup, physical-Windows
acceptance or sustained demo FPS from these results. See
[validation](validation.md) before making a coverage or performance claim.

The current changes are [guest-owned isFinite](global-isfinite.md) and
[transactional program adoption](program-adoption-transactions.md).
The implementation references above describe their current effects; those
dated reports preserve the diagnosis and measurements.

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
