# Program-owned declarative binding indexes

Current reference, audited 2026-12-04. Binding indexes are implemented and
accepted in native contract 153, not an unaccepted candidate. The earlier
failed watchdog observations are retained below as history; current exact
filename parity and build/GC acceptance are in [validation.md](validation.md).

## Motivation and boundary

Dynamic name lookup previously scanned every name in a declarative
activation's program. A large Function/eval corpus case has about 2000
bindings and repeatedly resolves generated names. An eight-second native
sample attributed 69.2% of 39 inner-kernel samples to this scan, with another
12.8% in exact string comparison. That is a small sample of the **inner**
kernel, not a claim that indexing removes 82% of total elapsed time: parsing,
compilation and embedding work execute outside that measured kernel too.

The index belongs to the immutable program layout, not to a particular
activation. It maps names to existing slot numbers. It does not cache values,
environments, object-property addresses, missing bindings in outer scopes,
with-object membership or a prototype-chain answer. Recursion and contexts
therefore share only read-only layout information, never mutable locals.

## Representation and lookup

Contract 151 adds PROGRAM_BINDING_INDEX to the canonical PROGRAM layout.
The program grows by eight aligned bytes: the reference and a zeroed reserved
word. Zero means no index. The optional index is an ordinary guest INTEGER_VECTOR
of power-of-two capacity, with at least twice as many buckets as binding names.
An empty bucket is zero; other buckets contain slot+1. Linear probing uses
the common string-key hash and verifies exact key equality against the
program's existing binding-name vector. Equal duplicate names retain the
first slot, matching the previous linear lookup. No string content is copied.

Scopes below PROGRAM_BINDING_INDEX_MINIMUM_NAMES (32) retain the simple scan.
Register-backed programs do not build this index: their activation does not
own declarative environment cells, and register operands already identify
their locals directly.
Larger tables also stay on that validating path if names are incomplete or
malformed during embedding/adoption. Slot numbering, parameter aliasing and
insertion order are unchanged. Lexical lookup still processes inner
catch/with/eval environments before moving to enclosing declarative scopes;
an indexed miss never skips those operations.

## Preparation, mutation and lifetime

The shared kernel function prepareProgramBindingIndexKernel validates the
completed name table, reserves one integer vector, fills it, then publishes
its reference. It performs no guest call or collection while constructing
that unpublished vector. Allocation failure returns through the existing
call-preparation retry boundary before publishing a callee frame.

Preparation runs with initial register-template preparation, not on every
lookup or every already-prepared call. The same kernel source is compiled
by the JS and i386 backends. No host map implements native indexed lookup.

Both reference and compiled collectors trace PROGRAM_BINDING_INDEX. The
integer buckets contain no heap references; the existing binding-name vector
owns the strings. The index is reclaimed with its program, and contains no
absolute pointer or persistent activation address.

Records.setProgramBindingNames and __guestVMProgramSetBindingName invalidate
the index and register template so the next activation re-prepares layout
metadata. Embedders that mutate name-vector cells directly must likewise
clear both with setProgramBindingIndex(program, 0) and
setProgramRegisterTemplate(program, 0). Mutating live binding **values** does
not invalidate either cache. The native program constructor explicitly zeros
the new fields, including alignment padding, for deterministic snapshots.

## Historical bring-up observations

The observations below describe successive candidates, including failed ones.
They do not override the completed contract-153 acceptance linked above.

The first implementation was under investigation, not yet accepted. Node core
passed; the first focused Function run still timed out on 15.3.1.1-3.js, while
the constructor version and 15.3.5-1.js passed. Further profiling separated inner
lookup improvements from the remaining outer compilation costs. This result
does not replace the complete accepted contract-150 matrix.

The subsequent compiler cleanup shares the read-only dynamic-scope marker
instead of creating both an unused strict marker and a second sloppy marker
on each eval. The focused files then all pass: 9694.444 / 5496.683 /
5632.487 ms, respectively. The first file remains close to its watchdog;
full-suite acceptance is still required. Compiler instances retain their own
mutable scope lists; no caller binding map or activation is shared.

The first complete run is retained: 1089 pass / 240 fail, including 21
timeouts / four existing skips / zero unrun; 521.68 s / 381352 KiB. It loses
only the marginal FunctionObjects/15.3.1.1-3.js watchdog pass compared with
contract 150. No later suites were run after the automatic lost-pass guard
failed. Focused successes do not replace that outcome. A subsequent
source-location storage cleanup targets the remaining per-eval allocation
cost, with acceptance still pending; see compilation.md.

The existing GC stress workload now retains and mutates a 64-binding closure
across its ordinary collections. Its structural program audit also checks
index type, capacity and slot bounds/uniqueness. inspectHeapRecord exposes
bindingIndex, and native-exit environment diagnostics print the same reference.
No separate language micro-test suite is added for this layout.

Subsequent shared-entry checks complete the three Function files in
8709.482 / 4738.515 / 4745.217 ms and both dictionary partitions 7/8 in
8388.503 / 9912.851 ms. A prepared-suite diagnostic using all 67 support
programs also compares retained contract 150 to candidate 152: Function
10414.903 / 9561.224 ms, dictionary 8 10739.646 / 9951.472 ms. The diagnostic
has a 20-second limit to measure completion; production acceptance still
uses the unchanged 10-second watchdog. These observations do not overwrite
the failed complete runs. See PERFORMANCE_WORK_2026-12-03.md for receipts.

The corrected contract-153 checkpoint completes full ECMA at 1090/239 with
four existing skips and zero unrun: every specific outcome matches accepted
150. Full Test262 passes 3292/3292, native structural GC and all eleven
demo/server gates pass. Independent Node/js_min and genuine self-hosted builds
are byte-identical. All fourteen non-RegExp stock Octane groups and RegExp
quick correctness pass. Timings, exact launcher scope and the separate 2.6%
nearby Test262 elapsed difference are recorded in
[FULL_VALIDATION_CONTRACT153_2026-12-04.md](../../FULL_VALIDATION_CONTRACT153_2026-12-04.md)
and the performance work log rather
than implying universal performance parity.
