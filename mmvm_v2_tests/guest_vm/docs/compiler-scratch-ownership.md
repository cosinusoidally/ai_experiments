# Compiler scratch ownership cleanup

Final checkpoint: **45cd37b**, native contract 165 unchanged. All requested
gates below have completed: full ECMA/Test262, both core hosts, debug identity,
application/program matrices, all fifteen full-stock Octane groups, fresh
cscript source build/package identity, clean Linux/Wine mishmashvm bootstraps
and bounded test(16) input checks. Later sections contain final receipts;
earlier "pending" notes are chronological progress records, not current status.

## Goal and invariant

This cleanup puts root-statement scratch-register lifetime under the compiler
statement list that owns it. It removes a scope wrapper from every recursive
statement compilation and two per-instance method assignments, then replaces
the allocated/free scratch stacks with one reusable register pool and cursor.
It does not change the register allocator, object representation, language semantics,
native kernel, GC policy or snapshot format.

The existing bounded compiler already releases scratch registers only after
a whole root statement. Nested blocks, loops, handlers, switches and replayed
finally bodies must keep their definitions distinct until the CFG packer
processes them. Bindings and preloaded constants remain persistent. Each
nested function has a separate Compiler and separate scratch state.

Previously `compileStatement` was replaced by `compileScopedStatement`, which
saved/restored activity and called a second selected method for every nested
statement, even though only the root call could release anything. Now the
`compile` root loop activates scratch allocation, lowers the complete root
statement, then releases its scratch list. Ordinary recursive lowering calls
the ordinary method directly. Eval selects the completion-aware method once;
its recursive calls still propagate completion values exactly as before.

This preserves the successful root-only policy, rather than returning to
early recycling of nested definitions. A failed compilation is discarded;
there is no new recovery/reuse contract for a half-compiled Compiler instance.

## Register pool

`temporaryRegisters` retains register numbers in allocation order, not guest
values or AST nodes. A negative `temporaryRegisterCursor` selects persistent
allocation. The root owner sets the cursor to zero before lowering and back
to negative afterwards. Scratch allocation returns the next existing pool
entry, appending one newly allocated register only when the pool is exhausted.
Releasing a root is constant-time; it does not move entries between arrays.

The old free stack returned registers in their original allocation order:
root completion reversed the allocated list onto a LIFO free list. If a root
used only part of that list, releasing it reconstructed the same order. The
pool cursor encodes that same sequence directly. Persistent allocations can
interleave without entering the pool; block allocation is likewise unchanged.
Thus reuse order, register identities and final frame dimensions must match,
not merely produce equivalent output on a small program.

## Acceptance plan

Run heavy jobs serially with the default heap maximum. Keep unchanged tests,
watchdogs, skips and benchmark workloads. Do not modify external corpora,
demos, mishmashvm sources or C code.

1. Node core and consuming/public compiler equivalence on unchanged demos
   and the compiler itself; compare generated execution words and frames
   against the retained image using the existing introspection tools.
2. Full ECMA with exact baseline filename comparison, then full imported
   Test262. Record elapsed time, RSS and all known failures, not just totals.
3. Node/js_min/genuine self-host source-build snapshot identity, both host
   core suites, debug machine-code identity, bounded structural GC and all
   snapshot/executable application/program acceptance checks. Remove actual
   packaging inputs before executable application checks.
4. Full fifteen-group stock Octane run, including Mandreel and RegExp. Record
   individual correctness markers, scores, time and RSS; run fresh adjacent
   controls if an apparent regression needs attribution.
5. Confirm Microsoft cscript in the supplied Wine prefix, construct a fresh
   source snapshot and package Win32 under cscript, comparing both outputs
   byte for byte with Node/js_min/self-build. Monitor the actual cscript
   process high-water RSS and swap, with the existing low-memory guard.
6. Clean full mishmashvm bootstraps in its original checkout on Linux and
   Wine. Preserve generated outputs, compare all eight object hashes against
   the established goldens, restore any substituted Windows shell, and run
   bounded SDL/input tests including test(16). Stop on hash inconsistencies.

Results below must distinguish completed gates from pending ones. The
preceding broad receipts in frontend-throughput-cleanup.md do not validate
this candidate automatically. No speedup or memory reduction is assumed.

## Initial checks, 2026-12-13

- Node core: 15 guest programs / 324 assertions plus compiler/embedding
  fixtures pass.
- Public versus consuming compiler comparison with temporary reuse: demos
  1--8 and compiler.js agree.
- Full ECMA and candidate source build started. Remaining gates pending.

The owner-only intermediate passes full ECMA with all 1333 exact baseline
statuses unchanged: 1102 pass / 227 fail (19 timeouts) / four configured skips /
zero unrun, 495.57 s / 266548 KiB. This is not a memory improvement over the
preceding shared-walker run (503.30 s / 250196 KiB). Its genuine self-build
also reproduces its Node image. Its queued Test262 run was deliberately
terminated at startup when the pool refinement was selected; it is not a
completed suite or a failure/regression receipt. Final acceptance must use
the pool-refinement image, not this intermediate image.

## Pool refinement (45cd37b): initial measurements

The final candidate passes Node core (15 guest programs / 324 assertions and
the embedding/compiler fixtures), and public/consuming comparisons of demos
1--8 plus compiler.js. The updated existing bytecode inspector can select
the bounded policy with `--execution --reuse-temporaries`. Seeded old/new
image comparisons on identical inputs agree on every reported code digest,
word count and frame dimension: compiler.js has 71 programs / 2025 register
slots; demo8.js has 141 programs / 4835 slots. These are compilation
diagnostics, not benchmark execution or a byte-for-byte metadata proof.

Node source build: **6.03 s / 317644 KiB**. Genuine self-build: **84.34 s /
239560 KiB**, with byte-identical output to Node. Preceding shared-walker
measurements were 5.94 s / 325384 KiB and 86.59 s / 256956 KiB respectively.
The self-build peak is 17396 KiB lower (6.8%) with 2.6% less elapsed time in
these serial observations; no universal throughput claim is made.

Image length: **8301576 bytes**. SHA-256:
`6a81f20476679e374d9fcca36f3f4cf8dcdfc222b16c8ecc600242dcb221b037`.
Native contract remains 165. Final-image corpus, Octane, cscript and
mishmashvm gates are still pending; the intermediate ECMA receipt is not a
substitute for them.

## Cross-host source builds and cscript, 2026-12-13

- Fresh js_min build: **104.71 s / 301616 KiB**, byte-identical to Node and
  genuine self-build. The preceding result was 105.34 s / 301136 KiB; no
  significant js_min time or memory change is established.
- Supplied Wine prefix runs **Microsoft Windows Script Host 5.7**.
- Fresh cscript source build: **590.689 s**, actual cscript process VmHWM
  **1088096 KiB**, maximum private resident **1076224 KiB**. All 589 samples
  have zero process/mapped swap; no guard failure. The final result includes
  the exit-boundary sample, superseding the slightly lower progress sample.
- Cscript Win32 packaging: **47.948 s / 58632 KiB** actual process VmHWM,
  zero process/mapped swap over 47 samples, no guard failure.
- All four fresh source hosts (Node, js_min, self-build, cscript) produce the
  exact snapshot SHA-256 above. Independent Node/cscript Win32 packaging also
  compares byte for byte: SHA-256
  `1c067f1c0a95feabb36c46db8d2ed1a10fb1cc3f5830645b6d7fe028ffc89143`.
  The cscript-produced executable prints `Hello, world!` under Wine.

The preceding recorded cscript source build took 629.682 s / 1179688 KiB
(contract 162), and the later contract-163 memory receipt was 1180088 KiB.
The present peak is lower, but these are historical comparisons, not adjacent
controlled proof of the allocator change's effect on WSH. No default heap
maximum, snapshot policy, generated kernel or host memory adapter changed.
Raw receipts use `artifacts/pool-cscript-{build,package}.*`. Final-image ECMA
and Test262 are now running serially; Octane/mishmashvm remain pending.

Host-memory caveat: the cscript guard measures the selected process and its
mappings, not all processes. Global swap was zero before the build and about
232 MiB afterwards; a read-only process audit found swapped desktop/background
services, not cscript. Minimum host available memory during construction was
1018776 KiB. Therefore the measured cscript peak is resident (no hidden
selected-process swap), but this is **not a host-wide swap-free run**. No swap
settings were changed or pages forcibly flushed. Subsequent heavy jobs remain
serial, with ample available memory; retain this qualification in comparisons.

## Final-image ECMA

Full UTC ECMA passes **1102**, fails **227** (including **19 timeouts**),
with **four configured skips and zero unrun** across 1333 files. Exact
per-filename comparison against `function_arguments162_2026_12_11` finds no
lost/gained passes, changed statuses or missing files. Node parity remains
1068 common / 150 Node-only / 34 guest-only passes; this cleanup adds no
language-feature passes.

Elapsed **498.12 s**, harness 497667.231 ms, peak **250196 KiB**, versus
shared-walker 503.30 s / 250196 KiB. This is approximately unchanged, not a
large ECMA speedup. The owner-only intermediate's 266548-KiB peak is not
present in the final pool run. Test262 is now running; other gates remain
as explicitly pending above.

## Final-image Test262

Full imported subset: **3292/3292 pass**, zero failures, timeouts or unrun
tests. Elapsed **335.22 s**, harness 334685.176 ms, summed test time
316990.994 ms; peak **214428 KiB**. The preceding shared-walker image took
334.25 s / 230600 KiB. Elapsed time is essentially unchanged (+0.3%), with
**16172 KiB less peak RSS (7.0%)** in these serial runs. The peak is close to
the earlier retained control's 214028 KiB. This addresses the reproduced
Test262/frontend peak increase in the observed workload; it is not proof of
a universal 16-MiB saving for arbitrary programs. The implementation removes
an allocation source and preserves allocation order; the precise mapping
from changed compiler frames/allocations to GC peak thresholds is not fully
attributed. No GC trigger, heap growth policy or default maximum changed.

Both core hosts, debug identity, application/program gates and full-stock
Octane are now queued serially. Mishmashvm is still pending. Receipts:
`artifacts/pool-{ecma,test262}.{log,time}`.

## Completed core/debug/application gates

The serial queue completed before the quota interruption; finished receipts
were reviewed after restart, not rerun merely because the host restarted.
Both full Node/js_min core runners pass, including actual i386 fixtures in
both operand modes, command-line load/eval/FFI/CommonJS and multiplexed
contexts. Both emit the 15-program / 324-assertion suite completion marker.

Optimized and -O0 debug checks preserve all native machine bytes: 835765 and
566147 bytes respectively, with 378 canonical functions. DWARF output hashes
remain `333eeb4101a819a1f329dbf1e256afc38802769a3314a4083bce7a2031d42cd8`
and `b5b21cc2d50f3bf367e1423266f3d50308ab0019dcc4022670391aacfb646b19`.

All **22 application outcomes** and **14 program outcomes** pass across the
snapshot and executable launchers, with actual packaging inputs absent for
executable phases. Coverage includes demos 1--8 and demo8 garage/free-drive
transitions, HTTP/binary/HEAD handling, raw FFI, self-hosted frontend/file
compilation, native dependency compilation, runner I/O and multiplexed
contexts. The program matrix includes bounded structural GC in both launch
modes. These are bounded interactive checks, not long soak tests. Receipts:
`artifacts/pool-core-both.log`, `pool-debug.log`, `pool-apps/results.json`,
and `pool-programs/results.json`.

## Full stock Octane

All **15/15** groups complete with version-9 scores and zero process exit
status, in fresh serial Linux standalone processes at the default maximum.
No quick mode, modified benchmark, skipped RegExp, or enlarged heap. Actual
packaging input paths are absent. Total process wall time: **1155.27 s**.

| Group | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| Richards | 98.9 | 3.35 | 23680 |
| DeltaBlue | 105 | 3.40 | 54784 |
| Crypto | 191 | 23.43 | 37120 |
| RayTrace | 244 | 11.37 | 59008 |
| EarleyBoyer | 467 | 25.70 | 59008 |
| Splay | 747 | 3.91 | 383104 |
| NavierStokes | 268 | 10.27 | 27520 |
| PdfJS | 1126 | 16.95 | 103460 |
| Mandreel | 329 | 120.26 | 493132 |
| Gameboy | 861 | 15.91 | 75520 |
| CodeLoad | 96.8 | 30.86 | 59136 |
| Box2D | 409 | 14.19 | 58880 |
| zlib | 547 | 279.92 | 60288 |
| Typescript | 1343 | 105.93 | 292448 |
| RegExp | 3.37 | 489.82 | 59136 |

Relative to the preceding root-scope full sweep, no group loses correctness.
Scores are higher except Typescript (1343 versus 1346, about -0.2%); its peak
falls from 308876 to 292448 KiB. Mandreel falls from 509484 to 493132 KiB.
The broad score increase is **not attributed wholly to this cleanup**:
these are serial historical/session comparisons, not adjacent randomized
controls. The confirmed algorithmic change is scratch ownership/pool reuse,
not an altered native interpreter, benchmark workload or GC policy. Raw
receipts: `artifacts/pool-octane-GROUP.{log,time}`.

Mishmashvm clean bootstrap and SDL/input validation is the remaining gate.

## Mishmashvm progress after restart

Clean Linux SpiderMonkey reference: **16.184 s**, all eight golden hashes
match. Clean Linux guest: **238.031 s** (process 238.09 s), peak **229820
KiB**, all four in-tree OK lines and all eight golden hashes. Every output
also compares byte for byte with the fresh Linux reference. The unmodified
bootstrap runs in the original checkout with default maximum; only the eight
generated outputs are moved recoverably before each run. Receipts:
`artifacts/pool-mishmash-linux-{reference,guest}/`.

### Windows reference-label correction

The pre-existing Windows shell has SHA-256
`3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c`,
length 7622656 bytes. It embeds GuestVMCompiler and the source definition of
interpreterKernel: it is an older guest executable, **not SpiderMonkey**.
Historical reports calling that exact hash the original/reference shell must
not be interpreted as an independent SpiderMonkey performance reference.
The current `pool-mishmash-win-reference` receipt was started before this
identification and will be classified as a **pre-existing-shell control**.
Do not silently relabel it a fresh SpiderMonkey run.

A genuine SpiderMonkey executable is available from the already supplied
local `jsshell-win32.zip` (4705792-byte js.exe); it will receive its own clean
reference run. No download, alternate workspace or application source edit
is involved. Temporarily substituted shells must restore the exact original
3222fb8b bytes/mode/timestamp, even though those original bytes are not SM.

## Final mishmashvm results

- Pre-existing-shell Windows control: **266.303 s**, eight golden hashes pass.
  This is the older guest described above, **not a SpiderMonkey timing**.
- Fresh cscript-built Windows guest: **272.975 s**; actual js.exe high-water
  and maximum aggregate selected RSS **224416 KiB**, 15 sequential selected
  processes, zero process/mapped swap and no guard failure. Minimum host
  available memory **1685908 KiB**. All eight objects match goldens and compare
  byte for byte with the fresh Linux guest.
- Genuine Windows SpiderMonkey from the supplied local ZIP: **27.585 s**,
  all eight golden hashes and byte-identical output to the Windows guest.
  Reference executable SHA-256:
  `e0ea478780584e2ef1c862af07a21a845dd8ff6d10faef699afa80e324c415c5`.
  Receipt: `artifacts/pool-mishmash-win-sm-reference/`.
- Linux guest test(0): normal zero exit with `Hello world 100` output.
- Linux guest test(16): SDL window identified by its actual PID, movement
  right/up plus undo/reset/i injected through the existing X11 driver,
  corresponding keydown/up markers and subsequent FPS lines observed, normal
  WM_DELETE_WINDOW close with zero exit. Receipt prefix:
  `artifacts/pool-mishmash-linux-test16`.
- Windows guest tests(2)/(16): existing bounded supervisor passes input,
  continued rendering, and normal close with zero exits, **23.008 / 32.819 s**.
  Test(16) includes right/up/z/r/i and subsequent FPS output. Original shell
  restored. Receipt: `artifacts/pool-mishmash-win-sdl-ready/result.json`.

The first Windows SDL attempt exited before window creation because the
external application's configured temporary directory in /dev/shm had been
removed by reboot. Its explicit unwritable-tmpdir message is preserved in
`pool-mishmash-win-sdl/`; the configured directory was recreated and the
unchanged application/VM passed the repeat. This is a setup failure, not a
hidden passing run or a VM fix. No application source or configuration was
edited. These are bounded SDL checks, not exhaustive mishmashvm demo coverage
or a physical Windows test.

Both bootstraps use the original checkout, clean the exact eight outputs
recoverably, and use the default heap maximum. No hash inconsistency occurred.
The external tracked worktree remains clean. The exact pre-existing Windows
shell was restored and compared after both substitutions and SDL validation.
Post-execution image hashes are unchanged:

- Linux executable: `e0ed20a0f622a0cd51ce53e106cd5358856b2ea7406695a2aad026c18638ae8e`.
- Node/cscript PE: `1c067f1c0a95feabb36c46db8d2ed1a10fb1cc3f5830645b6d7fe028ffc89143`.
- All four source-built snapshots retain the `6a81f204` hash above.

## Acceptance summary and limits

No lost baseline corpus passes, Octane correctness failures, debug identity
changes, bootstrap object differences or reproduced demo regressions were
found. ECMA still has its documented 227 failures/four configured skips;
this is not full ES5.1 compliance and adds no language-feature passes.

The algorithm removes per-nested-statement scope calls, one scratch array,
and per-root pop/push release work while preserving reuse order. Observed
self-build CPU (user + system) falls from **86.18 to 84.15 s**, wall time
86.59 to 84.34 s, with peak 256956 to 239560 KiB. Test262 time is unchanged
with 16172 KiB less peak; full ECMA time/RSS is approximately unchanged.
No significant js_min build regression is observed. Node build time varies
5.94 to 6.03 s, with lower peak in the new run; no significant speed claim.
The full-stock score comparison is session-separated, and the precise GC
threshold attribution of the RSS peaks remains open. No unrelated tuning,
moving collector, threads, benchmark branches, C/demo/corpus changes, network
downloads or generated tracked artifacts were introduced.
