# Microsoft WSH source builds

## Current validation, 31 December 2026, contract 184

Microsoft JScript/VBScript 5.7 produces the **8601672-byte** normal snapshot
bit-identically to Node, existing js_min and genuine Linux/Windows self-hosted
source builds. Its Windows executable also matches Node's byte for byte;
PE/CRT publication and executable hello with the input pathname absent pass.
See [the complete recovery cycle](full-cycle-184.md) for hashes, functional
gates and all sampling qualifications.

The completed cscript build takes **638.989 s**, main source-process high-water
RSS **1131700 KiB**, zero target swap. This is 7.4% less time and 1.35% more
source RSS than the previous completed sample: approximately flat memory,
not a reduction. An earlier attempt stops at the explicit 8192 KiB swap guard;
the completed retry has a 16384 KiB static allowance but consumes none.
Low-memory and sustained-swap aborts remain active. Host-wide background
paging occurs; the machine is not claimed to be entirely swap-free.

The source run's path-fragment matcher misses the Windows-qualified helper
command, so **1131700 KiB is source-only, not a simultaneous group peak**.
Optional Linux/Wine supervision should match `cscript.exe` plus basename
fragment `wsh_`, not `guest_vm/tools/wsh_`: the helper's absolute Windows path
uses backslashes. Corrected packaging sampling observes the parent and both
conversion helpers: **47.989 s / 79540 KiB aggregate RSS-plus-swap**, zero
target swap. Component high-water marks and the distinction between source
and packaging overlap are retained in the linked report. Node is only this
optional measurement supervisor, not a WSH build dependency.

## Historical validation, 29 December 2026, contract 182

Microsoft JScript/VBScript 5.7 constructs the common snapshot from source and
packages a Windows executable bit-identical to Node's. Node, js_min and genuine
Linux/Windows guest self-builds all produce the same 8463656-byte snapshot.
See [contract 182](full-cycle-182.md) for the hash and completed scope; its
platform/application acceptance is independently checked, not inferred from
build identity.

The cscript source build takes **690.292 s**. Actual source-process RSS-plus-swap
peak is **1116604 KiB**, helper peak **20804 KiB**, simultaneous aggregate
**1137408 KiB**. Target process/mapped swap is zero; minimum observed host
available memory is 714124 KiB, with no sustained swap exchange. The guard
allows up to 4096 KiB of static target swap, but observes none. Source memory
is about 0.46% above the previous completed contract-178 measurement, not a
significant increase. Time is higher than the historical 637.994 s and is not
claimed as build-speed parity. PE packaging takes **53.113 s**, aggregate peak
**80144 KiB**, zero target swap. Receipts: `final182-wsh-{build,package}.*` under
`artifacts/`; generated binaries and measurements are not checked in.

## Historical contract-171 validation

Source-build validation, 2026-12-20 (native contract 171). Microsoft
JScript/VBScript 5.7 can construct the VM from source and package a Windows
executable using a thin adapter. It does not use Node, a seed snapshot, native
FFI, a compiler/linker, addons, ADO, MSXML or an alternative VM implementation.

The completed checkpoint produces a snapshot and PE executable byte-identical
to independent Node output; snapshots also match fresh js_min and genuine
Linux/Windows self-build output. Actual cscript source-process VmHWM is
**1096384 KiB**, **619.829 s**, 618 samples, zero observed process/mapped swap;
PE packaging is **48.840 s / 58608 KiB**, also zero swap. An earlier attempt
was correctly guard-stopped after swapping and remains a failed/incomplete
receipt, not the memory measurement of a completed build. No guard or system
policy was relaxed for the successful retry. See
[historical full receipts](isfinite-full-validation.md) and
[validation.md](validation.md). Windows guest self-hosting is freshly repeated
in this batch and produces the same bytes.
The [earlier cross-platform report](../../HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md)
is historical evidence.
The earlier [assessment/benchmark](cscript-bootstrap-benchmark.md) and
[initial memory report](../WSH_BUILD_VALIDATION_2026-12-04.md) are dated evidence,
not replacements for the current receipts linked above.

## Invocation

Run from `mmvm_v2_tests`, with an existing writable `artifacts` directory and
fresh output names:

```bat
cscript //nologo guest_vm/tools/wsh_runner.js guest_runner.js --vm-native --snapshot artifacts/a.snap
cscript //nologo guest_vm/tools/wsh_runner.js guest_vm/tools/snapshot_to_exe.js artifacts/a.snap artifacts/a.exe --win32
```

Use the supplied **Microsoft** scripting engines, not Wine's substitute.
The build requires FSO and WScript.Shell. The VBScript helper is launched
using the same cscript executable as its parent. No build-machine absolute
path or temporary filename enters the image. Omit `--win32` to package ELF
instead; a Unix execute bit may need setting after transferring that file.

For an independent comparison under Node:

```sh
node guest_runner.js --vm-native --snapshot artifacts/node.snap
node guest_vm/tools/snapshot_to_exe.js artifacts/node.snap artifacts/node.exe --win32
cmp artifacts/a.snap artifacts/node.snap
cmp artifacts/a.exe artifacts/node.exe
```

The comparison tools are developer conveniences, not dependencies of the WSH
build. Identical sources/options must yield identical output regardless of
basename. Do not confuse packaging an existing image with constructing it.

## Adapter responsibilities

- `tools/wsh_runner.js` supplies filesystem/text reading, console/arguments,
  a queued filesystem-callback service, shell module loading and explicit
  global-root/argument binding for the existing IIFE modules.
- `tools/wsh_memory.js` implements sparse signed-word pages. Missing words
  read as zero; byte writes merge into little-endian words; unaligned reads,
  copies and fills preserve the common memory contract. Selection happens
  once at HostMemory construction, not on every normal Node/native access.
- `tools/wsh_binary.vbs` transports binary input/output through chunked hex,
  FSO and a checked reversible single-byte encoding. Unsupported mappings
  fail instead of substituting bytes. The transport is not snapshot compression
  and does not change the shared serializer or PE writer.
- `node_environment.js` uses the explicit WSH service provider while building.
  Native symbol bindings remain deferred identifiers for rebinding on launch.
  WSH does not emulate arbitrary libc calls or application networking/timers.
- The same tokenizer/parser, compiler, shared kernel IR, JS execution backend,
  i386 cross-backend, runtime preparation and snapshot writer do the work.
  No separate WSH language semantics or snapshot format are introduced.

The adapter passes explicit globals and shell arguments because classic
indirect eval can inherit caller arguments. ASCII input uses its fast path
only when safe; non-ASCII UTF-8 is decoded from bytes. JScript's DontEnum bug
is avoided by ordered builtin catalogs, not by changing guest enumeration
semantics. Vertical-tab spelling uses a host-compatible escape in source.

Compiler diagnostic IR is dropped after construction unless explicitly
retained; no-op result destructors do not close over whole compiler
activations. The WSH adapter may request **host JScript GC** at construction
boundaries. That is unrelated to the automatic guest collector and does not
require applications to call guest GC manually.

## Output and lifetime contracts

Snapshot output uses the shared writer through the adapter's binary transport.
Existing output names are refused rather than deleting a previous valid
image first. Packaging retains the common exclusive-output/publication
protocol. Interrupted builds can leave owned temporary transport files;
a partial snapshot/sidecar pair is not a successful build.

The adapter is build-oriented. Its synchronous callback queue is sufficient
for construction, not a substitute for the standalone Node-compatible event
loop. Network/timer requests fail explicitly. Once launched, the PE's normal
guest filesystem, platform layer and event loop replace build-host services.

## Resource requirements and measured scope

Latest contract-169 build, 20 December 2026: **633.715 seconds / 1095916 KiB**
actual Microsoft cscript VmHWM, 624 samples, zero selected-process/mapped swap,
minimum host available memory 779004 KiB and no guard failure. Packaging:
**45.711 seconds / 58664 KiB VmHWM** (sampled RSS peak 58488 KiB). Snapshot
bytes match Node/js_min/self-hosting and PE bytes match Node; input-free
Wine hello and all 36 focused prototype files pass. Full Windows ECMA/Test262
and physical-Windows tests are not freshly repeated. See the
[contract-169 report](post-gc-allocation-budget.md) for scope and timing caveats.
The cscript-built PE also passes the clean Windows mishmashvm bootstrap:
241.217 s, monitored `js.exe` peak 196872 KiB, eight reference hashes and
four internal comparisons pass. SDL tests(2)/(16), including `i`, pass and
the original shell is restored. No increased guest maximum is required.

Preceding contract-168 build, 19 December 2026: **646.133 seconds / 1094284 KiB**
actual Microsoft cscript VmHWM, 641 samples, zero selected-process/mapped swap,
minimum host available memory 853644 KiB. No host-wide swap-free claim is made.
PE packaging is **48.902 seconds / 58508 KiB**, also zero observed process swap.
Snapshot bytes match Node/js_min/genuine self-hosting; PE bytes match Node.
Both independently packaged PE files pass input-free Wine hello. Exact hashes,
feature checks and remaining acceptance caveats are in the
[contract-168 report](legacy-prototype-accessor.md).

That source build is about 8% longer than the preceding observation; peak RSS
is about 0.17% higher. This is not a claimed WSH build speedup or proof of a
code-induced slowdown from a single historical comparison. Native self-host
build time improves in its measured pair. Heavy jobs remain strictly serial.

In the preceding contract-167 source build, actual Microsoft cscript process VmHWM is
**1092432 KiB**, elapsed **598.097 seconds**, with zero process/mapped swap
observed across 597 samples. This is not the Wine launcher RSS. Other host
pages were swapped; this is not a host-wide swap-free claim.
Minimum recorded host available memory was 810516 KiB. PE packaging
is a separate operation: **58392 KiB**, **49.216 seconds**. WSH source
construction is much heavier than packaging or launching the finished VM.

Do not assume a 512 MiB guest maximum caps the build host's RSS. Compiler
ASTs/IR, generated JS, target memory pages and serializer/hex buffers coexist
in the host heap. The older 2 GiB-host attempt was stopped by a low-memory
guard; additional RAM permitted completion, not a different snapshot policy.
Run heavy jobs serially, monitor the real process and available host memory,
and stop before swapping or destabilizing the machine.

At contract 167, the cscript-produced Windows executable passes hello after its packaging
input is renamed away. That Windows mishmashvm bootstrap matches all
eight reference objects in 273.256 seconds, monitored peak 234864 KiB and
zero process swap. SDL tests(2)/(16) pass, including `i`, continued rendering
and normal close; the external shell is restored. Full ECMA/Test262 and structural GC in this
batch are Linux results. Earlier Windows checkpoints include imported
Test262 and the then-Linux-passing ECMA subset; they are not freshly repeated
here. Wine is not a new physical XP/Win11 run. The parked Penguin incident
remains unexplained. Those dated timings and memory comparisons retain their
measurement limits in the contract-167 report; current figures are above.

Historical source-build receipts remain in the dated
[2026-12-03](../WSH_BUILD_VALIDATION_2026-12-03.md),
[2026-11-29](../WSH_MISHMASH_VALIDATION_2026-11-29.md) and
[original assessment](cscript-bootstrap-benchmark.md) reports. They explain
the bring-up without presenting their old hashes or pending gates as current.
