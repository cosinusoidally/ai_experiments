# Contract 184: performance recovery validation

Started 31 December 2026. **In progress**, not completed full acceptance.
This report belongs to the smaller compilation units and boolean-sequence
fusion described in [performance recovery](performance-regression-recovery.md).
No corpus, demo, C code, watchdog, instruction limit or skip policy changes.

## Acceptance inputs

Normal optimization, standalone format 2, native contract 184, default heap
maximum. The contract increments because native dispatch instructions change;
the bytecode and record layouts do not change. All unproven compiler-inlining
experiments have been removed from the source under validation.

ECMA acceptance compares exact filenames with the immutable recorded
`standalone183_scope77_2026_12_31` matrix column. That baseline has 1225 passes,
23 failures including 15 watchdog timeouts, 85 configured skips and zero unrun.
The historical pre-Date dictionary partition-6 pass is checked independently;
the recent narrowed-scope baseline must not conceal that older lost pass.

The full serial queue covers both Linux launchers, core/embedding, tokenizer,
language/objects, GC, JSON, bounded demos and servers, imported Test262, ECMA,
all fifteen stock Octane groups and genuine self-hosted source rebuilds.
Additional gates cover debug consumers, Node/js_min source-build identity,
Microsoft cscript/Windows self-builds and packaging, Wine language/network
checks and original-tree Linux/Windows mishmashvm bootstraps and SDL input.
Executable-only phases remove their disposable snapshot inputs before tests.
Each completed result will be recorded below; earlier reports are not new
results for this image.

## Completed focused checks

- Direct Node core: 15 guest programs / 376 assertions, existing embedding,
  heap, kernel and sliced-control-flow checks pass. Process 17.14 s /
  447112 KiB peak RSS. This is the portable build-host path, not standalone
  core timing or an aggregate memory measurement.
- Normal-watchdog dictionary partition 6: pass, 9681 ms; process 32.57 s /
  198896 KiB. The 319 ms margin is modest; no claim is made for the remaining
  heavy timeout files.

## Outstanding

Full queue and platform gates are pending. Do not interpret this file as
completed regression acceptance or replace the historical matrix results.
