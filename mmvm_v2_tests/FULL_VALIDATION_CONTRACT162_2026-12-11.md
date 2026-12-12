# Full cross-host/bootstrap/Octane validation

Runs began 2026-12-11; final receipt review and comparison controls continued
on 2026-12-12 after restart. No VM source change during this validation.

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
- Clean Linux guest bootstrap: PASS, 258.475 seconds, 279928 KiB peak RSS.
  All eight objects compare byte for byte with the clean Linux reference,
  all golden SHA-256 values match, all four in-tree checks print OK.
- Clean Win32 SpiderMonkey reference bootstrap under Wine: PASS, 24.966
  seconds. All eight golden object hashes match.
- Clean Win32 guest bootstrap under Wine: PASS, 248.726 seconds, using the
  fresh cscript-built executable. All eight outputs compare byte for byte
  with both clean SpiderMonkey reference runs and the Linux guest run.
  All four in-tree checks print OK. Wine launcher RSS is not reported as
  guest peak RSS. The original jsshell/js.exe was restored and its SHA-256
  rechecked; mishmashvm has no tracked changes.
- The fifteen-group full-stock Octane sweep completed: **15/15 PASS**, every
  process exit zero, RegExp last. The preceding quick groups were not
  substituted for this full run. Comparison controls are recorded below.

## Prior comparison points

Current source snapshot before this run: 8288304 nonsparse bytes, SHA-256
9f2c3fe0bef2e20b13f86f46705c0124897144dfc7581c5caa2d15d01a83f587.
Node, js_min, genuine self-build and an old-seed build of the same current
source already compare equal; those are preceding receipts, not a fresh
cscript result. The prior full-stock comparison is
[contract-153 final validation](HANDLER_PACKING_FINAL_VALIDATION_2026-12-04.md#full-stock-octane).
Prior mishmashvm hashes and procedures are in
[the previous full bootstrap report](guest_vm/MISHMASH_VALIDATION_2026-12-04.md).

## Mishmashvm output identity

Each row below also applies to the corresponding `.new` file. All eight
objects agree in four freshly cleaned full bootstraps: Linux SpiderMonkey,
Linux guest, Win32 SpiderMonkey and Win32 guest. The external checkout was
not copied or modified; only generated outputs were moved into recoverable
`before/` receipt directories before each run.

| Object below libc_portable_proto/ | SHA-256 |
| --- | --- |
| my_libc.o | 0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964 |
| stubs.o | 0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403 |
| tcc_bin/libtcc1.o | 59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3 |
| tcc_bin/tcc_boot3.o | b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365 |

Fresh raw bootstrap receipts: `artifacts/validate162-mishmash-{linux,win}-{reference,guest}/`.
Each contains bootstrap.log, result.json, preserved before/ and verified after/.
This gate checks full bootstrap output, not a fresh interactive SDL test(16).

## Full-stock Octane

All fifteen groups ran in fresh, serial Linux standalone executable
processes with stock warmup, iteration counts and correctness checks. No
`--quick`, benchmark edits, larger heap or host-language fallback. Actual
snapshot packaging input pathnames were absent before execution. Scores
below are each group's final `Score (version 9)` (including the stock
latency combination for Splay and Mandreel), not a combined fifteen-group
score. Raw receipts: `artifacts/validate162-stock-<Group>.log`.
Summed process wall time: **1255.90 seconds (20m55.90s)**. This excludes
the separate build/bootstrap jobs and follow-up comparison controls.

The previous full-stock column is the contract-153 run linked above, not
an adjacent same-machine control. Retain the measured differences rather
than treating either improvements or slowdowns as established from one run.

| Group | Current score | Previous score | Wall seconds | Peak RSS KiB | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Richards | 98.5 | 87.4 | 3.30 | 24064 | PASS |
| DeltaBlue | 101 | 86.1 | 4.47 | 58752 | PASS |
| Crypto | 179 | 157 | 25.89 | 39680 | PASS |
| RayTrace | 238 | 215 | 11.39 | 58752 | PASS |
| EarleyBoyer | 452 | 408 | 27.56 | 58880 | PASS |
| Splay | 611 | 608 | 4.15 | 383104 | PASS |
| NavierStokes | 225 | 246 | 12.28 | 28032 | PASS |
| PdfJS | 960 | 862 | 20.68 | 123940 | PASS |
| Mandreel | 313 | 304 | 134.21 | 575060 | PASS |
| Gameboy | 819 | 785 | 17.11 | 83456 | PASS |
| CodeLoad | 91.7 | 91.2 | 32.98 | 83584 | PASS |
| Box2D | 356 | 370 | 16.48 | 58880 | PASS |
| zlib | 506 | 511 | 302.36 | 60032 | PASS |
| Typescript | 1363 | 1259 | 105.34 | 534084 | PASS |
| RegExp | 3.06 | 2.75 | 537.70 | 58752 | PASS |

The sweep finished before the terminal interruption. After restart, the
completed score/time/exit receipts were checked rather than unnecessarily
rerunning the full workload. Native i386 hello still executes normally.

### Adjacent retained-image controls

The retained pre-Function.arguments image is `artifacts/json157-compact.exe`.
These are additional full-stock controls, not replacements for any sweep
result. Processes remain serial. Receipts:
`artifacts/validate162-control-{old,new}-<Group>.log`.

| Group/image | Score | Wall seconds | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| NavierStokes / old | 255 | 11.81 | 27904 |
| NavierStokes / current | 251 | 10.97 | 28032 |
| Box2D / old | 417 | 14.19 | 58752 |
| Box2D / current | 426 | 13.78 | 58880 |
| Typescript / old | 1514 | 94.92 | 534044 |
| Typescript / current | 1470 | 98.30 | 533952 |
| Typescript / current, reverse-order pair | 1500 | 95.89 | 534072 |
| Typescript / old, reverse-order pair | 1517 | 94.85 | 534060 |
| NavierStokes / current, reverse-order pair | 248 | 11.07 | 28032 |
| NavierStokes / old, reverse-order pair | 256 | 10.71 | 27904 |

NavierStokes and Box2D do not reproduce a substantial recent slowdown.
Typescript's roughly 522-MiB peak is already present in the retained
contract-157 image, rather than introduced by the latest feature. It is
nevertheless higher than the historical contract-153 result (383032 KiB),
not a claim that memory improved. Typescript's current score is 2.9% lower
in the first pair and 1.1% lower in the reversed pair. NavierStokes is 1.6%
and 3.1% lower respectively; Box2D is 2.2% higher. These small residual
differences remain visible: this validation does not prove exact performance
parity or claim to have eliminated them. No correctness regression or large
recent slowdown reproduced, and no VM source fix was made. The older
Typescript memory discrepancy is not explained merely by confirming that
both recent images share it.

Follow-up 2026-12-12: [controlled RSS investigation](guest_vm/docs/typescript-rss-investigation.md)
identifies the array backing growth-factor change in b5772ec as the trigger.
Reciprocal single-line diagnostic experiments remove/reintroduce the increase.
The extra residency is reclaimed linear-heap space, not a matching increase
in the sampled post-GC graph. No working VM fix has been applied.

## Final integrity checks

- Fresh cscript snapshot still compares byte for byte with fresh Node and
  preceding js_min/self-hosted outputs.
- Tested Linux executable SHA-256 remains
  3376c46fbc5634318583534d713f673b1fd81f63cd7805a3c7555b56e53ed999.
- Tested cscript Win32 executable SHA-256 remains
  6017e1b8d7edd06fb1caf7e30f684a547be29139c411b76564da13c09170c93b.
- Restored external jsshell/js.exe SHA-256 remains its original
  3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c.
- External mishmashvm tracked worktree remains clean. No demo, C, external
  suite or VM implementation source was changed by this validation.
- All requested correctness gates pass. Historical Windows SDL instability,
  higher historical-to-current Typescript RSS and the small performance
  differences above are not represented as fixed by these results.

## Reproduction and receipt scope

From mmvm_v2_tests, the fresh source build commands were:

```sh
source ../../wine/32.sh
node guest_vm/tools/measure_process_memory.js \
  artifacts/validate162-cscript-build cscript.exe wsh_runner.js \
  wine cscript.exe //nologo guest_vm/tools/wsh_runner.js \
  guest_runner.js --vm-native --snapshot artifacts/validate162-cscript.snap
node guest_runner.js --vm-native --snapshot artifacts/validate162-node.snap
```

Each host packages its own snapshot using guest_vm/tools/snapshot_to_exe.js;
cscript runs it through the same thin wsh_runner.js adapter. Win32 packaging
uses `--win32`. Fresh outputs are required: tools refuse existing outputs.
`cmp` verifies both snapshots and both Win32 executable files. The fresh
snapshot files also compare equal to the preceding accepted js_min and
genuine self-build outputs of these same sources. Those latter two builds
were not rerun in this follow-up; neither were ECMA/Test262/application
suites, since no implementation changed. Their preceding receipts retain
their original dates and scope.

After moving actual packaging inputs away, each stock group is run as:

```sh
/usr/bin/time -f 'wall=%e user=%U system=%S rss=%M exit=%x' \
  ./artifacts/validate162-linux-bin/js octane_runner.js Richards
```

Use each of the fifteen group names in the table, one process at a time.
Raw logs, binaries, memory samples and object copies remain temporary under
artifacts/; only this report and documentation links are checked in.
