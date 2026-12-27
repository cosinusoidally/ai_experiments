# Property operations and compatibility follow-up

Started 27 December 2026 after the completed contract-172 validation cycle.
This is implementation work, not a change to the external corpus or limits.
Date, Unicode, Proxy and destructuring remain outside this batch.

## Control and acceptance

The rebuilt normal control snapshot matches the completed cycle's SHA-256
`d7e6df932de08427d4413aebb3e10d5798ca709297b725d1521860efb0aab425`.
Its freestanding i386 executable runs successfully. The external six-file
selection passes 6/6 on direct Node and fails 6/6 on the control guest.
Receipts use `artifacts/parity173-*`; generated files are not checked in.

The selected files cover conditional function declarations, Error-construction
wording, RegExp.lastMatch, capture result properties, RegExp.compile and legacy
accessor definition. Their filenames are not semantic classifications: the
separate format-control/encodeURI case remains parked with Unicode. The Error
case already receives TypeError and compares an exact unspecified message;
do not hardcode its expression or copy SpiderMonkey wording for a pass.

## Implementation order

1. Install legacy accessor definitions as guest builtin wrappers around the
   captured guest DefineProperty algorithm. Preserve receiver/callability/key
   conversion ordering, accessor identity, non-enumerability, public lengths
   and descriptor rejection. Reuse existing typed/indexed/array policy rather
   than adding another mutator. Ordinary existing fast paths stay unchanged.
2. Resolve the two RegExp result-property failures through one guest-owned
   successful-match state, then assess recompilation's internal-slot mutation
   contract separately. Do not rewrite or specialize the matching engine.
3. Correct conditional-function initialization without losing existing
   declaration/eval/strictness behavior. Distinguish ordinary source-element
   hoisting from conditional statement execution.
4. Profile the seven large watchdog workloads and use their hot operations to
   select the next shared property-resolution/index-lifetime change. Do not
   change limits or add per-test paths. Preserve insertion order and guarded
   owner/entry references across mutation, GC and storage replacement.

Use existing broad core/property/GC fixtures and the unchanged corpus rather
than adding language micro-test files. Commit coherent tested working points;
refresh full filename comparisons, stock benchmarks, build identity and real
application/platform gates for the final execution image. Heavy runs stay
serial. Record incomplete gates and actual performance/memory costs.

## Later architectural work

Explicit runtime-owned realms should separate mutable built-in graphs while
sharing immutable implementation code/strings. This needs its own API and
lifetime design, not context snapshots. Debug-analysis temporary ownership maps
also have a distinct lifecycle cleanup opportunity. Neither is silently bundled
into this first compatibility change.

## Accessor working point, 27 December 2026, contract 173

`__defineGetter__` and `__defineSetter__` are non-enumerable, native-shaped
guest builtin wrappers of length two. Their strict guest implementations
reject null/undefined receivers and non-callable accessors before key
conversion, box other primitive receivers, and reuse the captured guest
DefineProperty algorithm. Public replacement of Object.defineProperty does
not redirect this internal operation. Existing descriptor policy preserves
the opposite accessor and rejects forbidden non-configurable changes.

The unchanged external accessor corpus file now passes. Node and native core
each pass **15 programs / 376 assertions**; the broad property fixture also
checks metadata, borrowing/coercion order and public-method replacement.
Native core runs with its original packaging snapshot renamed away. Structural
GC passes **24 rounds / 30 audits**, 169156 edges, 254 property-index audits,
57 binding-index audits, maximum observed bump 523520 under the 8 MiB cap.
Receipts: `parity173-{node-core,native-core,accessors-ecma,accessors-gc}.log`.
These are working-point checks, not fresh full-corpus/Octane/platform acceptance.
