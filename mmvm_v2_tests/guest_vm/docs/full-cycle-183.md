# Contract 183: Date validation

Started 30 December 2026. **In progress**, not complete acceptance.
The implementation/design and intermediate images are described in
[basic Date bring-up](date-basic-bringup.md). Earlier contract-182 results and
earlier contract-183 candidate results are not relabeled as this image.

## Frozen source and image

- VM source through `dde0e86`: private Date arithmetic/parser primitives,
  distinct locale built-ins and the existing integration workload's
  application-mutation scenario. `01ce195` separates the numeric Date kernel.
- `66e9371` fixes only the serial test supervisor's executable-only setup.
  It records the disposable input hash, removes that input before testing and
  supports resumption without recreating the input. No VM code changes.
- Snapshot SHA-256:
  `38b077fb2c2dc9cc7607374d37f3bb6b4661d85d25b04643670585edf88271a4`.
- Executable SHA-256:
  `32accc2d328885b26736c38e56d113949212ff17116a40863c0e1ecc2fa25b46`.
- Numeric kernel: **864488 x86 bytes**, unchanged byte-for-byte by the
  extraction/private-library corrections relative to the corrected pre-split
  contract-183 image. This is not identity with contract 182's older kernel.
- Native contract 183 / standalone format 2, normal optimization and default
  heap maximum. No corpus, demo, C source, default skip or watchdog changes.

## Serial executable acceptance

Command from `mmvm_v2_tests`:

```sh
node guest_vm/tools/validate_snapshot_exe_suites.js \
  artifacts/date183-exe-accept.snap artifacts/date183-private.exe \
  artifacts/date183-exe-cycle --phase exe \
  --ecma-baseline artifacts/date183-validation-baseline.tsv \
  --ecma-baseline-column standalone182_2026_12_29
```

The input was a disposable copy of the frozen image. It was removed before
the first executable test, not after starting the tests. The archived seed is
retained separately for identity comparisons. The baseline TSV is an immutable
copy, so later matrix updates cannot change the run's baseline hash. Reinvoking
the same command resumes its saved report; do not recreate the removed input.

Completed gates so far:

- Hello and arbitrary alternate program: pass.
- Core: **15 guest programs / 376 recorded assertions**, plus existing
  integration, embedding, heap and kernel checks; **170.67 s / 332708 KiB**.
  This includes the new Date mutation workload in its portable/native modes.
  Prior complete executable core was 160.91 s / 362260 KiB: this unpaired
  sample takes 6.1% longer and uses 8.2% less peak RSS, not a neutrality claim.
- Tokenizer, standalone language and object integration: pass.
- Native GC workload: 24 rounds, pass. JSON runner: 12/12, pass.
- Bounded application matrix: **11/11**, all eight X11 demos and net.js,
  node_web.js, node_hello.js. **80.390 s** overall. This is a bounded
  correctness/smoke check, not sustained FPS or long-duration GC acceptance.
- Imported Test262: **3292 pass / zero fail / zero timeout / zero unrun**.
  Harness 356277 ms, summed tests 327942 ms, process **356.85 s / 215532 KiB**.
  No instruction-limit or strict/sloppy-policy changes.

Full ECMA completes with **1225 pass / 104 fail (19 watchdog timeouts) /
four existing skips / zero unrun**, harness 483256 ms. Exact filename
comparison finds **72 gains and one lost baseline pass**: dictionary-redefinition
partition 6 exceeds the unchanged watchdog. This result is preserved in
matrix column `standalone183_private_2026_12_30`; it is not changed into the
earlier candidate's 1226/103 outcome. Node overlap is 1191 common / 27 Node-only /
34 guest-only. Adjacent controls below reproduce the watchdog loss.
Strict zero-lost-pass acceptance is not met yet.

All fifteen stock Octane groups pass with the input snapshot absent. Genuine
source rebuilding also passes: **95.06 s / 238556 KiB**, producing snapshot
SHA-256 `38b077fb2c2dc9cc7607374d37f3bb6b4661d85d25b04643670585edf88271a4`,
bit identical to the Node-built reference. It loads and executes the builder
sources; it does not copy the input image.
`results.json` / `progress.log` under `artifacts/date183-exe-cycle` are the
resumable raw record. A completed stock benchmark does not override the ECMA
baseline watchdog loss. The completed supervisor reports **accepted=false**
with exactly that one unexpected result; overall acceptance is outstanding.

### Stock Octane executable measurements

Unchanged upstream default work, separate serial processes and diagnostics
enabled. Previous scores are from the contract-182 executable report, not
adjacent matched controls. No current Node comparison is inferred.

| Group | Previous score | Current score | Current wall s | Current peak RSS KiB |
| --- | ---: | ---: | ---: | ---: |
| Richards | 99.0 | 100 | 3.38 | 24192 |
| DeltaBlue | 103 | 103 | 3.41 | 54528 |
| Crypto | 188 | 191 | 23.40 | 37632 |
| RayTrace | 232 | 236 | 11.70 | 59136 |
| EarleyBoyer | 459 | 467 | 25.60 | 59264 |
| RegExp | 3.24 | 3.32 | 493.87 | 59264 |
| Splay | 578 | 610 | 4.58 | 295296 |
| NavierStokes | 257 | 264 | 10.44 | 27776 |
| PdfJS | 1027 | 1047 | 18.96 | 105784 |
| Mandreel | 347 | 357 | 120.03 | 377148 |
| Gameboy | 898 | 910 | 15.16 | 57600 |
| CodeLoad | 101 | 102 | 29.23 | 59136 |
| Box2D | 407 | 426 | 13.54 | 59008 |
| zlib | 582 | 575 | 266.23 | 60416 |
| Typescript | 1181 | 1335 | 106.40 | 290732 |

Fourteen scores are equal or higher; zlib is 1.2% lower (1.3% longer wall
time). This single unpaired comparison does not establish a material CPU
regression or a general speedup. Typescript's peak RSS rises from 270920 to
290732 KiB, about 7.3%; Mandreel falls from 393552 to 377148 KiB, about 4.2%.
These memory differences remain visible rather than being hidden by passing
scores. Raw receipts are `exe-octane-NAME.log` and `.time.json` in the run
directory.

## Dictionary watchdog investigation

After the stock queue finished, the ordinary unchanged ten-second runner was
run serially on the old and current executable, selecting the exact lost file:

- Contract 182: **PASS, 9712.911 ms**, process 32.63 s / 179756 KiB.
- Contract 183: **TIMEOUT, 10026 ms**, process 33.82 s / 198588 KiB.

Receipts are `date183-dictionary-{old,new}-serial.{log,time}` in `artifacts/`.
This reproduces the loss; it is not dismissed as noise or changed to a pass.
Two earlier accidentally overlapping control starts were terminated and are
not timing evidence; only the explicitly serial receipts above are used.

The existing counted, in-process diagnostic completes the same unchanged
workload on both images: **154844078 measured instructions**, 154844079 in
the final test result. Old/current native execution totals are 8868.026/8917
ms (about 0.6% apart); total diagnostic calls are 13304.833/12853 ms. Current
has 19 collections versus 23, but grows its embedded heap to 128 MiB rather
than 64 MiB. These instrumented, non-fork measurements cannot replace the
default-worker timeout, and do not establish the cause of its difference.
Receipts: `date183-dictionary-profile-{old,new}.{log,time}`.

A small successful-intrinsic early-return experiment was also built and
measured, but still timed out; a diagnostic worker with the existing longer
diagnostic watchdog completed in 10659 ms. It did not demonstrate a useful
gain and was not retained in source. Its temporary contract-184 image is not
a release or an accepted validation image. The Date implementation remains
contract 183 with the hashes recorded above. Further allocation/worker-path
profiling is required; no threshold, test or timeout workaround is applied.

## Other completed checks and limits of their scope

Fresh Node core passes all 15 programs / 376 recorded assertions. Fresh
standalone object integration passes with the actual packaging input pathname
absent. The old pre-fix image fails the distinct-locale-function check; new
Date primitives continue to work with public String/Number, character methods,
Function.call, Date.getTime/now and Math.floor/abs temporarily replaced.
The workload restores mutations in finally. It checks Date.toJSON during the
mutation and ordinary JSON.stringify afterwards, not unrelated JSON hardening.

The final image's additional program matrix also passes **7/7 through the
snapshot loader and 7/7 through the executable**, 54.932/54.524 s respectively.
The supervisor deletes its disposable snapshot before the executable half.
Each structural GC run finishes 30 audits / 169327 checked edges / 425
property-index audits / 57 binding-index audits / 86 embedding collections,
with maximum observed bump 515664 bytes under an 8388608-byte cap. Other
programs cover raw FFI file access, self-hosted frontend and net.js compilation,
native dependency compilation, demo8 runner I/O and multiplexed contexts.
Receipts: `artifacts/date183-private-programs/` and its supervisor log.

The earlier module image, before the final private-character/locale fixes,
passes Node/js_min/Linux-self/Microsoft-cscript snapshot identity and
Node/cscript Win32 executable identity. Its cscript source peak RSS-plus-swap
is **1127716 KiB + 0**, about 1% above the previous sample; packaging is
**59060 KiB + 0**. Those are useful checkpoint results, **not** final-source
Windows/cscript acceptance. Current-image fresh js_min now also produces the
exact snapshot above: **112.11 s / 383368 KiB**, with the existing binary and
its normal library path. This confirms Node/js_min/Linux-self identity for
the final image, not cscript identity. Fresh cscript, Win32 self and application
bootstrap checks still need to complete.

A separate, unretained builder experiment released completed members' parsed
kernel syntax during lowering, through an opt-in consuming transaction. It
preserved all 864488 x86 bytes and produced identical Node/js_min candidate
snapshots, but its js_min result was **107.60 s / 390896 KiB**, versus the
retained source's 112.11 s / 383368 KiB. The faster single sample did not solve
the RSS regression; the additional option and consuming behavior were removed.
Receipts: `date183-owned-syntax{,-jsmin}*`. These candidate hashes are not the
retained image's validation identity. No speculative ownership mode remains
in the compiler API.

The module extraction's source/debug check passes both optimization policies:
394 canonical functions and unchanged default/O0 kernel instructions. A
read-only process-profiler correction supports non-page-aligned calloc heaps
without changing aligned mmap accounting or VM execution.

## Known qualifications and remaining work

- Initial complete contract-183 ECMA gained **72 passes, zero lost passes**:
  1226 pass / 103 fail (18 timeouts) / four existing skips. Node overlap was
  1192 common / 26 Node-only / 34 guest-only. The current image's full run is
  has the separate 1225/104 result above; do not replace its watchdog loss
  with the earlier image's passing result.
- Date remains fixed-UTC. Real timezone/DST and remaining Unicode work are
  not brought up here. The first Date candidate's bare `Date()` regression
  was fixed before the final image; current imported Test262 is fully green.
- The old js_min host's source-build peak rose from roughly 288 MiB to
  roughly 375 MiB (294880 to 383596 KiB). Same-boot controls reproduce the
  increase. The resident guest heap near the peak is only about 7.3 MiB;
  most RSS is outside it,
  during host compilation. **This build-host memory regression remains open.**
  The module split is a clearer ownership boundary, not a claimed RSS fix.
  Standalone rebuild RSS stays near 232 MiB (about 237000 KiB). No forced host
  collection, guest GC-policy change, madvise or allocation-padding workaround
  is used to disguise the difference.
- The stock-score/performance comparison above is not a matched control.
  Passing conformance does not imply performance parity.
- Final source-build identity, platform checks and clean Linux/Windows
  mishmashvm bootstraps/SDL input validation remain pending for this image.

No full-cycle completion or universal no-regression claim is made yet.
