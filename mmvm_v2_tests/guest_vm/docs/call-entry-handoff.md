# Call-entry handoff and kernel tail transfers

Native contract 200, 1 January 2027. The [complete validation
ledger](full-cycle-200.md) records full Linux suite/benchmark, cross-platform
build/application and debug acceptance on the final source.

## One frame-header commit

`bytecodeCallKernel` used to marshal nineteen arguments to its frame-entry
helper, including fields whose authoritative home is the frame header. A
cached-frame shortcut returned early to that helper; the allocating path
called it separately. Frame-entry CPU sampling warrants simplifying this
boundary rather than adding another cache or a workload-specific path.

Both paths now converge on one header commit. The cached path skips auxiliary
allocation planning; the allocating path retains its reservation, initialization
and failure cleanup. The common commit restores FRAME type, writes program,
environment, caller, context, return destination, flags and original-input
ownership. Cached records keep their actual physical size. A failed reservation
returns its borrowed cached frame before this commit, as before.

The value-initialization helper receives twelve arguments and reads header
fields from the frame instead of accepting duplicate program/environment/
context values. It copies prepared registers and initializes formals, incoming
snapshots, `arguments` and `this`. Only then does it advance the caller PC and
publish the active frame/context. No guest callback or collection intervenes
in this initialization transaction. Construction, boxing and apply/bound-call
source modes keep the existing behavior.

## Tail argument transfer

The x86 backend already tail-jumps internal kernel calls when the callee fits
the caller's owned argument space. It previously staged every argument, even
an unchanged scalar forwarded to the same home.

`tailArgumentsCanWriteInOrder` proves a limited, general safe case: every
operand is a constant, local or argument, and no later source reads an argument
home overwritten earlier in the transfer. Self-forwards do not change that
home and need no write. Safe transfers write directly in order. Swaps, cycles,
loads, calls and all other expressions retain the complete staging algorithm.
There is no function-name list, benchmark detection, new kernel syntax or
changed JavaScript argument-evaluation semantics.

This is a private **kernel** ABI optimization, not guest JavaScript tail-call
elimination. The complete guest FRAME caller chain remains intact for legacy
caller/arguments semantics, exceptions and introspection. Public entry ABI,
callee-saved registers, floating-point entry boundaries and debug unavailable
ranges retain the existing protocol. O0 keeps ordinary call lowering.

## Working-point evidence

- Node core: 15 programs / 376 assertions and integration checks pass.
- The existing broad kernel check passes on JS and real native i386 under
  js_min, with the normal library path; no js_min rebuild or emulation.
- Standalone construction: 7.07 s / 331152 KiB on Node. This unpaired build
  observation is not a build-speed improvement claim.
- Structural GC: the same 30 audits, 169619 edges and 86 embedding collections
  as 199, maximum bump 515984 bytes / 8-MiB cap. Process **43.85 s**, user
  **43.53 s**, system **0.20 s**, **141196 KiB**; 199 observed 47.70 s.
- Full-harness dictionary diagnostic: 9642 ms initially. A separate optional
  CPU-time run measures **8836 ms wall / 8831.949 ms process CPU**, runner
  completion 8852 ms. Both preserve 154844079 guest instructions. These are
  diagnostic completions, not the normal ten-second gate.

The existing diagnostic tool gains `--cpu-time`, measured inside its worker
using Linux/glibc `clock`, not the sleeping supervisor. It does not alter the
acceptance runner, workload, budget or watchdog. Receipts use
`artifacts/parity200-`. Subsequent full ECMA restores every accepted-186
filename verdict without a timeout or scope change. The linked ledger
separates these initial working-point measurements from the completed broad
acceptance and its resource tradeoffs.
