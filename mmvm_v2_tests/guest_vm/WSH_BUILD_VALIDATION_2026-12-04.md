# Fresh Microsoft cscript build, 2026-12-04

Implementation: `3bfc3f9`, native contract 153 (Linux validation documented
at `1df41cb`). No VM or compiler source change was needed for this check.
Heavy jobs ran serially. Both source builds used default options, including
the 512 MiB guest heap maximum, with no seed snapshot or native-code cache.

The supplied 32-bit Wine prefix reports **Microsoft Windows Script Host 5.7**.
The measured process maps identify its cscript.exe and jscript.dll. This is
Wine validation, not a native Windows measurement.

## Results

- Full cscript source snapshot build: **586.442 seconds** (9m46s).
- Actual cscript peak resident high-water mark: **1,193,780 KiB**
  (1,165.80 MiB / 1.138 GiB).
- Largest sampled resident-plus-swap: **1,193,780 KiB**. Both VmSwap and
  mapped Swap remained **zero** throughout 584 samples.
- Largest sampled private resident memory: **1,182,212 KiB**.
- Lowest sampled host-available memory: **724,732 KiB**; the 192 MiB safety
  reserve did not fire. No swap settings were changed.
- Fresh Node source build: **5.31 seconds / 311,124 KiB** peak RSS (GNU time).
- Cscript Win32 packaging: **46.670 seconds**, actual peak VmHWM
  **59,008 KiB**; sampled resident-plus-swap maximum **59,000 KiB**, both
  swap measures zero in 44 samples.

Snapshots compare byte-for-byte equal between cscript and Node, and against
the previously validated contract-153 snapshot:

- Size: **8,234,264 bytes**.
- SHA-256: `7cfde1bb892fd6485d75053975c292d237921ef854626fb5f06a74a84175821b`.

Each host separately packaged its own fresh snapshot. The Win32 executables
also compare byte-for-byte equal:

- Size: **8,278,016 bytes**.
- SHA-256: `0f70da5cc38bc7666a890c1f32cf1697f0e6dc189a7ec0d18cf81af374c6e138`.

Input snapshots were subsequently moved away from their build paths before
application testing. Generated binaries, samples and raw logs are not checked
in. Receipts remain ignored under `artifacts/validate153-*`, with snapshots
retained in `artifacts/validate153-snapshots/`.

## Reproducing the checks

Run from mmvm_v2_tests after activating the supplied 32-bit Wine prefix.
Use fresh output names; packaging never overwrites an existing executable.

```text
wine cscript.exe //?
node guest_vm/tools/measure_process_memory.js artifacts/validate153-cscript-build cscript.exe wsh_runner.js wine cscript.exe //nologo guest_vm/tools/wsh_runner.js guest_runner.js --vm-native --snapshot artifacts/validate153-cscript.snap
node guest_runner.js --vm-native --snapshot artifacts/validate153-node.snap
cmp artifacts/validate153-cscript.snap artifacts/validate153-node.snap
node guest_vm/tools/measure_process_memory.js artifacts/validate153-cscript-package cscript.exe wsh_runner.js wine cscript.exe //nologo guest_vm/tools/wsh_runner.js guest_vm/tools/snapshot_to_exe.js artifacts/validate153-cscript.snap artifacts/validate153-cscript.exe --win32
node guest_vm/tools/snapshot_to_exe.js artifacts/validate153-node.snap artifacts/validate153-node.exe --win32
cmp artifacts/validate153-cscript.exe artifacts/validate153-node.exe
```

The optional Linux measurement supervisor uses Node built-ins; it is not a
build dependency. It selects the actual cscript process by process name and
command line rather than reporting the Wine launcher. Nominal one-second
samples read status and smaps_rollup: RSS, kernel-maintained VmHWM, private
resident bytes, PSS, VmSwap and mapped Swap. The simultaneous resident-plus-
swap measure does not add unrelated maxima. It terminates the selected job
if process swap becomes nonzero or host-available memory drops below 192 MiB.
This is the main cscript process's memory, not combined Wine/helper/OS RAM.

The source log records loading, parsing/fingerprinting, lowering, JS backend
compilation, assembly, runtime construction/preparation and snapshot writing.
Runtime construction took 305.749 s, environment installation 7.071 s,
standalone preparation 171.752 s, free-payload normalization 1.812 s and
writing 96.631 s. Compilation phases are nested in runtime construction;
do not add all logged timings together.
