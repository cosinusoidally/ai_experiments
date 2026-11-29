# Fresh WSH and mishmashvm validation, 2026-11-29

Implementation tested: `6c9cb08`. No VM, compiler, demo or mishmashvm source
changes were required. Heavy builds/bootstrap jobs ran serially on the 3 GiB
Linux host. Windows execution below means the supplied 32-bit Wine prefix,
not a fresh test on physical Windows or XP.

## Full cscript source build and binary identity

Microsoft Windows Script Host **5.7** was confirmed before building. From
`mmvm_v2_tests`, with the supplied Wine prefix enabled:

```text
wine cscript //nologo guest_vm/tools/wsh_runner.js guest_runner.js --vm-native --snapshot artifacts/recheck-cscript.snap
node guest_runner.js --vm-native --snapshot artifacts/recheck-node.snap
wine cscript //nologo guest_vm/tools/wsh_runner.js guest_vm/tools/snapshot_to_exe.js artifacts/recheck-cscript.snap artifacts/recheck-cscript.exe --win32
node guest_vm/tools/snapshot_to_exe.js artifacts/recheck-node.snap artifacts/recheck-node.exe --win32
node guest_vm/tools/snapshot_to_exe.js artifacts/recheck-node.snap artifacts/recheck-linux.exe
```

Both source builds constructed and prepared a new runtime. Neither consumed
a seed snapshot. Both used default options, including the 512 MiB heap maximum
and disabled optional string-backing sharing.

- Snapshots: **7,928,936 bytes**, byte-for-byte equal using `cmp`.
  SHA-256: `e12deb23dfc0470644682302d68db698f60f555018068ab5ba66c737a0c2e765`.
- Separately packaged Windows executables: **7,966,720 bytes**, byte-for-byte
  equal using `cmp`. SHA-256:
  `36cd6ec2dc12b62fc83d7467660834269bf0935f63f1a868b67f0f8e439a691a`.
- Linux executable SHA-256:
  `25ae426f6443e3985278543b48c748887fc84ce8ad014a610d6d9ce5130b84cb`.
- Full cscript build: **13m14.85s**. Highest sampled actual cscript process
  `VmHWM`: **1,332,268 KiB / 1,301.04 MiB / 1.271 GiB**. Samples were taken
  every ten seconds; Wine-launcher GNU time RSS is not substituted for this
  measurement. A 192 MiB available-memory safety guard did not fire. This
  does not establish that other host processes remained unswapped; system
  swap was nonzero at the end of validation.
- Fresh Node build: **6.26s**, GNU time peak RSS **335,940 KiB**.
- WSH packaging: **46.92s**.
- Cscript phases: source loading 2.730s; parse/fingerprint 34.695s; lowering
  34.011s; JS backend compilation 189.619s; assembly 32.040s. Runtime
  construction 297.354s includes compilation; environment installation
  7.320s; standalone preparation 310.491s; free-payload normalization 1.853s;
  writing 174.068s. These nested timings must not all be added together.

Both input snapshots were moved to `artifacts/recheck-saved-snapshots/`
before application validation. Executables ran with their original source
snapshot paths absent. Input snapshots and executable hashes were checked
again after the tests and were unchanged.

Receipts: ignored `artifacts/recheck-cscript-{version,build,memory,pe}.log`,
`recheck-node-build.log`, `recheck-node-pe.log` and `recheck-linux-elf.log`.

## Clean compiler bootstraps

All runs used the same existing mishmashvm checkout. Before each run, the
eight generated objects named by `libc_portable_proto/04_check_sha256.js`
were moved into a run-specific backup under `artifacts/recheck-mishmash/`.
No mishmashvm source or bootstrap script was edited. Linux used a temporary
PATH entry selecting `js`; Windows used the batch script's existing hardcoded
jsshell pathname. Required DLLs were preserved.

- Linux SpiderMonkey reference, unmodified `bootstrap.sh`: **PASS**, 14.58s,
  peak RSS 80,060 KiB.
- Linux current guest executable, unmodified `bootstrap.sh`: **PASS**,
  **4m18.72s**, peak RSS **477,032 KiB**.
- Windows SpiderMonkey reference, unmodified `bootstrap.bat`: **PASS**, 20.04s.
- Windows current **cscript-produced** guest executable, unmodified
  `bootstrap.bat`: **PASS**, **4m53.15s**.

These are whole-bootstrap wall times, not individual compilation timings.
Windows bootstrap peak RSS was not independently measured; launcher-only
numbers are not reported as child-process peaks. Guest builds used the
**default 512 MiB maximum**, without a 1 GiB override.

All eight objects independently pass SHA-256 verification against the original
expected manifest after **each** of the four complete runs. Both the ordinary
and `.new` version of each file match:

- `my_libc.o`: `0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964`
- `stubs.o`: `0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403`
- `tcc_bin/libtcc1.o`: `59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3`
- `tcc_bin/tcc_boot3.o`: `b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365`

Receipts: `artifacts/recheck-mishmash/{linux,windows}-{reference,guest}.log`
and corresponding `*-hashes.log`. Backup object sets are retained there.

### Reference-shell and setup precautions

The existing Windows `jsshell/js.exe` was an older guest executable, not the
reference SpiderMonkey shell. The initial attempted reference run was stopped
and is **not** counted as a reference result. The genuine shell was extracted
from the supplied gzip backup and independently matched against the supplied
release ZIP: SHA-256
`e0ea478780584e2ef1c862af07a21a845dd8ff6d10faef699afa80e324c415c5`.
An EXIT trap restored the pre-existing executable after substitutions. Its
original SHA-256 `3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c`
and the Linux reference-shell hash were independently verified afterward.

The configured temporary directory was recreated after reboot. A Windows
Penguin attempt launched from the artifacts directory could not find SDL.dll
and called quit; that early exit is **not** counted as a passing demo. The
accepted run placed the guest executable beside the supplied DLLs at the
existing jsshell pathname. These receipts are retained separately from passes.

## Application checks using newly built objects

Invocation is the unchanged shell expression
`-e 'load("mishmashvm.js");test(N)'`, from the mishmashvm directory.

- **test(0): PASS on Linux and Windows.** Native C snippets, libc calls and
  setjmp/longjmp execute successfully. Final output includes `f1(): 0`,
  `Hello world 100`, `second`, `main`. Exit zero.
- **test(1): PASS on Linux and Windows.** 640x360 animated colour noise was
  visually inspected; captures at different times differ. Normal window close
  exits zero. Windows keyboard-input validation is supplied by tests 2/16,
  not claimed from this static-demo run.
- **test(2): PASS on Linux and Windows.** Key-down/up events for `a`, `b`, `c`
  are logged and bitmap text appears over the animated grayscale background.
  Normal close exits zero. Early Windows injection experiments with zero scan
  codes produced `undefined` keys; the corrected mapped-scan-code injection
  produced `abc`. The capture consequently includes the earlier experimental
  text before `abc`; it is not evidence of an application string regression.
- **test(16): PASS on Linux and Windows.** Board/penguin rendering inspected;
  right/up, undo (`z`), reset (`r`) and the previously crashing `i` key all log
  key-down/up and rendering continues afterward. Linux observed FPS 34--37;
  Windows 33--37. Normal close exits zero.

Linux runs lasted 7.19s / 48.22s / 34.63s / 58.01s for tests 0/1/2/16.
Windows runs lasted 8.16s / 51.12s / 164.27s / 70.60s. These manually
supervised durations include window/input/capture delays, not performance
benchmarks. The queued Windows driver ended after successful test 2; test 16
was run separately and independently accepted. No long-duration stability or
exhaustive game coverage is claimed.

The existing JS X11 sender supplies Linux keys and normal WM_DELETE_WINDOW
close requests. Wine did not deliver synthetic XSendEvent keyboard input;
Windows keys were supplied through the guest's ordinary ctypes binding to
user32 `FindWindowA`, `SetForegroundWindow`, `MapVirtualKeyA`, `keybd_event`,
using mapped scan codes, matching key releases and extended-key flags for
arrows. No FFI callbacks or application changes were involved. An experimental
XTEST sender change was discarded; no unneeded driver change is included.

Logs/captures remain ignored under `artifacts/recheck-mishmash/` as
`{linux,windows}-test{0,1,2,16}*` and `windows-input*.log`. No generated
snapshot, executable, object, bitmap or raw log is checked in. Mishmashvm's
tracked worktree is clean; the final Windows-bootstrap objects remain in place.
