# Post-collection allocation budget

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

These are working-point checks, not a full contract-169 acceptance. Full
ECMA/Test262, remaining Octane groups, js_min, cross-host builds and application
checks must be refreshed before presenting contract-168 receipts as current.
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
`proto169-core-{node,jsmin}.log`. Test262 and remaining final gates follow.

Full imported Test262 passes **3292/3292**, zero failures/timeouts/unrun,
unchanged policies. **358.64 s / 230020 KiB**, harness 358003.368 ms, summed
tests 332505.788 ms. Contract 168 was 344.32 s / 230756 KiB; contract 167 was
355.00 s / 214416 KiB. This is not a claimed Test262 speedup: preserve the
measured increase and the cross-run memory observations. Receipt:
`artifacts/proto169-test262.{log,time}`. Integration and remaining benchmark/
Windows gates are still running.
