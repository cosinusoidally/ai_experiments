# Contract 201: end-to-end validation, 2 January 2027

VM source `d7ccd6c`. Both Linux launchers ran the complete serial selection
in `validate_snapshot_exe_suites.js` (local receipt
`artifacts/c201-linux/results.json`). The supervisor removed the input
snapshot before starting executable tests. Each launcher rebuilt the same
snapshot from source. SHA-256:

- Snapshot: `fffa7dcdd024ef9e54f2a1c82eba9b5ba338cf343e525a87928a74a8d7bd040a`.
- Linux ELF: `0e4fe21d048a84461fc51f66e68f318a8d9bc8a8a6fcbd883a5e88e5150e24e6`.

**The supervisor returned accepted=false.** Only the two ECMA comparisons
failed. The supplied control still included the old outcomes of eight now
excluded DST cases. Applying those exclusions to the preceding 15-second
control gives 1234 passes, six failures and 93 skips. Both runs agree on all
1333 files: **1235 pass, five fail, 93 skip, zero timeouts or unrun**.
The only change within scope is a pass for `ecma_3/Exceptions/15.11.5.js`.
See [the per-file matrix](../../ECMA_TEST_RESULTS.tsv); no reruns or changes
to the raw verdicts. Remaining failures:

- `ecma/Date/15.9.4.2-1.js`
- `ecma/String/15.5.4.11-3.js`, `-4.js`, `-6.js`
- `ecma_5/misc/unicode-identifier-1d17.js`

## Linux

Both Test262 runs passed all 3292 tests. Core covers 15 guest programs
and 376 assertions plus integration checks. Apps are bounded checks of
demos 1–8 and three servers, not endurance or visual-quality tests.
Times are process wall seconds; RSS is peak KiB.

| Check | Snapshot s | RSS | ELF s | RSS |
| --- | ---: | ---: | ---: | ---: |
| hello | 0.02 | 17792 | 0.01 | 18048 |
| alternate | 0.01 | 17792 | 0.01 | 18176 |
| core | 168.21 | 269528 | 170.53 | 269600 |
| tokenizer | 0.55 | 25344 | 0.5 | 25472 |
| language | 4.99 | 52864 | 5.1 | 52992 |
| objects | 0.3 | 25856 | 0.3 | 26112 |
| gc | 0.9 | 20608 | 0.86 | 20736 |
| json | 0.32 | 24832 | 0.25 | 25216 |
| apps | 79.35 | 65664 | 80.09 | 61184 |
| test262 | 321.47 | 231160 | 311.66 | 216420 |
| ecma | 331.51 | 250984 | 325.25 | 250768 |
| self-build | 98.47 | 200460 | 97.38 | 200660 |

## Stock Octane

15/15 groups on each path, one serial sample each. Scores are the runner's
version 9 scores, not ratios of process times.

| Group | Snapshot score | s | RSS | ELF score | s | RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Richards | 97.6 | 3.36 | 24064 | 105 | 3.24 | 24448 |
| DeltaBlue | 96.9 | 4.42 | 59008 | 104 | 3.34 | 55168 |
| Crypto | 180 | 25.67 | 38528 | 190 | 23.44 | 37760 |
| RayTrace | 222 | 12.07 | 59008 | 237 | 11.64 | 59136 |
| EarleyBoyer | 441 | 28.63 | 59008 | 445 | 26.85 | 59136 |
| RegExp | 3.37 | 488.09 | 59136 | 3.38 | 485.77 | 59392 |
| Splay | 582 | 5.14 | 295296 | 683 | 4.91 | 295552 |
| NavierStokes | 253 | 10.87 | 27520 | 261 | 10.54 | 27904 |
| PdfJS | 1013 | 18.9 | 97776 | 1081 | 18.1 | 97992 |
| Mandreel | 343 | 120.69 | 383260 | 336 | 120.01 | 383532 |
| Gameboy | 897 | 15.28 | 57472 | 915 | 15.21 | 57728 |
| CodeLoad | 98.1 | 30 | 59136 | 99.4 | 29.94 | 59264 |
| Box2D | 443 | 13.18 | 58752 | 424 | 13.65 | 59264 |
| zlib | 575 | 266.41 | 60288 | 569 | 269.18 | 60544 |
| Typescript | 1383 | 103.88 | 290536 | 1382 | 103.4 | 290692 |

Compared with [contract 200](full-cycle-200.md), snapshot Mandreel took
120.69 vs 125.30 s, zlib 266.41 vs 264.28 s and self-build 98.47 vs
98.24 s. Snapshot Test262 took 321.47 vs 293.90 s, but the executable
took 311.66 s this cycle. These are individual observations, not a
controlled attribution to the constructor change. ECMA times are not
directly comparable across changes to exclusions and watchdog.

## Cross-host builds and packaging

The seven additional checks per Linux launcher passed (structural GC, raw
FFI, frontend, frontend net, native dependencies, demo8 I/O, contexts).
The reference Node snapshot compared byte-for-byte with both Linux
self-builds, a fresh js_min build (108.21 s / 279564 KiB), Microsoft
cscript 5.7 under 32-bit Wine and the Win32 executable rebuilding from
source (99.37 s / 221784 KiB as timed under Wine).

The Windows PE passed 17 structural checks. Node and cscript generated
identical executables, SHA-256
`8481819cd8676da399bf96dd94a5d013a84ae9d21e29ad30370acd8218d1acec`.
The input snapshot was moved away before Windows execution.

- Snapshot generation under cscript: 676.820 s, main-process high-water
  RSS 1118976 KiB, sampled aggregate RSS plus swap including conversion
  1139780 KiB. Compared with contract 200 (628.010 s / 1164560 KiB
  aggregate), this is about 7.8% longer and 2.1% less memory.
- PE packaging under cscript: 52.813 s / 80972 KiB aggregate.
- Neither measured workload used target swap or triggered the safety
  guards. Minimum host availability during snapshot generation was
  775796 KiB. Some host paging occurred; no sustained exchange was
  observed. Local receipts: `artifacts/c201-wsh.result.json` and
  `artifacts/c201-wsh-pe.result.json`. These sample actual cscript
  processes rather than reporting only the Wine launcher.

## Platform and integration results

The serial platform queue completed successfully (local log
`artifacts/c201-platform.log`).

- Win32 under Wine: Test262 3292/3292, zero timeouts or unrun, 307.41 s.
  Shell/ctypes passed. Loopback and all-interface node_web each passed
  106 checks. Raw MSVCRT packaging passed no-clobber checks and matched
  the Node-built PE byte-for-byte.
- Clean mishmashvm bootstrap: Linux 236.695 s, Wine 244.704 s. Eight
  outputs matched their expected hashes and each other. SHA-256 for
  `tcc_boot3.o`: `b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365`.
  Bounded SDL checks passed on Linux (0, 16) and Wine (2, 16), including
  the test(16) i-key check.
- 61 ELF/launch checks passed. Debug artifact builds, optimized and
  -O0 GDB/objdump tests and the real kernel debugger under js_min and
  the Linux executable passed.
- JS-Interpreter: upstream and local optimized implementations each
  passed four cases on Node and four on Linux ELF. The guest pre-execution
  image round-tripped byte-identically in a fresh realm, SHA-256
  `a4037fb494a662ad301bb72ec3d04d04fd082c5445fce1650f0760aa3a407bcc`.
  This checks serialization, not execution of the nested implementation.
