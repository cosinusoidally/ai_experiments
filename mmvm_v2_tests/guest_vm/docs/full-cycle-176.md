# Contract 176 acceptance cycle

Started 27 December 2026. This report records current work, not acceptance
inherited from [contract 172](full-cycle-172.md). Generated receipts remain
under `artifacts/` and are not checked in. Heavy jobs run serially, with no
external corpus/demo/source changes or higher guest heap limit.

## Implementation checkpoints

- `c293fbc`: guest-owned RegExp constructor match results; candidate full ECMA
  1151 pass / 178 fail / four configured skips, with three intended gains and
  separately recorded watchdog differences. Full imported Test262 3292/3292.
- `6377c23`: conditional function initialization, in-place RegExp recompilation
  and matching-before-replacement-callback ordering. Node/native core pass
  15 programs / 376 assertions; both unchanged targeted corpus files pass.
- Contract 176: shared allocation-free index deletion repair and role-based
  optional prototype indexing. See [design and measurements](property-compatibility-batch.md).
  Final Node core passes 15/376; structural GC passes 24 rounds / 30 audits,
  425 property-index audits, under the unchanged 8 MiB stress cap.

## Source-build identity

Node, existing js_min and genuine Linux-self builds produce SHA-256
`d13f4c853a76de235ebf30bc941ed2581e0f214cbf4a7c58aff4559b45b17278`.
The original executable packaging input is renamed before the genuine
self-hosted build. The snapshot is generated from source, not copied.

- js_min: 108.88 seconds, 299784 KiB peak RSS.
- Linux-self: 87.24 seconds, 245888 KiB peak RSS.
- An adjacent prior-VM rebuild of the same current sources is in progress.
- Microsoft cscript 5.7 is confirmed in the existing Wine prefix; genuine WSH
  source/PE build and Windows-self identity checks are pending. Memory guards
  allow at most 8192 KiB cold target swap, retain a 192 MiB host reserve and
  stop sustained swap exchange; guard interruptions are failures, not passes.

Receipts: `parity176-final-*`, `parity176-{jsmin,self}-build.*` and
`parity176-cscript-version.log`.

## Outstanding acceptance gates

1. Both Linux launchers: core, language/object/JSON, bounded demos and servers,
   full imported Test262, full ECMA with exact filename comparison, all fifteen
   stock Octane groups, genuine source self-building. Disposable snapshot input
   must be removed before the executable half; verify executable immutability.
2. Additional program gates, structural GC and file/HTTP behavior. No claim of
   sustained graphical FPS from a bounded functional smoke test.
3. Windows/WSH identity and packaging, Wine Test262 and shell/network checks.
   Wine is not a fresh physical XP/Win11 validation.
4. Original-tree Linux/Wine mishmashvm clean bootstraps, eight reference object
   hashes, and bounded SDL test(16) including the `i` key and normal closure.
5. Update exact ECMA status columns and complete Octane/performance/memory
   results; investigate rather than conceal newly lost passes or slowdowns.

Until those receipts are complete, this document deliberately makes no
full-cycle or universal performance-parity claim. Date, Unicode, unspecified
Error-message wording and post-ES5 features are not silently reclassified as
newly implemented or skipped.
