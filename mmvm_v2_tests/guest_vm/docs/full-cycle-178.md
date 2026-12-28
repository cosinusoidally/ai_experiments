# Contract 178: cache-first lookup and acceptance

Started 27 December 2026. This continues the compatibility/index work without
promoting [contract 176](full-cycle-176.md) or [contract 177](full-cycle-177.md)
to full acceptance. External tests, demos, limits and default skips are unchanged.
All heavy jobs run serially; generated receipts stay under `artifacts/`.

## Lookup correction

Prototype lookup formerly prepared an optional index before trying positive
slot hints. That added work even for an already valid inherited hit, and the
following ordinary lookup could prepare the same index again. The common
cached lookup now receives the role's explicit minimum threshold and probes
hints first. Index preparation occurs only on a miss through the shared
indexed fallback. The ordinary/prototype thresholds remain 32/four; no new
negative cache, builtin identity case or extra object-layout field is added.

The shared owner-resolver factory composes an initial-own lookup with one
ancestor traversal. Portable lookup similarly tries its guarded cached entry
before preparing an index after a miss. The composition is ordinary JS,
with named kernel dependencies, not special compile-time local-variable
semantics. Both backends compile the same algorithm.

## Completed working-point checks

- Node core: 15 programs / 376 assertions, passing.
- Direct standalone object integration passes with its packaging input
  renamed away, including native-shaped guest-builtin getters/setters,
  recompilation, replacement callbacks and indexed mutation.
- Structural GC: 24 rounds / 30 audits, 169327 edges, 425 property-index and
  57 binding-index audits, 86 embedding collections; maximum bump 515664
  under the unchanged 8 MiB cap.
- Adjacent same-session heavy lexical control, unchanged
  `ch07/7.8/7.8.5/S7.8.5_A1.1_T2.js`: old contract-172 image **61558.944 ms**,
  current image **61414.813 ms**, both passing. This pair is effectively flat.
  The preceding 70492.488 ms current-image sample remains recorded, rather
  than silently discarded or mixed into an adjacent comparison.

Receipts: `parity178-node-core-fixed.log`, `parity178-direct-objects.log`,
`parity178-gc.log`, and `parity178-heavy-{old-control,fresh}.{log,time}`.
The paired command walls are 80.14/80.68 seconds and peak RSS 140892/154676 KiB;
the complete-process peak is higher, not claimed as memory parity from the
matching execution times. An initial graph-arity check caught two missed
internal callers during the explicit-threshold refactor; corrected core runs
are the accepted working-point receipts.

## Completed source-build identity

Node, js_min, genuine Linux-self and Microsoft cscript source builds produce
identical normal snapshots, SHA-256
`d4e5064956ec93a7513d53ca2ec415c366ecb698b7f5fd97d6422ac4937df773`.

- js_min: 100.09 s / 299808 KiB peak RSS, existing binary with library path set.
- Linux-self: 91.44 s / 233128 KiB.
- Adjacent contract-175 rebuild of the same current sources: 87.77 s /
  233680 KiB, identical bytes. Current wall time is about 4.2% higher; memory
  is essentially flat. This is retained as a performance concern, not called
  source-build parity.
- Microsoft cscript 5.7: 637.994 s, source RSS-plus-swap peak 1111480 KiB,
  helper 20876 KiB, simultaneous aggregate 1132356 KiB. All observed target
  swap is zero, no guard failure. Peak is effectively unchanged from contract
  176's 1112324 KiB and 0.82% above completed contract 172's 1102420 KiB.
  Time is higher than contract 176's 600.998 s, and close to contract 172's
  633.068 s. These different-source/run observations do not establish a build
  speedup. Both earlier receipts remain rather than selecting one silently.

Receipts: `parity178-{jsmin,self}-build.*`, `parity178-control-self.*` and
`parity178-wsh-build.{log,result.json,memory.jsonl}`. Windows-self and cscript
PE packaging identity also pass: cscript packaging takes 54.855 s, aggregate
peak 79272 KiB, zero swap, and its PE is byte-identical to Node's. Windows-self
produces the common snapshot in 95.34 s / 262748 KiB GNU-time peak. All five
source-build hosts agree. The original packaging input was renamed before
executable execution. No generated output is checked in.

The full serial two-launcher Linux queue completed on 27 December 2026 at
23:37 UTC with `accepted=true` and no unexpected outcomes. Receipts are under
`artifacts/cycle178/`, using disposable `artifacts/cycle178.snap` and executable
`artifacts/parity178.exe`. It checkpoints every job and removes the disposable
input before the executable half. Report source and executable hashes are
checked throughout; earlier-cycle completed receipts are not relabeled.

## Linux snapshot-loader queue

Hello, alternate, core (15 programs / 376 assertions), tokenizer,
language/object integration, GC workload, JSON and all eleven bounded
demo/server outcomes pass. Core costs **179.64 s / 344872 KiB**; this is
higher wall time than the earlier images, not silently called parity.

Full imported Test262 passes **3292/3292**, zero fail / timeout / unrun;
harness **384965.555 ms**, individual-test sum **357425.864 ms**. Correctness
passes, but whole-suite performance is not established by the isolated
heavy-file pair: full-run heavy timings are again around 71 seconds. A process
sample reports 99.4% CPU, with no cgroup throttling. Run an adjacent old-image
full-suite control before attributing the difference or claiming restoration.
Full ECMA completes **1153 pass / 176 fail (19 timeouts included) / four
configured skips / zero unrun**, harness **505617.405 ms**. Exact comparison
with the maintained contract-172 baseline finds five intended gains and
zero lost passes: conditional declarations, lastMatch, capture properties,
recompilation and legacy accessor definitions. Node overlap is 1120 common /
98 Node-only / 33 guest-only. Matrix column `snapshot178_2026_12_27` preserves
all filenames. Descriptor redefinition partition 4 passes in 4295.484 ms.
All fifteen stock Octane groups subsequently passed. Sources and images
remained fixed throughout the queue.

### Completed snapshot stock benchmarks

All fifteen groups pass. Historical comparison below uses the **snapshot
launcher** table in contract 172, not its executable table. These historical
runs are not adjacent controls; lower scores remain concerns, not attributed
automatically to either code or machine conditions. Splay/Mandreel combined
scores include latency, so score changes must not be equated with CPU changes.

| Group | Historical snapshot score | Current snapshot score | Current wall s | Current peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 103 | 95.6 | 3.51 | 23680 |
| DeltaBlue | 105 | 96.6 | 4.42 | 58624 |
| Crypto | 189 | 178 | 26.07 | 38016 |
| RayTrace | 245 | 220 | 12.51 | 58624 |
| EarleyBoyer | 461 | 438 | 28.02 | 58752 |
| RegExp | 3.05 | 3.10 | 530.17 | 59008 |
| Splay | 662 | 551 | 5.02 | 294656 |
| NavierStokes | 251 | 247 | 11.16 | 27520 |
| PdfJS | 985 | 993 | 19.74 | 105500 |
| Mandreel | 338 | 304 | 140.09 | 376580 |
| Gameboy | 914 | 812 | 17.14 | 65024 |
| CodeLoad | 102 | 91.3 | 32.31 | 58752 |
| Box2D | 424 | 365 | 15.81 | 58880 |
| zlib | 575 | 520 | 294.23 | 60032 |
| Typescript | 1304 | 1203 | 118.21 | 270992 |

An earlier progress message compared current RegExp 3.10 with historical
**executable** 3.24; that was the wrong launcher baseline. The correct
historical snapshot 3.05 is retained here. Other slower observations still
need matched same-launcher controls before any performance-parity conclusion.

The genuine snapshot-launcher source rebuild also passes its SHA-256 check.
The supervisor then deleted `artifacts/cycle178.snap` and completed executable
acceptance with that source absent. Receipts remain under `artifacts/cycle178/`.

### Completed executable half

With the disposable snapshot absent, executable hello, alternate, core
(15 programs / 376 assertions), tokenizer, language/object, GC workload,
JSON and all eleven bounded application outcomes pass. Full Test262 passes
**3292/3292**, zero fail / timeout / unrun, harness **366290.423 ms** and
individual-test sum **342450.506 ms**. Full executable ECMA also completes:
**1153 pass / 176 fail (19 timeouts included) / four configured skips / zero
unrun**, harness **523558.298 ms**. Every one of 1333 filename statuses matches
the snapshot half exactly; five intended gains and zero lost baseline passes.
Matrix column `standalone178_2026_12_27` preserves the independent receipt.
All fifteen executable stock Octane groups and the genuine source rebuild
also pass. The rebuilt snapshot has the expected SHA-256 above. The disposable
input snapshot remains absent, and the executable hash stayed unchanged.

Executable scores, recorded independently rather than inferred from the
snapshot half:

| Group | Executable score |
| --- | ---: |
| Richards | 91.4 |
| DeltaBlue | 92.6 |
| Crypto | 167 |
| RayTrace | 216 |
| EarleyBoyer | 409 |
| RegExp | 3.04 |
| Splay | 660 |
| NavierStokes | 242 |
| PdfJS | 952 |
| Mandreel | 320 |
| Gameboy | 836 |
| CodeLoad | 93.8 |
| Box2D | 372 |
| zlib | 526 |
| Typescript | 1287 |

These establish correctness, not performance parity. Fresh same-launcher
controls are still required to distinguish runtime regressions from variation
between historical runs. The report's `accepted` field describes the queue's
correctness/baseline checks, not the remaining platform gates or CPU target.

### Adjacent executable performance controls, 28 December

Using the retained contract-172 executable and current contract-178 executable
on this session, running one stock benchmark at a time:

| Group | Old score | Current score | Old/current wall s | Old/current peak RSS KiB |
| --- | ---: | ---: | --- | --- |
| Richards | 84.6 | 82.3 | 3.51 / 3.30 | 23552 / 23808 |
| Box2D | 345 | 369 | 16.82 / 15.69 | 58880 / 59008 |
| CodeLoad | 101 | 102 | 29.72 / 29.30 | 75520 / 59136 |
| zlib | 545 | 559 | 281.08 / 274.05 | 60416 / 60544 |

Richards score is about 2.7% lower, Box2D about 7% higher, CodeLoad about 1%
higher and zlib about 2.6% higher. Both full stock zlib runs complete normally.
The old control is
itself slower than its historical score, so historical differences alone
cannot be attributed to the implementation. These four pairs do not establish
suite-wide parity; all results and their limitations are retained. Receipts:
`parity178-paired-{richards,box2d,codeload,zlib}-{old,new}.{log,time}`.

A fresh full contract-172 executable Test262 control also passes **3292/3292**:
harness **354810.422 ms**, summed tests **331674.582 ms**, wall **355.36 s**,
peak RSS **228292 KiB**. The completed current executable run is **366.90 s** /
**199192 KiB** (harness 366290.423 ms), about **3.2% slower** and **12.7% lower
peak RSS** in these samples. They use the same launcher type and unchanged
harness, but are not an immediately alternating or statistically repeated
pair; no exact parity or universal memory improvement is claimed.

The four dominant lexical files total **274412.215 ms** on this old control
and **279818.016 ms** on current, about 2% higher. Individual files vary both
ways: the old full-suite first file takes 73218.413 ms versus current
69424.443 ms, while the earlier isolated old/current pair is approximately
61 seconds each. Thus isolated-file timing cannot establish full-suite cost,
and the large full-versus-isolated difference is not unique to the new image.
Receipt: `parity178-full-test262-old-control.{log,time}`. No current-image full
suite was repeated just to obtain this old-image control.

## Completed integration gates, 28 December

On 28 December the additional seven-program matrix passes on both launchers
(14 outcomes), with its disposable snapshot deleted before the executable half.
This covers structural GC, raw FFI, self-hosted frontend and net.js compilation,
native compiler dependencies, demo8 runner I/O and the three-context demo.
Both structural audits report 30 audits / 169327 edges / 425 property indexes /
57 binding indexes / 86 embedding collections and maximum bump 515664 bytes
under the unchanged 8 MiB cap. Receipts: `artifacts/programs178/results.json`.

Both full Linux launcher queues and the platform/application gates below are
complete for this image. Additional adjacent performance controls are being
collected; correctness acceptance must not be read as suite-wide CPU parity.

On 28 December, the Linux executable passes large binary file I/O
(`read`/`write`/`fread`/`fwrite`, aligned and interior spans), all 6854 native
socket-boundary checks, shell/ctypes integration and 106 HTTP checks each for
explicit loopback/default all-interface binds. Wine passes hello, shell/ctypes
and the same two 106-check HTTP variants. The PE structural reader passes all
17 checks including unchanged embedded snapshot bytes and the intended DLL
imports. Receipts: `parity178-native-{file,network}.log`,
`parity178-{linux,wine}-shell.log`, `parity178-{linux,wine}-web{,-all}.log`.
The five intended ECMA gains also pass individually under Wine (five executed,
zero fail / timeout / skip); receipt `parity178-wine-ecma-gains.log`.

All **61 ELF/launch checks** pass, including identical packaging through Node,
js_min, snapshot-loaded and generated-executable hosts; normal js_runner loading,
symbols, nested error locations, heap flags and no-clobber publication. The
raw Windows MSVCRT packager also passes, explicitly rejects an existing output,
and produces an executable byte-identical to Node's PE. Receipts:
`parity178-elf-check.log` and `parity178-crt-check.log`.

Full Windows Test262 under Wine completes **3292/3292**, zero failures,
timeouts or unrun tests. Harness **365505.163 ms**, summed tests **336283.270 ms**,
process wall **366.18 s**, GNU-time peak RSS **214908 KiB**. A live lexical-group
sample reports zero process swap. This is a fresh current-image Windows run,
not an inherited Linux result; receipts `parity178-wine-test262.{log,time}`.

The clean original-tree Linux mishmashvm bootstrap passes in **247.626 s** at
the default heap maximum. All eight generated outputs match the established
golden hashes, including both `tcc_boot3.o` generations. The supervisor moved
only its eight known generated outputs aside, retained before/after receipts,
and made no application source/configuration edits. Receipt:
`artifacts/parity178-mishmash-linux/result.json`. The existing configured
temporary directory was recreated after reboot.

The clean original-tree Windows bootstrap also passes in **265.803 s**, using
the original `bootstrap.bat` and default heap maximum. All eight outputs match
the goldens and compare byte-for-byte with the Linux run. The supervisor
confirms `shellRestored=true`; the original jsshell executable's bytes, mode
and timestamps are restored. Receipt:
`artifacts/parity178-mishmash-wine/result.json`.

Bounded SDL acceptance also passes independently: Linux test(0) **5.881 s**
and test(16) **31.430 s**; Wine test(2) **23.096 s** and test(16) **31.528 s**.
Both test(16) runs acknowledge right/up/z/r/**i**, produce another FPS report
after the final key, and exit zero after a normal close. The Wine supervisor
reports `shellRestored=true`; the restored shell hash is independently checked.
The application checkout remains clean. Receipts:
`artifacts/parity178-sdl-{linux,wine}/result.json` and their input/render logs.

## Disposition, 28 December 2026

The compatibility/index batch's correctness validation is complete: both Linux
launchers, exact ECMA passing-set comparison, all fifteen stock Octane groups,
Wine Test262 and focused gains, five-host build identity including cscript,
structural GC, bounded demos/programs, I/O/networking, packaging and both clean
application bootstraps/SDL inputs pass their stated gates. Five intended ECMA
gains and zero lost baseline passes are retained in the filename matrix.
No demo, external corpus, application source, default skip or limit was changed.
Normal snapshot bytes remain fixed throughout acceptance. Historical debugger
consumer checks are not relabeled as fresh current-image checks.

Performance is qualified rather than declared identical: the fresh controls
are mixed to positive for the four stock groups above, with a roughly 3.2%
Test262 wall-time cost and an earlier roughly 4.2% same-source self-build cost.
Neither historical score differences nor these single samples justify hiding
the costs or claiming a universal speedup. Generated receipts remain ignored;
only implementation and human-readable documentation are checked in.
