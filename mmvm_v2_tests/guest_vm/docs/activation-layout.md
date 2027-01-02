# Prepared activation layout

Introduced in native contract 199, 1 January 2027. The full 199 ECMA run
retains one watchdog regression; this layout remains in contract 200, whose
[complete validation ledger](full-cycle-200.md) records restored filename
parity and the separate broad checks. Do not attribute 200's acceptance to
the unsuccessful 199 candidate.

## Purpose

A program's formal-parameter map and register-binding map do not change
between calls. Native frame entry nevertheless used to compose those maps
for each parameter of every invocation, then repeat binding resolution for
`this` and `arguments`. CPU sampling of the unchanged descriptor corpus test
places about 13% in frame entry, including destination resolution and initial
register copying. The change moves layout interpretation to program
preparation; it does not cache invocation values or JavaScript results.

## Representation and ownership

The PROGRAM field formerly called `register template` is now named
`activation layout`, at the same physical offset. It references an immutable
four-cell VALUE_VECTOR, with slots owned by `HeapRecords.ActivationLayout`:

- `REGISTERS`: reference to the existing initial-register VALUE_VECTOR.
- `PARAMETER_OFFSETS`: reference to a packed INTEGER_VECTOR of destination
  byte offsets, in formal-parameter order.
- `THIS_OFFSET`: signed destination offset, or -1 when absent.
- `ARGUMENTS_OFFSET`: signed destination offset, or -1 when absent.

Offsets are relative to the owning FRAME or ENVIRONMENT record, selected
from the program's binding-storage kind at entry. They are not heap addresses
and do not retain an invocation. Duplicate formal names retain duplicate
destinations and the existing left-to-right initialization order. Missing
arguments still write undefined. Original program parameter-slot metadata
is unchanged: mapped arguments and introspection continue to use that source
metadata rather than the prepared byte-offset table.

This uses existing traced vector records, not a new heap type or parallel
collector algorithm. The PROGRAM owns the layout; its first two tagged cells
own the template and offset table. Both collectors and snapshot normalization
already understand that graph. Collection can reclaim the entire graph when
its program becomes unreachable. There are no extra portable wrapper roots.

## Preparation and invalidation

`prepareProgramActivationLayoutKernel` first prepares the program's binding
index and execution constants. It reserves the layout tuple, packed offsets
and initial-register vector in one transaction, initializes all three without
a callback or collection, then publishes the program field last. Failed
reservation retries at the existing call boundary, never with a half-ready
layout. Ordinary native call preparation requires a ready layout before
allocating or reusing its callee frame.

Native frame entry copies the initial registers and addresses prepared formal
destinations through the offset table. Receiver normalization, original-input
snapshots, mapped/unmapped arguments, constructors and continuation handling
keep their existing semantics. No call-site target is assumed constant.

Changing constants or bytecode keeps its existing invalidation. Both portable
and native program builders now also invalidate for all three layout-vector
kinds: constant registers, binding registers and parameter slots. Invalidating
only the constant-register map would leave stale formal destinations. Input
metadata is not rewritten or repurposed by this cache.

Named checked accessors and kernel field accessors expose the tuple. Program
root tracing uses the renamed `PROGRAM_ACTIVATION_LAYOUT_EDGE`; no physical
PROGRAM layout or public VM embedding API changes. The native contract is
bumped because an old register-template vector is not a prepared layout.

## Working-point evidence, not acceptance

- Node core: 15 guest programs / 376 assertions plus integration checks pass.
- Standalone source construction succeeds: 6.84 s / 310804 KiB on Node.
- Full-harness dictionary partition 6 diagnostic: 9808 ms, unchanged
  154844079 guest instructions. This uses a 20-second diagnostic watchdog;
  the normal ten-second passing-set gate is still required.
- Structural GC: 30 audits, 169619 edges, 425 property-index and 57
  binding-index audits, 86 embedding collections, maximum observed bump
  515984 bytes under the unchanged 8-MiB cap. Process 47.70 s / 141620 KiB.

Receipts use `artifacts/parity199-`. Full ECMA, imported Test262, stock
Octane, demos, source-build identity/performance and Windows/cscript/application
gates must be completed on the final source before acceptance. No watchdog,
instruction budget, skip list or external corpus has been changed.
