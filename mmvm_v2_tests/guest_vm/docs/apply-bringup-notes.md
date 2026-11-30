# Function.apply bring-up — paused 2026-11-30

The accepted baseline is `524a98e`: 1054 ECMA passes / 275 failures,
including 34 timeouts; four configured skips. Test262 passes 3292/3292.
The optional slow allocation reproduction was separately checked in as
`d4987e4`; it is not part of the standard runners.

## Uncommitted implementation

- `function_runtime.js` supplies a guest-JS continuation for observable
  argument-list creation: callable validation, Get(length), ToUint32, and
  ordered indexed Gets. It captures private primitives and reuses one
  null-prototype descriptor to avoid per-item descriptor allocations or
  inherited array setters. The continuation is installed by `vm.js`.
- Native forwarding has a shared dense-list guard, intended to reject
  overridden lengths, accessors and holes. Mapped arguments require reading
  the mapped value cells instead of blindly copying their backing vector.
- Portable and threaded apply shortcuts defer to an installed guest
  continuation rather than unconditionally requiring an array.
- This is **not an accepted working checkpoint**. Do not commit these source
  changes as finished or claim more ECMA passes. Contract version has not yet
  been bumped. Simplify duplicated preflight validation once behavior works.

## Current diagnosis

Node core passes 15 guest programs / 321 assertions with the initial WIP.
The focused standalone ECMA files `ecma_5/Function/15.3.4.3-01.js` and
`ecma_5/Function/redefine-arguments-length.js` still fail: their called
functions receive zero arguments instead of the constructed list length.

Short command-line probes establish:

- `Object.defineProperty(a, 0, descriptor)` exposes the expected indexed
  value and visible length on an initially empty array.
- The continuation similarly constructs a list with visible length 1 and
  first value 7, confirmed by a temporary exception (now removed).
- Portable Node-hosted guest execution forwards that list correctly.
- Kernel execution on Node reproduces the standalone x86 failure. It is
  therefore not isolated to the x86 backend.
- Replacing the final list argument temporarily with `[values[0]]` makes
  native forwarding receive one argument and value 7. That probe is removed;
  the intended `call(apply, this, thisArgument, values)` is restored.
- An explicit assignment to the constructed array's visible length did not
  resolve it. Changing bound forwarding to `.call` did not resolve it either;
  both diagnostic edits were removed.

Next inspect the relationship between the visible array length/descriptors
created by DefineProperty and the backing vector used by native apply. The
evidence points toward a representation/fast-path validity problem, not just
generic argument-count forwarding. Do not bypass inherited setters or insert
a special case for these corpus files to hide it. Native fast paths must
either read the authoritative representation or correctly decline to guest
semantics. No diagnosis of the exact storage defect is claimed yet.

## Resume and validation

All temporary tracing, forced exceptions and hardcoded list probes have been
removed. No long test or build remains running at pause. The WIP source files
are left in the worktree. Existing ignored artifacts may disappear on reboot;
rebuild rather than relying on them. Snapshot executable packaging refuses
to overwrite an existing executable: use fresh artifact names, and check
the build exit status before running it. This previously led to a stale
diagnostic executable being invoked, not a snapshot-cache problem.

After fixing the representation issue, rerun the two unchanged focused corpus
files, then compare the complete ECMA filename pass set, Test262, core/GC,
applications, Octane and cross-host/self-build identity. Measure CPU and RSS
against the accepted baseline, serially. There has been no fresh broad
acceptance of these uncommitted changes. No external corpus, demo or C source
has been edited.
