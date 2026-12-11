# Full cross-host/bootstrap/Octane validation

## Scope and acceptance order

Requested after the Function.arguments work. VM source implementation:
56a6250, native contract 162; initial documentation checkpoint 8834e92.
No VM source change is assumed necessary. If a regression is reproduced,
fix the VM, preserve the failing receipt, and repeat the affected gates.

Heavy jobs are strictly serial, using the default 512-MiB guest maximum.
No downloads, Python, threads, emulator workaround, js_min rebuild, demo or
mishmashvm source modification. If native i386 execution breaks, stop.

1. Verify the supplied Wine prefix really runs Microsoft cscript. Build a
   fresh snapshot from source with the thin WSH adapter, then package it with
   cscript as Win32. Compare snapshot and executable byte for byte with fresh
   Node outputs, and the existing js_min/self-host outputs of this revision.
   Monitor the actual cscript process's RSS/high-water mark and swap, not
   merely Wine's launcher. Stop for swapping or insufficient host headroom.
2. Run clean full Linux and Win32 mishmashvm bootstraps in the original
   checkout, using its unchanged bootstrap.sh/bootstrap.bat. Preserve the
   eight previous generated final objects before each run; never remove
   compiler inputs or DLLs. Fresh reference shells and guest outputs must
   match the established four hashes for both ordinary and .new outputs,
   and compare byte for byte. Require all four in-tree OK lines as well as
   process completion. Any object hash discrepancy stops acceptance; do not
   change the golden manifest to match a failure.
3. Run all fifteen full-stock Octane groups in fresh serial standalone
   processes, without --quick, altered workloads or a larger heap. Record
   scores, CPU/wall time, RSS, correctness and exit status. Preserve failures
   and investigate actual regressions before accepting the checkpoint.

Windows below means Wine, not a new physical XP/Win11 run. Preserve the
existing jsshell/js.exe and restore it after temporary substitutions. Keep
all generated binaries/raw receipts under ignored artifacts/. No copied
mishmashvm workspaces. Delete/move actual packaging snapshot inputs before
executing packaged images, and verify image bytes remain unchanged.

## Progress

- Native i386 executable hello: PASS. No shell or loader rebuild.
- Supplied prefix: **Microsoft Windows Script Host 5.7**, confirmed before
  starting the source build. Version receipt: artifacts/args162-cscript-version.log.
- Fresh cscript source build: PASS, 629.682 seconds, actual process high-water
  RSS 1179688 KiB, private resident peak 1167836 KiB. All 627 samples had
  zero process/mapped swap; minimum host available memory 807952 KiB.
  Receipt prefix: artifacts/validate162-cscript-build.
- Fresh Node source build: PASS, 6.41 seconds, 319216 KiB peak RSS.
  Node and cscript snapshots compare byte for byte with each other and the
  preceding js_min/self-host result (snapshot hash below).
- Cscript Win32 packaging: PASS, 51.811 seconds, actual process high-water
  RSS 58656 KiB, zero process/mapped swap. Its executable compares byte for
  byte with fresh Node packaging: SHA-256
  6017e1b8d7edd06fb1caf7e30f684a547be29139c411b76564da13c09170c93b.
  Receipt prefix: artifacts/validate162-cscript-package.
- Actual fresh packaging snapshot inputs were moved into
  artifacts/validate162-snapshots/ before application execution. No executable
  can depend on the input pathname used to package it.
- Clean Linux SpiderMonkey reference bootstrap: PASS, 15.621 seconds,
  79680 KiB peak RSS; all eight outputs match the established four goldens,
  and all four in-tree checksum checks print OK.
- Linux guest bootstrap is running. No full-stock Octane result is claimed
  yet. The preceding
  fifteen quick groups are not substituted for this requested full run.

## Prior comparison points

Current source snapshot before this run: 8288304 nonsparse bytes, SHA-256
9f2c3fe0bef2e20b13f86f46705c0124897144dfc7581c5caa2d15d01a83f587.
Node, js_min, genuine self-build and an old-seed build of the same current
source already compare equal; those are preceding receipts, not a fresh
cscript result. The prior full-stock comparison is
[contract-153 final validation](HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md#full-stock-octane).
Prior mishmashvm hashes and procedures are in
[the previous full bootstrap report](guest_vm/MISHMASH_VALIDATION_2026-12-04.md).
