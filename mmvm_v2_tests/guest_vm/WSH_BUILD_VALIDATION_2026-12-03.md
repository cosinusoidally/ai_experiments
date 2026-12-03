# Fresh cscript build and memory measurement, 2026-12-03

Implementation: `27626f6`, native contract 149. Both hosts built from the
checked-in sources with default options, without a seed snapshot, native-code
cache, heap-size override or compiler. No implementation fix was needed for
this check. Other test suites were not run alongside these builds.

The supplied 32-bit Wine prefix reports Microsoft Windows Script Host 5.7.
The actual build process loaded cscript.exe and jscript.dll from that prefix.
These are Wine-hosted measurements, not measurements on native Windows.

## Actual process memory

The completed cscript source build peaked at **1,183,076 KiB RSS**, or
**1,155.35 MiB / 1.128 GiB**. The largest sampled resident-plus-swapped
footprint was also **1,183,076 KiB**: both the process's VmSwap and mapped
Swap remained zero in all samples. Peak private resident memory was
**1,171,184 KiB**. Reserved virtual address space is not counted as RAM.

| Operation | Elapsed | Peak RSS (KiB) |
| --- | ---: | ---: |
| cscript source snapshot build | 661 s (11m01s) | 1,183,076 |
| Fresh Node source snapshot build | 6.26 s | 319,176 |
| cscript Win32 executable packaging | 47 s | 58,988 |
| Independent Node Win32 packaging | 0.24 s | 64,160 |

Cscript packaging also had zero VmSwap and mapped Swap; its largest sampled
RSS-plus-swap footprint was 58,988 KiB and private resident peak 47,268 KiB.

Method: identify the actual `cscript.exe` by its command line, independently
of the Wine launcher PID. Sample `/proc/PID/status` and `smaps_rollup` at a
nominal one-second interval, recording RSS, kernel-maintained VmHWM, VmSwap,
private resident bytes, mapped Swap and PSS. There were 637 source-build and
44 packaging samples. Report the highest observed VmHWM, and compute
resident-plus-swap from each simultaneous sample, not by adding unrelated
maxima. Node RSS comes from GNU time on the directly executed Node process.

These are the main cscript processes' footprints, not a whole-system RAM
minimum; Wine/server/helper/OS overhead is separate. Existing or newly observed
machine-wide swap is not added to cscript's memory. A 192 MiB host-available
memory guard did not fire; the lowest sampled available memory during the
completed source build was 1,101,844 KiB. No swap setting was changed.

An initial trial was stopped by an overly conservative system-wide swap-out
guard while cscript itself had zero swap. Its partial 356,548-KiB observation
is not the completed build peak and is excluded from the accepted results.

## Independent outputs and exact equality

The cscript and Node snapshots compare byte-for-byte equal with `cmp`:

- Size: **8,158,016 bytes**.
- SHA-256: `ee8d4787c476b8bb0d8a5b83cf3bb7cec122fb4081fca76ff696044c203ee9f4`.

Each host then packaged its own newly built snapshot. The Win32 executables
also compare byte-for-byte equal with `cmp`:

- Size: **8,200,192 bytes**.
- SHA-256: `d97af1627fa10cff3aa06e15754011e2a2af3f607ec8481bc81aa526ad794905`.

No generated snapshot, executable or raw measurement log is checked in.

## Commands

Run from mmvm_v2_tests after activating the supplied 32-bit Wine prefix:

```text
wine cscript.exe //nologo guest_vm/tools/wsh_runner.js guest_runner.js --vm-native --snapshot artifacts/recheck149-cscript-full.snap
node guest_runner.js --vm-native --snapshot artifacts/recheck149-node-full.snap
wine cscript.exe //nologo guest_vm/tools/wsh_runner.js guest_vm/tools/snapshot_to_exe.js artifacts/recheck149-cscript-full.snap artifacts/recheck149-cscript-full.exe --win32
node guest_vm/tools/snapshot_to_exe.js artifacts/recheck149-node-full.snap artifacts/recheck149-node-full.exe --win32
cmp artifacts/recheck149-cscript-full.snap artifacts/recheck149-node-full.snap
cmp artifacts/recheck149-cscript-full.exe artifacts/recheck149-node-full.exe
```

Outputs require fresh names. The source log records fresh parsing/fingerprinting,
lowering and assembly, runtime construction/preparation and snapshot writing.
Source-build phase timings: runtime construction 351.783 s (including kernel
compilation), environment installation 7.620 s, preparation 185.523 s, free
payload normalization 1.949 s, snapshot writing 109.190 s. Nested compiler
timings must not be added to runtime construction again.

Receipts remain ignored under artifacts/recheck149-*: cscript-version,
cscript-full-build, cscript-full-memory, cscript-full-pe, cscript-full-pe-memory,
node-full-build and node-full-pe logs, with corresponding timing files.
This report establishes source-build and packaging identity and host memory
usage. It does not substitute for the remaining contract-149 execution suites.
