# Contract 176 acceptance cycle

**Stopped; not accepted.** The queue exposed a direct standalone guest-builtin
accessor entry gap. See [contract 177](full-cycle-177.md) for the correction and
replacement validation. Completed build-identity results below remain valid
for contract 176, not relabeled for the new image.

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
- An adjacent contract-175 rebuild of these same current sources produces
  identical bytes in 87.37 seconds / 242868 KiB. Against 87.24 seconds /
  245888 KiB on contract 176, throughput is flat and peak RSS is 1.24% higher,
  not a claimed build-speed or general memory improvement. Receipt:
  `parity176-control-self-build.{log,time}`.
- Genuine Microsoft cscript 5.7 source building completes in 600.998 seconds
  and produces the same snapshot. Source-process peak RSS-plus-swap is
  1112324 KiB (0.90% above contract 172's completed 1102420 KiB); helper peak
  is 20752 KiB and simultaneous aggregate peak 1133076 KiB. All tracked
  process swap is zero, with no memory-guard failure. Historical contract-172
  time is 633.068 seconds; this is not an adjacent CPU attribution.
- Cscript PE packaging completes in 48.047 seconds with aggregate peak
  79160 KiB and zero swap. Its executable is byte-identical to Node's PE.
  The original packaging input is renamed before Windows-self execution.
- Windows-self also produces identical bytes: GNU-time observation is
  92.33 seconds / 237952 KiB. An adjacent contract-175 Windows rebuild of the
  same sources takes 95.49 seconds / 252480 KiB and produces identical bytes.
  The pair shows no build-throughput/RSS regression; it does not establish
  general Windows speedup. All five source-build hosts now agree.
- Memory guards
  allow at most 8192 KiB cold target swap, retain a 192 MiB host reserve and
  stop sustained swap exchange; guard interruptions are failures, not passes.

Receipts: `parity176-final-*`, `parity176-{jsmin,self}-build.*` and
`parity176-cscript-version.log`, `parity176-wsh-{build,pack}.*`.

## Stopped Linux queue

`artifacts/cycle176/results.json` and its progress/per-job logs checkpoint one
serial pass per launcher. The disposable input is `artifacts/cycle176.snap`;
the supervisor deletes it before the executable half and verifies executable
immutability after each job. The baseline file is explicitly derived from
matrix column `caller172_stable_2026_12_26`, not represented as a fresh control
execution. Current source/image files stay fixed throughout the queue.

Before the queue, Octane RegExp quick correctness passes both images. An
adjacent contract-172/current pair takes **59.25 / 61.92 seconds**, peak RSS
**59008 / 59136 KiB**. The 4.5% slower wall sample is retained as a concern for
the full stock comparison, not called performance parity. Receipts:
`parity176-regexp-{control,current}.{log,time}`. These quick runs do not claim
stock scores or substitute for the scheduled complete benchmark runs.

Hello, alternate, core (15 programs / 376 assertions), tokenizer, language,
GC workload, JSON and all eleven bounded demo/server outcomes complete. The
standalone object fixture fails at line 572 with unsupported GET_PROPERTY_CONST
(opcode 45): a native-shaped guest builtin used as an accessor cannot enter
its bytecode implementation. Nested core's portable resolver had concealed
that entry gap. A full Test262 job started but was intentionally terminated
after this failure was diagnosed, before a completed result; no full Test262,
ECMA or stock Octane result is claimed for this cycle. All receipts remain.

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
