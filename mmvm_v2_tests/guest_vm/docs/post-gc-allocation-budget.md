# Post-collection allocation budget

Current checkpoint, **20 December 2026**: contract **169** passes the full
ECMA filename comparison, imported Test262, both core hosts, all 15 stock
Octane groups, application/program matrices and four-host snapshot identity.
Windows focused prototype acceptance passes too. Clean Linux/Windows
mishmashvm bootstraps and bounded SDL input/normal-close checks pass; the
dated observations below distinguish exact platform coverage.

## Why this follows prototype compatibility

The contract-168 prototype accessor passes its 36 target files, full imported
Test262 and all stock Octane groups. Validation nevertheless finds a Typescript
RSS increase: 351720 KiB in the initial new run, 384744 KiB in a repeat, versus
a retained contract-167 control at 308940 KiB. Scores in the adjacent pair are
1323/1322, so score alone would hide the problem. The extension is not given
a benchmark-specific allocator path.

The existing read-only process profiler runs the complete benchmark separately
under both images. It stops the child briefly to inspect record counts, occupied
bytes, free spans and the last collector's live count. Diagnostic timings are
perturbed and do not replace stock scores. At the last samples:

| Quantity | Contract 167 | Contract 168 |
| --- | ---: | ---: |
| Occupied record bytes | 176837440 | 176562248 |
| Last post-GC live bytes | 153635688 | 153547984 |
| Free bytes | 129346176 | 173660944 |
| Heap span | 306183680 | 350223256 |
| Collections | 35 | 32 |

The extra span is overwhelmingly free space, not an additional retained
application graph. Small layout/allocation changes expose pressure-policy
sensitivity. Receipts: ignored `artifacts/proto168c-ts-profile-{old,new}.*`.

## Corrected policy, contract 169

The old post-GC code calculates live-based headroom, subtracts reusable
interior space, but only applies the result when it increases the old limit.
An earlier larger limit therefore survives even when the computed budget
falls. A separate mostly-live growth step can increase that retained limit
before the live-based calculation, compounding the mismatch.

`postCollectionHeapLimitKernel(tailBump, liveBytes, maximum)` now expresses
one policy: target live bytes plus half-live headroom, with the existing
minimum headroom. The logical limit is never below the used tail or above
the configured maximum. Interior holes already count toward that headroom.
The same budget applies to both increases and decreases. This removes the
redundant pre-growth decision and shortens the dispatcher.

This is not moving GC, compression, page advice or shrinking the address
reservation. No object moves and no page is unmapped/decommitted. Existing
free-space indexing and allocation retry are unchanged: a request that still
cannot fit contiguously immediately after collection can grow the logical
limit through the existing request-sized/minimum-growth transaction. The
guest maximum and buffer semantics are unchanged. All heap-field access
continues through named accessors; the new policy helper is pure arithmetic.

## Working-point measurements, 19 December 2026

- Typescript passes: **1367 / 104.74 s / 290012 KiB**, below the retained
  old control's 308940 KiB and without a score loss in that comparison.
- Mandreel passes: **320 / 136.44 s / 376596 KiB**. Retained control:
  **325 / 125.76 s / 509612 KiB**. The roughly 130-MiB reduction is not used
  to hide the longer process wall time or slightly lower score.
- Genuine self-build passes byte identity: **91.75 s / 225156 KiB**, versus
  the preceding 83.26 s / 239600 KiB. A fresh old-interpreter build of the
  **same current sources** takes **90.75 s / 239324 KiB**, producing identical
  snapshot bytes. That pair is about 1% slower with 14168 KiB less peak RSS.
  Both same-source observations are slower than the earlier 83.26 s run;
  the control does not erase that history or isolate changed-target preparation
  cost from changing execution conditions. No universal build speedup is claimed.
- Node core passes **15 programs / 347 assertions**; focused prototype
  corpus remains **36/36**. Direct GC workload passes **24 rounds / 69
  automatic native collections** with surviving-data verification.

These were working-point checks, not full acceptance at that stage. The
following sections record the subsequently completed fresh contract-169 gates
rather than presenting contract-168 receipts as current.
Receipts: `artifacts/proto169-*`. No generated files or external corpus
changes are committed.

Implementation checkpoint: `e1d04f7`. Full acceptance runs serially from that
fixed implementation. Stock Typescript and Mandreel trials above already
complete their workloads on those exact sources; the other 13 stock groups
are run once in the final sweep rather than repeating these two needlessly.

Fresh actual i386 js_min source build also matches: **104.94 s / 300432 KiB**,
versus the preceding accepted 105.58 s / 300716 KiB. This does not reproduce a
js_min build regression. Node/js_min/new-self/retained-old-seed snapshots all
have SHA-256:

`07ca226ea470e5abad731acf391c677ca0566609389004dbbc80e21c4c666b26`

Size: **8323872 bytes**. Sources and options are identical for this identity
comparison; no application state, environment or output basename is captured.
The standalone executable's actual packaging input is absent during testing.
Receipts: `proto169-jsmin-build.{log,time}`, `proto169-self-build.{log,time}`
and `proto169-old-seed-build.{log,time}`. Microsoft cscript is not yet refreshed
for contract 169 at this point.

## Full ECMA, 19 December, approximately 23:50 UTC

**1145 pass / 184 fail, including 20 timeouts / four configured skips /
zero unrun**, 1333 discovered files, 1329 executed. All 1333 statuses match
contract 168 exactly: zero gains/losses, all 36 targeted prototype files still
pass. The existing `proto168_2026_12_19` column remains authoritative; no
identical matrix column is added. Node overlap is unchanged: 1112 common,
106 Node-only, 33 guest-only. The contradictory legacy expectation and the
borderline Function/eval watchdog remain failures, not silently retried away.

**505.08 s / 244276 KiB**, versus 505.35 s / 250184 KiB on contract 168:
roughly unchanged wall time and 5908 KiB less observed peak. Both stdout and
stderr are included in the filename comparison. Node and actual i386 js_min
core each pass **15 programs / 347 assertions**, including both native operand
modes. Receipts: `artifacts/proto169-ecma.{log,time}` and
`proto169-core-{node,jsmin}.log`. Subsequent gates follow.

Full imported Test262 passes **3292/3292**, zero failures/timeouts/unrun,
unchanged policies. **358.64 s / 230020 KiB**, harness 358003.368 ms, summed
tests 332505.788 ms. Contract 168 was 344.32 s / 230756 KiB; contract 167 was
355.00 s / 214416 KiB. This is not a claimed Test262 speedup: preserve the
measured increase and the cross-run memory observations. Receipt:
`artifacts/proto169-test262.{log,time}`. Subsequent integration, benchmark and
Windows results follow.

## Applications, GC and complete stock Octane, 19--20 December

All **22 application outcomes / 14 program outcomes** pass through snapshot
and executable launchers. Actual packaging inputs are deleted before executable
phases. Coverage includes demos 1--8 and garage/free-drive input, text/binary/
index HTTP service, frontend/native dependencies and contexts. Structural GC
passes 24 rounds, 30 audits, 168003 edges, 254 property-index audits and 57
binding-index audits under an 8-MiB guest cap. Its 86 embedding collections
are separate from the direct workload's 69 automatic native collections.
Receipts: `artifacts/proto169-{apps,programs}/results.json`. These are bounded
checks, not seven-minute demo soaks.

All **15 stock Octane groups pass**, serial independent processes, unchanged
workloads, default maximum and actual packaging input absent. Typescript and
Mandreel use their completed trials on the exact accepted source; the other
13 groups are run once in the final sweep. Total process wall **1228.99 s**,
versus prototype-only 1228.20 s and contract-167 baseline 1201.25 s. Preserve
individual differences; this is not a claim that every workload speeds up.

| Group | Contract-167 score | Contract-169 score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 91.4 | 94.1 | 3.35 | 23552 |
| DeltaBlue | 91.6 | 96.2 | 4.46 | 59008 |
| Crypto | 173 | 170 | 26.44 | 38016 |
| RayTrace | 221 | 223 | 12.06 | 58880 |
| EarleyBoyer | 431 | 425 | 28.97 | 58880 |
| RegExp | 3.14 | 3.13 | 524.97 | 59008 |
| Splay | 654 | 670 | 4.97 | 294656 |
| NavierStokes | 245 | 245 | 11.22 | 27392 |
| PdfJS | 1010 | 994 | 20.31 | 105344 |
| Mandreel | 334 | 320 | 136.44 | 376596 |
| Gameboy | 900 | 848 | 16.47 | 57216 |
| CodeLoad | 99.9 | 93.8 | 31.35 | 58880 |
| Box2D | 415 | 384 | 15.02 | 59008 |
| zlib | 558 | 531 | 288.22 | 60288 |
| Typescript | 1358 | 1367 | 104.74 | 290012 |

Splay's preceding peak was 383104 KiB; Gameboy's 75520 KiB. The reduced
peaks are general-policy results, not Typescript-specific code. Mandreel's
longer process time versus its fresh old control remains explicit in the
working-point section. The earlier prototype-only adjacent CPU controls are
retained in that report, not silently substituted into this table. Receipts:
`proto169-octane-GROUP.{log,time}`; Typescript/Mandreel:
`proto169-trial-GROUP.{log,time}`.

## Native fixture coverage limitation

Historical contract-169 limitation: contract 170 subsequently supplies a
[guest-owned isFinite](global-isfinite.md). The observations below describe
the earlier checkpoint, not the current implementation.

A direct native-root-shell run of the existing broad standard-library fixture
stops at line 4, `isFinite("12")`, with unsupported CALL. The retained
contract-167 executable reproduces the same failure: its root-shell native
builtin export is callback-only there. Portable/core and nested corpus coverage
must not be described as a passing direct-root run of that entire fixture.
No temporary isFinite polyfill or fixture edit is used to hide this limitation.

The exact existing 15-assertion prototype section, selected without rewriting
its assertions, passes directly under both contract-168 and contract-169 native
executables. This supplements the full 36-file corpus and both host-core runs.
Receipts: `proto169-{old-native-standard-library,native-standard-library}.log`
and `proto169-native-prototype-{previous,new}.log`. Bringing callback-only
standard root-shell builtins fully into the native runtime remains separate
work; no claim of complete ES5.1 compliance follows from the imported subset.

## Final four-host build and Windows acceptance, 20 December

Microsoft cscript reproduces the same **07ca226e** snapshot from source:
**633.715 s / 1095916 KiB** actual process high-water RSS, 624 samples, zero
selected-process/mapped swap, no memory-guard failure, minimum host available
779004 KiB. This is not the Wine launcher's RSS or a claim of host-wide zero
swap. The preceding source build was 646.133 s / 1094284 KiB; the earlier
contract-167 build was 598.097 s / 1092432 KiB. Preserve these timing differences
rather than claiming every build host became faster.

Node/js_min/genuine self-hosted/cscript snapshots are byte-identical, as is
the retained-old-interpreter build of the same sources. File size **8323872
bytes**, x86 code **827704 bytes**. Compared with contract 168, source/code
volume decreases slightly; the policy change adds no heap-layout fields.

Node and cscript Win32 executables are also byte-identical, SHA-256:

`ce4bd29a401ff0b43b5aae4de10dcc5bcadc5306a7092b3192370e39624d2929`

Cscript packaging: **45.711 s / 58664 KiB VmHWM**, sampled peak RSS 58488
KiB, zero measured swap and no guard failure. The actual packaging input
paths are renamed away before executable tests. Wine hello passes, and all
**36 prototype files pass**, no failures/timeouts/skips, **22076.868 ms**,
using the cscript-produced executable. This is not a repeated full Windows
ECMA/Test262 suite or a fresh physical XP/Win11 test.

Receipts: `artifacts/proto169-cscript-{build,pack}.result.json`,
`proto169-win-hello.log`, `proto169-win-focused.{log,err}` and the retained
source images. No C, demo, external test source or harness policy changes;
no generated images, debug files or receipts are committed. Final mishmashvm
integration results follow.

## Clean mishmashvm bootstraps and SDL, 20 December

Both runs use the original unmodified checkout and the default guest maximum,
without a 1-GiB flag. The checker moves only the eight generated outputs into
recoverable receipt directories before each clean run, leaving compiler inputs
and application source/configuration alone.

- Linux `bootstrap.sh`: **236.424 s** child elapsed; outer process measurement
  **236.49 s / 207432 KiB**. All eight objects match the established hashes,
  all four internal comparisons report `OK`. The preceding child elapsed was
  227.858 s with 229816 KiB observed peak: slightly longer, lower RSS, not a
  claimed universal bootstrap speedup.
- Wine `bootstrap.bat`, using the cscript-built PE: **241.217 s** child
  elapsed (monitor command 241.299 s), peak actual `js.exe` VmHWM **196872
  KiB**, zero process/mapped swap, no guard failure, minimum available host
  memory 1576028 KiB. Prior Windows child elapsed/peak: 273.256 s / 234864
  KiB. All eight object hashes and all four internal comparisons pass.
- All eight outputs are additionally compared byte for byte across the
  retained genuine Linux/Windows SpiderMonkey reference runs and both fresh
  contract-169 guest runs. Every file matches; no hash inconsistency is ignored.
- Windows SDL tests **(2) and (16)** pass, including right/up/z/r/**i** input,
  continued rendering and normal close, exit zero. Test elapsed observations:
  21.134 / 31.019 s. The original external shell's bytes, mode and mtime are
  restored and compared afterward.
- Linux `test(0)` exits zero and prints `Hello world 100`. Linux `test(16)`
  accepts the same five keys, prints more frame-rate lines after `keyup : i`,
  and closes normally with exit zero. These are bounded interactive checks,
  not prolonged gameplay/performance claims.

Receipts: `artifacts/proto169-mish-{linux,win}-guest/`,
`proto169-mish-linux.time`, `proto169-mish-win-memory.result.json`,
`proto169-mish-win-sdl/result.json`, `proto169-mish-linux-test{0,16}.log`.
Mishmashvm's Git worktree remains clean. Prior outputs remain recoverable in
the ignored receipt directories until artifacts are explicitly cleaned.
