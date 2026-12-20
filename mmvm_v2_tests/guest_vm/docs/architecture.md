# How the VM works

The VM has two compilation pipelines:

- The **application compiler** turns JavaScript source into register bytecode.
- The **kernel compiler** turns a restricted subset of implementation
  JavaScript into executable interpreter code.

An application is normally interpreted, not compiled to x86. The machine code
in a snapshot implements the interpreter that reads its bytecode.

## Follow one program

Consider:

```js
var answer = 20 + 22;
```

The front end tokenizes the text, parses a script and compiles it into a
program descriptor. The descriptor contains bytecode, constants, binding
information, nested function descriptors and source information. Verification
checks the compiler product before it is registered for execution.

Registration creates a runtime-owned PROGRAM graph. The interpreter creates
an activation with registers and an environment, executes the instructions,
and stores the result in the script's global binding. The compiler can fold
constant arithmetic, so the final instructions need not literally perform
an addition.

The important distinction is between the temporary compiler descriptor and
the executable heap graph. An AST or host JS descriptor does not own the
running program's semantic state. Function source is retained separately
from disposable parser/analysis data so that function toString still works.

Compiler scratch has its own lifetime: bounded bootstrap compilation owns
one register-number pool per Compiler and resets its cursor after a complete
root statement. It does not release nested loop/handler/finally state early.
Native-context compilation instead keeps distinct virtual definitions for
the conservative register packer. These are compilation policies, not
different guest semantics. Module parsing/analysis still precedes consuming
lowering; this is not a fully streaming, fixed-memory compiler.

Main sources: [tokenizer](../tokenizer.js), [parser](../parser.js),
[compiler](../compiler.js), [verifier](../verifier.js),
[program records](../heap_records.js), [interpreter](../interpreter.js).

## Where execution happens

The same bytecode can run through several configurations:

| Configuration | Interpreter implementation | Memory and platform |
| --- | --- | --- |
| Bare VM on Node | Portable JS dispatch | Emulated linear memory; explicit embedding services |
| Native-enabled VM on Node | Kernel compiled to JS | Same guest record format through memory adapters |
| Native-enabled VM on js_min | Kernel compiled to i386 | Native memory and FFI, with a JS embedding adapter |
| Standalone snapshot/executable | Image's i386 kernel | Native memory, direct FFI and guest-owned runner; no outer JS engine |

The JS and i386 kernel backends consume the same IR. Node can also emit i386
bytes for a snapshot without executing them. Its deferred native symbol
bindings are build placeholders, not an emulator for libc.

The portable interpreter remains an active implementation, not just a
discarded bootstrap tool. In embedded native execution, it can supply an
operation that the kernel declines. Standalone execution cannot do that:
a supported case must finish in native code or guest bytecode; otherwise it
reports an unsupported-operation error. This difference is why a passing
Node-hosted test alone does not establish standalone support.

The optional structured-JS compiler is another existing embedding path.
Its historical name, threadedCompile, does not mean OS threads. It is not the
interpreter used by standalone images.

## The ownership model

`VM` is the convenience facade: it creates one JSRuntime and one JSContext.
The underlying objects have different jobs:

- **JSRuntime** owns the heap, collector, built-ins, native engine and contexts.
- **JSContext** provides a global object and an entry point for execution.
- **Execution** represents a resumable script/function invocation, including
  frames, pending calls and instruction accounting.

A context currently shallow-copies the runtime's global bindings. Its
constructors, prototypes and Math object are shared with other contexts in
that runtime. That is a limitation, not browser-page isolation. See
[contexts and object lifetime](contexts.md) for examples and consequences.

Objects are collected by reachability within the runtime, not by which
context allocated them. An embedding handle is not an owning GC root.
Retain a value explicitly if host code needs it to survive allocations and
collection.

## Heap records, addresses and caches

A guest object reference is a 32-bit offset from the linear heap base.
Object properties, environments, frames and program metadata are traced
records. Values use explicit tags and payloads, not NaN boxing. Large byte
and program payloads can use separately owned backing allocations.

A native pointer is different from a guest reference. The FFI and memory
adapters translate at their boundaries; arbitrary pointer arithmetic must
not leak into record clients.

Embedding code also has JS handles, decoded strings and metadata caches.
These are views or construction aids, not a second authoritative object
graph. Weak indexes are pruned after collection. Property caches must validate
against the live owner/storage; they cannot keep dead semantic state alive.

The heap does not move live records. It grows within a reservation and reuses
dead spans after mark/sweep. Native and portable allocation share those spans
through an explicit ownership handoff. Two active indexes must never both
claim the same span. See [data structures](data-structures.md) and
[execution/GC](execution-and-gc.md).

## How language operations are implemented

A simple numeric operation can finish inside the kernel. An operation with
observable callbacks needs resumable guest execution.

For example, a property write with an object key may call the key's conversion
method, run guest code, allocate and throw. The compiler prepares the reference
in the correct order; guest conversion code preserves progress in ordinary
traced frames. After normalization, shared policy/storage helpers perform the
write. A callback must not be replayed merely because execution yielded or
allocation needed collection.

This arrangement has three parts:

1. Storage accessors know record layouts.
2. Shared policy functions decide normalized descriptor/write rules.
3. Guest-bytecode continuations perform observable conversions and callbacks.

It is implemented for substantial operation families, but not every portable
and native semantic path has converged. See
[semantic continuations](semantic-unification.md) and
[the remaining design work](documentation-map.md#current-architectural-limits).

## What a snapshot contains

A standalone snapshot contains the i386 interpreter, bootstrap code and an
initialized guest heap. The heap includes the generic source runner, front end,
libraries and implementation modules needed for self-hosting. It is captured
before opening an application.

On launch, bootstrap creates the live heap, copies its initialized prefix,
rebinds native services and supplies the current process arguments. The guest
runner reads and compiles the requested program, executes it, then services
the compatibility event loop. The same snapshot can run different programs.

The mapped image and runtime heap are separate address ranges. Machine-code
references are position independent; guest record references are relative to
the new heap base. Image size is not reserved heap size, committed memory or
peak RSS.

## What self-hosting means here

A self-build runs the implementation's JS modules as guest code. That code
loads the current source files, constructs a new target runtime, runs the
kernel compiler/assembler and prepares a new standalone heap. It then writes
a new image. It does not copy the image that launched it.

There are two heap domains during that build: the launching VM's heap owns
the running compiler objects; the target runtime owns the memory that will
be serialized. The remaining implementation JS is interpreted while the
selected kernel functions are AOT-compiled. Self-hosting does not mean every
implementation function has become native code.

The contract-171 Linux self-build trials peak near 230 MiB RSS; js_min
construction peaks near 293 MiB. Neither is a managed-heap limit. Cscript construction is heavier
still. See [build memory and resource limits](self-hosting.md#build-memory-and-resource-limits)
for the exact measurements and the parked, unimplemented 16-MiB discussion.

The C loader only maps the image and passes argc, argv and the symbol resolver.
The pure-JS executable packager adds the ELF/PE container and native startup
boundary. Neither supplies an additional JS engine. See
[self-hosting](self-hosting.md) for the complete build sequence.

## Where to look next

The [source map](documentation-map.md) groups implementation owners by task.
The [API](api.md) defines the embedding contract. Use
[validation](validation.md) to distinguish demonstrated coverage from intended
language support.
