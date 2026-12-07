# Declarative binding-name indexes

A dynamically resolved name must find the correct lexical binding without
confusing an activation's value with the program's binding layout. Small
declarative scopes scan their name vector; larger scopes can use a program-owned
hash index. Direct register operands do not need this lookup.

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

## Validation history

Binding indexes are implemented and accepted. Current exact filename parity,
structural GC and cross-host build results are in [validation.md](validation.md).
The bring-up included watchdog failures as well as focused successes; these
are retained in
[the performance work log](../../PERFORMANCE_WORK_2026-12-03.md), not presented
as pending current implementation work.
