# Property lookup: implementation and shortcomings

Investigation dated **14 December 2026**, against `c84751b` (native contract
166), with the index-policy/lifetime follow-up updated **27 December 2026**
for contract 176. Original architectural observations are retained; the
[compatibility batch report](property-compatibility-batch.md) separates new
measurements from that original source-level investigation. This covers named properties, their interaction
with indexed/exotic properties, and the native and JS execution paths.

## Summary

Ordinary objects already have the proposed basic dictionary design: an
insertion-ordered growable entry array with an optional hash index into that
array. They do **not** always scan a linked list, and the global object also
benefits from this storage. However, there is no common shape/hidden-class
system, nor a native per-bytecode-site cache of complete lookup results.

Three different things are currently called a property cache or index:

| Mechanism | What it stores | Where it applies |
| --- | --- | --- |
| Per-object `PROPERTY_INDEX` | Hash buckets containing own entry IDs | Packed ordinary-object storage |
| Native engine slot hints | Two recent numeric slots per key-hash bucket | Ordinary-object own lookups, across sites and owners |
| Runtime/ThreadedCompiler references | Guarded logical owner/entry references | JS implementation and optional JS-compiled execution paths |

They are not interchangeable. None of these mechanisms is a native cache of
a complete inherited lookup or a negative prototype-chain result.

The clearest structural costs are representation-dependent lookup, repeated
prototype traversal, repeated descriptor resolution, and index rebuilding
under some mutation patterns. A hash table alone does not remove these.

## 1. Storage and entry identity

The layout authority is [`heap_records.js`](../heap_records.js). Shared leaves
are in [`property_storage_kernel.js`](../property_storage_kernel.js).

```text
ordinary OBJECT
  prototype reference
  property storage reference --> PROPERTY_STORAGE
                                  length, capacity, live count
                                  structural epoch in record flags
                                  optional hash-index reference
                                  ordered descriptor entries
                                    key, attributes, setter, value, padding
                               --> PROPERTY_INDEX
                                  storage reference, version, count, capacity
                                  buckets: one-based entry IDs
```

Each packed entry is 32 bytes, without an individual heap header. An entry
ID is its one-based slot, **not a heap pointer**. The storage record has a
16-byte heap header and 16 bytes of fixed fields, before entry capacity.
Its initial ordinary growth capacity is four; bulk constructors can reserve
an exact count instead. Growth normally adds approximately half the capacity.

Deletion clears the entry key to zero and leaves a tombstone. The used-slot
`length` and `live count` are consequently different. When a full backing has
sufficient tombstones, replacement compacts live entries rather than growing;
otherwise replacement grows it. Both can change entry IDs. Relative creation
order is preserved; deleting and recreating a property appends a new entry.
The index does not define enumeration order.

Arrays, functions/bytecode functions, RegExp and buffer-view records still
use **linked `PROPERTY` records for named properties**. A linked entry ID is
the descriptor record's heap reference. Such a record is 48 bytes including
its header and next link. Dense array elements and buffer bytes are separate
representations, not entries in an ordinary object's property dictionary.

`findOwnPropertyEntryKernel` dispatches by owner type. Ordinary `OBJECT`
uses cached packed lookup; other supported named-property owners use
`findLinkedPropertyEntryKernel`, a newest-first linear walk. The
`ownPropertyEntry*Kernel` accessors hide the two entry representations.
Callers still have to keep the owner together with the entry ID.

## 2. Keys: interning, hashes and equality

[`string_key_kernel.js`](../string_key_kernel.js) owns representation-aware
hashing/equality, using the common step in [`string_hash.js`](../string_hash.js).

`Runtime.internStringAddress` canonicalizes strings entering through that
Runtime API. Constants commonly reuse an existing string reference. This
does **not** mean every string produced during execution has been globally
interned, or that property lookup can compare addresses alone. A computed
key can be equal in text but have another string record or representation.

`stringKeyHashKernel` caches the canonical 32-bit hash in the string record,
with a separate validity flag: a zero hash can be valid. Equality first
accepts identical references, rejects differing lengths/hashes, then compares
actual content. Flat equal-encoding strings have word-at-a-time comparison;
mixed Latin-1/UTF-16 strings, slices and ropes retain exact code-unit semantics.
Hash collisions never establish equality.

Consequences for cost:

- Reused constant keys normally avoid rescanning characters to hash them.
- A freshly produced computed string can require an initial content hash;
  a distinct equal key can require content comparison on each lookup.
- The hash index speeds descriptor selection, not key coercion or getters.
  Object-to-property-name conversion can execute guest code and must happen
  in the specified order before a transient lookup result is trusted.

## 3. Ordinary own lookup in native execution

The main entry is `findCachedOwnObjectPropertyKernel` in
[`aot/native_interpreter.js`](../aot/native_interpreter.js).

1. Obtain the cached/computed key hash.
2. Select one of 256 engine-wide buckets using the low hash bits.
3. Try its primary and secondary slot hints against **this owner's current
   storage**. A hint must be in bounds and the current live slot must contain
   the requested key by identity or exact equality.
4. On a hint miss, call `indexedOwnObjectPropertyKernel`.
5. If found, remember the successful slot, shifting the previous primary to
   secondary. A secondary hit is promoted.

The hints occupy 2048 bytes: 256 buckets times two 32-bit slots. They retain
no object/key/storage pointers and are not GC edges. Two unrelated objects
with the same key in the same slot can share a successful hint without
sharing a shape object. Different keys with the same bucket, or the same
key at more than two positions, compete for hints.

This is **not** an unguarded slot load: each successful access still checks
current storage, slot bounds and key, then resolves the descriptor and reads
its current attributes/value. Slot reuse, deletion and backing compaction
cannot make a stale hint return a different key. Explicit resets remain at
collection boundaries; validity does not rely solely on those resets.

### Hash-index fallback

`prepareObjectPropertyIndexKernel` reuses an index only if its stored version
matches the storage epoch. At **32 live properties** it can lazily allocate
an index, with power-of-two bucket capacity at least twice the live count.
Contract 176 uses the same policy with a four-property threshold when an
owner is reached as a prototype. Ordinary-instance lookup retains 32; the
lower threshold is not applied to every newly created small object.
Buckets use linear probing and hold entry IDs; zero terminates a miss.
`propertyIndexFindKernel` verifies the actual key at each occupied bucket.

Below that threshold, or if optional allocation cannot be satisfied, the
fallback scans packed slots from newest to oldest. It scans `length`, not
just live count, skipping tombstones. Identity, length and cached hash reject
most unequal keys before full comparison. An unusable/full probe result has
a scan fallback; hash lookup is not allowed to alter language semantics.

The leaf lookup itself is allocation-free, but the enclosing lookup **can
allocate an optional index on a read**. Native index preparation can reserve
from available allocator arenas without forcing collection and restores the
previous allocation-failure state if this optional reservation fails.

### Mutation and index lifetime

- Appending a property advances the structural epoch. An existing valid
  index is updated in place if insertion succeeds and load remains at most
  one half; otherwise it is discarded.
- Deleting a packed entry repairs the affected linear-probe cluster in place
  through the same kernel on both backends, without allocation or entry-ID
  changes. Empty indexes and failed/stale repairs are retired; deletion no
  longer unconditionally throws away the whole accelerator (contract 176).
- Backing growth/compaction publishes replacement storage and retires the
  old index/backing, subject to snapshot pinning and allocator ownership.
- A normal data-value overwrite need not rebuild the key index. Descriptor
  attributes/value are read afresh; the hint is not a cached writable bit,
  getter or value.

## 4. What a native `foo.bar` read does

The compiler normally emits `GET_PROPERTY_CONST` with a constant key.
The dispatch branch first calls `tryOwnDataPropertyGetKernel`:

```text
GET_PROPERTY_CONST
  ordinary reference + existing own data descriptor?
    yes --> copy descriptor value cell to result
    no  --> executeNamedPropertyGetKernel
              virtual/special properties as required
              own descriptor, then actual prototype chain
              data --> copy value
              accessor --> enter getter with original receiver
              chain exhausted --> undefined
```

The initial probe only completes plain own data reads on `HEAP_TYPE_OBJECT`.
It distinguishes an absent own entry from other reasons for taking the full
path. An absence result lets the full path skip searching the same receiver
again; wrapper virtual-property handling still takes priority. Thus it would
be incorrect to claim that every ordinary own miss is searched twice.

The full path handles receiver classification, null/undefined errors,
primitive prototypes, string-wrapper properties, array length, typed-view
metadata and other special cases. Its ordinary prototype walk calls
`findOwnPropertyEntryKernel` at each owner. It keeps the descriptor owner
separate from the original receiver: an inherited getter must receive the
original `foo` as `this`, not the prototype holding the descriptor.
Missing getters yield undefined; guest-code getters enter ordinary traced
frames/continuations. Native intrinsic accessors can instead complete through
`intrinsicPropertyAccessorKernel`, preserving the original receiver and using
the same operation as an explicit call. Contract 168 uses this for the legacy
`Object.prototype.__proto__` getter/setter; it is not a property-name lookup
exception. Neither path requires a callback into an outer host VM. See
[legacy accessor semantics and validation](legacy-prototype-accessor.md).

For a read of `foo.bar` with no matching descriptor, the actual chain is
walked again on the next access. Finding a property with value undefined
stops lookup; it is not treated as an absent descriptor.

Computed `foo[key]` uses `GET_PROPERTY`, with numeric/array/string/buffer
dispatch and key conversion before the named fallback. Integer property
helpers can compare a virtual decimal key without allocating its string;
they are not the same algorithm as dense array indexing. Accessors that an
indexed data-only probe cannot service return to full property semantics.

## 5. Writes, existence checks and global names

These operations share own-entry leaves, not one complete operation body.

- `tryOwnDataPropertySetKernel` completes only existing writable ordinary own
  data writes. The full setter path handles inherited setters/non-writable
  properties, creation, extensibility and strict/sloppy rejection, plus array
  and other special semantics. An inherited writable data descriptor does
  not mean assigning directly into the prototype's value cell.
- `namedPropertyOwnerKernel`, constructed by
  [`property_semantics_kernel.js`](../property_semantics_kernel.js), walks
  own entries and prototypes and returns an owner, **not the found entry**.
  Several clients subsequently look up that owner's entry again.
- `hasPropertyKernel` in [`object_operations_kernel.js`](../object_operations_kernel.js)
  includes indexed and virtual-property rules. It must not be implemented
  by comparing a `[[Get]]` result with undefined or by invoking a getter.
- Native `GET_GLOBAL`/`GET_NAME` first respect lexical/with environments, then
  use cached ordinary global own lookup. Accessor/inherited cases enter the
  full named-get path. Global properties are not universally list-scanned;
  lexical bindings have separate lookup machinery. Some fallback paths first
  test for an owner and then repeat lookup to obtain the value.

Descriptor definition/deletion and enumeration add further semantic policy.
Sharing storage leaves does not imply these operations can be collapsed into
an ordinary read or assignment.

## 6. JS execution, record adapters and additional caches

The JS interpreter routes both property-read opcodes through
`Runtime.getProperty` in [`runtime.js`](../runtime.js). This classifies the
receiver, normalizes/interns names, handles virtual properties, finds an own
entry and otherwise recurses along the actual prototype graph. It preserves
the original receiver when reading accessors. Special record adapters remain.

`Runtime.heapOwnPropertyEntry` maintains a positive per-handle key-to-entry
cache. `guardedOwnPropertyEntries` invalidates it when backing, structural
epoch or GC generation changes. Persistent references additionally guard
owner identity, protecting against recycled addresses. Native mutation must
not be guarded only by a JS-side `propertyVersion` counter.

`Records.findPropertyStorageEntry` shares the compiled
`findPropertyStorageEntryKernel` leaf, but `Records.preparePropertyStorageIndex`
implements its allocation/version/index-building wrapper separately in JS.
It currently checks remaining bump-allocation room before preparing an
optional index, whereas the native wrapper can reserve another available
arena. Both fall back to scanning; this is a policy/maintenance divergence,
not evidence that either returns a different property.

[`threaded_compiler.js`](../threaded_compiler.js) has an additional constant-site
cache: a current owner/entry reference and bounded polymorphic references
(up to 256 owner keys per site). It falls back to Runtime lookup when guards
fail and still reads current descriptors. **This is not the native
interpreter's cache** and must not be counted as a native callsite fast path.
The standalone native path does not need a host JS object to hold its hints
or property descriptors. Source-level JS wrappers in the other path are not
proof of a host transition on each standalone lookup.

## 7. Shortcomings and likely consequences

These are observed design properties; their workload-specific costs need
measurement before choosing a change.

1. **Two named-property representations.** Functions, arrays and other linked
   owners lack the packed own-property hash acceleration. Their named lookup
   is linear and pointer-chasing. It also keeps two traversal/mutation models
   and two meanings of an entry ID alive throughout the implementation.
   This is not an argument for putting dense elements in a property hash.
2. **Native hints are neither site-specific nor complete answers.** All sites
   share low-hash-bit buckets, with only two candidate positions. Even a hit
   repeats storage/key validation and descriptor resolution. A stable hot
   access has no shape guard followed by a direct field load. Adding one
   would require an explicit, correct mutation/invalidation design.
3. **No native negative or inherited-result caching.** Missing names repeatedly
   search each owner. Repeated method reads can repeatedly traverse the same
   prototypes. Any replacement must guard shadowing, deletion, descriptor and
   prototype changes along the relevant chain—not just the final owner.
4. **Replacement storage still rebuilds a dictionary.** Contract 176 removes
   unconditional whole-index discard on deletion through allocation-free
   probe-cluster repair. Growth/compaction still needs an index for its new
   storage; optional allocation failure can still leave a linear fallback.
   Construction scans used slots, including tombstones. Those remaining
   costs must be measured separately from the resolved delete/read churn.
5. **Search results are sometimes discarded too early.** Owner-only traversal
   followed by entry lookup repeats work. An own accessor found by the const
   data probe enters full lookup without carrying the found entry forward.
   The broad named path also probes hints before its general own-entry
   fallback, which can probe them again. These are concrete opportunities to
   reduce duplicated work, not a claim that every access performs two scans.
6. **Allocation and language policy remain split across wrappers.** The shared
   kernel lookup/descriptor leaves are useful, but JS/native index preparation
   and receiver/virtual-property handling still have parallel control flow.
   A maintainer must inspect multiple modules to understand one operation.
7. **Hashing is bounded neither by constant key length nor adversarial probes.**
   A new long key needs hashing; distinct equal keys may need content
   comparison. Linear probing and scan fallback have linear worst cases.
   No new collision/security experiment was performed in this investigation.
8. **Transient descriptor addresses need disciplined lifetimes.** Backing
   replacement and slot reuse prohibit retaining an interior value-cell
   pointer across allocation/callback/GC. This is an essential correctness
   constraint, but makes ad hoc cached-address shortcuts particularly risky.

The earlier call-entry report's one-workload PC sample attributed about
6.6% exclusively to hinted own lookup. It is **not** an inclusive measure of
all property work: dispatch, string comparison, descriptor operations, hash
preparation and callbacks can appear elsewhere. It does not predict a 6.6%
overall gain or prove which shortcoming dominates Typescript or self-build.

## 8. Recommended next investigation and implementation boundary

Before changing representation or adding a cache, measure a slow ECMA
descriptor workload, Typescript and self-build separately and serially.
Useful aggregate counters are hint primary/secondary hits, packed scans and
slots inspected, hash probes/builds/retirements, linked nodes inspected,
prototype hops, own/inherited/absent outcomes, and repeated owner-to-entry
resolution. Record time in preparation separately from steady-state lookup,
plus allocated index bytes and peak RSS. Keep diagnostics optional and out
of normal inner loops when disabled; do not log every access or add threads.

My first implementation candidate would be a shared, allocation-free lookup
result protocol carrying **owner, entry and result kind** far enough to avoid
immediate relookup. Virtual descriptors need an explicit result kind; absence
must remain distinct from a data value of undefined. The result should be
transient or guarded, use named accessors, and must not smuggle a raw cell
pointer across guest execution. This can reduce duplicate work before a much
larger shape/prototype-cache project. Its actual benefit remains unmeasured.

Index mutation policy and migrating linked named storage are separate possible
follow-ups, selected from the measured costs. Do not start by adding every
cache type, forcing indexes onto tiny objects, recognizing applications or
weakening the existing guards. Any accepted implementation needs per-file
ECMA parity, Test262, GC stress, demos/HTTP, stock Octane, cross-host identity,
self-build performance and cscript/mishmashvm acceptance at a stable point.

No VM source, layout, native contract, test harness or executable was changed
for this document. No new benchmark or full-suite run is claimed.
