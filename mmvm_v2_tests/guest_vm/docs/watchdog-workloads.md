# Reducing the remaining ECMA watchdog failures

Started 28 December 2026, from native contract 178. Date and Unicode remain
parked. External tests, the default ten-second watchdog and instruction policy
are unchanged. A diagnostic run without the watchdog is not an accepted pass.

## Baseline and scope

The seven remaining performance-limited Node-passing files are:

- `ecma_5/Object/15.2.3.6-dictionary-redefinition-1-of-8.js` through partition 6.
- `ecma_3/Statements/regress-444979.js`.

The dictionary partitions exercise combinations of descriptors, accessor/data
transitions, deletion/redefinition, inherited properties and a JS reference
implementation. They execute many small functions and descriptor comparisons.
The switch test builds and evaluates a switch containing 64000 increments in
an unselected case. It tests compilation as well as execution; its source must
not be shortened or recognized specially.

After the artifacts directory was cleared, an unchanged-source Node build
reproduced snapshot SHA-256
`d4e5064956ec93a7513d53ca2ec415c366ecb698b7f5fd97d6422ac4937df773`.
All seven files reproduce worker watchdog timeouts in a serial targeted run:
zero pass / seven timeout / zero skip. Receipt:
`artifacts/watchdog178-seven.log`, harness 91753.884 ms including setup.

## Measurement and implementation policy

1. Measure representative dictionary partitions and the generated switch
   separately, using the existing single-threaded native sampler and guest
   stack/phase diagnostics. Distinguish the embedded test VM from the outer
   VM executing parsing/compilation. Samples outside the selected kernel are
   not evidence of no CPU work.
2. Select a shared architectural cost, not a test-name or workload shortcut.
   Property operations, call/frame entry, compilation and allocation remain
   candidates until measured. Prefer less duplicate work and clearer ownership
   over new caches or extra persistent state.
3. Compare focused tests and normal watchdog results on an old/current pair.
   Preserve descriptor/prototype semantics, execution budgets, GC safety and
   source/debug information. Track CPU and memory as well as passing files.
4. At a useful implementation checkpoint, run the complete ECMA/Test262/Octane,
   demo/GC and source-build/platform/application acceptance gates serially.
   Preserve exact passing sets; no gains may conceal lost existing passes.

## Initial observations

An eight-second native sample of dictionary partition 1, after two seconds
of warmup, contains 702 samples. Approximately 35.3% are in interpreter
execution, 9.7% in frame entry, 6.6% in bytecode-call handling, 5.7% in slot-hint
lookup and 4.8% in flat string concatenation. Other named-property/membership
operations are also visible. This does not establish hashing as the single
bottleneck or justify a particular cache design.

Receipt: `artifacts/watchdog178-dictionary-profile.log`; the matching kernel
symbol sidecar is generated with the measurement and remains ignored.
The same nested-kernel sampling window on the switch gets zero samples:
the outer execution/compiler path must be measured instead, rather than
attributing this timeout to the dictionary profile.

Sampling the outer interpreter with the same unmodified switch instead shows
the guest-owned parser on the stopped stack, and then verifier register checks
at the end of the window. Of 795 CPU samples, about 53.1% are in interpreter
execution, 7.2% in marking, 6.7% in cached property lookup and 5.3% in numeric
property lookup. This is evidence that frontend execution itself matters,
not that the already compiled switch body is slow. Receipt:
`artifacts/watchdog178-switch-outer-profile2.log`.

## First cleanup: verifier register ownership

The verifier maintained its own long opcode classification for register
operands, despite the bytecode module already specifying destinations and
sources for packing/execution. It now walks that authoritative layout once.
Ordinary signed-word operands are checked without a helper call; unusual
public descriptor values still take the historical numeric validator, so this
does not silently truncate indices or impose a new maximum. CALL's optional
receiver and argument-vector checks remain explicit.

When the layout accounts for every operand word as a register, checking is
complete; moves/arithmetic no longer fall through the structural opcode
classification a second time. Constants, property-name strings, lexical slots,
edges, catch records, capacities and argument lists keep their validation.
No compiler-produced code bypasses verification. Existing embedding integration
now corrupts register operands in a representative compiled call/property/
control program, checks rejection, restores it and executes it successfully.

The first version (before removing the second register-only decode) completes
the switch in a no-watchdog diagnostic at 12465.145 ms versus unchanged image
13121.020 ms. Both report the same 706252 guest test instructions. This modest
sample is not a default-watchdog pass or an end-to-end build speed claim.
Receipts: `watchdog{178,-verifier}-switch-run.log`. Final version measurements
and broader acceptance remain pending.

The final layout-driven verifier passes the full portable core on both Node
and existing js_min (15 guest programs / 376 assertions, plus embedding/kernel
checks), including the new corrupt-descriptor check. Its normal-watchdog
seven-file run is still zero pass / seven timeout / zero skip, 92793.867 ms
including setup. No timeout is reclassified as a pass. Snapshot SHA-256:
`ed593d94bfac0503bbc19ff40d2b57d7156120c53d748508507da70a255b2a69`.
Receipts: `watchdog-verifier2-{node,jsmin}-core.log` and
`watchdog-verifier2-seven.log`. This is a focused working point, not new
full-suite/platform acceptance or completion of the seven-workload goal.

## Lookup ownership cleanup, candidate contract 179

Membership now uses the shared prototype accessor rather than another type
dispatch. It resolves a property-list tail only for the raw-numeric spelling
scan which actually needs it, not for named lookups using an index/hint.
Virtual string/array/view properties keep their checks and nearest-owner rules.

Named descriptor-field resolution now returns the nearest physical descriptor
in one traversal, rather than finding its owner and immediately looking up the
same entry again. Object descriptor extraction resolves packed/linked storage
once before reading attributes/value/setter. Interior addresses are consumed
before allocation/callback/GC, never stored in a cache or persistent record.
This adds no heap fields, roots or cache invalidation mechanism.

Node core and standalone object integration pass for the final balanced image
(`watchdog179b.snap`, SHA-256
`1fde5bd1dfcee1b3fef38fa65e3185abb1446852aea2ca59a5802557b640f896`).
Its no-watchdog dictionary partition 1 timing is 13116.596 ms versus baseline
13032.777 ms, with exactly 175704884 guest instructions on both. This is
effectively flat, not a claimed speedup. Normal-watchdog switch/partitions 1/6
also still time out on the earlier membership-only candidate.
Structural GC on the final image passes 24 rounds / 30 audits, 169327 edges,
425 property-index and 57 binding-index audits, 86 embedding collections and
maximum bump 515664 bytes under the unchanged 8 MiB cap. Receipt:
`watchdog179b-gc.log`. Full suites/platform acceptance remain pending.

The existing replicated-dispatch backend is being assessed with an explicit
diagnostic `build_profile_image.js --dispatch replicated` image; production
defaults stay balanced. Its switch/partitions 1/6 remain timeouts, so no new
passes or production policy change is claimed. A diagnostic build is not
promised to reproduce itself under production-default source rebuilding.

Next candidate: apply the existing bounded kernel inliner to eligible
tail-position calls as well as non-tail calls. The current blanket exclusion
can retain forwarding/helper ABI work even when a small leaf is eligible.
This must preserve normal JS semantics, recursive expansion bounds, source
and inline debugging metadata, and measured source-build cost. Do not raise
the inline budget or introduce per-function/application lists without evidence.

## Bounded tail-position inlining, candidate contract 180

The existing 96-node expansion budget and recursive-edge guard now apply to
eligible tail-position calls too. Large/recursive edges still use normal call
or tail-call lowering. The unused tail-position bookkeeping was removed; the
kernel dialect has no new source semantics or special function-name policy.

Node core, standalone object integration, native-i386 kernel graph checks and
structural GC pass. Optimized and O0 debug checks preserve the exact respective
instruction streams, canonical source positions, local availability and DWARF
generation. Receipts: `watchdog180-{node-core,object,kernel-jsmin,debug-node,gc}.log`.
The normal-watchdog seven-file run remains zero pass / seven timeout / zero skip;
no conformance gain is claimed.

Dictionary partition 1 completes diagnostically in 12602.966 ms versus old
13032.777 ms, roughly 3.3% lower in this pair (a modest single-run observation).
Its 175704884 guest instructions are unchanged. Code grows from 836072 to
872824 bytes; heap image slightly decreases from 7584208 to 7584032 bytes.
Node snapshot generation costs 6.10 s / 332092 KiB peak RSS, not a paired build
speedup claim. The replicated-dispatch diagnostic takes 13137.655 ms and
does not warrant changing the balanced production default.

## Next: separate execution writes from snapshot normalization

The value-cell contract already says inactive payload words are unspecified,
but native setter lowering still writes all four words, including zeros for
inactive payload and reserved AUX. This makes ordinary execution repeatedly
pay for snapshot reproducibility. Portable setters already update just the
tag and active payload. Keeping the 16-byte tagged union (no NaN boxing), move
normalization to the snapshot boundary and make kernel setters follow the
same active-field policy.

This must not merely remove zero stores: snapshot export must normalize all
tagged cells using the authoritative record traversal, including holes/dead
slots, and handle transient engine scratch separately. Preserve argument
evaluation once, in source order, before any setter write. Keep GC tag-first
interpretation, exact active double bits and file inspectability. Cross-host
and genuine self-build byte identity are mandatory gates for this change.
No new shape/negative cache or weak guest-heap references are planned for it.

## Active-union writes and computed property probes, candidate contract 182

Kernel setters now update only the tag and active payload, matching the
existing portable value-cell contract. Cells remain 16 bytes with a separate
tag; neither their stride nor double representation changes. Computed setter
arguments are captured once, in source order, before any destination write.
The existing kernel integration fixture checks this ordering on both backends.
Manual interpreter writes use the same setters where applicable; unused AUX
stores were removed rather than maintaining a separate cell representation.

Snapshot export normalizes inactive words through the authoritative record
traversal. Unlike reference tracing, this visits allocated vector capacity,
deleted property slots and unused frame storage too. Compact constant payloads
are normalized separately. Active binary64 bits, including negative zero and
NaN payloads, are preserved. Engine scratch can contain raw timeval/f64 words,
so it is saved, zeroed for export and restored exactly, not read as tagged
cells. External vector storage is normalized before its pointers are suspended.

Computed string-name property operations can use the existing own-data probes,
not just constant-name bytecodes. Accessors, inherited properties, numeric
indices and exotic objects retain their existing semantic fallback. There is
no application-specific path or additional persistent cache.

On 29 December 2026, Node, js_min and a genuine self-hosted rebuild produced
the identical snapshot SHA-256
`9835485c0f6a57fa26592c895c8b9bfd431f368322a2924daae91fb367670dd8`.
The self-hosted build took 90.31 s with peak RSS 235692 KiB; js_min took
107.79 s / 294824 KiB, Node 5.71 s / 317780 KiB. These are single observations,
not a paired build-regression gate. Export normalization costs roughly four
seconds under js_min and remains an optimization target.

Updated Node core passes 15 guest programs / 376 assertions, including the
poisoned-union and setter-ordering checks. Dictionary partition 1 completes
diagnostically in 11091.525 ms versus baseline 13032.777 ms, with the same
175704884 guest instructions. That is about 14.9% lower, but still above the
unchanged ten-second watchdog. An intermediate contract-181 normal run passed
partition 6 in 9882.174 ms and timed out the other six targets. This timing-bound
partial result does not update the full ECMA matrix or establish contract-182
full-suite acceptance. Receipts are `watchdog182-{self-build,node-core-final,
dictionary-run}.log` and the corresponding build timing files in `artifacts/`.

Structural GC passes 24 rounds and 30 audits, checking 169327 edges, 425
property indexes and 57 binding indexes. It performs 86 embedding collections,
with maximum observed bump 515664 bytes under the unchanged 8 MiB cap.
Optimized and O0 debug checks leave their respective instruction streams
unchanged (863208 and 557427 bytes), retaining 393 canonical functions and
valid source/local availability metadata. Receipts: `watchdog182-gc.log` and
`watchdog182-debug.log`. These bounded checks do not replace full demo/suite
and cross-platform acceptance.

The final contract-182 seven-file run also passes partition 6 (9649.577 ms),
with the other six timing out: one pass / six failures, all six watchdogs /
zero skips / zero unrun, 92116.414 ms including setup. Receipt:
`watchdog182-seven.log`. Binary file I/O and native networking pass, including
6854 socket checks (`watchdog182-file.log`, `watchdog182-network.log`). The
full imported Test262 run follows these checks serially; its outcome must be
recorded separately when complete.

### Recovery after the 29 December interruption

The interrupted Test262 receipt ended mid-line without a summary or a process
exit, so it is not a completed run and establishes no full-suite result.
Recovery into the fresh checkout preserved the four cleanup commits through
`cbe297c`, after a clean backup Git integrity check and an exact tracked-tree
comparison. No uncommitted source changes were present in the backup.
A new Node build from the recovered sources reproduced the contract-182
snapshot hash above exactly; an ordinary js_min hello invocation also passed.
Validation resumes with a freshly packaged executable and a new complete
Test262 run (`artifacts/recovery182-test262.log`), not by treating the
truncated old run as acceptance. The backup remains unchanged.

The fresh run completes **3292 pass / zero fail / zero timeout / zero unrun**,
harness 351047.766 ms, process wall 351.54 s, peak RSS 215036 KiB, exit zero.
The source snapshot remained present: this conformance result does not replace
the source-absent packaging gate, a snapshot-loader run or Windows acceptance.
See [the chronological Test262 log](../../TEST262_STATUS.md).

### Completed full-cycle confirmation

The [contract-182 cycle](full-cycle-182.md) is complete, including both full
Linux ECMA runs, Test262 on Linux/Wine, all fifteen stock groups on both
deployment paths, five-host identity, cscript/packaging, applications/SDL,
structural GC and real debugger consumers. Both ECMA runs are 1154 pass /
175 fail / four configured skips, with exactly one gain and zero lost
contract-178 passes. Partition 6 passes in 9787.774 ms under js_runner and
9358.786 ms under the source-absent executable. Six original watchdog targets
remain; the limit is not changed. The maintained filename matrix has both
complete result columns. Adjacent same-js_runner source builds are effectively
flat (104.25/103.67 s), not a material speedup claim. See the cycle report for
remaining memory/performance concerns rather than inferring universal parity.
