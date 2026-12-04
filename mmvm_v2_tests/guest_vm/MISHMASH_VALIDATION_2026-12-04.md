# Fresh mishmashvm validation, 2026-12-04

VM implementation: `3bfc3f9`, native contract 153. VM, compiler, mishmashvm
and demo implementations were left unchanged during these checks.
The Linux executable was packaged from a fresh Node source build; the
Windows executable was packaged by Microsoft cscript from its own fresh
source build. Node and cscript snapshots and Win32 executables compare
byte-for-byte equal; see the [build and memory report](WSH_BUILD_VALIDATION_2026-12-04.md).

**Not an unqualified clean Windows validation:** one initial Penguin launch
reported a stack overflow and terminated. Subsequent bounded repeats pass,
but the initial failure remains unexplained; no VM fix is claimed below.
The [bounded diagnostic follow-up](WINDOWS_PENGUIN_INVESTIGATION_2026-12-04.md)
adds 11 further successful cycles, a serial fail-fast supervisor, signal/SEH
tracing controls, verified interruption cleanup and a passing Windows GC
workload. It does not explain or erase the initial failure.

Heavy jobs ran serially. All guest runs used the **default 512 MiB heap
maximum**, without an override. Both newly built input snapshots were moved
away from their packaging paths before executing applications. Windows below
means the supplied 32-bit Wine prefix, not newly repeated physical Windows
or XP testing.

## Clean compiler bootstraps

Each run used the **same existing mishmashvm checkout** and its unmodified
`bootstrap.sh` or `bootstrap.bat`. Before each run, only the eight generated
objects in the expected manifest were moved into a run-specific backup.
Compiler inputs, supplied DLLs and tracked sources were not removed or edited.

- Linux SpiderMonkey reference: **PASS**, 14.705 s; GNU time peak RSS
  **79,708 KiB**.
- Fresh Linux guest: **PASS**, 248.901 s (4m09s); GNU time peak RSS
  **359,012 KiB**.
- Windows SpiderMonkey reference: **PASS**, 19.613 s.
- Fresh **cscript-produced** Windows guest: **PASS**, 262.876 s (4m23s).

Windows bootstrap RSS was not independently measured; Wine-launcher memory
is deliberately not reported as the application's peak. Supervisor times
above cover each complete bootstrap. Nearby contract-149 guest observations
were 261.10 s / 358,892 KiB on Linux and 266.95 s on Wine: these runs show no
observed bootstrap slowdown, not a controlled throughput benchmark.

Every run finished with four in-tree `OK` lines. Independently, **all eight
objects** passed the established SHA-256 manifest, and all four output sets
compare **byte-for-byte equal**. Both ordinary and `.new` files match:

- `my_libc.o`: `0e8e02c852a11ebec585650d3c6fa5917fb51d7b66dd1d458d3e51680c660964`
- `stubs.o`: `0cdb519efb42f22eba96bf90407e10b87868355e1d793d3a70271f09d47aa403`
- `tcc_bin/libtcc1.o`: `59483d03266a9eadb84ceafaf4ed8a37e5a5231aaf773f296a7ca097679307b3`
- `tcc_bin/tcc_boot3.o`: `b64ff3010f2de6eb50762169fc5309b66ef704924cfc21648e7b75f088af3365`

The optional Node/built-in-only supervisor
`tools/check_mishmash_bootstrap.js` preserves the eight previous outputs,
runs the real bootstrap command, verifies the output manifest and retains
copies and a JSON receipt. It is not part of the bootstrap or a guest host.
Usage, with a fresh receipt directory:

```text
node guest_vm/tools/check_mishmash_bootstrap.js <mishmashvm-directory> artifacts/run-name bash ./bootstrap.sh
node guest_vm/tools/check_mishmash_bootstrap.js <mishmashvm-directory> artifacts/run-name wine cmd /c bootstrap.bat
```

The caller selects the shell via PATH for Linux or the batch file's existing
hardcoded relative jsshell pathname for Windows. The existing Windows js.exe
was preserved and restored using an EXIT trap around every substitution.
Reference SpiderMonkey was extracted from the supplied gzip and independently
matched to js.exe from the supplied release ZIP (not fetched): SHA-256
`e0ea478780584e2ef1c862af07a21a845dd8ff6d10faef699afa80e324c415c5`.

## Application checks using newly built objects

From the original mishmashvm directory, the unchanged invocation is:

```text
js -e 'load("mishmashvm.js");test(0)'
js -e 'load("mishmashvm.js");test(1)'
js -e 'load("mishmashvm.js");test(2)'
js -e 'load("mishmashvm.js");test(16)'
```

Linux tests 0, 1, 2 and 16 **PASS** with exit zero:

- Test 0 runs native C/FFI and setjmp/longjmp, ending with `f1(): 0`,
  `Hello world 100`, `second`, `main`.
- Test 1 displays 640x360 colour noise. Visually inspected captures at two
  times differ; normal WM_DELETE_WINDOW close exits zero.
- Test 2 displays bitmap `abc` in response to actual key-down/up events,
  over an animated grayscale framebuffer. Normal close exits zero.
- Test 16 displays the textured board and penguin; right/up, undo (`z`),
  reset (`r`) and `i` all log down/up. Rendering continues after `i`, with
  subsequent 36-FPS lines, then normal close exits zero. Observed FPS 33–36.

Windows tests 0, 1 and 2 **PASS**, with exit zero. Test 0 has the same native
C completion markers. Colour noise and bitmap `abc` were visually inspected;
test 2's captures at different times differ. Both SDL windows close normally
through WM_CLOSE.

### Windows Penguin: successful repeats, one unresolved failure

The first test-16 launch, immediately following test 2 in the same supervising
script, reported:

```text
err:virtual:virtual_setup_exception stack overflow 64 bytes addr 0x408b45 stack 0x220fc0 (0x220000-0x221000-0x320000)
```

This happened before injected Penguin keys and before its first FPS line.
The supervising command ended with status 143 and no completed GNU time
receipt. A Wine thread and SDL window remained after the main thread died;
that exact failed-test process was subsequently killed to release it. Logs
are retained in `windows-test16.log`. This attempt is **FAIL**, not counted
as a normal-exit pass or silently replaced by later runs. It is not yet
established whether this is a VM regression, Wine behaviour or supervision.

- A repeat with `WINEDEBUG=+seh` passes rendering, right/up, undo/reset and
  `i`; subsequent FPS lines continue and normal WM_CLOSE exits zero.
  Supervised duration **105.00 s**. Observed FPS 35–47.
- A repeat without exception tracing passes the same input/rendering checks,
  continues producing FPS lines after `i`, and closes with exit zero.
  Supervised duration **84.01 s**. Observed FPS 35–48.
- A further traced test-2-then-test-16 sequence passes the same keys, continued
  rendering and normal exit zero; **90.55 s** for test 16, observed FPS 36–50.
  It does not reproduce the initial failure.

The first traced passing run contains 2,609 ordinary exception ESP samples,
from `0x0031f5e4` to `0x0031feac` (a 2,248-byte span); this does not show a
progressive stack leak during that run. The reported failing address is in
the PE vectored-exception wrapper, but that alone does not identify the
original fault or its cause. Neither increasing the stack reservation nor
changing the exception handler without a failing trace would establish a fix.
The high-value next diagnostic is to capture the **failing** launch with
exception tracing, rather than treating passing retries as proof of repair.

The existing JS X11 sender supplies Linux keys and normal closes. Windows
uses the optional `tools/windows_send_keys.js` input driver through ordinary
ctypes/user32 calls: FindWindowA, SetForegroundWindow, MapVirtualKeyA,
keybd_event and PostMessageA. It sends mapped scan codes, matching key
releases and extended-arrow flags; no FFI callbacks or application changes.
Only one SDL_app window may be open. Example:

```text
js.exe windows_send_keys.js right up z r i
js.exe windows_send_keys.js --close
```

Wine application sessions use `setsid --wait` so normal guest termination
cannot terminate the supervising shell and lose the exit receipt. The guest
executable runs at the existing jsshell pathname beside the supplied DLLs.
The configured temporary directory was recreated after reboot without
changing mishmashvm's configuration.

At completion the original Windows shell compares byte-for-byte equal to its
preserved copy, SHA-256
`3222fb8bb907f4c04d6e25d57aca0253ab47b27f17314a81d4b85906b11c5a3c`.
Both generated PE images and both snapshots retain their original hashes.
Mishmashvm's tracked worktree is clean; the final default-heap Windows
bootstrap objects remain in place. No application or cscript test is left
running, and no SDL test window remains.

Supervised application durations (including startup, input/capture delays and
normal close, **not throughput benchmarks**): Linux tests 0/1/2/16 take
7.81 / 37.18 / 41.63 / 54.47 s. Windows tests 0/1/2 take
8.54 / 30.01 / 52.49 s; test-16 repeat durations are listed above.

## Scope and receipts

These are bounded application/input checks, not long-duration endurance or
exhaustive game testing. The full Linux corpus/core/Octane/demo validation
remains the [preceding unchanged-VM checkpoint](../FULL_VALIDATION_CONTRACT153_2026-12-04.md);
it is not represented as repeated by this report.

Raw logs, before/after object sets, timings, input receipts and inspected
captures remain ignored under `artifacts/validate153-mishmash/`. No generated
snapshot, executable, object, screenshot or raw measurement file is checked in.
