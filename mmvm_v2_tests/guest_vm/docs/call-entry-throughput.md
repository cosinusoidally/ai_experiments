# Call-entry throughput, 13 December 2026

Status: investigation in progress. No implementation in this report has yet
passed the full acceptance gates. The accepted baseline remains contract 165.

## Scope

Step 1 targets the ordinary interpreter call/frame-entry cost exposed by the
dictionary-redefinition ECMA partitions. Keep the ten-second watchdog, default
heap maximum, corpus, demos and harness semantics unchanged. Date and Unicode
remain deferred. Use general call machinery, not application recognition.

## Evidence and design

A six-second native-PC sample of partition 1, after two seconds of warmup,
collected 531 samples. Interpreter dispatch accounted for 33.1%, frame entry
10.0%, bytecode-call preparation 7.3%, hinted own-property lookup 6.6%, flat
string concatenation 4.5%, HasProperty 3.8% and bytecode return 3.2%. These are
exclusive PC samples, not an inclusive guest stack profile. A call-only
improvement cannot eliminate the other costs.

Ordinary CALL/RETURN already switch frames inside native dispatch. There is
no per-call host transition to remove. The first, rejected variant:

- Resolves the parameter destination address domain once per entry: either
  the frame's register bank plus its binding map, or environment cells.
- Separates supplied and missing formals, decoding the ordinary register
  source protocol once before its transfer loop. Parameter slots remain
  canonical binding IDs; arbitrary nonidentity maps remain supported.
- Keeps ARRAY/apply sources on their existing accessor, preserving holes and
  mapped arguments. Missing duplicate formals still overwrite earlier actuals
  with undefined. Original-argument retention, receiver boxing, construction,
  frame ownership and publish-last rules are unchanged.

There is no new heap record, persistent per-call cache, platform dependency,
host language fallback, bytecode format or hand-written assembly. The native
implementation contract advances from 165 to 166; the standalone format and
record layouts remain unchanged.

## Native call instruction selection

The x86 backend previously evaluated every argument into EAX, then pushed
EAX, including literals and allocated machine registers. The reduced candidate
selects PUSH immediate and PUSH register for these operands. Stack homes and
computed expressions retain the ordinary
emitter. Calls in operands still select the original ordered evaluation and
stack-store route: cdecl slot order does not authorize reversing JS side
effects. The -O0 route retains its existing instruction selection.

Named assembler operations track temporary argument words separately from
callee-save PUSHes. The assembler and backend share the named frame-argument
base displacement as a scalar constant, without a per-operand helper call.
Existing debugger decoding covers these instructions.
There are no raw byte sequences at interpreter or backend call sites.

The combined candidate also selected PUSH memory and rewrote parameter entry.
Its native kernel dropped from 835765 to 814388 bytes (21377 bytes, 2.56%).
That is a code-size result, not proof of a CPU speedup. A later adjacent
dictionary diagnostic measures 11432.771 ms versus control 11548.043 ms;
the slower absolute control than earlier runs demonstrates why comparing
nonadjacent observations would be misleading. All execute 175704884 test
instructions.

## Rejected experiments and initial measurements

Uncapped, uninstrumented inner-test diagnostics of partition 1 execute the
same 175704884 instructions. They are not watchdog acceptance results.

- Retained baseline: 10765.861 ms; adjacent control 10728.841 ms.
- Moving parameter transfer into a separate native helper: 10824.389 ms;
  rejected because the extra call boundary offsets the saved work.
- Keeping normalized transfer in frame entry: 10624.429 ms. Roughly 1%
  better in these observations, not a substantial or statistical speedup claim.
- An identity-binding-map cache flag: 10638.466 ms; rejected. It adds
  invalidation/state complexity without measurable benefit over the simpler
  entry. No such flag remains in the candidate.
- Splitting template initialization and mutable argument-list validation into
  cold helpers: 10868.300 ms; also rejected. Smaller inline front doors did
  not improve the measured test. The original preparation/validation remains.

The normalized-transfer-only selection passes dictionary partitions 6–8;
1–5 still time out. Partition 6 takes 9876.638 ms, close enough to the limit
that a fresh full-suite result is required before claiming a gained pass.

That first full run did **not** confirm the extra pass. It reports 1101 pass /
228 fail (20 timeouts included), four skips and zero unrun, 501.67 s / 250068
KiB. Exact comparison changes only `ecma/FunctionObjects/15.3.1.1-3.js` from
PASS to a ten-second timeout; dictionary partitions 1–6 still time out.
This is an unaccepted candidate result, not a replacement baseline.

Adjacent isolated controls for that Function/eval test pass: retained image
9104.400 ms, normalized-transfer candidate 8962.730 ms. With all 67 shared
suite harnesses preloaded, the existing diagnostic worker (20-second watchdog)
completes in 9270.997/8857.367 ms respectively, both 253218 test instructions.
These diagnostics do not erase the full-run failure. Final instruction-
selection candidate acceptance still requires a fresh full corpus result.

## Validation

Heavy jobs run serially. Compare complete ECMA filename outcomes against the
accepted 1102-pass/227-fail/four-skip baseline, not just totals. Run imported
Test262, existing core/native integration, bounded structural GC, application
and program gates, full Octane, and source-build identity/performance before
final acceptance. Historical Windows/cscript/mishmashvm receipts are not fresh
validation of this candidate. Results will be appended as gates complete.

### Initial final-image source-build checks

Node, js_min and genuine self-hosted source builds produce byte-identical
snapshots, SHA-256
`b98fb49749f88a55340411dbc549c57fda4b02f74b6faa78960f9f307e84a551`.
Node: 7.23 s / 321000 KiB. Self-host: 92.89 s / 255968 KiB. js_min:
110.25 s / 300420 KiB. These exceed the preceding historical wall times;
an adjacent retained-image control rebuilding the same current sources is
needed before attributing the difference to call implementation versus host
variation. Self-host peak also exceeds the preceding historical 239560 KiB;
do not claim a memory improvement from smaller code alone.

The completed instruction-selection image passes imported Test262:
3292 executed / 3292 pass / zero fail, timeout or unrun; 368.09 s / 214368 KiB.
Both Node and js_min core hosts pass 15 guest programs / 324 assertions,
including actual i386 native integration in both operand modes. Existing
hello, net/node_web CLI, demo CLI and multiplexing checks pass. Bounded GC
stress passes all 24 rounds with 69 native-counter collections. These gates
completed before the next machine restart; no processes remained to resume.
The full instruction-selection ECMA run after restart reports **1101 pass /
228 fail (20 timeouts included), four skips, zero unrun**, 513.23 s / 250044
KiB. It has
exactly the same filename outcomes as the parameter-transfer-only run: the
sole loss against the accepted matrix is the Function/eval test above. No
new pass is claimed. A fresh complete retained-image control and adjacent
source-build controls investigated that acceptance blocker.

### Combined candidate rejected, after restart

The fresh complete retained image reproduces the accepted **1102 pass / 227
fail (19 timeouts included), four skips, zero unrun**, 506.84 s / 250068 KiB.
All 1333 filenames match the accepted matrix. Function/eval passes at 9671.500
ms. The candidate's sole loss is therefore still a blocker, not an accepted
baseline change or a corpus skip.

Adjacent genuine builds of the same current sources take 88.58 s / 256964
KiB on the old image and 88.72 s / 256956 KiB on the combined candidate.
Both reproduce the Node snapshot byte for byte. There is no meaningful build
speed or RSS win. Historical-to-current RSS differences must not be presented
as an old/new runtime difference: the adjacent controls have equal peaks.

Remove the parameter rewrite, its private helper, PUSH memory, the extra
memory-encoding dispatch helper and per-operand frame-displacement function.
The interpreter source is back to the accepted algorithm. Retain only simple
immediate/register instruction selection, with shared scalar ABI displacement.
This reduced candidate requires its own gates; the combined candidate's
completed checks are explicitly not final acceptance of the reduced patch.
No final acceptance or fresh Windows result yet.

### Reduced candidate with function-entry alignment

Simple register/immediate selection without alignment still times out on the
focused Function/eval test; an adjacent old-image control passes in 9834.569 ms.
This result rejects treating fewer instructions as an automatic speedup.

The next candidate aligns optimized native function entries to 16 bytes,
using original-i386 NOP padding before the function label. Calls skip that
padding; -O0 retains its old layout. Code bases are already 16-byte aligned
in mmap installations and snapshots. This is a uniform layout policy, not a
benchmark-specific function preference. It tests code-layout sensitivity;
the preceding evidence does not establish alignment as the diagnosed cause.

Focused Function/eval passes in 9696.225 ms; Node core passes 15 programs /
324 assertions. Node source build takes 6.25 s / 315960 KiB. Kernel code is
824984 bytes versus 835765 in the accepted image (10781 fewer, 1.29%); total
snapshot size is 8301312 bytes versus 8301576 (264 fewer). Source/build data
and padding absorb most of the machine-code saving in total file size.
Snapshot SHA-256:
`b8da7c845f2131515a612d3ba8c020db1bda245860eae1c12a44997af5831dfb`.

Full ECMA, Test262, actual js_min core, GC, source-build identity/performance
and broader application/benchmark gates remain pending for this reduced
candidate. A focused pass near the watchdog does not establish a new pass
or remove the need to preserve the complete baseline filename set.
