# JSON correctness and large-input work

Feature history and acceptance for bcfc9fc/contract 157. The implementation
description remains relevant, but the corpus totals, RSS and build hashes
below describe that checkpoint. Current full corpus/resource/platform status
is in [validation.md](validation.md); the later scratch-pool cleanup does not
add JSON or Date features.

## Scope (2026-12-11)

Fix the unchanged ECMA JSON corpus in the standalone guest VM. Do not change
the corpus, increase its default watchdog, or recognize particular test inputs.
Date support is in scope only where serialization requires it. The existing
Date case in `ecma_5/JSON/stringify.js` passes without a Date implementation
change.

## Accepted JSON checkpoint results (bcfc9fc, native contract 157)

- Final complete UTC ECMA: **1094 pass / 235 fail (19 timeouts) / four
  existing skips / zero unrun**, 1333 selected / 1329 executed. Exactly two
  specific Node-parity gains, zero lost baseline passes. All final outcomes
  match the earlier JSON checkpoint. Matrix: json157_2026_12_11.
- Final JSON: **36/36**, zero failures/timeouts/skips. Large array
  **7169.841 ms**, stringify **106.533 ms**; unchanged ten-second watchdog
  and 128 MiB worker maximum. Date and Unicode implementations are unchanged.
- Full ECMA test elapsed **469643.123 ms**, process **469.94 s / 381356
  KiB** maximum RSS, versus retained **496801.108 ms**, **497.09 s / 341284
  KiB**. The full peak includes a newly completed large-array workload; this
  is not advertised as a general RSS reduction.
- Node overlap: **1060 common / 158 Node-only / 34 guest-only / 77 common
  failures**. Final dictionary partitions 7/8 pass at **6784.042 / 7974.814
  ms**, preserving those previously accepted passes.
- Final Test262: **3292/3292**, zero failures/timeouts/unrun,
  **315212.607 ms**, **315.76 s / 303488 KiB**. Retained comparison:
  **314950.552 ms**, **315.57 s / 303140 KiB**. The imported manifest,
  variant policy and harness are unchanged.
- Node core: **15 programs / 324 assertions** plus integration checks.
  Final structural GC: **30 audits / 164187 edges**, 254 property-index and
  57 binding-index audits, 78 embedding collections, maximum observed bump
  3641216 bytes within the 8388608-byte cap; **22.95 s / 316824 KiB** for the
  Node process. This is not a comparison against earlier executable-host RSS.
- Demos 1–8 and net.js/node_web.js/node_hello.js: **22/22 bounded outcomes**
  through snapshot and executable, including garage/free-drive transitions,
  text, directory, index and binary HTTP checks. The actual packaging input
  snapshot is deleted before the executable phase; image bytes stay unchanged.
  These are bounded correctness checks, not long demo soaks or a new FPS claim.

### Final three-host build identity

- Node from source: **5.60 s / 327304 KiB** (retained: 6.28 s / 318692 KiB).
- Existing js_min from source, with LD_LIBRARY_PATH: **99.07 s / 321672 KiB**
  (retained: 105.47 s / 297504 KiB). The shell was not rebuilt.
- Genuine executable-hosted source rebuild: **81.46 s / 275076 KiB**
  (retained: 85.99 s / 274908 KiB). The log includes source loading, parsing,
  lowering and assembly; this is not copying the seed snapshot.
- All three snapshots compare byte for byte, **8245200 bytes** each, below
  8 MiB without compression. Each has 16104 allocated 512-byte blocks,
  sufficient to store every byte; none is sparse.
- SHA-256:
  `09ffb97cf24fb2dd2e7e69e0b9f0575d020ba697bd6ffbdf63a20153ffd4227c`.

Build CPU times improve in these observations, while Node/js_min peak build
RSS is somewhat higher; self-build and Test262 peak RSS remain essentially
unchanged. Do not turn these receipts into a blanket resource-improvement
claim. Final standalone program gates pass **14/14** (seven through each
launcher), with the packaging snapshot deleted before executable execution.
All **15/15 Octane quick-correctness groups** pass in serial fresh processes,
including RegExp, Mandreel, PdfJS, zlib and Typescript. These are not new stock
scores. Native-root GC also passes 24 rounds with 65 collections under a
64-MiB maximum. No Windows,
cscript or mishmashvm run from an older checkpoint is relabeled as fresh here.

Final runtime cross-checks: the C snapshot loader passes all 36 JSON files
(35.08 s / 255172 KiB). Existing js_min, explicitly loading the matching native
code snapshot with `--with-snapshot`, passes object integration (6.28 s /
97492 KiB) and the selected JSON suite (12 files / 908 assertions, 6.45 s /
100708 KiB). This explicit runtime cache check is separate from the fresh
three-host source builds above; caching has not become default behavior.
Receipts: `artifacts/json157-loader-json.log`, `json157-jsmin-objects.log`,
`json157-jsmin-json.log`, `json157-native-gc.log`, `json157-programs/`,
`json157-apps/`, and `json157-quick-*.log` (all temporary, not checked in).

## Key enumeration

`Object.keys`, `Object.getOwnPropertyNames`, and JSON serialization now use
ascending canonical array-index names, followed by other string names in
insertion order. Index names range from `0` through `4294967294`; leading-zero
names and `4294967295` are ordinary strings. This matches the corpus and Node
ordering. ES5.1 itself does not prescribe the modern enumeration order.

The shared property-semantics module defines index ordering. The reference
runtime applies it to own-key results. The native implementation detects an
already ordered result during its existing property-count walk, allocating no
sort scratch in that case. Otherwise it reserves an integer ordinal vector
with the result allocation, heapsorts those ordinals, and applies their
permutation to the key vector. Original ordinals preserve string-name order.
It invokes no guest getters, callbacks, or collector during sorting. For-in
retains its existing per-owner insertion policy on both backends.

JSON captures the ordinary `Object.keys` implementation when its library is
initialized rather than maintaining an independent enumeration policy. The
runtime-backed adapter delegates to the same runtime own-key operation.

Numeric property reads on ordinary objects must fall back from the data-only
probe to ordinary lookup when encountering accessors. The standalone JSON
getter regression exposed this pre-existing missing transition. Getter
execution retains the original receiver.

## Validation and remaining work

### Complete ECMA and final parser follow-up

- Full UTC ECMA: **1094 pass / 235 fail (19 timeouts) / four existing skips /
  zero unrun**, 1333 selected / 1329 executed. Exactly two gains, zero lost
  accepted passes: JSON/stringify.js and JSON/parse-mega-huge-array.js.
- Node overlap: **1060 common / 158 Node-only / 34 guest-only / 77 common
  failures**. Matrix column: json_headroom_2026_12_11.
- Test elapsed **491442.683 ms**, process **491.76 s / 381480 KiB** maximum
  RSS. Previous accepted run: **496801.108 ms**, **497.09 s / 341284 KiB**.
  The larger peak is reported explicitly, not called a general memory
  reduction; the previously timed-out large-array case now completes.
- Large array in the full run: **7443.960 ms**. Dictionary partitions 7/8
  remain passes at **7423.639 / 8469.050 ms**, versus **7764.235 / 9527.487
  ms** in the earlier accepted run. These are individual observations, not
  a universal speedup claim.
- The full-run image contains the headroom fix and numeric lookahead. The
  following private linked-stack safeguard repeats **36/36 JSON files**,
  large array **8824.427 ms**, Node core **15 programs / 324 assertions** and
  standalone object integration. Replacing Array push/pop with throwing
  functions does not expose the parser's private control state.
- Fresh direct-Node JSON directory: **36/36**, **2826.859 ms** total test
  elapsed. Bounded shared-codec Node checks remain **12 files / 908 assertions**.

The first fresh Test262 follow-up passes **3292/3292**, zero failures,
timeouts or unrun, **356094.525 ms** elapsed / **303356 KiB** maximum RSS.
Its heavy lexical/eval cases take 66.94–69.34 seconds versus 58.12–61.11
seconds in the historical receipt. A same-machine adjacent retained-image
control takes **66768.446 ms** for S7.8.5_A1.1_T2, versus **65436.826 ms**
for the balanced-growth candidate, so the historical increase cannot simply
be attributed to a code regression. Keep both observations, not just the
faster historical comparison.

An experimental ordinary-array doubling / large-array 3/2 policy also passes
3292/3292 and reduces elapsed time to **324841.159 ms**, but increases the
full-run peak to **427756 KiB**. That memory result is not accepted as an
improvement. Cold ch06 runs of both images peak at **177536 KiB**; a monitored
ch09–13-only run peaks at **264576 KiB**, with no swap and no guard failure.
The higher full-run peak therefore arises from corpus execution history, not
merely cold VM construction.

The current candidate retains uniform 3/2 growth and separates the tiny
`ensureArrayCapacityKernel` guard from the cold `growArrayCapacityKernel`
placement/copy transaction, allowing normal kernel inlining without duplicating
the slow path. Contract **157** invalidates older native-code caches for that
graph change. Final full-suite, build identity, application and Octane
follow-ups are still in progress; no older receipt is represented as current
validation.

The retained contract-157 combination now passes the complete Test262 run:
**3292/3292**, zero failures/timeouts/unrun, **315212.607 ms** elapsed,
**315.76 s / 303488 KiB** process wall/maximum RSS. The retained pre-JSON
receipt is **314950.552 ms**, **315.57 s / 303140 KiB**. This restores the
historical whole-suite time and memory envelope rather than accepting the
doubling experiment's larger peak. Its four heavy cases take **58926.871,
59674.885, 63067.059, 60768.479 ms**. Node core also passes 15 programs /
324 assertions. The implementation is frozen for the remaining gates.

### Allocation-recovery checkpoint

The ordinary standalone ECMA runner now passes **36/36 JSON files, zero
failures, zero timeouts, zero skips**. The large-array case takes **9127.320
ms** under the unchanged ten-second watchdog. Its worker still has the same
128 MiB maximum. Whole-ECMA regression validation is running separately; this
focused result is not a new accepted whole-suite matrix.

The decisive issue was not JSON token recognition. A native reservation that
failed again after collection was immediately sent to semantic fallback. That
fallback reloaded operands, decoding a multi-megabyte guest rope into the
surrounding VM. A five-second sample found 476 outer-kernel samples, with both
stopped guest stacks inside `readString` / `readHeapString` /
`readHeapReference` / `reloadNativeOperand` / `reloadNativeOperands`.

`NativeInterpreter.recoverAllocationHeadroom` now reads the failed operation's
recorded byte request after collection and retry. It grants sufficient
pressure headroom or grows the existing logical heap limit before retrying
native execution. It changes neither references nor allocator ownership. It
returns success only if a limit actually advances, and refuses malformed or
out-of-maximum requests, preventing a non-progressing retry loop. Only a
request which remains unsatisfiable reaches the existing semantic/OOM path.
This general recovery rule avoids materializing strings merely to continue
an already supported native operation. Standalone native collection/growth
retains its existing compiled dispatcher; the fix covers the embedding path.

The shared parser retains the next token code from whitespace scanning and
uses it directly in token/number recognition. Decimal scanning reads each
boundary once; exact integer accumulation retains the original-token binary64
conversion for fractional, exponential, and out-of-safe-integer-range values.
The token loop uses an explicit parent-container stack rather than recursive
value-parser activations. Only entering a container saves parent state;
primitive elements are recognized and attached in the same loop. Parsing
does not consume the JS call stack in proportion to JSON nesting. Reviver
traversal retains its existing separate callback traversal. Negative zero
remains negative zero.

Saved container frames form a private linked stack of literal own fields.
They never call user-replaceable `Array.prototype.push` or `pop`; the existing
object-operations integration verifies parsing with both methods replaced by
throwing functions. Numeric token recognition also reuses an already-read
grammatical delimiter instead of scanning that boundary twice. These remain
ordinary ES3-compatible JS control structures shared by all parser adapters.

Array growth uses the shared 3/2 policy, reuses physical record slack, and can
extend a frontier backing without retaining a second complete copy. Portable
backing replacement uses the memory layer's checked disjoint bulk copy. See
[arrays and arguments](data-structures.md#arrays-and-arguments).

- Node core suite: 15 guest programs, 324 assertions, plus its integration
  checks, passed with the ordering change.
- Standalone object-operations integration: passed with numeric getters,
  high sparse indices, own-key ordering, and JSON serialization checks.
- Initial whole-JSON run: 36 executed, 35 passed, one watchdog timeout
  (`ecma_5/JSON/parse-mega-huge-array.js`). These are focused results, not a new
  whole-ECMA acceptance total.
- The large-array test constructs a multi-megabyte string before parsing it.
  Its original diagnostic exhausted the worker's unchanged 128 MiB heap
  after the normal ten-second watchdog had already expired. With the array
  changes, it completes correctly under that same heap bound: 27.82 seconds
  in a diagnostic using a longer watchdog. This is not a normal-watchdog
  acceptance pass. The recovery checkpoint above subsequently passes the
  normal watchdog; the longer diagnostic remains historical evidence only.

Experiments with eager contiguous-string preparation and synchronous worker
slices did not materially improve this case and are not retained. The test
harness, its execution slices, and public VM APIs remain unchanged.

Native interpreter contracts 156 (initial fixes) and 157 (balanced growth)
invalidate images compiled before their native implementation changes.
Generated images and diagnostic logs belong
under ignored `artifacts/` and are not checked in.
