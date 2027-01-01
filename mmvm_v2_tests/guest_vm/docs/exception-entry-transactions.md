# Raised errors and lexical catch entry

Candidate native contract 193, 1 January 2027. Focused measurements below
are not a completed full validation cycle.

## The allocation retry problem

The unchanged ECMA property-descriptor tests repeatedly reject invalid
definitions and catch the resulting TypeError. Contract 192 constructs the
error and then allocates its lexical catch environment in separate helpers.
A successful first allocation is not sufficient progress for the whole
instruction: selecting a fitting small free arena can leave no room for the
second record. An instruction retry recreates the error instead of completing
the handler transition. Heap layout can turn this into a severe retry cliff.

The optional native allocation log now includes requested bytes, PC and
frame, using the existing named record accessors. It remains bounded to the
first 100 allocation exits when opcode profiling is explicitly enabled;
normal execution does no additional logging. The diagnostic reproducer shows
alternating 96-byte error-object/storage and 56-byte catch-environment requests
at one CALL site. Both images execute 68276100 measured bytecodes, but 192
enters the VM 175471 times versus 708 on the accepted 186 image.

Profiling affects collection policy, so a separate counter-free worker
comparison prepares the same 67 shared harnesses. The accepted image finishes
in 5483 ms, whereas 192 exceeds the diagnostic 20-second bound. The initial
193 compound-allocation build finishes in 5306 ms with the same bytecode count.
The normal full-suite 10-second watchdog is unchanged and still must pass.

## Ownership and implementation

`raiseErrorKernel` owns the internally generated error-to-handler transition:

1. `findNativeCatchFrameKernel` locates a handler that can be reached through
   the existing native frame kinds. It changes no frame or handler state.
2. For a lexical catch, prepare its program's constant execution view and
   validate the binding name before reserving the compound allocation.
3. Reserve one budget for the error object/storage and, when needed, its
   single-binding catch environment. A failed reservation returns through the
   existing allocation protocol before either record is constructed.
4. `initializeErrorKernel` and `initializeCatchEnvironmentKernel` commit into
   that reservation. They do not select another arena, collect, call guest
   code or return to the embedder. Record sizes come from shared layout
   constants; no independent numerical size assumptions are used.
5. `enterExceptionHandlerKernel` publishes the catch binding/environment,
   pops the handler, retires unwound native frames, and installs the handler
   PC/context. The prepared lexical environment needs no further allocation.

`raiseTypeErrorKernel` supplies the existing generic TypeError message and
prototype. ReferenceError construction prepares its existing name/suffix
message and then uses the same raised-error transition. Custom TypeError and
URIError messages use `raiseErrorKernel` directly. Intrinsics no longer repeat
the allocate-error/unwind pair themselves.

Ordinary Error constructors still call `allocateErrorKernel`: constructing a
value is not throwing it. That wrapper reserves space before calling the same
initializer. Explicit guest throws still use `unwindExceptionKernel`, which
shares handler discovery/publication and allocates a lexical binding for an
already existing thrown value. The checked/portable semantic fallback and
uncaught-exception behavior are not replaced by this change.

The compound reservation covers modern lexical catch bindings. Compatibility
bytecode with an existing environment slot or global catch destination keeps
its previous preparation path; this is not a claim that every historical
unwind operation is allocation-free. Message conversion/construction precedes
the raised-error commit. No new pending-exception heap record, persistent
interior pointer, collector mode, maximum heap, host language helper or
workload-specific branch is introduced.

## Validation and maintenance

Use the existing core/embedding, ECMA descriptor, strict-mode, bind/prototype,
URI and structural-GC tests. Preserve all failed full-run results in the ECMA
matrix. Verify the complete passing set, Test262, stock Octane, applications,
cross-host identity and self-hosted builds on the final frozen source batch.
The [recovery report](ecma-general-recovery.md) tracks that acceptance; a
focused diagnostic completion is not substituted for it.
