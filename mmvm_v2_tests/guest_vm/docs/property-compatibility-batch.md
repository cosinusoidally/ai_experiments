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

## RegExp result state, 27 December 2026, contract 174

Successful matches now update guest-owned constructor result state, including
`lastMatch`, `lastParen`, `leftContext`, `rightContext`, `input`, `$1` through
`$9`, and their legacy aliases. These are compatibility extensions used by
the corpus, not additional ES5.1 requirements. Matching still uses the same
guest parser and matcher; no host RegExp operation supplies this state.

The state copies the public capture values into a fixed nine-element array.
It does not retain the mutable returned match array. Failed matches preserve
the last successful state; changing `input` does not change the subject used
for left/right context. Getters and setters are non-enumerable guest builtins
on the existing RegExp constructor. Their state follows the current shared
builtin graph, not a new per-context realm or test-specific reset mechanism.

The full Linux executable ECMA run completed all 1333 files in 497.412 seconds:
**1151 pass / 178 fail (19 watchdog timeouts included) / four configured skips /
zero unrun**. Compared by filename with `caller172_stable_2026_12_26`, three
intended gains are:

- `ecma_3/Statements/regress-642975.js` (last match).
- `ecma_3/extensions/regress-220367-002.js` (capture result properties).
- `ecma_5/extensions/es5ish-defineGetter-defineSetter.js` (contract 173).

There is also an incidental dictionary-redefinition partition 6 pass and a
lost pass for `ecma_5/Object/15.2.3.6-redefinition-4-of-4.js`, which exhausted
the unchanged 10-second worker watchdog. These are not counted as semantic
gains or dismissed as harmless: matched control reruns are required before
accepting the candidate as regression-free. Receipt:
`artifacts/parity174-full-ecma.log`; exact statuses are retained in matrix
column `regexp174_candidate_2026_12_27`. This is a candidate result, not a
replacement for the completed contract-172 platform/benchmark acceptance.
The candidate's Node overlap is **1118 common / 100 Node-only / 33 guest-only**.

Portable Node core passes 15 programs / 376 assertions, including the existing
broad object-operations fixture's new result-state isolation checks. An initial
attempt put these checks in the deliberately bare-runtime standard-library
fixture, where the composite RegExp library is not installed; the checks were
moved to the appropriate existing integration fixture, not skipped or weakened.
Receipt: `artifacts/parity174-node-core-fixed.log`.

Native core also passes 15 programs / 376 assertions with the original
packaging snapshot renamed away (`parity174-native-core.log`). Native GC stress
passes 24 rounds / 30 structural audits, 169156 edges, 254 property-index and
57 binding-index audits, maximum observed bump 523520 under the 8 MiB cap
(`parity174-statics-gc.log`). Isolated old/current descriptor-watchdog reruns
both pass, in 4032.133 / 4124.045 ms. Unlike the full run, these isolated
selections do not preload the entire corpus's harness set or execute preceding
tests; they do not invalidate the recorded full-run timeout.

Matched stock CodeLoad scores are **100 control / 101 candidate**, with each
full benchmark run separately and serially (`parity174-codeload-{control,current}.log`).
This is a targeted regression control for match bookkeeping, not a fresh
all-Octane claim or evidence of a general speedup.

The complete imported Test262 subset passes on the freestanding executable:
**3292/3292, zero fail / timeout / unrun**, harness elapsed 327400.867 ms
and individual-test total 303339.123 ms (`parity174-test262.log`). Corpus,
harness, strict/sloppy policy and limits are unchanged. The packaging snapshot
remains renamed away. Other-platform and source-build identity gates still
belong to the final batch validation, not this narrower working point.

Octane RegExp quick correctness also passes (`parity174-regexp-quick.log`).
This is one deterministic correctness run, not a stock RegExp score.

## Conditional declarations and recompilation, contract 175

Direct legacy `if`-arm function declarations now reserve their variable-scope
binding at entry but instantiate the closure only in the selected arm. The
shared compiler distinguishes this grammar extension from ordinary
source-element/block hoisting. Closure creation captures the current lexical
environment; publication uses the variable binding, bypassing a same-named
property in an intervening `with`. This is not a claim of full modern Annex B
block-declaration semantics.

`RegExp.prototype.compile` is a guest builtin of length two. Guest code checks
the receiver, performs conversions, validates syntax and constructs a fresh
private RegExp. One allocation-free shared kernel, compiled for JS and i386,
preflights the immutable factory-produced public mirrors, copies their value
cells and publishes the internal pattern/flag references through named record
accessors. It never replaces the receiver, prototype, property chain or
unrelated properties. Invalid syntax leaves the receiver unchanged. The strict
`lastIndex = 0` write follows publication: a frozen index can reject that write
without rolling back the pattern, matching the established shell behavior.

The re-entrant integration test exposed an existing replacement-order bug:
callbacks executed during matching, so recompilation could reset the search
and make it repeat indefinitely. That diagnostic run was stopped, not counted
as a pass. Callable replacements now collect matches before invoking any
callback and do not erase callback writes to `lastIndex`. Literal replacement
keeps a streaming path to avoid retaining all matches unnecessarily. Both
paths share the output loop; no host matching or per-corpus specialization is
introduced.

Portable Node core passes 15 programs / 376 assertions, including the broad
integration fixture's selected/unselected branches, `with` capture/publication,
receiver identity, invalid patterns, frozen index and re-entrant replacement
checks (`parity175-node-core-fixed.log`). The unchanged external conditional
declaration and recompilation files both pass on the freestanding i386 image
(`parity175-focused.log`). Native core also passes 15 programs / 376 assertions
with the packaging snapshot renamed away (`parity175-native-core.log`). Broader
acceptance is pending; contract-174 full-corpus results above are not relabeled
as contract 175.

## Index policy and lifetime, contract 176

A bounded CPU profile of dictionary redefinition partition 1, with all 67
corpus harnesses preloaded, collected 724 native samples over eight seconds
after a two-second warmup. Dispatch accounted for 34.4%, frame entry 11.0%,
bytecode call 5.8%, membership 5.7%, named get 3.7%, and several smaller
lookup/cache/index functions. This does not identify hashing as the only or
dominant remaining interpreter cost. Profiling intentionally stops execution;
it is not a test pass (`parity175-descriptor-profile.log`).

The shared prototype-owner resolver now distinguishes an initial receiver from
ancestors. Prototype-role lookups may prepare optional indexes at four live
properties; ordinary instances keep the 32-property threshold. Native reads,
membership and inherited writes, and portable prototype resolution use this
policy. It needs no new heap-layout fields, builtin-identity exceptions,
negative cache or persistent raw descriptor address.

The initial lower-threshold trial was not accepted: descriptor redefinition
timed out even at the diagnostic 20-second watchdog, and dictionary partition
6 was slower. The existing deletion path unconditionally discarded a whole
index, making a lower threshold costly under mutation. `propertyIndexRemoveKernel`
now repairs only the occupied probe cluster following a deleted bucket,
without allocation, moves of entry IDs or changes to insertion order. The
shared clear kernel updates the index epoch after storage mutation. The
allocator retires empty indexes or stale/failed repairs; backing replacement
still retires an index for its old storage. Both portable and native deletion
use this one repair implementation.

Matched full-harness diagnostic controls (20-second watchdog, not default
acceptance) are **4596.664 / 4236.798 ms** for descriptor redefinition partition
4, and **10054.322 / 10065.147 ms** for dictionary partition 6 (old/repaired).
The descriptor observation improves about 8%; dictionary throughput is flat,
not a claimed large general speedup. Receipts use `parity175-*-control.log`
and `parity176-repair-{descriptor,dictionary}.log`.

Final-image Node core passes 15 programs / 376 assertions, including the broad
integration fixture's repeated indexed delete/reinsert enumeration checks and
mutable-prototype read/membership checks. Structural GC passes 24 rounds /
30 audits, 169327 edges, 425 property-index and 57 binding-index audits, 86
embedding collections, maximum observed bump 515664 under the 8 MiB cap.
Receipts: `parity176-final-node-core.log`, `parity176-final-gc.log`. Source-build
identity and the full acceptance cycle are in progress; old cycle results are
not inherited by this image.

Node, js_min and genuine Linux-self source builds now produce bit-identical
normal snapshots, SHA-256
`d13f4c853a76de235ebf30bc941ed2581e0f214cbf4a7c58aff4559b45b17278`.
The js_min build takes 108.88 s / 299784 KiB peak RSS; self-hosting takes
87.24 s / 245888 KiB. Receipts use `parity176-{jsmin,self}-build.{log,time}`.
The existing js_min binary is not rebuilt; only its library path is set.
These are observed build costs, not an adjacent old/new performance claim.
The subsequently completed adjacent contract-175 rebuild of these same sources
takes 87.37 s / 242868 KiB and produces the same bytes: source-build throughput
is flat, while the new source-process peak RSS is 1.24% higher. This control
does not compare old source trees or establish all-benchmark parity.

## Direct standalone accessor correction, contract 177

The contract-176 full queue found that direct native-shaped guest-builtin
accessors could not enter their bytecode implementation (GET_PROPERTY_CONST,
opcode 45). Nested core's portable resolver concealed the gap, so its pass
was not standalone accessor acceptance. The failed direct fixture is retained
and the incomplete queue was stopped before running the long suites.

The shared bytecode-call entry now unwraps a `GUEST_BUILTIN` on Call while
preserving the receiver, arguments and explicit continuation. It does not
unwrap Construct or add a RegExp-specific handler. A common named implementation
cell accessor replaces duplicated resolution in normal builtin/constructor
entry as well. Direct standalone object integration now passes, final Node
core passes 15/376, and structural GC passes 24 rounds / 30 audits with the
same 425 property-index audits and 515664 maximum bump under 8 MiB. The new
[contract-177 cycle](full-cycle-177.md) tracks replacement full acceptance;
earlier image results are not relabeled as current.

## Cache-first prototype lookups, contract 178

Contract 177's full snapshot Test262 run passes 3292/3292, but heavy lexical
timings exposed redundant prototype index preparation on already successful
cache hints. Contract 178 passes an explicit ordinary/prototype threshold
through one cached lookup and indexed fallback, so successful hints do no
optional preparation. The resolver factory also composes one ancestor loop
for both starting roles. Portable owner lookup checks its guarded entry first.
There is no per-test route or new negative cache.

Node core, direct standalone object integration and structural GC pass.
A fresh adjacent heavy lexical pair is effectively flat: old contract 172
61558.944 ms / current 61414.813 ms, unchanged test and limits. Complete-process
RSS is 140892 / 154676 KiB, so matching execution time is not called memory
parity. The [current report](full-cycle-178.md) retains the slower earlier
sample and incomplete previous queues separately from the now completed
contract-178 correctness cycle. Both Linux launchers gain the same five ECMA
passes with zero lost baseline passes; all stock Octane groups, Wine Test262,
five-host build identity, clean Linux/Windows application bootstraps and bounded
SDL input checks pass. Fresh stock controls and the remaining modest
Test262/self-build timing costs are recorded without a blanket parity claim.
