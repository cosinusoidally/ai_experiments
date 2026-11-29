# Mandreel allocation regression investigation

## Working result

Latest `e7779fe`, full stock Mandreel through the ordinary js_runner snapshot
path: combined **344 / 131.87 s / 574628 KiB**, default heap maximum, exit zero.
All **15 stock Octane suites** pass on that candidate, including full RegExp
**2.82 / 583.79 s**, which recovers its measured control score/time gap.
Node/i386 core and genuine cross-host build identity pass. Final-candidate
full Test262 **3292/3292**, exact ECMA baseline parity, bounded GC and all
program/demo/server/package gates pass. See the separately scoped
[current validation report](../MANDREEL_VALIDATION_2026-11-29.md).

The first working storage-path observation follows, retained as history:

The full unchanged stock Mandreel benchmark passes on the new backed-program
storage path: Mandreel **147**, MandreelLatency **818**, combined **347**,
**132.49 s**, exit zero. The generic load tracer reports **77.180 s** for
Mandreel source loading. The historical working checkpoint scored 333 in
131.57 s; these are individual observations, not an isolated speedup claim.

Peak RSS is **574876 KiB**, versus the historical working 529584 KiB. The
default **512 MiB main-heap maximum** and existing external-backing accounting
are unchanged; this is not a claim that total RSS is limited to 512 MiB.
RSS includes previously touched unreleased heap pages and live external data.
Reducing that peak remains an opportunity; no page-discard policy is added.

Node core passes all 15 guest programs / 321 assertions, plus existing heap,
compiler, embedding and source-location checks. Node GC structural stress
passes 30 audits / 141980 edges / 254 property-index audits at an 8 MiB cap.
Full Test262 on the subsequent small-page candidate passes **3292/3292**.
Full ECMA preserves every baseline per-file result: **1041 pass / 288 fail
(39 timeouts included) / four existing skips**, zero unrun. The broad
application/Octane acceptance was still in progress at that intermediate
checkpoint; the completed final gates are linked above.

The small-page candidate also passes full stock Mandreel: **140** throughput,
**786** latency, combined **332**, **136.55 s / 574648 KiB**, exit zero.
This is a second full run, not the earlier 347 observation restated. Receipt:
ignored `artifacts/mandreel-final-octane-Mandreel.log` and `.time`.

## Scope

Restore the unchanged stock Mandreel benchmark at the default 512 MiB heap
maximum. No moving collector, external benchmark edits, larger heap option,
source cache, host language fallback, threads or C changes. Heavy runs are
serial. This report supersedes historical passing receipts only for the
current investigation. Broad regression acceptance is separate from this
completed stock benchmark pass.

## Reproduced failures

- Earlier accepted-image reproduction: 110.52 s, 538876 KiB peak RSS, exit 70
  during source loading. Captured heap: 125078968 bytes occupied,
  411791856 free; largest free span 740872 bytes. The failing call appended
  PC/line/column triples to the flat array built by `programDebugData`.
- Intermediate `de32c82`, fresh run on November 28: 140.91 s,
  538996 KiB peak RSS, exit 70. Paging adoption metadata alone did not solve
  final program allocation; the diagnostic reports 90647272 live bytes.
- Scalar compiler location tables: 89.87 s, 539120 KiB peak RSS, exit 70.
  Captured heap: 78499056 occupied, 458370824 free; largest span 232528 bytes.
  The source map no longer retains hundreds of thousands of AST location
  objects/field keys, but fragmented allocation still prevents adoption.
- A 1 MiB large-span eligibility threshold experiment also failed (80.68 s).
  It is not retained: changing the cutoff does not repair the fallback's
  lifetime semantics.
- Packed compiler argument lists alone still failed final program allocation
  (89.60 s, 539264 KiB peak RSS, 66591504 live bytes). These are memory
  reductions, not independent claims of a working Mandreel fix.

The final program request has 1230618 bytecode words, 294202 constants and
139903 registers. The constructor preflights bytecode, constant storage,
register maps and headers together. A CALL diagnostic therefore identifies
a particular allocation transaction, not a generally missing CALL opcode.

## Architecture changes

1. Preserve bounded source-map pages through adoption and cold stack lookup.
   Do not flatten compiler metadata into one geometrically growing array.
2. Store compiler location fields in scalar pages, not retained AST location
   objects. Integer pages use Int32Array when available, with an ES3 fallback.
   Location objects are materialized only by query/visitor APIs.
3. Store compiler-owned argument-register lists in paged integer streams,
   indexed by constant number. The public compiler constant accessor resolves
   either representation. This removes per-call persistent Array objects
   during lowering without changing emitted instructions or call semantics.
4. Apply large-span placement consistently to tail and reclaimed regions.
5. Make placement a local allocation preference: try an unrestricted fit
   before treating a preferred-placement miss as a reason to collect.
6. Separate program construction records when aggregate placement fails.
   Their field references do not require adjacency. Unpublished reservations
   are complete FREE records until the transaction commits, so failure leaves
   a structurally valid heap for the next collection.
7. Large bytecode and constant-value payloads use existing budgeted buffer
   backing records, with small traced owning records. This removes the final
   multi-MiB contiguous requirement without changing the interpreter loop.
   The final failing inline request was 4922496 bytes even after splitting
   construction into individual records; it was the bytecode itself, not
   merely the aggregate. Buffer ownership is traced in both collector paths,
   and external payload pressure is preflighted as one transaction.

## Direct evidence for bounded borrowing

A hardware watchpoint in the rejected 1 MiB-cutoff experiment caught its first change
from zero to one while `Compiler.allocateReusable` grew
`statementTemporaries`: length/capacity 4096, old vector 65560 bytes. The
ordinary portion of the heap contained 250099080 free bytes, but its largest
free span was 56264 bytes. The tail was 469761936, just below the protected
final eighth. The old fallback permanently disabled the preference after
this one work-array growth; later small records could fragment all remaining
large-allocation space.

Both a per-reservation reset and a one-instruction post-GC permission were
investigated. They are not retained. A 60-second native CPU sample after
60 seconds of warmup attributed 79.1% to marking, 10.4% to allocator rebuilding
and 9.1% to sweeping, with effectively no interpreter progress. Collecting to
borrow existing usable memory was the wrong abstraction, and also discarded
cached frames that the next call needed again.

The allocator now attempts preferred placement first and then one unrestricted
fit, before reporting pressure to the dispatcher. `allowReserve` is an explicit
reservation parameter, not persistent VM state. Ordinary and reserved free
regions have separate bin directories and bitmap summaries; small requests
can directly reuse already arena-sized reserved fragments without scanning
all protected large spans. The ownership chain remains authoritative and the
structural index verifier audits both domains. A cross-boundary region is
classified by its start and split on activation where necessary.

The sticky release field and extra retry scheduling are removed. A failed
request after collection and a zero-progress retry at the maximum stops, since
the allocator has already tried both placements. There is no additional
embedder yield, host call or heap increase. Contract 128 identifies the updated
engine layout. The existing 64 KiB eligibility cutoff is unchanged. Contract
130 additionally identifies backed program payloads and allocation-size
diagnostics; see the current data-structure and compilation documentation.

## Intermediate validation history

- Node public versus consuming compilation agrees for unchanged Richards and
  the TypeScript compiler source, including bytecode/register/constant values.
- Fresh snapshots and executable packaging succeed after these changes.
- 61 ELF/launch/packager checks pass, including all five source-map page-boundary
  diagnostics and cross-host executable packaging. The diagnostic fixture
  deliberately declines an invalid internal constructor request: ordinary
  ReferenceError uses the shell's separate exit/status reporting contract.
- Full stock Mandreel passed at this stage. Broad validation was still
  underway; the final report above separately records completed acceptance.
- Node, js_min and genuine self-hosted builds of the committed storage change
  produce identical **7918616-byte** snapshots, SHA256
  `a037806beb455bb60adc0bdd3446456020b995a68d8940812063650fe2eccced`.
  Build observations: Node **5.43 s / 331456 KiB**, js_min **97.35 s /
  397416 KiB**, self-hosted **88.09 s / 526664 KiB**. Previous observations
  were **4.76 s / 275700 KiB**, **92.48 s / 374744 KiB**, and **83.05 s /
  483848 KiB** respectively; this is a measurable cost, not an unchanged-build
  performance claim. No source-cache or snapshot-copy shortcut is used.
- All seven standalone program gates pass with the source snapshot absent,
  including bounded structural GC, FFI, frontend, native compiler dependencies,
  demo8 I/O and multiplexed contexts.
- A follow-up reduces the initial allocation of private integer compiler pages
  from 1024 to 32 entries, growing geometrically within the same page bound.
  This avoids full-page waste for small functions. Compiler comparison agrees
  for Richards and TypeScript; the complete final Test262 run passes all
  **3292** tests in **380.20 s / 578308 KiB**. See `TEST262_STATUS.md` for the
  preceding timing and the distinction between corpus and independence checks.
  Stock Mandreel is rechecked above; final-candidate cross-host build identity
  was not yet rechecked at that stage. Its Node-produced snapshot is **7919184 bytes**, SHA256
  `a0cb0f91d70cb9f1248ab19113679c7fe647c04e8f39123de8afcb80cc0a7927`.

## Repeated-array regression found during stock Octane acceptance

Quick Gameboy correctness passed, but a stock run stopped making useful
progress during its second benchmark call. The optimized `af3c405` control
also reproduced the slowdown; this was not explained by source-loading time
or by the Mandreel source-map change. Iteration tracing localized it to the
second call. Read-only stopped-heap samples then showed `fromTypedArray`
advancing only hundreds of elements per second, with a **32768-cell** dense
capacity and tens of thousands of subsequent indexed descriptors. Collections
were not advancing while this happened.

The dense SET_PROPERTY path treated an allocation-pressure miss during vector
growth as permission to fall through to descriptor storage. That permanently
changed the representation of a sequentially filled array, so temporary
allocator placement determined future lookup complexity. A different entry
path could avoid the slow placement, which made short profiled runs misleading.

Dense assignment now shares `ensureArrayCapacityKernel` with the existing
array intrinsics. A failed reservation leaves the write uncommitted and exits
for collection/growth/retry, rather than installing a sparse property. Actual
distant writes and descriptor semantics retain their existing policies. The
growth transaction copies live cells and uses the shared absent-tag clearer
before publishing the new vector; duplicate assignment growth code is removed.

The first corrected full stock Gameboy run passes **820 / 17.27 s /
101760 KiB**. The final consolidation candidate passes Node core and bounded
GC stress, and is undergoing a fresh **15-suite stock** Octane sweep including
RegExp. Earlier quick checks and interrupted stock runs are not counted as
stock acceptance. The full language suites also need final-candidate checks;
their earlier receipts above cover the preceding storage candidate.
The frozen candidate's completed stock Mandreel/Gameboy observations are
**337 / 135.55 s / 574804 KiB** and **807** respectively; the repeated-call
slowdown is absent. The remaining stock suite results will be recorded after
the complete sweep, rather than inferred from these targeted passes.

Diagnostics are explicit, not production fast paths:

- `trace_octane_load.js --iteration-progress` wraps benchmark-call boundaries
  and measurement slices. Its scores are perturbed, not acceptance scores.
- `profile_process_memory.js --stack-registers` adds at most 64 top-frame
  registers, tagged values and array/view lengths/capacities to bounded stack
  samples. It reads authoritative record accessors without guest getters or
  runtime mutation. Samples now also report the collector count.

Ignored receipts use the `artifacts/mandreel-` prefix. Heap captures and
watchpoint logs are diagnostic artifacts, not checked-in generated files.
