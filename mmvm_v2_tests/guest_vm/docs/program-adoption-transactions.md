# Program adoption allocation transactions

Native contract **171** separates storage reservation from initialization of
large program payloads. Both the JS and i386 interpreter backends execute the
same kernel algorithms. The heap layout and standalone file format do not
change; no larger heap maximum or benchmark-specific path is introduced.

## Failure exposed by the full validation cycle

The contract-170 stock PdfJS run stalls before the benchmark's running marker.
A bounded profile locates repeated retries of `__guestVMProgramCreate` inside
`adoptProgramDescriptor`, with **1479 collections in 54.33 seconds**, only
**18,744,640 bytes** of post-GC live guest records and a **512 MiB** maximum.
The outstanding external request is **3,439,944 bytes**; the native reservation
request is **480,392 bytes**. Increasing the maximum is not the appropriate fix.

Program creation needs independently addressed heap records and, for large
code/constants vectors, external backing allocations. The old order reserves
and initializes one backing before reserving later native records. If a later
reservation fails, those external allocations remain accounted until sweep.
An immediate retry after logical-heap growth can then fail its external-budget
preflight. The resulting collection discards the newly granted tail headroom,
and the instruction can repeat this cycle without making progress. Sensitivity
to free-region placement explains why a small image/layout change can expose
the problem. Historical contract-169 PdfJS acceptance is not evidence that the
multi-resource transaction was safe for every layout.

Independent calls to the actual compiled threshold and allocator-rebuild
helpers produce the expected pressure threshold. Their arithmetic is not
replaced or special-cased. The fix is in construction order, not a blanket GC
delay, a larger permanent allocation budget or a host callback.

## Construction and lifetime rules

1. Preflight the combined external requirement, and reserve **all native
   records** needed by the program: code/constants descriptors and backings,
   integer maps, bindings, parameter data, program and callable storage.
2. Initialize the external backings only after those reservations succeed.
3. Initialize the remaining program edges and publish the completed callable.

`reserveBackedProgramDataKernel` returns unpublished FREE descriptor/backing
records and stores only their named backing edge. Other allocations cannot
reuse them: they have been consumed from their arenas, not inserted into the
free-region index. No callback or collection occurs inside the transaction.
If reservation fails, a later sweep can reclaim/coalesce these records without
having to release newly allocated external payloads.

`initializeBackedProgramDataKernel` consumes that reservation and installs the
ordinary backed-program/vector representation. If actual external allocation
fails, already initialized backings have valid record headers and the next
sweep can release them; the incomplete program is not published. The combined
preflight remains in place so two payloads do not independently exhaust a
budget that fits only one.

The existing `allocateBackedProgramDataKernel` remains the reserve/initialize
wrapper for callers creating a single backed data record, such as operand
views. Program creation uses the two phases explicitly. No layout-specific
offset arithmetic is added at its callsites.

## Diagnostics and validation

The optional stopped-process stack profiler now reports native maximum,
external usage/threshold/request and pending native request/failure through
named record accessors. It does not force collections or alter VM policy.
The previously missing public external-request reader is added alongside the
existing external-usage/threshold accessors.

The first corrected full-stock PdfJS run passes at the default maximum:
**19.90 seconds / 105640 KiB**, score **1056**, versus contract 169's historical
**20.31 seconds / 105344 KiB**, score **994**. Profiling runs and the deliberately
terminated stalled trial are diagnostic evidence, not substitute stock scores.
No new language micro-test or external benchmark edit is needed: the unchanged
stock PdfJS workload is part of the mandatory full regression sweep.

Full cross-host, corpus, Octane, GC, application and mishmashvm acceptance for
the corrected source is tracked in the
[full-cycle report](isfinite-full-validation.md). Results completed on the
earlier image are not silently promoted to validation of contract 171.

Receipts: `artifacts/cycle170-pdfjs-{diagnostic,pressure,limits}.jsonl`,
`cycle170-budget-native-{helper,rebuild}.log` and
`cycle171-pdfjs.{log,time}`. Temporary diagnostics do not belong in git.
