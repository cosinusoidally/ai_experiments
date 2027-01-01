# Property storage and embedding ownership

This implementation reference explains the completed storage cutover and its
remaining boundaries. Current executable compatibility and measured coverage
are identified in [validation.md](validation.md). The historical
2026-11-05 sequence and measurements are retained in
[the property cleanup report](../../PROPERTY_CLEANUP_VALIDATION_2026-11-05.md);
current corpus/build/platform acceptance is in [validation.md](validation.md).

For a step-by-step account of current lookups, cache/index distinctions,
mutation costs and remaining shortcomings, see the
[property lookup investigation](property-lookup-investigation.md).

## Representation and lookup authority

An ordinary OBJECT owns insertion-ordered packed PROPERTY_STORAGE entries,
with an optional hash index. Named properties on arrays, functions and other
special records still use linked PROPERTY records. Their entry identifiers
are not interchangeable: an ordinary entry is a one-based slot, while a
linked entry is a record address. Indexed/exotic properties have explicit
adapters. See [data structures](data-structures.md#ordinary-objects-and-properties).

`string_key_kernel.js` owns representation-aware code-unit access, key
comparison and cached hashing. `string_hash.js` owns the exact common hash
step. Equal-content Latin-1, UTF-16, slice and rope keys must match even when
their addresses differ. Hash equality is only a rejection filter, never proof
of string equality.

`property_storage_kernel.js` owns packed lookup, append and clear operations,
plus linked named-entry lookup. HeapRecords lazily compiles the same leaf
graph through the JS or i386 backend appropriate to its memory provider;
this does not construct another interpreter. Cached compiled code takes the
current memory view as an argument and captures no runtime, owner or heap.

Allocation-free lookup is separate from optional index preparation, storage
growth and language policy. Small packed stores scan entries; larger stores
may have a linear-probed index whose buckets contain entry IDs. The index does
not dictate enumeration order or own values. Growth/compaction replaces a
backing without changing the object identity. Deletion leaves an entry
tombstone; re-creation appends in creation order.

## Handles, guards and descriptor cells

Runtime's `guardedOwnPropertyEntries` and `heapOwnPropertyEntry` maintain
derived positive entry caches. The guards include owner identity, property
storage, structural epoch and GC generation. Native lookup has separate
pointer-free two-slot hints, validated against the current owner's actual
key/slot on every hit. Neither mechanism caches a whole prototype-chain
answer or makes a stale deleted descriptor valid.

A persistent descriptor reference carries owner/key/entry and validity data,
not just an interior value-cell pointer. After growth, deletion, compaction,
collection or observable guest code, validate the reference and relookup if
necessary before resolving its value cell. Accessors can mutate storage during
their own invocation. A checked accessor validates its record/bounds; a
resolved-only accessor is legal only after that check. These interfaces are
internal, not a stable public descriptor API.

Within a non-allocating, non-callback phase, native own-data Get/Put and
DefineOwnProperty validation/commit resolve the owner/entry pair once and
consume its named descriptor fields. They do not separately rediscover the
physical descriptor for attributes and value. DefineOwnProperty resolves
again after a possible append, since that operation can replace packed
storage. No interior descriptor address is added to a persistent cache.

Shared storage leaves do not perform ToPropertyDescriptor, decide strict
write errors, invoke getters, allocate a replacement backing or publish a
partially initialized object. Those responsibilities belong to the semantic
and execution adapters described in [semantic-unification.md](semantic-unification.md).

## Root ownership is shared, not implicit

Both collection paths enumerate context-owned and nested synchronous
executions through the common runtime/execution root visitors. Nested guest
library or module execution must remain rooted even when it is not the
context's `.execution`. The earlier portable JSON failure was caused by
omitting those nested stacks, not by JSON grammar.

An embedder retaining a guest handle in a host variable does not root its
record. `JSRuntime.retain` rejects foreign-runtime guest values and roots
values independently of the creating context. Root APIs reject use after
runtime destruction. Destroying a context aborts/unregisters its active
execution; it does not free reachable functions/objects that retain their
home-context graph. Callback registrations and retained-program caches have
different lifetimes; use [the API reference](api.md), not a generic assumption
that host handles control guest collection.

## Deliberate remaining boundaries

- Packed and linked storage coexist. Do not silently send one entry kind to
  the other's helpers or claim every object has a hash.
- Language policy is shared through normalized decision leaves and guest
  continuations, but not every portable/native operation is unified.
- A guest callback, allocation retry and ordinary lookup miss are different
  outcomes. An optional accelerator allocation failure may fall back to a
  scan, not change a semantic result or collect inside an unpublished write.
- Object mutation and allocator authority are separate. Structural cache
  invalidation cannot substitute for the GC/root and free-index handoff rules.
- Enumeration uses actual current descriptors and separate live-membership
  checks for captured for-in candidates. Hash order is not insertion order.
  ES5.1 does not require every modern Node enumeration detail.

For maintaining these invariants, start with existing broad object-operation,
embedding and structural-GC coverage. Preserve exact passing corpus filenames
and build identity. Do not change demos or special-case test names to repair
a VM failure.
