# Shared semantics and guest continuations

The storage and semantic cutovers described here are implemented, but
convergence of every execution path is not complete. This page is the
implementation reference, not a claim of complete semantic convergence.
Current compatibility/acceptance is in
[validation.md](validation.md). Historical measurements remain in the
[semantic cleanup report](../../SEMANTIC_CLEANUP_VALIDATION_2026-11-05.md) and
[Object-operation report](../../OBJECT_OPERATIONS_VALIDATION_2026-11-06.md).

## Three levels of responsibility

1. **Storage:** HeapRecords and shared storage kernels resolve actual fields,
   entries, vectors, prototypes and backing data. Checked and trusted/resolved
   interfaces have different preconditions.
2. **Normalized policy:** `property_semantics_kernel.js` owns ordinary
   descriptor rejection/attribute transitions, assignment actions, virtual
   attributes and enumeration inclusion. Inputs are integer presence,
   attribute and SameValue-mismatch bits, not host descriptors. Runtime can
   call these ordinary JS functions; the native graph compiles the same bodies
   with explicit immutable constant namespaces.
3. **Observable execution:** guest-bytecode libraries perform coercion,
   descriptor field reads and callbacks in specification order. Native fast
   cases can finish immediately; a case needing observable work enters a
   traced guest activation, not an outer-host progress object.

These layers do not require a special kernel language mode or changing local
variable semantics. The kernel compiler's ordinary dependency/inlining
mechanisms retain named abstractions without forcing a native call per field.

## References and ordinary writes

Computed property references capture the base/key once, reject null/undefined
at the required point, and convert an object key before the assignment RHS.
Compound writes reuse the prepared key. `property_operations_runtime.js`
supplies private conversion/operation callables; the compiler emits the
reference-preparation instructions. Dynamic named getter reads share
`enterPropertyGetterKernel` with constant/indexed reads. The receiver is
the original object, not a prototype owning the descriptor.

`ordinaryWriteActionKernel` selects data write, setter call, missing setter
or read-only rejection. The execution adapter supplies strict/sloppy effects,
actual call entry and exceptions. Sloppy rejection advances normally; strict
rejection constructs/unwinds a guest TypeError. `createNamedPropertyOwnerResolver`
binds ordinary own-entry/prototype operations to the same traversal source.
It returns a logical owner, not an unguarded interior cell address or a
persistent cached prototype-chain result.

## Descriptor conversion and private primitives

Object.defineProperty, getOwnPropertyDescriptor and hasOwnProperty have
guest conversion continuations on their public intrinsic callables. Object
keys/names validation and propertyIsEnumerable also use captured guest support.
ToPropertyDescriptor reads the canonical fields in ES5.1 order, preserving
callbacks, thrown values and mutation. Results live in traced activation
locals and a null-prototype guest descriptor object.

Setup captures private native primitives **before** attaching public
continuations. Normalized calls use the private copy, which has no recursive
fallback closure. Internal Call is captured while Function.prototype methods
are pristine. User replacement of public String, Object methods or
Function.prototype.call cannot replace those internal operations. A private
primitive receiving an unsupported normalized case must not recursively
restart normalization.

The implementation vector and public implementation closures are traced roots.
`enterPropertyOperationKernel` reserves/copies operands and enters a normal
bytecode frame. Reservation cannot collect or call guest code midway. On
failure it leaves the original opcode retryable; on success it publishes the
callee and advances the caller before a safepoint. A resumed callback must
not repeat an already observable conversion.

## Exotic storage adapters

- Array length is independent of dense storage. Definition performs required
  conversions in the guest, then uses descending actual-own-index deletion
  with partial-shrink rollback. Reentrant conversion must recheck current
  length writability. Length uses uint32 semantics, not a signed cell store.
- Dense/materialized array indices share descriptor policy. Materialization
  copies the live value and clears the superseded dense cell. Mapped arguments
  read live parameter cells; freezing snapshots that value before detaching.
- String wrappers expose immutable enumerable virtual character descriptors
  and an immutable nonenumerable length. Character descriptor results own
  independent code units; this is distinct from native substring slice policy.
- Buffer/typed-view indices use backing storage and the shared
  `indexed_view_policy.js` validation leaf, not shadow ordinary entries.
  Descriptor restrictions precede observable value conversion. Setup loads
  the identical source for both paths rather than persisting host-specific
  decompiler output.

Wrapper identity comes from the private object-class flag and internal value,
not from a mutable prototype or public constructor property. General private
slot isolation is not claimed. Typed arrays are an extension with the tested
surface, not full modern integer-indexed object semantics.

## Calls, built-ins and context selection

Function.apply keeps supported non-observing lists on the native path; holes,
accessors and callback-bearing lengths use the guest algorithm. Register
descriptors, direct value vectors, a single cell and validated arrays are
explicit argument-source modes. Forwarding can enter bytecode callees after
multiple Call/Apply steps without changing receiver, result destination or
exception ownership. See [call setup](call-setup-refactor.md).

Math numeric leaves and primitive String conversion enter their installed guest
implementations when observable conversions are required. Allocation pressure
is not a semantic decline and must follow retry/collection instead.
Error.prototype.toString is guest code with ordinary ordered name/message
conversion. Number formatting, RegExp construction and String algorithms have
their own shared topic references; no outer Node/js_min library supplies their
standalone language semantics.

Boolean.prototype.valueOf/toString use `booleanPrototypeCallKernel` for
primitive booleans or branded Boolean wrappers, including Boolean.prototype.
Invalid receivers take the ordinary guest TypeError route. Inheriting from
the prototype alone confers no brand. Boolean construction reuses primitive
truthiness and `boxPrimitiveKernel`; no JSON-specific unboxing shortcut exists.

Private implementation contexts retain their captured globals, but selected
generic built-in continuations deliberately use caller-context policy.
Ordinary functions retain their home context. Direct/indirect eval now enter
the installed guest compiler through normal continuations; they are not
interchangeable. See [execution and GC](execution-and-gc.md) and
[dynamic references](with-references.md).

## Roots and remaining limits

Common record-root, embedding-root and execution-root visitors cover globals,
registered contexts/callbacks, retained programs, snapshots, in-progress
construction, active nested executions, constructor receivers and pending
calls/exceptions. A suspended execution owns an injected guest exception
between failHostCall and resume/abort. A host local alone is not a root.
Collectors use different execution mechanics but the same ownership categories.

This is not a claim of full ES5.1 compliance or complete deletion of portable
semantic fallback. General native-callable accessor cases, unusual resource
limits, Date/Unicode coverage and remaining duplication require separate
work. Host-call rejection covers explicit embedding callbacks; logging also
records native call/construct fallbacks. Neither audits every semantic exit.
An unsupported standalone operation cannot silently use an outer JS engine.
Use [the issue map](documentation-map.md) and [current validation](validation.md)
rather than old “pending” checkpoints to assess present status.
