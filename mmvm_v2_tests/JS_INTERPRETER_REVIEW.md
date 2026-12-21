# JS-Interpreter architecture and performance review

21 December 2026. This reviews the local, unmodified JS-Interpreter checkout
at `../../js_tests/JS-Interpreter`, not our guest VM. It is a source review
informed by the [CPU profiles](JS_INTERPRETER_PROFILE.md) and integration
experiments described in [the harness documentation](JS_INTERPRETER.md).
No external sources, VM implementation or runtime behavior were changed for
this review. Proposed changes below have **not** been implemented or benchmarked.

## Overall assessment

The design is understandable for a small, inspectable interpreter: explicit
AST execution state makes pausing, resuming and showing source positions easy.
Many semantic operations are centralized, and host dictionaries/descriptors
avoid reimplementing every storage primitive. It is not unreasonable code for
those priorities. Its main performance limitations arise where an educational
AST execution model also serves as the high-throughput execution engine,
object representation, host-coercion protocol and persistence format.

Nothing here makes interpretation intrinsically unviable. However, competing
with a well-designed bytecode interpreter would require structural changes,
not just shortening individual handlers or hoping V8 optimizes everything.
Preserve debugging and resumability; do not trade them away for benchmark wins.

## Evidence and priorities

| Priority | Issue | Evidence | Direction |
| --- | --- | --- | --- |
| First | Host-global/context overhead | Measured: plain-global Node reduces self-parsing from roughly 16 s to 5.5 s with JIT | Explicit host adapter; local execution state |
| High | AST micro-step dispatch and generic states | `step` dominates samples; allocation/state transitions visible in source | One lowered execution engine with source-step boundaries |
| High | Generic environments and call setup | Scope/object/call helpers are measured hot paths | Precomputed binding layouts and local slots |
| High | Generic property operations | `setProperty` is about 14% default-JIT self time | Guarded ordinary-data paths; keep one semantic slow path |
| Medium/high | Host coercion re-enters and reparses | Verified source path and 338 fixed helper parses in nested probe | Explicit coercion/call continuations |
| High for large graphs | Linear identity lookup during conversion/serialization | Verified algorithm; graph serialization dominates guest image build | Identity maps or owned-object IDs |
| Medium | Builtin initialization and storage | Verified constructor and large pre-execution images | Share immutable compiled code, not mutable prototypes |
| High for portability | Host-dependent function/regex metadata and image format | Actual flags loop and 148 cross-host image differences | Explicit host capabilities, stable registry and versioned records |

These ranks are engineering judgments, not promised speedup factors. A single
Acorn workload cannot establish the ordering for every application.

## 1. Execution state depends on host globals and ambient coercion context

Sources: `interpreter.js:209-214`, `step` at `:412`, `runFunction` at `:3805`,
`Interpreter.Object.prototype.toString` at `:3894`.

Every step saves, sets and restores `Interpreter.currentInterpreter_`. That
ambient pointer lets host-triggered `toString`/`valueOf` find the active
interpreter. Combined with a globally declared `Interpreter` in a Node
contextified realm, this is expensive. A controlled host-context change alone
improved the measured workload substantially; see the profiling report for
sample attribution and limitations. This is partly a harness issue, not a
universal defect of the library.

Make the host/global interface explicit and keep the engine constructor and
dispatch helpers in lexical/module bindings. Pass the active execution/call
context through semantic operations instead of rediscovering it through an
ambient static property. Do not merely set the ambient pointer once around
`run()`: nested execution, coercion and embedders re-entering another instance
must restore the correct context even on exceptions. An execution-context
stack or explicit owner token is safer than one unprotected global variable.

The measured plain-global option is a low-risk harness improvement, but does
not solve the underlying implicit-context coupling.

## 2. An AST micro-step machine is also the fast execution engine

Sources: constructor `:20-83`, `step` `:412-475`, `run` `:485`,
`Interpreter.State` `:3851`, expression handlers from `:3983` onward.

Execution repeatedly reads a string node type, dispatches through bound
handlers and advances states with handler-specific fields such as
`doneCallee_`, `doneArgs_`, `arguments_` and `n_`. Many child evaluations allocate
new State objects. A simple source operation expands into many host calls,
lookups and continuation transitions. State layouts also vary by node kind;
that is a structural specialization challenge, although our profiles do not
prove a particular V8 deoptimization mechanism.

Separate the parsed source representation from a compact execution plan.
Lower functions to a small instruction/action sequence, with indexed operands,
a program counter, reusable frame storage and mappings back to source nodes.
Execute several internal operations per dispatch where semantics permit.
Keep a **single** semantic engine: `step()` advances it to the next documented
source-step boundary; `run()` uses the same engine with fewer outer returns.
Do not create a fast engine with an unrelated reference engine supplying
missing behavior. Observable suspension, getter/call order, exceptions and
source stepping must remain consistent.

If bytecode is too large a first step, numeric AST/action kinds and prepared
handler metadata can reduce repeated interpretation of node structure. They
will not alone eliminate scope/property/call costs. Avoid blind state pooling:
public state-stack access and saved images may retain references, so recycling
an allegedly dead state can corrupt debugger/serialization observations.

## 3. Local variables are treated too much like arbitrary object properties

Sources: `createScope` `:3213`, `getValueFromScope` `:3260`,
`setValueToScope` `:3285`, `populateScope_` `:3324`, calls at `:4203-4225`.

Scopes have parent links and pseudo-object dictionaries. Identifier lookup
walks those links and performs dictionary membership tests. These are native
null-prototype dictionaries, **not a linear list scan of every property**;
the avoidable costs are repeated resolution, generic object machinery and
call-time initialization. Each interpreted call creates a scope, an arguments
array, parameters and `this` through generic property helpers.

`populateScope_` already caches declaration information in `node.variableCache_`.
It would be incorrect to say it reparses/re-walks the entire function on every
call. But that cache is not a local-slot layout: the function still recreates
bindings and resolves later accesses by name.

Prepare a function's binding layout once. Use local slots for statically
resolvable bindings and explicit environment references for captured bindings.
Handle `arguments` lazily when safe, while retaining parameter aliasing and
strict-mode rules. Materialize bindings for reflective/debug operations when
needed. Keep conservative dynamic paths for `with`, direct eval, catch scopes,
and observable global accessors; invalidating or falling back is preferable
to an unsound fixed-slot assumption.

## 4. Object representation duplicates mechanisms and forces generic writes

Sources: `Interpreter.Object` `:3875`, `getProperty` `:2933`, `hasProperty`
`:2981`, `setProperty` `:3014`, array construction `:2656`.

Each pseudo-object immediately allocates three dictionaries: values,
getters and setters. Property flags live in host property descriptors, while
guest getter/setter functions live in separate dictionaries with placeholder
host accessors. Array elements also live in the property dictionary and length
is maintained manually. This is convenient for semantic reuse, but has
per-object memory cost and spreads one property's meaning across structures.

First, allocate getter/setter metadata lazily for ordinary data-only objects.
Distinguish declarative environments, ordinary objects, arrays and functions
in the runtime rather than pushing all operations through one general setter.
For common writes, use guarded own-data-property paths and retain the current
fully semantic operation for unusual descriptors, inherited setters,
non-extensible objects and string/array special cases.

For a larger redesign, use shared layouts/shapes plus value slots, with a
dictionary fallback for heavily mutated objects. Arrays can use dense elements
plus sparse/descriptor fallback. Inline caches must guard relevant receiver,
prototype-chain and descriptor changes; cache invalidation must cover delete,
defineProperty, prototype changes and extension/sealing operations. Preserve
observable enumeration order. A fast path that misses any of these is a bug,
not a worthwhile optimization.

This is not an argument to replace every native dictionary with a handwritten
hash table. Native dictionaries already do useful work; reduce repeated
semantic work and allocation before adding a second hashing implementation.

## 5. Coercion uses recursive execution and parses generated helper source

Sources: `runFunction` `:3805-3843`, pseudo-object coercion from `:3894`,
getter/setter signaling in `getProperty`, `setProperty` and `step`.

To run a pseudo-object's conversion method, the engine parses a tiny program
such as `this.toString();`, substitutes state and recursively steps an
interpreter. The nested hello-world experiment required 338 such fixed helper
parses. This is not arbitrary delegation of the nested target to Node, but it
is avoidable parser entry and another nested execution protocol.

Represent coercion as explicit VM call/return continuations. Reuse the same
call machinery as ordinary guest calls, including exceptions and budget checks.
As a smaller first step, prepare immutable helper code once, not on every
coercion. Avoid sharing mutable AST execution/cache state inadvertently.

Getter/setter effects currently use interpreter-wide flags consumed by
callers. A defined result/status protocol associated with the current frame
would make suspension and reentrancy clearer. Do not introduce an allocated
wrapper object on every ordinary property read; frame slots or exceptional
continuations can carry these statuses only when necessary.

## 6. Graph conversions have quadratic identity-lookup paths

Sources: `nativeToPseudo` `:2755`, `pseudoToNative` `:2843`, JSON wrappers
`:2378-2428`; `demos/serialize.js` `objectHunt_` at `:495`, `encodeValue_` `:465`.

Native/pseudo conversions keep parallel arrays and use `indexOf` to detect
already-seen objects. For a graph of N distinct objects with ordinary sparse
edge count, repeatedly searching an ever-growing array can take O(N squared)
time. Cyclic/aliased graphs make correct identity handling essential.
The serializer already has an optional Map acceleration, but its ES5 fallback
uses the same linear searches. Our Node and guest self-image builds therefore
exercise different stock identity-lookup paths. This is a scalability issue,
not proof that all measured serialization time comes from those searches.

Use a per-conversion identity map where the host supplies one. For interpreter-
owned objects, internal identity IDs permit efficient side-table lookup even
on ES5 hosts. ES5 has no general standard hash-by-object-identity facility;
do not pretend a string-keyed map solves this for arbitrary frozen host
objects. Those require an available host facility or a documented correct
fallback. Keep traversal-local image IDs deterministic; do not persist host
addresses, process-global counters or new bookkeeping properties accidentally.

JSON stringify currently converts the whole pseudo graph to a second native
graph before using native JSON.stringify. A direct VM-value JSON traversal
can avoid that intermediate graph and implement guest callbacks properly.
It must still distinguish shared references from ancestor cycles, respect
property order/getters/toJSON/replacer behavior and preserve errors. The
current wrappers explicitly reject reviver/replacer functions; that is also
a functional limitation, not a speed feature to freeze into a new design.

## 7. Builtin code, mutable runtime state and debugger metadata are mixed

Sources: constructor `:64-81`, `polyfills_.push` sites, `stripLocations_`
`:287`, declaration caches `:3324`; serializer's Node records.

Each new interpreter constructs builtins, concatenates their polyfill source,
parses it and executes its initialization. ASTs carry source locations and
runtime-added declaration caches; the serializer saves their object graphs.
Our hello image has 4089 records including 2562 AST nodes. The updated
self-image has 32834 records, most notably 27362 AST nodes. These counts
illustrate metadata/runtime coupling, not a claim that ASTs consume every byte.

Separate immutable compiled builtin/function code and source/debug tables
from per-instance environments, closures, prototypes and mutable objects.
Cache prepared code at the host/library level, then instantiate fresh mutable
builtins cheaply. **Do not share mutable builtin prototypes across otherwise
independent instances** just to reduce construction cost.

Keep source text and mappings where debugging needs them, but represent
locations as compact source IDs/spans instead of many independent objects.
If a restored image already contains initialized runtime state, its loader
should not need to build the same full mutable environment merely to discover
native function IDs. A small stable host-function registry can supply them.

## 8. Host contracts and persistence are implicit and fragile

Sources: `nativeGlobal` `:213`, `populateRegExp` `:2465`,
`createNativeFunction` `:2721`; `demos/serialize.js` `recordAcornConstructors_`
`:43`, `deserialize` `:60`, `createObjectStub_` `:110`, `serialize` `:285`.

We observed real portability failures: missing host RegExp.flags loses `g`
when cloning regexes and produces an infinite comment-scanning loop; missing
host Function.name gives 148 differences between otherwise matching image
graphs. RegExp.flags is a post-ES5 host requirement in this revision, despite
the interpreted language being ES5. The host and interpreted language targets
must be specified separately. Our encodeURI workaround addresses an omission
in our standalone guest host, not evidence that encodeURI is newer than ES5.

Provide an explicit host adapter and capability check at initialization.
Read g/i/m from their ES5 properties when appropriate, rather than assuming a
modern combined flags accessor. Supply builtin names explicitly at registration
instead of importing incidental host function metadata. A consistent adapter
can preserve fast native services without making results host-dependent.

Native functions receive mutable `.id` fields assigned by construction order.
The serializer identifies classes through actual host prototype identity,
requires compatible initialized functions, and restores internal properties.
This explains the observed cross-realm callback failure and why the image is
not a freestanding executable. It also couples different instances if they
reuse host function objects; that is a design risk, not a reproduced new bug.

Use a versioned logical record schema, deterministic object references and an
explicit registry of named/versioned host capabilities. Keep function IDs in
per-runtime registry state rather than mutating shared host function objects.
Restore in two passes as the serializer already does, but validate references,
types and resource bounds before publication. Reference versioned source/code
tables instead of inferring Acorn constructors from whatever AST happens to
be available. Treat images as trusted unless a separately reviewed validator
supports untrusted input; this review is not a sandbox-security audit.

## 9. One public step is not one bounded unit of computation

Sources: `step` `:467-474`, `runFunction` `:3810-3837`, regex mode handling
`:2193-2229`, native JSON calls `:2391`, `:2422`.

Some polyfill work is batched until a wall-clock deadline, coercion can enter
a nested loop, and native regex/JSON/conversion calls can do substantial work
inside one outer step. A caller counting step returns cannot infer a hard
execution-time bound. Our harness limits are cooperative, not preemption.
This is especially important for portability and adversarial inputs, even
though the current benchmarks are trusted.

Carry one explicit execution budget through semantic continuations and long
VM-owned loops. Clearly document atomic host operations and their limits.
Do not promise that an instruction budget can interrupt an arbitrary native
regex call. For this project no parallel execution or threading is proposed;
regex policy must state the remaining single-threaded limitation honestly.

## Suggested implementation sequence if changing the library

1. Establish a non-contextified host baseline and retain the old mode as a
   named control. Verify identical results, not just elapsed time.
2. Specify the host adapter and localize execution context. Add low-overhead
   counters for dispatch, frame/state allocation, scope depth, coercion and
   identity-table searches so future choices use more than wall time.
3. Fix graph identity lookup and repeated helper parsing. These are contained
   structural changes with relatively clear correctness contracts.
4. Prepare binding layouts and use fast local environments/call frames, while
   retaining conservative dynamic-scope fallbacks.
5. Add guarded object/data-property paths and lazy accessor metadata. Measure
   peak memory as well as runtime, including retained caches.
6. Lower execution to compact actions/bytecode if dispatch still dominates.
   Use one source-mapped engine for run/step rather than two semantic copies.
7. Version persistence around stable code/host registries and compact records.

Validate each stage with source stepping, pause/resume, appendCode, nested
coercion/getters, closure/eval/with behavior, alias/cycle handling, array and
descriptor edge cases, and fresh-process serialize/restore. Where strict
compliance is intended, use broader conformance tests rather than only our
four integration cases. Preserve exact self-parsing AST JSON; compare images
without silently normalizing differences. Use multiple workloads and serial
measurements: a speedup on Acorn is not an all-program guarantee.

## Reviewed inputs

Local sources, read only; no internet access or dependency downloads:

- `acorn.js`: SHA-256 `6146ec5e6d71caa6c5a6c117002278389db27cf5855609301b8d66d4cac46b96`.
- `interpreter.js`: SHA-256 `9ee1e02e128c1890c766f417daa1877734463933fafd84c0c9cfe29bf553f8d6`.
- `demos/serialize.js`: SHA-256 `5940f00520b3edf0f659eb5286e406bf6f8abd2e66d066862888069bde34d8a9`.

Line references above refer to these local revisions. Source inspection and
existing successful profiling/round-trip receipts support this review; no
new full suite run is claimed or necessary for this documentation-only change.
