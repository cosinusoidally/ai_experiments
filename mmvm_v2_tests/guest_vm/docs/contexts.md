# Contexts, shared objects and lifetime

A JSContext currently provides a separate global object, not a separate set
of built-in objects. Contexts in one JSRuntime share constructors, prototypes
and other initial object-valued globals. Objects are owned by the runtime's
heap and can survive destruction of the context that created them.

Those are two different properties of the design. Reachability-based lifetime
is intentional; shared mutable built-ins are an isolation limitation.

## What creating a context does

`JSRuntime.createContext()` checks allocation headroom, then creates a CONTEXT
record and a global object. The JSContext constructor shallow-copies the
runtime template's own global properties into that object. It registers the
context so its globals and active execution are GC roots.

Each global property has its own storage, but an object-valued property's
value is a reference to the existing object. Creating another context neither
clones that object's graph nor reruns all built-in initialization.

For two contexts A and B in the same runtime:

| Operation in A | What B observes |
| --- | --- |
| `var count = 10` | No change to B's global count |
| `Array = replacement` | B's Array binding is unchanged |
| `Array.prototype.marker = 10` | B's arrays inherit marker from the shared prototype |
| `Math.marker = 10` | B sees marker through its reference to the shared Math object |
| `Object.prototype.marker = 10` | Inherited lookup on ordinary objects in B can change |

The rule is **replacing a binding is local; mutating a shared object is not**.
A context created after a prototype mutation also receives references to the
mutated objects. It does not restore pristine built-ins.

An ordinary object stored only in A's own globals is not automatically
published to B. The embedder can deliberately share it by installing the same
guest handle in B. `shareGlobalObject` is a stronger explicit operation: both
contexts then use the very same global object as well.

## A complete example

Run this embedding example from `mmvm_v2_tests` under Node. Under js_min,
replace the first line with `load("guest_vm/guest_vm.js"); var VM = GuestVM;`.
It uses no filesystem, Node environment or extra standard-library setup.

```js
var VM = require("./guest_vm/guest_vm.js");
var rt = new VM.JSRuntime();
try {
    var a = rt.createContext();
    var b = rt.createContext();

    a.run("var count = 10; Array.prototype.contextExample = 42;", "a.js");
    b.run("var count = 20; var inherited = [].contextExample;", "b.js");

    if (rt.runtime.getGlobal(b, "count") !== 20) {
        throw new Error("global bindings should be separate");
    }
    if (rt.runtime.getGlobal(b, "inherited") !== 42) {
        throw new Error("the current implementation shares Array.prototype");
    }

    a.run("function increment() { count++; return count; }", "a-function.js");
    var fn = rt.runtime.getGlobal(a, "increment");
    var root = rt.retain(fn);
    b.installGlobal("incrementFromA", fn);
    rt.release(root);

    a.destroy();
    rt.collect();
    b.run("var result = incrementFromA();", "b-call.js");
    if (rt.runtime.getGlobal(b, "result") !== 11) {
        throw new Error("the function should still use A's count");
    }
    if (rt.runtime.getGlobal(b, "count") !== 20) {
        throw new Error("calling A's function should not change B's count");
    }
} finally {
    rt.destroy();
}
```

The explicit root protects the function while the embedder publishes it into
B. Once B's global owns that reference, the temporary root can be released.
A host JS variable holding an opaque handle is not itself a guest GC root.

## What destroying a context does

`context.destroy()` aborts its active execution, unregisters the context and
marks the embedding handle destroyed. It cannot subsequently start a script.
Aborting drops execution state; it does not run guest finally handlers.

Destruction does not invalidate every record allocated while the context was
running. Such records are reclaimed when they become unreachable. A function
published into another context or held through a runtime retain token remains
live. Its closure and home-context references preserve the environment needed
to execute it correctly.

For the example above, the surviving graph includes:

```text
B's global -> incrementFromA -> function
                                | closure/home context
                                v
                             A's environment/global -> count
```

Calling that function does not silently switch it to B's lexical globals.
Runtime can reconstruct a borrowed context handle from the live heap context
when needed. The destroyed public handle remains destroyed; it is not
reactivated or registered as a fresh permanent root.

This means exporting one function can retain other objects reachable through
its original environment. Destroying A is therefore not a way to reclaim all
memory associated with an application session. To release that graph, remove
the references that retain it. Runtime-owned callback registrations and saved
context snapshots have additional lifetimes described in [the API](api.md).

## Contexts are not a security boundary

The current model cannot provide browser-style page, origin or chrome
isolation. A prototype mutation can affect cooperating or unrelated contexts
in the same runtime. There is no browser access-control layer enforcing origin
or privilege boundaries. Capturing a built-in in a private variable protects
against replacement of a public binding, not mutation through another
reference to the same object.

For independent guest heaps and built-ins, create separate JSRuntime instances.
Guest handles cannot be transferred between them; a bridge must deliberately
copy/serialize values or expose a service. Separate runtimes still do not
sandbox native FFI, which can access process memory and OS facilities.

Tests requiring pristine built-ins cannot rely solely on fresh contexts.
They need an explicit reset mechanism or independent runtimes. This is
separate from whether the test's own global variable names are fresh.

## Why it works this way, and what is missing

Built-ins are initialized once at runtime scope. Context creation reuses them
by copying bindings. That makes creation cheap, but it conflates shared
implementation code with shared mutable language objects. Allocation and
intrinsic paths also consult runtime-wide prototype/support references, so
changing this is more than replacing a shallow copy with a deep copy.

A realm-aware design would assign each environment its own global and
observable constructors/prototypes, while sharing immutable bytecode/native
implementation code and the runtime heap. Execution would select that realm's
intrinsics, and functions would retain their originating environment. That
is a possible correction, **not an implemented JSRealm API**.

A concrete pre-existing limit also affects self-hosted eval: replacing
`Array.prototype.sort` with a throwing function and then evaluating `"1 + 2"`
reaches that replacement, rather than returning 3. This was observed with both
the retained contract-165 image and the root-scope compiler candidate on
13 December 2026. Private frontend code must not be assumed insulated from
public intrinsic mutation. The current corpus pass counts do not cover that
case and are not a claim of complete ES5.1 compliance.

Sources: [JSRuntime/JSContext](../vm.js),
[context recovery and property cloning](../runtime.js),
[context/function GC edges](../heap_records.js).
