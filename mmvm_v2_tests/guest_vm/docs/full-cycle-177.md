# Contract 177 acceptance cycle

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
