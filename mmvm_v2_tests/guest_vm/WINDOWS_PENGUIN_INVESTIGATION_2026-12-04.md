# Windows Penguin failure: bounded follow-up, 2026-12-04

## Status

The initial Windows/Wine test-16 failure remains **open and unexplained**.
This follow-up did **not** reproduce it in **11 additional test-2-then-test-16
cycles (22 demo runs)**. All 22 applications acknowledged their inputs,
continued running, and closed normally with exit zero. These are additional
to the three successful test-16 repeats in the
[original validation report](MISHMASH_VALIDATION_2026-12-04.md).

No VM/compiler/kernel/application implementation changed. No larger stack,
heap override, exception suppression, Wine DLL replacement or demonstration
workaround was applied. Passing repeats are not evidence that the original
failure has been fixed or that it is Wine-only.

The executable is the original fresh cscript-produced contract-153 image:
SHA-256 `0f70da5cc38bc7666a890c1f32cf1697f0e6dc189a7ec0d18cf81af374c6e138`.
Existing i386 Linux execution was checked first and works. Heavy workloads
ran serially; the only concurrent guest is the small input helper needed
to operate the running window. There are no VM threading changes.

## Measurements and diagnostic controls

- Parent-traced Wine, three cycles: **6/6 pass**, total supervised application
  time **285.251 s**. Receipt directory: `artifacts/validate153-mishmash-trace-rounds/`.
- Grandchild-traced Wine, three cycles: **6/6 pass**, **207.946 s**.
  Receipt directory: `artifacts/validate153-mishmash-daemon-rounds/`.
- No tracing, three cycles: **6/6 pass**, **173.205 s**.
  Receipt directory: `artifacts/validate153-mishmash-normal-rounds/`.
- Grandchild tracing with rapid transitions, two cycles: **4/4 pass**,
  **118.618 s**. Test 2 closes as soon as its final key-up is acknowledged,
  instead of waiting the ordinary 12-second observation interval.
  Receipt directory: `artifacts/validate153-mishmash-rapid-rounds/`.

These durations include startup, Wine lifecycle, input, observation and
normal-close delays. They are **not VM performance benchmarks**. Parent
tracing follows Wine server/helper lifetimes as well as the application,
delaying the next launch. Grandchild tracing preserves the application's
normal parent/exit relationship; waiting for the tracer must not silently
change the sequence under investigation. Traced successful runs contain no
unexpected SIGTERM or stack-overflow report.

Test 2 receives `a`, `b`, `c`; test 16 receives right/up, undo (`z`), reset
(`r`) and `i`. A test-16 pass requires an acknowledged `i` release **and later
FPS output**, not merely a created window. Each ordinary observation lasts
12 seconds after the input helper returns. Every application must then accept
a normal WM_CLOSE and exit zero. These are bounded repeatability checks,
not long-duration endurance testing.

## Repeatable supervisor and process ownership

`tools/check_mishmash_windows_sdl.js` is an optional Node/built-in-only
supervisor. It does not provide guest language support or participate in
snapshot generation. Activate the existing 32-bit Wine prefix first, leave
no other SDL_app windows open, and ensure no other process is executing the
shell being substituted. Use a fresh receipt directory whose parent already
exists:

```text
node guest_vm/tools/check_mishmash_windows_sdl.js artifacts/guest.exe <mishmashvm-directory> <existing-jsshell-directory> artifacts/penguin-check 3 --trace-daemon --rapid-transition
```

Omit tracing options for ordinary acceptance. `--trace` and `--trace-daemon`
use locally installed strace and Wine `+seh` only for investigation; neither
is a dependency of the VM or its builds. The OS trace records signals and
termination syscalls separately per process/thread, so an unexpected SIGTERM
can be attributed rather than inferred from status 143 alone. Wine logs
record exceptions before application/CRT exception handling. Retain both.

The supervisor:

- Preserves the existing shell and restores its bytes, permissions and times.
- Uses the existing checkout, DLL directory and unchanged application scripts.
- Caps rounds at five and runs one application at a time.
- Enforces a 90-second startup watchdog, a bounded overall watchdog and a
  192 MiB host-available-memory reserve.
- Stops on the first failure, preserving its original reason and receipts;
  it never retries a failure and then reports only the passing retry.
- Terminates only its own application/helper process groups on failure, with
  bounded escalation. It does not kill the whole Wine prefix.

A **supervisor ownership bug was corrected during this work**: WM_CLOSE may
end the demo before its input helper exits. The next application must not be
launched, and js.exe must not be restored/overwritten, until **both** processes
have exited. Late helper failures must also remain attached to the correct
run. This was found by code inspection while making the new supervisor; it
is **not established as the cause of the original manual-run failure**.

Two intentional SIGINT checks exercise error cleanup: one during startup and
one while the SDL window and key-injection helper are live. Both stop with
the expected original reason `supervisor interrupted`, exit nonzero, restore
the original shell and leave no application/helper process or SDL window.
These are supervisor acceptance checks, not additional spontaneous VM failures.
Receipts: `artifacts/validate153-mishmash-{interrupt-check,input-interrupt-check}/`.

## Independent bounded GC check

The existing workload also passes directly under the same Windows executable:

```text
wine artifacts/guest.exe guest_vm/tests/gc_stress_workload.js
```

Result: **24 rounds / 65 native-counter collections / exit zero**, **1.96 s**.
The workload enables its own stress interval and checks retained data through
collections. This standalone run does not include the embedding driver's
separate structural heap audits. An initial attempt to put `--vm-gc-stress`
directly before the shell program was rejected as an unsupported shell option;
that flag belongs to guest_runner, and is unnecessary for this workload.
The rejected invocation is excluded from the passing measurement.

## Next diagnostic and limits

The key missing evidence is still a **failing** trace: the first access/
exception, register state, handler nesting and any external signal sender.
The previous final address in the vectored-exception wrapper does not prove
that the wrapper caused the original exception. Successful samples do not
justify increasing the stack or changing exception semantics speculatively.

The original failure remains recorded, and the frozen executable is retained
for future comparisons. Full ECMA/Test262/Octane/self-build suites were not
unnecessarily repeated here: the VM implementation and snapshot are unchanged
from the preceding validated checkpoint. No new compliance or throughput gain
is claimed. Raw binaries and diagnostic logs remain ignored, not checked in.
