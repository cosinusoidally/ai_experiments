# Contract 177 acceptance cycle

**Paused for performance; not full-cycle accepted.** Full snapshot-loader
Test262 passes 3292/3292, but its timing prompted the cache-first correction
tracked in [contract 178](full-cycle-178.md). The ECMA job was intentionally
stopped before completion and no stock Octane score is claimed for this image.

Started 27 December 2026 after the stopped
[contract-176 cycle](full-cycle-176.md). No external corpus, demo or application
source is changed. All heavy runs stay serial. This report tracks the actual
new image; the previous image's five-host identity is not new acceptance.

## Generic guest-builtin accessor entry

The native common bytecode-call entry now unwraps a `GUEST_BUILTIN` callable
to its traced guest implementation for Call, retaining the argument-source
protocol, original receiver and explicit instruction advance. This works for
getters and setters without a RegExp-specific property case or host callback.
Construct is not unwrapped: non-constructible builtin rules remain intact.
The same named `guestImplementationCellKernel` also serves existing normal
builtin and constructor entry, removing duplicated closure-cell resolution.
Both JS and i386 backends compile this shared kernel source.

The final Node core run passes 15 programs / 376 assertions. More importantly,
direct standalone `object_operations_integration.js` now passes with its
packaging input renamed away; this covers the accessor route which nested
core did not prove. Structural GC passes 24 rounds / 30 audits, 425 property-index
and 57 binding-index audits, maximum bump 515664 under the 8 MiB cap. Receipts
use `artifacts/parity177-final-*`. Replacement full-cycle validation is pending.

## Linux queue in progress

Image snapshot SHA-256:
`0237e7f878a9f561b5a3a28561ca070b74b066ca77bafd05c9fb32299737f477`.
Executable: `artifacts/parity177-final.exe`; retained build input:
`artifacts/parity177-final-retained.snap`. The serial supervisor uses disposable
`artifacts/cycle177.snap`, checkpoints `artifacts/cycle177/results.json`, and
will remove the disposable source before the executable half. The baseline
is the explicitly labeled matrix-derived contract-172 status file from the
previous cycle, not a new execution log.

Snapshot-loader hello, alternate, core, tokenizer, language/object, GC workload,
JSON and all eleven bounded demo/server outcomes pass. Core is 15 programs /
376 assertions, **167.44 s / 360916 KiB**. These are observed costs, not a
performance-parity claim: the earlier contract-176 core sample was 161.25 s /
329464 KiB, and the older completed contract-172 snapshot core was 158.27 s /
340772 KiB. Source/test changes and unpaired variation must not be silently
called a speedup. Full Test262 completes 3292/3292 with zero fail / timeout /
unrun, harness 380061.641 ms and individual-test total 353929.321 ms. Four heavy
lexical files took 13--28% longer than older contract-174 samples. ECMA was
stopped early so those costs could be investigated before the long stock
benchmarks. Interrupted jobs are not completed full-suite results.

## Required final gates

- Snapshot loader and executable: core/language/object/JSON, bounded demos and
  servers, full imported Test262, full ECMA with exact baseline file comparison,
  all fifteen stock Octane groups and genuine source rebuilding.
- Extra program/GC/file/network and packaging gates; remove the disposable
  snapshot before executable-only acceptance and verify immutable inputs.
- New Node/js_min/Linux-self/Windows-self/Microsoft-cscript source identity,
  Node/cscript Windows executable identity and guarded real-process memory.
- Wine Test262 and changed compatibility files, shell and HTTP checks.
- Original-tree clean Linux/Wine mishmashvm bootstraps with all eight reference
  object hashes, plus bounded SDL test(16), `i`, continued rendering and close.

Do not infer full compliance, physical Windows acceptance, sustained demo FPS
or universal performance parity from partial gates. Date/Unicode remain
parked, corpus limits unchanged and known failures explicitly recorded.
