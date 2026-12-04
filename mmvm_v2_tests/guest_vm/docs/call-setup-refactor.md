# Program-owned activation initialization

Current reference, audited 2026-12-04 (native contract 153). Register templates
and shared frame entry are implemented and accepted. Historical measurements
below explain the cutover; current source/build/corpus/platform scope is in
[validation.md](validation.md). PROGRAM is now 88 bytes because of the later
binding-index field; template introduction itself reused an existing word.

## Shared call entry and explicit argument sources

Frame acquisition is separate from entry. An ordinary call with register
bindings, no arguments object and no receiver boxing can borrow a sufficiently
large cache-head frame without calculating constructor/environment/arguments
allocation layouts. Other calls use the existing allocator and first-fit
cache search. This is an acquisition distinction, not a second implementation
of JS calls: both routes enter through enterBytecodeFrameKernel.

That shared operation restores the FRAME record type (cached frames are FREE),
initializes header/continuation fields, copies the program register image,
assigns parameters in order, installs arguments/this bindings, then publishes
the context/engine active frame. It cannot allocate or call guest code.
Duplicate parameters still assign in order; missing actuals overwrite the
corresponding binding with undefined. Strict receiver values are preserved;
sloppy null/undefined select the callee's global; boxing and construction
remain in the allocating preparation route. The receiver selected during
preparation is reused rather than decoding the callsite a second time.

CallArgumentMode describes argument sources explicitly:

- REGISTERS: a validated descriptor vector plus its actual register bank.
- VALUES: a vector containing argument value cells directly.
- SINGLE_CELL: one explicit cell, used by accessor/continuation entry.
- ARRAY: a validated apply list, preserving mapped arguments and holes.

Register banks are not implicitly the caller frame: builtin/apply/compiler
forwarding may supply synthetic banks. Source offsets count cells, not bytes.
Call-source decoding and binding-cell addressing have one named helper each;
call/construct decisions use the existing named operation constants. No
temporary heap object, persistent activation pointer, native byte blob or
application-specific shortcut is added.

### Historical shared-entry measurements

These paragraphs describe the contract-151/152 bring-up, not pending current
acceptance. Latest all-platform and full-stock coverage is in
[validation.md](validation.md).

The contract-151 candidate passed Node core and native standalone integration.
Five default-watchdog focused files pass: FunctionObjects/15.3.1.1-3.js,
15.3.2.1-3.js, 15.3.5-1.js and dictionary partitions 7/8, at
8709.482 / 4738.515 / 4745.217 / 8388.503 / 9912.851 ms. Full acceptance is
then pending; partition 8 was marginal. Full stock Mandreel on this shared-entry
candidate completes at aggregate 333 (142 throughput, 782 latency), 128.54
seconds / 575052 KiB. The subsequent contract-152 Boolean-method candidate
scores 314 (137 / 719), 134.44 seconds / 575084 KiB. These are separate serial
runs, not sufficient to attribute the difference to Boolean dispatch or claim
performance neutrality. Earlier failed
candidate runs are retained in PERFORMANCE_WORK_2026-12-03.md, not replaced
by these focused results.

The corrected contract-153 Linux checkpoint completes Test262 3292/3292,
restores the exact contract-150 ECMA pass set (1090/239, four existing skips),
passes bounded GC/application checks and produces identical independent /
self-hosted snapshots. All fourteen non-RegExp stock Octane groups and RegExp
quick correctness pass. The nearby full Test262 pair is still 2.6% slower;
the design is not described as universally performance-neutral. Exact scope,
all scores and remaining memory/performance concerns are in
FULL_VALIDATION_CONTRACT153_2026-12-04.md.

## Motivation and scope (2026-12-01)

A six-second `profil` sample of the unchanged ECMA dictionary-redefinition-7
workload attributed 13.2% of samples to bytecode call setup, 4.5% to register
initialization and 3.9% to copying constant registers. Object.defineProperty
itself accounted for 1.7%. These are exclusive statistical samples, not exact
instruction counts. The general call machinery, rather than a test-specific
descriptor shortcut, is therefore the first target.

Previously each call cleared the complete register bank, set its undefined
tags, then walked the program's constant-to-register mapping and copied the
preloaded constants. The mapping and initial values do not depend on the
activation. Repeating that preparation is unnecessary.

## Ownership and lifecycle

The program's former reserved payload word became the named
`PROGRAM_REGISTER_TEMPLATE` reference in contract 134, without growing that
record. The later binding-index change makes the current PROGRAM 88 bytes. Zero
means unprepared; otherwise it points to a normal, traced VALUE_VECTOR of
exactly programRegisterCount cells. Every cell contains the canonical initial
undefined value or its preloaded constant. It contains no receiver, actual
argument, lexical environment or result from a previous activation.

`prepareProgramRegisterTemplateKernel` prepares the constants first, then
reserves and initializes the image. It publishes the vector only after all
cells are valid. Preparation precedes borrowing or publishing the callee
frame. Allocation failure returns through the existing interpreter retry/GC
boundary. No callback or collection takes place during initialization.

Each call copies the image into its own mutable frame and then installs the
ordinary per-call receiver, parameters and arguments binding/object. Named
function expressions retain their separate immutable self-binding environment
through the closure; they no longer get a mutable self slot in each activation.
Recursive calls never share mutable register banks.

Both reference traversal in heap_records.js and the compiled collector trace
the program's image reference. It is reclaimed with its owning program.
`__guestVMProgramSetConstant` and changes to the constant-register vector
invalidate it, in both portable and native adapters. Low-level embedders that
mutate program constants or their register mapping directly must likewise
call `setProgramRegisterTemplate(program, 0)` before executing the program.
Changing ordinary property storage, call arguments or lexical bindings does
not invalidate it. Contract 134 prevents loading old compiled layouts.

The cost is one additional value vector per prepared program, not per call.
It must be assessed against allocation, GC, RSS and snapshot-size measurements;
it is not a claim that caching is free.

## Shared compiler operation

The kernel memory primitive `copyValueCells(target, source, count)` copies
nonnegative-count contiguous cells forward, word by word. Target, source and
count are evaluated once, in that order. Like other kernel memory primitives,
the caller supplies valid ranges; this is not a guest-language API. The shared
IR represents a dynamic word-range copy. The JS backend uses
LinearMemory.copyWordsTrusted; i386 uses named macro-assembler operations,
including CLD and REP MOVSD, preserving live ECX/ESI/EDI. No emitted instruction
sequence is embedded in interpreter source, no libc/host-VM call is required,
and no threading is involved. The kernel debugger decodes both instructions.

Forward copying, not memmove, defines overlapping-range behaviour. Register
images and activation banks are disjoint, so overlap is not needed here.

## Argument-list boundary

`argumentRegisterVectorKernel` is the common decoder/validator for register
descriptors. Compiler integer vectors materialize int32 cells by construction;
their cached execution views need no per-call tag-validation loop. Mutable
ARRAY/VALUE_VECTOR descriptors from embedding/forwarding paths are still
checked on every decode. Validated value-list apply uses its separate protocol
and is not treated as a register-descriptor list. This removes a second
validation loop from bytecodeCallKernel rather than trusting arbitrary arrays.

## Historical acceptance measurements

Intermediate, not final: the old executable completed dictionary partition 7
in 9094.132 ms; the initial bulk-copy candidate completed it in 8451.208 ms.
These nearby serial observations suggest about 7% improvement, not a paired
statistical benchmark. The per-cell template prototype was only modestly
faster and is not the selected implementation. The full acceptance below
covers the final argument-boundary cleanup. Ignored raw receipts use artifacts/register-*
and artifacts/call-setup-*; no external test or demo sources are modified.

The final call-setup candidate passes the full ECMA run with 1070 passes,
259 failures including 25 timeouts, four existing skips and zero unrun. Exact
comparison gains dictionary partitions 7 and 8 with no lost passes. Total
555.44 s / 529564 KiB versus 586.39 s / 529584 KiB. Node core and seven native
program gates, including the bounded GC structural workload, pass. The existing
native_interpreter_test.js already covers editing a cached function constant,
collecting, and executing again; no new language micro-test was added.

Follow-up acceptance: full Test262 3292/3292, zero fail/timeouts, 347.52 s /
578528 KiB (previous 362.44 s / 578368 KiB); both Node and js_min core pass;
all eleven demo/server gates and fifteen Octane quick groups pass. The source
snapshot pathname remains absent during executable application checks. Short
demo8 samples were approximately 19/16/19 FPS versus 19/15.4/19 previously;
these are not sustained or paired frame-rate benchmarks. Stock Richards scored
99.6 versus 97.0 on nearby serial runs, not a broad performance claim.

Initial js_min source builds took 101.92 and 100.70 s, slower than the prior
97.04 s. A follow-up simplifies statement lowering: classify a named call and
its arity once rather than repeatedly reading the same parsed-node fields at
each memory-operation case. This removes thirty net compiler source lines.
It changes no operation selection or source evaluation order. All 731028
native interpreter/collector bytes compare identical to the full-suite-tested
image; the native suites were not repeated after this compiler-only change.
Fresh Node core, hello/JSON and cross-host/self-build tests pass afterward.

Final snapshots are identical across Node/js_min/genuine self-build at
8061432 bytes, SHA-256
`87578792d37cfb07f6ba17c1fa7aa04633e122a1331adab497c26fc7272917ce`.
This costs 111616 bytes (1.40%) versus the preceding snapshot. Final source
build observations: Node 5.36 s / 336316 KiB versus 5.37 s / 330920 KiB;
js_min 97.20 s / 383728 KiB versus 97.04 s / 379904 KiB; genuine self-build
83.80 s / 502844 KiB versus 90.30 s / 500860 KiB. No source-build speedup is
claimed for js_min; the observed regression was addressed before acceptance.
See ECMA_TESTS_STATUS.md for exact per-file parity. No fresh Windows/WSH or
mishmashvm acceptance is claimed for this change.
