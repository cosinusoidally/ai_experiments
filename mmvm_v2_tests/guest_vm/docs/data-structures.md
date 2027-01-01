# Heap and data structures

The heap stores a graph of records. A record has a type and header followed
by type-specific fields. Fields can contain scalars, references to other
records or tagged JavaScript values. GC follows the reference-bearing fields,
not every word that happens to resemble an address.

Start with address domains and values below. The following sections explain
how common language values map onto records, what owns each backing, and
which caches can be rebuilt. Numbers describe the representation; source
clients should use exported constants and named accessors rather than copying
offsets from this page.

Layout sources: [`heap.js`](../heap.js), [`value_cell.js`](../value_cell.js),
[`heap_records.js`](../heap_records.js). Shared property operations are in
[`property_storage_kernel.js`](../property_storage_kernel.js) and
[`string_key_kernel.js`](../string_key_kernel.js).

## Address domains and allocation

A guest reference is a **32-bit byte offset from the runtime's heap base**.
Zero means no reference. A value-cell address, record address, entry ID and
native pointer are not interchangeable. Record offsets become native
addresses only at the memory/backend boundary. Native call results and FFI
pointers must not accidentally be traced as guest references.

All records have a 16-byte header: type, allocated size, mark generation,
flags (four 32-bit words). Allocations are 8-byte aligned and begin at offset
64; the initial reserved area is not an object. Header flags have meanings
specific to record kind. For example, string storage flags are not ordinary
object `[[Class]]` bits or descriptor attributes.

Ordinary-object class identity uses `Records.ObjectClassFlags`: Date, Error,
primitive wrappers, and the Math/JSON singleton objects have named flags.
Builtin installation sets the singleton flags before contexts receive those
objects. Both portable `Object.prototype.toString` and the compiled
`objectClassIndexKernel` read this metadata, never a public `constructor`,
prototype, global binding name or property shape. Changing those public
properties cannot change `[[Class]]`. `Records.ObjectClassNames` is the
authoritative native tag-string inventory; the runtime-support vector reserves
its length dynamically. Adding class tags changes the native interpreter
contract (this layout change was introduced in 154), so old compiled snapshots
cannot silently reuse an incompatible support-vector layout. The current
accepted contract is identified in [validation.md](validation.md).

`Heap` tracks the logical allocation limit, reserved maximum, bump, reusable
blocks and allocator-provider handoff. Runtime defaults are 64 MiB initially
and 512 MiB maximum. Explicit `heapBytes` without `maxHeapBytes` makes the
runtime fixed-capacity. The lower-level `Heap` constructor alone defaults its
maximum to its initial capacity. Growth changes logical limits, not the
native base. Native reservation also includes collector work space after the
maximum heap. Reserving that space is not touching every page or putting
those pages in the snapshot.

With the default 512 MiB maximum, the collector suffix reserves another
128 MiB (one word per possible minimum-size record), so the native linear
reservation is about 640 MiB. The initial logical allocation limit is still
64 MiB; the serialized initialized prefix is much smaller. These are distinct
from committed/resident pages and from separately owned large payloads. The
collector suffix is workspace, not an extension of the guest record address
domain. See [mapped image versus heap](self-hosting.md#mapped-image-versus-runtime-heap).

`HostMemory` uses `calloc`/`free` on a raw-FFI host. On Node its current
allocation implementation uses sparse 64 KiB pages, normally Node Buffers,
with zero reads for absent pages. It is not one host JS object per guest
object, and not one eagerly allocated Buffer for the full reserved heap.
`LinearMemory` centralizes checked/trusted scalar, bulk, binary64 and raw
access. `Heap` owns record validation. `Records` owns specific field meanings.
The native kernel uses compiled named accessors with the same layouts.

## Values: explicit tags, not NaN boxing

A value cell is 16 bytes: tag, low payload, high payload, reserved auxiliary
word. Tags identify undefined, null, false, true, int32, binary64 or reference.
Int32/reference use the low word; a double uses low/high. Negative zero must
remain a double, not int32 zero. Nonfinite doubles and NaNs are real binary64
values. [`binary64.js`](../binary64.js) supplies portable bit conversion;
the native backend emits floating-point operations on native payloads.

Tag zero denotes an **absent vector element/hole**, not the language value
undefined. Inactive payload words are unspecified: a stale low word under an
undefined tag is not a reference. GC and every consumer must inspect the tag
first. This rule permits overwrites without clearing all sixteen bytes.
Root slots, registers, environment slots and ordinary data-property values
use this contract. Compact immutable constant pools have their own encoding.

Native kernel setters follow the same active-union write policy as portable
setters. They evaluate computed arguments once, left to right, before storing
anything. Snapshot reproducibility is a separate boundary operation:
`Records.canonicalizeSnapshotValues()` clears inactive payload/AUX words,
holes and unused allocated cell slots without changing active double bits.
It uses `visitReferences(address, visit, cellVisitor)` with an optional internal
cell visitor. Normal reference tracing still visits only logical live cells;
the normalization visitor also receives unused capacity, marked inactive.
This is not an execution-time requirement or a new value representation.
Engine scratch can contain untagged native data and is instead saved, zeroed
for serialization and restored. See [the measured rollout](watchdog-workloads.md).

## Ordinary objects and properties

An ordinary `OBJECT` has prototype, property-storage reference, extensible
state and a retained legacy property-index field in its payload. The active
packed-layout hash reference is in `PROPERTY_STORAGE`, not that legacy field.
Class flags distinguish internal Date/Error identity and primitive-wrapper
branding independently of public prototypes. PRIMITIVE_WRAPPER guards wrapper
slot lookup in constant time; changing a prototype does not remove the brand.
Wrapper payloads still use the existing internal-value entry, not a new host
object or a new record layout. The wrapper's implementation entry is omitted
from key enumeration. This is not a general migration of all private slots.

Ordinary named properties are a growable `PROPERTY_STORAGE` record:

```text
OBJECT -> PROPERTY_STORAGE
           length / capacity / live count / hash-index reference
           entry 1: key, attributes, setter, value cell, padding
           entry 2: ...
           deleted entry: key = 0
           -> optional PROPERTY_INDEX: buckets containing entry IDs
```

An entry is 32 bytes, without its own heap header. Entry IDs are one-based
slots relative to an owner, not pointers. Storage initially has capacity four
and grows geometrically; a grown backing can replace the old one. Deletion
leaves a dead slot; appending a re-created property puts it after existing
live entries. Replacement can compact dead slots and renumber live entries
while preserving order. Do not rely on a cell address surviving replacement or
an observable callback. A persistent reference needs the owner, entry and
validity guards; if invalidated, relookup by key before resolving the cell.

Descriptor attributes are writable, enumerable, configurable and accessor
bits. For an accessor entry the value represents the getter and the setter
has a separate reference. Operations must distinguish “descriptor absent”
from an existing data property whose value is undefined.

After lookup/guard validation, `resolvedOwnPropertyEntryDescriptor` uses the
same `ownPropertyEntryDescriptorKernel` as native execution. The portable
accessor lazily compiles that small graph through the shared front/middle end
and the storage-appropriate backend (JS for emulated memory, i386 for native
memory), once per loaded module/backend/result kind. Cached code receives the memory object
on each call; it captures no runtime, heap or owner. The wrapper retains owner
validation, and the explicitly checked entry API retains its bounds/deletion
checks. Do not replace a checked accessor with this resolved-only operation.

Small objects scan entries. At 32 live properties ordinary packed lookup can
build an optional power-of-two, linear-probed `PROPERTY_INDEX`, with capacity at least twice
the indexed count. Objects reached as prototypes use the shared lower threshold
of four live properties: an inherited dictionary is reused by many receivers.
This is a lookup-role policy, not a special case for builtin identities. It
does not give every small instance a hash index. Hash buckets point into storage; they do not own property
values and do not define enumeration order. A cached FNV-style hash over
UTF-16 code units avoids rehashing each lookup; split partial multiplication
preserves the exact low 32 bits on the different JS hosts. String equality
still handles distinct records with
equal text. Optional indexes retain their owner/storage and epoch guards.
Deletion repairs the affected linear-probe cluster in place using the shared
`propertyIndexRemoveKernel`, then advances the index/storage epoch together.
It preserves surviving entry IDs and insertion order without allocating.
Empty indexes and stale/failed repairs are retired by the owning allocator;
growth or compaction still invalidates an index tied to the old storage.

Role-specific index preparation is behind the positive slot-hint probe, not
in front of it. A valid cached inherited hit must not prepare and then recheck
an accelerator it does not need. The shared ancestor traversal preserves the
same logical owner and original receiver regardless of that optional index.

The native property cache is different: each key-hash bucket retains two
recent numeric one-based insertion-order slots, never owner, key or storage
pointers. A hint succeeds
only when it is in bounds in the current object's storage and the current
slot contains the actual requested key. Descriptor attributes/value are read
afresh. Deletion, compaction, reuse and collisions therefore cannot turn stale
hints into false hits. Missing properties and prototype chains are not cached.
Contract 150 removes the obsolete guard columns: 256 buckets of two 32-bit
slots occupy 2048 bytes, 4096 fewer than the previous reservation. A secondary
hit is promoted, so alternating layouts do not evict each other immediately.
Explicit cache resets still occur at collection boundaries. Neither slot is
a GC edge; actual key and descriptor storage are always authoritative.

Portable Runtime also maintains derived handle-side `propertyEntries` caches.
Those do not own semantic property state and must be guarded against heap-side
mutations. Do not assume every portable object has a native hash index.

`findOwnPropertyEntryKernel`, `ownPropertyEntryDescriptor`,
`ownPropertyEntryValueCell`, `ownPropertyEntryKey` and related accessors form
the representation boundary. Arrays, functions, regexp and buffer-view
objects still retain **linked `PROPERTY` records** for named properties.
Those descriptors have their own header and next pointer; their entry IDs
are record addresses, unlike ordinary-object slots. Never pass one layout's
ID into the other's cache/storage helper.

### What `foo.bar` does

The compiler normally uses a constant-property opcode for a literal key.
The engine classifies the receiver, finds an own descriptor via its record
kind, optionally uses a guarded index/cache, then traverses prototypes if
absent. Data reads copy the value cell. Accessor reads call the getter with
the original receiver, using a continuation if needed. Numeric/length/string
and typed-view cases have specialized semantics before ordinary named lookup.
Writes additionally check descriptors, inherited restrictions, extensibility
and strictness. A shortcut must not resurrect a deleted prototype method or
treat an accessor as a raw data cell.

Storage preserves creation order independently of hashing. Enumeration
helpers exclude tombstones, account for enumerable attributes and suppress
shadowed prototype names. ES5.1 does not mandate every modern enumeration
rule; do not replace this with hash-bucket order or claim universal
modern-Node ordering compatibility.

## Error instances and prototypes

Contract 131 keeps Error instances as branded ordinary objects. Their `name`
comes from the corresponding Error prototype; constructing an instance does
not copy it into own storage. Each of the seven Error prototypes has its own
non-enumerable writable/configurable `name` and empty `message` properties.

An omitted or undefined constructor message creates no own message property.
A supplied message is converted to a string and stored as a non-enumerable
writable/configurable own property. The kernel's `allocateErrorKernel` uses
zero as the absent-message sentinel, distinct from the empty-string reference.
It reserves just the object header when absent, or the object and a single
packed entry when present. VM-generated errors use the same allocator.
Portable construction follows the same property policy. Error stringification
uses ordinary conversion and inherited property lookup, not a shortcut based
on arbitrary objects having own fields named `name` and `message`.

## Arrays and arguments

Contract 121's 40-byte `ARRAY` holds prototype, named-property list,
element-vector reference, arguments-mapping metadata, an independent uint32
logical length and (since contract 124) a named-index descriptor summary in
the former padding word. Named accessors define these fields
for both kernel backends. `VALUE_VECTOR` stores initialized physical length,
capacity and inline tagged cells. Its length never exceeds capacity; neither
value is the array's logical length, which can be 4294967295 with tiny storage.
Absent cells are holes. Dense elements are not individually allocated objects.
Numeric explicit descriptors coexist with dense storage, so get/set/delete
must honor descriptor precedence and inherited semantics. Array length
changes and methods cannot be implemented as unconditional vector writes.
Hole-only constructor preallocation uses shared `initialArrayCapacity`:
at most `MAX_INITIAL_DENSE_ARRAY_CAPACITY` cells (16 MiB of cells), and at
most one eighth of the runtime's maximum heap. Ordinary randomly filled
numeric work buffers therefore stay dense without exhausting small heaps.
Sequential writes can grow past the initial threshold geometrically, using
the shared 3/2 capacity policy. This bounds unused tagged-cell storage more
tightly than doubling while retaining amortized constant-time append.
Dense indexed assignment and array intrinsics share
`ensureArrayCapacityKernel` for capacity checks. Its small no-growth guard can
be inlined normally; `growArrayCapacityKernel` owns the cold backing-placement
and copy transaction. Growing inline vectors first reuse unused
physical record space, then try extending at their active arena frontier or
the global tail. Extending the global tail while an interior arena is active
does not change that arena's cursor. These paths preserve physical record
boundaries and the allocator's region limits. Otherwise the new vector is
initialized and copied before its owner is updated; unused cells use the
common absent-tag clearer. Reference-runtime backing replacement uses the
checked `copyValueVectorCells` operation rather than per-word JS accessors.
A reservation-pressure failure leaves the assignment uncommitted and
returns to collection/growth/retry. It must not demote an otherwise dense
write into a named descriptor: that makes subsequent sequential appends scan
and extend a large descriptor set, depending on transient allocator placement.
This failure mode was exposed by repeated stock Gameboy iterations; source
loading and a single quick iteration did not establish its absence.
Contract 122 also applies that bounded budget to initially distant writes,
through shared `denseArrayIndex`. Density alone incorrectly trapped growing
work tables in linked sparse storage after an early gap. Beyond that budget,
`DENSE_ARRAY_GROWTH_FACTOR` admits growth proportional to existing capacity;
truly distant indices use linked numeric descriptors instead of huge gaps.
Ordinary native array headers share one initializer; mapped
arguments additionally initialize their inline descriptors/environment link.
Dense mutations update
both physical and logical lengths; explicit descriptors need no dense cell.
Enumeration, deletion and GC traverse actual storage, not logical length.
The descriptor summary is a monotonic structural fact, not a value cache:
zero proves that no named array-index descriptor has ever been inserted.
Named numeric insertion sets it in both allocation paths; mapped arguments
initialize it for their inline numeric descriptors, and cloning preserves it.
Deletion may leave a conservative positive. Dense elements do not set it.
This lets dense access and prototype-hole lookup skip linked descriptor scans
without suppressing a getter, inherited element or later numeric definition.
It uses no extra storage, pointer, host object or GC edge. Numeric descriptor
lookup also rejects unequal cached key hashes before exact comparison;
integer hashing/comparison process each decimal digit once, including INT32_MIN.
The portable root-discovery path no longer walks arrays with [[Get]]: the
authoritative record visitor traces their vectors and descriptor edges.

Virtual descriptor attributes have one policy in property_semantics_kernel.js.
The native/portable adapters feed ordinary descriptor decisions with the
current dense/mapped value. Materialization clears the superseded dense cell;
an own-index probe recognizes either representation. Array-length definition
is a storage adapter with descending deletion and partial-shrink rollback,
not a plain ordinary-property write. Callback conversions must revalidate
current length writability rather than restore a pre-callback value.
Truncation selects descending actual own indices across both representations,
including indices above INT32_MAX. Unsigned lengths use named word/cell
adapters, not signed integer writes. A rejected strict assignment to a read-only
length still throws when the requested length equals the current length.

Sparse concat may enumerate stable own data indices only after checking that
there are no indexed accessors or indexed prototype properties. Otherwise it
uses the observable index-by-index guest algorithm, so callbacks can create
future elements. Overflow is checked after the required copies. Plain dense
arrays retain native fast paths; sparse/descriptor cases use guest algorithms.

Arguments use mapping metadata linking selected indices to environment
slots. Strict/unmapped cases and detachment use explicit flags/sentinels.
Aliasing must survive ordinary index access, descriptor changes and deletion;
do not keep an untraced pointer into a replaced vector as the mapping.

Both descriptor queries and data redefinition consult live mapped parameters.
A non-writable redefinition snapshots that value before detaching. Enumeration
counts/fills the same index space, suppresses duplicate materialized entries,
honors their enumerability and emits numeric indices before named properties.

String-wrapper characters are immutable enumerable virtual data properties;
length is immutable/nonenumerable. Descriptor queries allocate an independent
one-code-unit result (or reuse the character table), never a parent-retaining
slice. Buffer/typed-view index adapters read/write backing storage, not shadow
named entries. Indexed-view descriptor restrictions have one leaf policy used
by Runtime, native code and guest conversion code. These extensions are not a
claim of complete modern typed-array semantics or complete ES5.1 compliance.

## Strings and interning

A `STRING` records code-unit length and cached hash. Flat strings are Latin-1
when every code unit fits a byte, otherwise UTF-16LE; unpaired surrogates are
preserved. Ropes hold left/right/depth; slices hold backing/start/length.
Length and indexing remain UTF-16 code-unit operations in every layout.
Slices normalize nested views to avoid repeated backing-chain traversal.

Since contract 144, concatenation uses three immutable rope shapes, with the same left/right/depth
record layout. An ordinary rope is an AVL-balanced block whose children are
balanced blocks. STRING_FOREST_FLAG marks a sequence of balanced blocks: its
left child is the preceding sequence (or one block), its right child is a block,
and block heights strictly decrease from left to right. STRING_APPEND_FLAG
marks a sequence plus a short right-hand tail, at most
STRING_APPEND_TAIL_CODE_UNITS units. When full, the tail enters the forest.
Equal or smaller preceding ranks
merge like binary-counter carries, avoiding a persistent search-path copy on
every append. Old versions are never modified. General right operands normalize
to a balanced block through proper recursive AVL spine joins; rotations receive
balanced children. Arbitrary joins can require multiple spine joins; this is not
a claim of constant-time concatenation for all input shapes.

Contract 145 keeps the ordinary balanced-block base case direct: blocks with
equal/adjacent depths join in one allocation, without sequence normalization
or append-capacity bookkeeping. This is the same AVL invariant, not an
application-specific optimization or a different string semantic.

An APPEND root's immutable length bounds its visible right-hand span:
`stringRopeRightLength(root)` is `root.length - left.length`, not necessarily
the right backing's complete written length. Character walkers and span
decoders start with the observable root's range and never read beyond it.
The first append borrows its immutable right operand. Only another append
allocates a private UTF-16 backing (STRING_APPEND_BACKING_FLAG), growing
geometrically from STRING_INITIAL_APPEND_CODE_UNITS up to the tail bound.
The backing's length is its written high-water mark; its capacity comes from
the allocation size. A pristine private backing may write **only past** that
mark, and only when the old root exposes the entire mark. Its previously
written units never change. All unused capacity is initialized to zero.

Thus appending another version needs only a new root, not a copied tail or
an additional slice record. Old roots keep their original lengths and hashes.
Branching from an older root, or appending after hashing/sharing/freezing a
backing, takes a bounded copy instead. Promotion to an ordinary balanced block
freezes a fully visible backing; a truncated older tail becomes a bounded
slice. A private backing must never be exposed directly as an observable
string before freezing. Snapshot backing sharing either replaces its record
(disabling private append) or exposes only immutable slices into already
written units. No special snapshot memory scan or GC edge type is required.

Concatenation preflights its complete allocation transaction. A spine join has
one base node and at most three replacement nodes per rebalance; normalization
and final joining share an upper-bound reservation, including a possible
tail slice. Tail extension reserves its exact backing (when needed) plus
root size before writing. Failure leaves the original observable operands intact
for retry, rather than repeatedly consuming the available space on a discarded
partial result. The existing structural GC workload checks cached lengths,
depths, child balance, clipped append bounds and retained immutable string
versions, including branches and hashed property keys across collections.
The named KernelConstants.MAX_STRING_CODE_UNITS limit describes signed-i32
logical length, not the size of a backing allocation. Guest checked builders
use that shared policy before concatenation; native overflow/allocation paths
still require the separate audit described in regexp-and-string.md.

Records.readString traverses flat spans, slices and ropes with an explicit
pending-span stack. Small values decode directly. Values of at least the
existing 256-code-unit chunk size reuse one code-unit array and invoke
fromCharCode once per chunk, then join the bounded chunks. This avoids a
temporary one-character string per unit without applying an unbounded
argument vector. It preserves UTF-16 units, including unpaired surrogates;
this is a representation adapter, not Unicode normalization or interning.

The portable runtime has one spelling-to-address index (`stringAddresses`)
for atoms, computed strings and program sources, plus an address-to-decoded-text
cache (`decodedStrings`). These are **not immortal roots**: collection prunes
them against marked records. Equal live indexed strings share identity while dead
atoms and their host spelling keys disappear. Heap properties/programs and
other reachable owners retain their actual string edges. The native engine
uses heap strings and hashes directly, not a host dictionary for each lookup.
Its `stringKeysEqualKernel` handles code-unit equality and
`stringKeyHashKernel`/`computeStringKeyHashKernel` own cached hashing;
`Records.findPropertyStorageEntry` provides the corresponding portable
property-lookup path. Hash equality alone is never string equality.

The identity/length rejection in `stringKeysEqualKernel` is a small kernel
function eligible for the ordinary bounded inliner. Distinct equal-length
references enter `equalLengthStringKeysEqualKernel`, which owns hash checks,
flat/view comparison and rope traversal. This separation avoids setting up
the larger traversal frame for a simple rejection; it does not change key
identity, hashing, encodings or exact collision comparison. The same functions
serve property-storage compilation and both interpreter backends.

[`string_hash.js`](../string_hash.js) owns the FNV offset basis, prime and
exact `stringHashStep` arithmetic. `Records.stringHashStep` remains an alias
for compiler dependency wiring, not a second implementation. Both portable
`Records.stringHash` and native execution calculate uncached heap hashes
through the same compiled `stringKeyHashKernel`, without decoding strings
onto the host heap. A valid cached hash retains the direct field-read path.
`integerPropertyKeyHashKernel` feeds canonical decimal code units for virtual
integer names, shared by indexed descriptor lookup and numeric property access;
it does not allocate a temporary string.

Compiler token fingerprints intentionally hash a different input stream:
`StringHash.hashStringBytes` feeds each UTF-16 code unit as low then high byte
through the same exact step. This encoding is not interchangeable with heap
property-key hashing. Fingerprints no longer have a separate rounded FNV
implementation; contract 115 invalidates older interpreter images.

An unhashed string initializes `STRING_HASH` to zero, with
`STRING_KEY_HASH_FLAG` clear. Readers must check that flag before using the
cache. Canonical hashing uses `stringHashStep` (exact split-word FNV
multiplication), then publishes the hash and validity flag. Producers that
already need a canonical property-key hash may publish both together.
Native producers express allocation-time initialization through
`initializeUnhashedStringKernel`; its precondition is a newly initialized
record header with the hash-valid flag clear. It does not calculate a hash
or invalidate a previously published string. Zero is only the deterministic
initial cache payload, not the test for whether a hash exists. Hashing stays
lazy so temporary strings, ropes and slices do not require an eager scan.
Do not compute an unused eager hash with ordinary JavaScript multiplication:
besides wasting a character scan, double and word backends can put different
invalid cache bytes into an otherwise identical snapshot.

`internStringAddress` returns the canonical live heap address;
`internString` returns its decoded primitive text. `computedStringAddress`
uses the same index but accounts for newly allocated computed strings in the
allocation debt. There is no separate atom/transient ownership classification.
All spelling keys have a `$` prefix, keeping inherited Object prototype names
out of this dictionary's key space. The index is runtime-local, shared across
its contexts, and rebuilt after marking before freed addresses can be reused.

This is not universal interning: native concatenation, ropes and slices may
produce equal strings with distinct addresses. String equality and property
lookup must retain hash/code-unit comparison after their address fast path.
ES5.1 requires value equality, not canonical allocation identity. A native
weak atom index might help repeated dynamic property names, but universally
interning temporary strings would add hashing/probing and collector work;
it should not be introduced without workload measurements.

Program source can be a slice into an enclosing source. This deliberately
retains the enclosing source while a function needs its exact text. Native
`substring`/`substr` also currently use `allocateStringSliceKernel`: a partial
result retains its backing, a complete-range result can reuse the source,
and empty results use the shared empty string. The portable Runtime callback
instead materializes host primitive text and then guest string storage.
String-wrapper virtual character descriptors explicitly create independent
one-code-unit results; that does **not** establish a general substring-copy
policy. A small surviving native substring can therefore retain a large
otherwise-unreachable backing. This is reachable retention, not a missing GC
edge, and remains a memory-policy issue to address without changing string
values or source `toString()` behavior.

The optional final snapshot backing-sharing pass is **disabled by default**.
When enabled it repoints identical/contained flat strings to existing immutable
backings while preserving record addresses and exact text. It clears retired
bytes but retains the original record allocation sizes: those tails do not
become reusable free records and this pass does not shrink the written heap
span. It is not interning or a relocating compactor. See
[the snapshot policy](self-hosting.md#optional-final-string-backing-sharing).
Never delete function source merely because ASTs are disposable.

## Functions, lexical environments and frames

Function records contain prototype, named properties, closure, metadata,
home context and a native-function GC-link field. Bytecode-function metadata
points to a `PROGRAM`; native-function metadata identifies an intrinsic.
Guest built-ins attach a guest implementation through a closure vector.
Ordinary non-strict functions share immutable null `arguments` and `caller`
PROPERTY tails. Arguments reads/descriptor queries materialize the active
invocation's detached Arguments snapshot; caller reads resolve the nearest
ordinary non-strict caller, skipping eval/native implementation frames.
Neither shared descriptor stores an activation or its values. Strict/bound
functions retain their poison accessors. See [arguments compatibility](function-arguments-compatibility.md)
and [caller representation, backend limits and validation](legacy-function-caller.md).
Bound functions also use a traced closure vector, with target, bound `this`
and bound arguments defined by `NativeIntrinsics.BoundFunctionLayout`; they
are not untraceable host closures around a target handle.
Embedding callbacks additionally have JS callback metadata and registered
native-callback roots; a standalone image cannot invoke an arbitrary outer
JS callback from such a record.

`ENVIRONMENT` records hold parent, count, program/scope metadata and slots.
From contract 147 the fixed record is 40 bytes including its 16-byte header:
parent, slot count, program, scope data, detached-arguments map and zeroed
alignment padding. Tagged binding cells follow. The separate map adds eight
bytes per environment; no auxiliary record or additional allocation is needed
for environments that never detach an argument. Both collectors trace scope
data and the map independently. Use `environmentArgumentMap` accessors rather
than interpreting scope data according to the DETACHED_ARGUMENTS flag.
Register-backed bindings can avoid environments; closures, dynamic name
lookup, eval, with and arguments aliasing require environment-aware paths.
Scope/name data is part of the traced graph, including binding-name vectors.
`lexical_environment_kernel.js` implements native resolution; host metadata
is not a substitute for a missing heap edge.

Named function expressions own a separate single-binding environment, flagged
`SINGLE_BINDING | IMMUTABLE_BINDING`. Its cell refers to the callable, its
scope-data edge to the interned name, and its parent to the creation scope.
The callable closes over this environment; normal activations sit inside it.
Parameters, var declarations and eval-added locals can therefore shadow the
self-name without making that self-binding mutable. Strict writes to it throw
TypeError; sloppy writes do nothing. Function declarations use their enclosing
binding, not an additional self-binding in each activation.

With object environments have zero declarative slots and carry the named
`EnvironmentFlags.PROVIDE_THIS` flag. Their scope-data edge owns the binding
object; the parent edge retains the enclosing scope. Auxiliary objects for
eval-added variables do not acquire that flag. Adopting a zero-slot native
environment must not copy the caller's slot map onto it. See
[dynamic references](with-references.md) for native lookup, implicit receivers
and the distinction between the binding object and a property-owning prototype.

Eval declaration overlays are prototype-free ordinary objects used solely as
declarative storage. Declaration instantiation skips existing activation slots;
the binding-name vector of the environment's program is authoritative even
when no portable metadata cache has been materialized. The overlay is allocated
lazily for the first genuinely new binding, never for expression-only eval or
an eval that merely redeclares existing slots. Lookup must not accidentally
expose Object.prototype through this storage. This does not change `with`,
whose object environment intentionally performs inherited property lookup.

`HeapRecords.ProgramFlags` defines USES_ARGUMENTS, STRICT and EVAL_CODE for
adoption and native consumers. A function activation owns a this slot; strict
eval has EVAL_CODE and owns its declarations without introducing a this slot.
An adopted global script may have an empty implementation environment but has
neither marker. Declaration-owner lookup must skip that stub rather than
mistake it for a local variable environment.

A `FRAME` holds program, environment, caller, PC, return destination,
register count, handler chain, context, exact callable identity, an incoming
argument count and optional argument-descriptor vector/offset, followed by
inline tagged registers. From native contract 161 the fixed frame is 64 bytes.
Ordinary native calls borrow stable argument registers in the suspended
caller, retaining the descriptor vector as a traced edge. Mutable apply lists,
synthetic banks and portable frames instead retain inline originals after the
register bank. Both collectors trace the appropriate ownership; incoming
cells are not included in the executable register count. Strict frames have
no incoming snapshot cells. Legacy Function.arguments reads
materialize independent unmapped Arguments objects from these cells, never
from mutated formals or mutable apply sources. See
[compatibility and validation](function-arguments-compatibility.md). A handler
records target/binding/continuation scope information. The context points to
its published active frame. A native frame chain is executable state, not a
debug-only copy of the portable `Execution.frames` array.

The frame header flags encode one return-continuation mode, not independent
bits. `HeapRecords.FrameReturnModes` shares these IDs between portable frame
preparation and the native compiler. An ordinary CALL or direct-eval frame
prepared by the portable adapter can hand its completed initialization to
native return handling. Root entries retain the embedding boundary;
portable-created constructors retain their receiver-return continuation.
See [return ownership](native-return-continuations.md).

The context's existing flags payload can mark an internal standard-library
implementation context. Its closures retain that private lexical global.
Context-sensitive eval/Function callbacks resolve the nearest application
execution context instead of mistaking an implementation frame for the caller.
The marker is not a new public JSContext option or an extra context allocation.

## Program storage

A `PROGRAM` references bytecode, constants, register initialization maps,
binding/register maps, parameter slots, source and binding names, plus counts,
flags and metadata identity. A compiler descriptor is a temporary JS-facing
object; registration/adoption creates this runtime-owned record graph.

The current PROGRAM record is 88 bytes including its header. In addition to
code/constants and binding layout, it owns:

- A traced debug reference for filename/default position and optional statement
  PC/line/column data. The standalone source runner requests statement capture;
  the lower-level frontend does so only when requested. This is separate from
  source retained for function toString.
- A register-initialization template, initially zero/unprepared. The template
  contains constants and undefined values, never mutable activation data.
  Mutation of constants or their register mapping invalidates it.
- An optional self-binding name string for a named function expression. The
  function closes over a separate immutable self environment, not a mutable
  name slot in every activation.
- An optional binding-name index for larger environment-backed scopes. Buckets
  identify slots, not values or environment addresses. Changing the name table
  invalidates both index and initialization template; changing binding values
  does not.

Both collectors trace these references. The final alignment/reserved word is
zeroed. [Call setup](call-setup-refactor.md) explains template preparation and
[binding indexes](binding-name-index.md) explains lookup/publication. Compiler
descriptors expose selfBindingName as a string/null; the earlier
functionNameSlot representation is no longer used.

Bytecode is logically an integer-word stream with a width defined per opcode;
the storage record may pack words into 8- or 16-bit units with escape/wide
entries. An execution cache provides decoded words when required. Integer
metadata vectors use `INTEGER_VECTOR`, not 16-byte tagged cells per integer.
From candidate contract 191, native argument consumers read those immutable
register lists directly through the shared program-storage reader. They no
longer retain an additional tagged execution vector. Mutable embedding
descriptor lists are validated/normalized at call entry; actual argument
values are a separate protocol. See [argument ownership](argument-register-ownership.md).
`CONSTANT_POOL` separates one-byte tags and four-byte low payloads; high
words for double constants occupy an additional ordered side run. It may
have a decoded execution cache. The collector traces live references in either
form, not inactive raw payloads. Sharing immutable metadata must use
copy-on-write before specialization changes it.

### Large program payloads (contract 130)

Native program construction stores bytecode and constant vectors of at least
`LARGE_BUFFER_BYTES` in existing `BUFFER_BACKING` storage. The actual BYTECODE
or VALUE_VECTOR owner is 32 bytes: its ordinary length/cache or length/capacity
fields, plus a heap-relative backing reference in the former inline-data area.
The owner is never an absolute pointer. Ordinary small records remain inline.
The backing follows the existing native calloc/inline-JS policy, external-byte
pressure accounting, snapshot materialization and GC-owned release. It is not
a host JavaScript Buffer or a second JS-object heap.

Each backing begins with an execution prefix having the ordinary inline data
layout. This prefix is raw backing data, **not another GC record**. Integer
bytecode words or tagged constant cells follow it. Execution resolves the data
address once on frame entry and retains the existing direct word/cell accesses
inside the interpreter. Absolute addresses and translated memory displacements
are transient execution locals, not persisted program references. Both kernel
backends use `program_storage_kernel.js` to resolve these addresses.

`VECTOR_BACKED_FLAG` identifies backed vectors. For bytecode, storage modes
are disjoint: `BYTECODE_BACKED_FLAG` is meaningful only without
`BYTECODE_COMPACT_FLAG`, because compact records use high flag bits for their
wide-entry count. `BYTECODE_STORAGE_FLAG_MASK` owns that discrimination. Do
not test the backed bit alone on a compact record.

The collector traces the owner's backing edge and, for vectors, the tagged
reference cells inside that backing. Vector validation checks the backing's
length rather than requiring all cells to fit inside the small owner. The
backing remains live while its owning program/vector is reachable, and the
existing backing sweeper releases external memory after its last owner dies.
Raw main-heap-only dumps do not include external payload bytes; a complete
snapshot materializes those bytes through the existing buffer snapshot path.

The construction transaction reserves every native record before initializing
any external payload. Unpublished reservations have valid FREE headers and
are not placed in the reusable free index. A failed reservation can therefore
be reclaimed without leaving newly allocated external bytes to force another
collection before growth is used. Publication happens only after all owned
edges are initialized. See [native adoption](compilation.md#native-adoption-allocation)
for the two-phase helpers and partial-failure rules.

Record consumers must use `bytecodeWord`, `vectorCell`, `vectorCellsAddress`
and the corresponding kernel storage helpers instead of deriving payload
addresses from the owner's size. Returned cell addresses are trusted-memory
displacements, not guest object references: under native execution a backing
can lie outside the main linear allocation. ValueCells' trusted cell operations
handle these addresses. Checked arbitrary linear-memory offsets and
`requireRecord` remain confined to real main-heap records.

## RegExp, boxed primitives, Date and Error

A `REGEXP` record stores pattern/flags string references, prototype and named
properties, including observable state such as `lastIndex`. The installed
`regexp_runtime.js` supplies guest-owned parsing/matching/capture/backtracking
structures; native helpers handle supported cases. Portable Runtime still
has a transitional host RegExp cache, which is not the standalone engine's
language implementation or authoritative guest `lastIndex` state.

Legacy recompilation replaces internal pattern/flags and their immutable
public mirrors in place using `replaceRegExpContentsKernel`; it preserves the
prototype and unrelated own properties. Guest code owns validation and the
subsequent strict `lastIndex` write. Guest-owned constructor match state copies
the public capture values rather than retaining a mutable match-result array.
Callable string replacement completes matching before running callbacks, so
recompilation cannot restart the active search. See the
[compatibility implementation](property-compatibility-batch.md).

Primitive wrapper objects are ordinary objects with internal-value properties
and appropriate prototypes. Date and Error use ordinary-object class identity
flags plus their internal value/property data; they are not just whichever
public prototype happens to be installed. Primitive numbers in cells are not
heap-allocated `NUMBER` records per arithmetic result. Descriptor/coercion
rules must distinguish primitive values, wrappers and class identity.

Date stores a branded internal numeric millisecond value. Contract 183 adds
guest-bytecode constructor conversions, UTC/calendar setters, ISO/human-readable
formatters and generic `toJSON`. They share `date.js` arithmetic; the native
kernel supplies clock access, numeric construction/getters and the numeric
setTime/TimeClip primitive. The numeric/calendar routines live in
`date_kernel.js`, with dispatch/clock integration in `aot/native_interpreter.js`.
The private library captures those primitives before
application mutation. Local time still means UTC: real timezone/DST discovery
and permissive historical date parsing are not implemented by this batch.
See [Date design and validation](date-basic-bringup.md) for exact coverage and
remaining failures. Unicode identifier
classification is implemented separately from the still-incomplete case and
string compatibility work; that remaining work is parked too. Neither implies
Intl support, which is outside this ES5.1 target.

## Buffers and typed views

The linear allocator's post-collection budget is separate from both its
maximum address reservation and external backing-byte pressure. Contract 169
sets it to at least the used tail and otherwise live record bytes plus the
existing half-live/minimum headroom, capped by the configured maximum.
Reusable interior holes count toward that headroom. The budget can decrease
after collection without moving objects or unmapping pages; a contiguous
request that still cannot fit after GC retains the existing growth retry.
See [policy and validation](post-gc-allocation-budget.md). Buffer ownership
and external-byte accounting below are unchanged.

`BUFFER_VIEW` references a `BUFFER_BACKING`, offset, length, prototype,
named properties and explicit kind. Buffer, ArrayBuffer and the typed-array
kinds share the backing mechanism but not indexing semantics. A
subarray/slice view keeps its backing alive; a copy owns another backing.
Element count is not byte length for multi-byte kinds.

Small backing bytes are inline. On native hosts, backings at least 1 MiB
use a separately `calloc`-allocated block owned by a 32-byte heap descriptor
(header included). There is no payload-sized shadow reservation. GC frees
the external block exactly when its backing dies. Raw pointers are not owning
roots. Native heap growth is
nonmoving; teardown still invalidates all pointers. Node emulates bytes
through the same accessor contract rather than executing libc.

Native engine state tracks external bytes, an adaptive collection threshold
and a pending allocation request. A large allocation can request collection
before allocating even when its descriptor fits. The post-sweep record walk
recounts surviving external payloads and grants proportional headroom, with
the pending request included. The current external-byte budget is bounded by
the configured heap maximum, independently of the linear-heap bound; neither
bound is a hard process-RSS limit. Portable native-host construction uses the
same engine counter when an engine owns allocation, and a portable adapter
counter otherwise. Node's non-native backend retains inline emulated storage.

Canonical snapshot payloads occupy an aligned byte area between machine code
and the heap image. External descriptors retain their ownership flag but their
serialized pointer contains an image-relative payload offset, never a process
address. Kernel startup allocates/copies the payloads and installs live
pointers; inline pointers are rebound to the new heap base. On allocation
failure, startup frees payloads it has already reconstructed. The file image
is not modified. In-process context snapshots append external payload copies
after record regions and restore directly to the existing owned allocations.
They do not dirty an unused inline shadow span. See
[runtime memory reduction](MEMORY_REDUCTION.md).

## Engine and platform records

The runtime-support vector owns an INTEGER_VECTOR of intrinsic call metadata.
Each word contains minimum arity and a handler-family ID, using the named
NativeIntrinsics.CallMetadata layout. These words are scalars, not GC edges;
the containing vector is traced normally. Contract 154 replaces the older
tagged minimum-arity vector in that slot. The family describes a handler's
protocol, not merely the public method prefix: constructors and regexp-backed
replacement do not share the ordinary String-handler entry.

`ENGINE_STATE` holds current frame, exit/result/instruction fields, scratch
cells, allocator regions and bins, pointer-free property-slot hints, collector root heads,
workspace bounds, external-buffer pressure and diagnostics. Its root/global,
context, callback and persistent-root chains are traced edges in both the
portable reference walk and kernel collector, not just roots supplied at a
particular collector entry point. `PLATFORM_SERVICES` carries native service
pointers and arithmetic/FFI support. These are not public JS objects. Named
accessors and layout exports connect portable code, kernel code, collector
and snapshot bootstrap. Changing an edge or layout requires updating all
four, not just making the dispatch loop compile.

Contract 107 appends a scalar random-stream word to `ENGINE_STATE`. It is
neither a reference nor a GC edge. Native Math.random lazily seeds it via the
existing direct-FFI clock service and advances xorshift32 state. No PRNG state
lives in the outer host VM. Untouched standalone build state remains unseeded,
so runtime seeding does not introduce clock/environment data into snapshots.
See [shell/SDL bring-up](shell.md) for Uint8ClampedArray's additional view kind.
