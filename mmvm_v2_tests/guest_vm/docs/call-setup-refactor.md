# Function call setup

Each bytecode call needs a fresh activation: initialized registers, parameters,
a receiver, an optional environment and arguments object, and a link to its
caller. This page describes how the native interpreter avoids repeating
program-invariant work while keeping per-call state independent.

## Why programs own an initialization image

Constants and initial undefined registers do not change between invocations.
The interpreter prepares one traced register template per program and copies
it into each activation. Actual arguments and the receiver are then installed
in that activation's own cells. This is shared initialization data, not a
shared mutable stack frame.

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

The current call-throughput investigation changes native argument instruction
selection, not these interpreter entry semantics. Its proposed parameter-loop
rewrite did not pass acceptance and was removed. See
[measurements and rejected alternatives](call-entry-throughput.md).

CallArgumentMode describes argument sources explicitly:

- REGISTERS: a validated descriptor vector plus its actual register bank.
- BORROWED_REGISTERS: validated registers owned by the suspended caller;
  original arguments can refer to them until return. This ownership flag is
  selected once during source validation, not rederived at frame publication.
- VALUES: a vector containing argument value cells directly.
- SINGLE_CELL: one explicit cell, used by accessor/continuation entry.
- ARRAY: a validated apply list, preserving mapped arguments and holes.

Register banks are not implicitly the caller frame: builtin/apply/compiler
forwarding may supply synthetic banks. Source offsets count cells, not bytes.
Call-source decoding and binding-cell addressing have one named helper each;
call/construct decisions use the existing named operation constants. No
temporary heap object, persistent activation pointer, native byte blob or
application-specific shortcut is added.

Legacy Function.arguments support (contract 161) additionally retains the
exact callable and original argument ownership. Ordinary descriptor/register
sources can borrow the suspended caller's stable inputs; the descriptor
vector is traced and the caller remains an ordinary frame edge. Apply arrays
and synthetic banks are copied inline because their source may be mutable or
otherwise cease to be rooted after entry. This does not assume every register
bank is the caller's frame: borrowing requires an exact bank-address check.
Arguments snapshots themselves are allocated only on an introspection read,
not for each ordinary call. See
[ownership, compatibility and validation](function-arguments-compatibility.md).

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

## Validation history

Current correctness, GC, build identity and performance evidence are summarized
in [validation.md](validation.md). The original call-entry measurements and
failed candidates remain in
[the performance work log](../../PERFORMANCE_WORK_2026-12-03.md) and
[contract-153 validation](../../FULL_VALIDATION_CONTRACT153_2026-12-04.md).
Those timings are not universal performance guarantees.
