# Guest VM implementation reference

This directory documents the implementation in the current checkout, audited
2026-12-04 against implementation `0ca023f` and validation report `729f6c5`.
The native interpreter contract is **153** and the standalone file format is
**2**. These are independent versions. Source layout exports remain the
authority for offsets and constants; do not copy numerical layouts from prose
into semantic code.

The target language is **ECMAScript 5.1**, including sloppy and strict code,
implemented in ES3-compatible JavaScript plus a restricted kernel dialect.
The VM is not yet fully ES5.1 compliant. Buffer, typed arrays, FFI and the
Node/shell environment are extensions. Intl is neither required nor provided.

## Reading guide

For a new maintainer, read the first five references in order. An embedder
should start with the API and then read the ownership and collection sections.

1. [Architecture](architecture.md): execution configurations, the meanings of
   host/self-hosting, source map and authority boundaries.
2. [Data structures](data-structures.md): address domains, tagged values,
   packed/linked properties, strings, arrays, environments, frames, programs
   and external backing ownership.
3. [Execution and GC](execution-and-gc.md): dispatch, continuations, exception
   handling, roots, allocator handoff, collection and growth.
4. [Compilation](compilation.md): ES5.1-to-bytecode and kernel-to-shared-IR
   pipelines, compiler metadata, register packing and both backends.
5. [Self-hosting](self-hosting.md): genuine source rebuilds, the generic
   snapshot boundary, normalization, launch and two-heap build ownership.
6. [Embedding API](api.md): options, lifecycle, scheduling, callbacks, roots
   and examples. This is not the platform FFI or Node compatibility API.
7. [Maintenance](maintenance.md): CLI layers, diagnostics, tests and change
   checklist. [Validation](validation.md) gives the latest measured scope,
   known failures and links to full receipts.

Topic references:

- [Property storage and ownership](property-unification.md),
  [semantic continuations](semantic-unification.md) and
  [dynamic references / with / eval](with-references.md).
- [Activation initialization and calls](call-setup-refactor.md),
  [binding-name indexes](binding-name-index.md),
  [number conversion](number-conversion.md) and
  [RegExp / String](regexp-and-string.md).
- [Shell APIs and source actions](shell.md),
  [snapshot-to-executable packaging](snapshot-executable.md),
  [kernel DWARF / optimization](kernel-debugging.md) and
  [kernel debugger](kernel-debugger.md).
- [Windows platform](windows-snapshot.md),
  [Windows networking](windows-networking.md),
  [WSH source builds](wsh-build.md) and
  [Windows mishmashvm compatibility](windows-mishmashvm.md).
- [Documentation maintenance and implementation limits](documentation-map.md):
  source ownership, reference/history classification and unresolved design work.

## Invariants to keep in mind

- A runtime owns a nonmoving, growable linear guest heap. Guest references are
  offsets, not native pointers or host JS objects. Large payloads may have
  separately owned native backing. The initialized snapshot prefix is not
  the full virtual reservation or a process RSS limit.
- A context gives fresh global bindings, **not isolated built-in prototypes**.
  Reachable objects/functions can outlive the creating embedding context.
  Host variables do not root guest values; use explicit retention.
- The portable adapter and native interpreter still coexist. Shared storage
  kernels, policy leaves and guest-bytecode libraries reduce duplication, but
  some embedding operations can fall back to Runtime. Standalone execution has
  no outer JS semantic fallback. A host-call logging/rejection flag is not a
  proof that every embedding operation is independent of the outer host.
- Node executes the common kernel IR through the JS backend; js_min and a
  standalone image execute i386 code. `threadedCompile` is a legacy structured
  JS path, **not multithreading**. No benchmark-specific rasterizer or parser
  belongs in the VM.
- Ordinary objects use insertion-ordered packed entries and an optional hash
  index. Arrays/functions and other special records still use linked named
  properties. A cache/index is derived state, not the owner of semantic values.
- Interning is runtime-local and weak. Native strings are not universally
  interned. Source text remains available for function `toString()`; final
  snapshot string-backing sharing is optional and **off by default**.
- A snapshot captures the generic runner before application loading. Arguments,
  environment, native addresses, application state, output basenames and build
  timestamps must not leak into it. A self-build reloads and compiles sources;
  copying the launching image is not a rebuild.
- One snapshot supports ELF and PE32 containers. Shell and Node-compatible APIs
  coexist; `--shell` is only a legacy no-op. Windows-specific code implements
  OS/CRT boundaries, not an independent language runtime.

## Current evidence, not a compliance promise

The latest completed checkpoint passes all **3292 imported Test262 tests**,
preserves the exact **1090 ECMA passes**, and completes all **15 stock Octane
groups**. The imported Test262 manifest does not cover all ES5.1 built-in
chapters. ECMA still has 239 failures, including timeouts, and four default
skips. Node passes 162 specific files the guest does not; raw count equality
would not establish parity. Bounded demo/GC checks are not endurance proofs.
See [validation.md](validation.md) before interpreting any number.

## Historical material

Plans and dated worklogs are retained for rationale, measurements and failed
attempts. Their old words such as “pending”, contracts, hashes and pass counts
describe those checkpoints, not current behavior. The complete classification
is in [documentation-map.md](documentation-map.md). In particular, the original
Windows/debug plans and the long cleanup/parity journals are **not competing
current specifications**. Update the topic reference when behavior changes;
append measured acceptance to the appropriate dated report.
