# Compiler-storage follow-up: full stock and cross-platform validation

Implementation: 5dcb43b, native contract 154. Source unchanged during these
runs. This report covers the requested fresh full-stock Octane sweep,
Microsoft cscript source build and clean Linux/Win32 mishmashvm bootstraps.
Status: COMPLETE. All requested gates pass; no source fix was required during
this validation. No jobs remain running.

Heavy jobs run serially. Builds use default optimization and heap settings.
The existing js_min binary is used with LD_LIBRARY_PATH; it is not rebuilt.
No demo, external benchmark, mishmashvm source or C source changes were made.
Generated snapshots, executables, logs and recoverable backups remain ignored
under artifacts/. The existing Wine prefix is used, not an XP/KVM test.

## Snapshot reference

The final-source Node, js_min and genuine self-hosted builds already compare
byte for byte: 8208512 bytes, SHA-256
1c167333f0eea6085840ae83113ed1fc10c137d2388b4077074781d1829d2831.
The fresh cscript build matches these exact files, not an older checkpoint.
Independent Node/cscript PE packaging also compares byte for byte.

## Full stock Octane

PASS, **15/15 groups**, each exit zero. Every group runs once in its own fresh
standalone executable process, with stock iterations/warmup and correctness
checks, not --quick.
GNU time records elapsed, peak RSS and exit code. A failed process stops the
sweep for investigation. Receipts: artifacts/final154-stock-GROUP.log.

| Group | Stock score | Seconds | Peak RSS KiB | Result |
| --- | ---: | ---: | ---: | --- |
| Richards | 90.7 | 3.32 | 23936 | PASS |
| DeltaBlue | 88.7 | 4.49 | 58880 | PASS |
| Crypto | 170 | 26.49 | 42112 | PASS |
| RayTrace | 225 | 12.21 | 58880 | PASS |
| EarleyBoyer | 457 | 26.45 | 58752 | PASS |
| Splay | 668 | 4.02 | 382848 | PASS |
| NavierStokes | 267 | 10.30 | 28032 | PASS |
| PdfJS | 1056 | 19.10 | 123708 | PASS |
| Mandreel | 338 | 119.95 | 575064 | PASS |
| Gameboy | 912 | 15.19 | 83712 | PASS |
| CodeLoad | 104 | 28.74 | 83584 | PASS |
| Box2D | 420 | 13.90 | 58880 | PASS |
| zlib | 588 | 260.17 | 60160 | PASS |
| Typescript | 1548 | 92.62 | 383140 | PASS |
| RegExp | 3.45 | 477.05 | 59008 | PASS |

These are per-group stock scores, not an invented combined score across
processes. No group is omitted. RegExp and zlib account for most elapsed time.

## Microsoft cscript build and packaging

Source build PASS, exit zero. The supplied host reports Microsoft Windows
Script Host 5.7. The fresh 8208512-byte cscript snapshot compares byte for byte
with **all three Node/js_min/genuine self-hosted snapshots** and has the exact
SHA-256 above. These are not only matching lengths or logical contents.

- Build elapsed: **599.268 seconds** (monitor 599.273 seconds).
- Actual cscript-process peak resident high-water mark: **1173568 KiB**.
- Both process VmSwap and mapped Swap: **zero** throughout 597 samples.
- Peak private resident: **1161944 KiB**; minimum host available memory:
  **941872 KiB**. No memory guard triggered.
- Runtime construction 332109 ms, environment 7354 ms, standalone preparation
  155112 ms, free-payload normalization 1879 ms, writing 99424 ms. Nested
  parsing/lowering/assembly times are not added to construction again.

Receipts: artifacts/final154-cscript-build.{log,result.json,memory.jsonl} and
the captured process mappings. Memory is for the actual Microsoft cscript
process, not the Wine launcher or the entire desktop.

Independent cscript/Node PE packaging PASS. cscript packages its own fresh
snapshot; Node separately packages the Node reference. The executables compare
byte for byte (**8253440 bytes**), SHA-256
4fecbf92b0380bc7190fbab201d9902208755fc03c107849a3b9dac68e79b4b2.
Cscript packaging takes **46.750 seconds**, actual process peak RSS
**59060 KiB**, zero process/mapped swap, exit zero. The cscript-produced PE
runs hello.js in Wine and exits zero with the expected greeting.
Receipts: artifacts/final154-cscript-package.* and final154-win32-hello.log.

## Clean mishmashvm bootstraps

Linux and Win32 PASS. Ran the unmodified bootstrap.sh/bootstrap.bat in
the original checkout, not a copied workspace. The existing supervisor moves
the eight known generated outputs into recoverable before/ receipts before
each run. It checks all ordinary and .new object hashes against the established
manifest. Compiler inputs were preserved. No hash disagreement occurred.

Linux completes in **241.941 seconds** (outer process 242.05 seconds), exit
zero. GNU time over the process tree records **281608 KiB** peak RSS. Default
512-MiB guest maximum, no heap enlargement. All eight ordinary/.new generated
outputs match the established SHA-256 manifest. The tracked mishmashvm
worktree remains unchanged. Receipts: artifacts/final154-mishmash-linux/ and
its monitor/time siblings. The previous outputs are recoverable under before/.

The Windows run uses the **fresh cscript-produced PE**, not an older executable.
The original jsshell/js.exe SHA-256 before substitution is
3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c.
It was moved aside with an EXIT restoration trap, then **restored and
hash-verified** after the bootstrap. The actual substituted executable also
compares byte for byte with the cscript-produced PE. No supplied DLL or
application source changes were made.

Win32 completes in **267.046 seconds** (outer process 267.12 seconds), exit
zero, under the supplied 32-bit Wine prefix. This is not a new physical
Windows/XP run. No Windows guest RSS is inferred from the Wine launcher.
All eight outputs match both the reference manifest and the saved Linux
outputs. The tracked mishmashvm worktree remains unchanged. Receipts:
artifacts/final154-mishmash-windows/ and its monitor/time siblings.

All four primary outputs and their .new counterparts have these same hashes
on both platforms:

| Object | SHA-256 |
| --- | --- |
| my_libc.o | 0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964 |
| stubs.o | 0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403 |
| tcc_bin/libtcc1.o | 59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3 |
| tcc_bin/tcc_boot3.o | b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365 |

The pre-run generated outputs remain recoverable under each receipt's before/
directory. The fresh final outputs are left in mishmashvm; no compiler input
or original Windows shell was deleted.

This validation does not change the ECMA status: no new ECMA passes have been
claimed. See ECMA_TESTS_STATUS.md and guest_vm/ECMA_EXECUTION_THROUGHPUT.md for
the separate full-run watchdog loss and retained-image controls.
