# Date-era performance regression recovery

Started 31 December 2026, native contract 183. This work fixes forward from
the Date implementation; it does not undo its ECMA gains or change watchdogs.
Current default ECMA scope is documented separately in `ECMA_TESTS.md`.

## Baselines and measurement

The two open regressions were a js_min snapshot-build RSS increase from
294880 to 383368 KiB, and dictionary-redefinition partition 6 exceeding the
default ten-second watchdog after passing in the pre-Date executable.
Earlier evidence and unsuccessful experiments remain in
[the contract-183 report](full-cycle-183.md).

The process-memory profiler now samples the build's guest stack at 200 ms
intervals, without changing VM execution or forcing GC. Source/bytecode
inspection maps the loader's saved return PCs to its module names. The
increase is concentrated while compiling the 1.18 MiB native-interpreter
module and its immediate successors. Most resident memory is outside the
guest heap. A separate from-source compile of that file is actually slightly
smaller/faster than the older source (119200/127804 KiB, 9.66/9.89 s), so extra
Date code size alone is not an adequate causal explanation for the whole-build
peak. Source-unit scratch lifetime and allocation cadence must be measured.
Sampling perturbs timings; it is not used as a stock performance score.

## Smaller kernel compilation units

The bytecode loop moves unchanged to `interpreter_dispatch_kernel.js` and
built-in call/indexed-storage/numeric handlers move to `intrinsic_kernel.js`.
The main engine file decreases from 1177415 to 686344 source bytes. The new
units are 225465 and 272667 bytes. The public engine, dependency names,
kernel constants, graph ordering, shared IR and JS/i386 backends are the same.
There is no runtime forwarding layer, guest language shortcut, raw machine
code block or host-GC call. Canonical debug-source discovery includes both
new files. Native contract 183/file format 2 remains valid: all **864488 x86
bytes are bit identical** to the prior image.

First unprofiled js_min build: **112.41 s / 280364 KiB peak RSS**, versus
112.11 s / 383368 KiB for the retained monolithic Date image. RSS falls 26.9%
and is 4.9% below the pre-Date control's 294880 KiB. These are same-binary
source builds with the normal library path and no host-GC/heap-policy change.
No CPU speedup is inferred from a roughly 0.3% timing difference.
Node and js_min outputs are bit identical, snapshot SHA-256
`8f843fc4b30a27ecc37c7b39c28aa95bf98e99447c537da023ab6921ad5dcf0b`.
Receipts: `artifacts/perf183-modular{,-jsmin}*` and
`artifacts/perf183-build-stacks.{jsonl,log}`.

Hello, existing object integration and the 24-round native GC workload pass
through the new executable with its input snapshot path renamed away. The
debug consumer check passes default and O0, with 394 canonical functions,
unchanged debug/non-debug instructions, statement mappings and local-variable
availability. Full-suite/platform acceptance is still pending.

## CPU regression remains open

The modular executable still times out on dictionary partition 6: 10028 ms,
process 35.17 s / 212624 KiB. Do not claim the memory reduction fixes execution
performance. Restore the formerly passing case and obtain useful headroom,
then run the complete acceptance cycle rather than repeating broad suites
for each unproven candidate.

The existing native profiler gains an explicit worker mode. The ECMA entry
starts `profil` inside the forked worker (profiling timers are not inherited),
publishes its PID, and the Node observer verifies that PID is the launched
process's direct child before reading/signaling it. Exactly one worker runs;
there are no profiling threads or language-support callbacks. The existing
20-second diagnostic watchdog is not an acceptance limit. Sampling terminates
the diagnostic; its incomplete run is never counted as a conformance pass.
The first seven-second worker window collects 582 native samples: dispatch
38.0%, slot-hint lookup 10.0%, frame entry 8.6%, call setup 7.4%, flat string
concatenation 4.5%. These are statistical regions, not exact accounting or a
causal old/new comparison. Receipt: `perf183-modular-worker-profile.log`.

```sh
node guest_vm/tools/profile_native_vm.js --follow-worker --direct-entry \
  --executable --symbols artifacts/worker.symbols.json --after-seconds 1 \
  artifacts/perf183-modular.exe 7 guest_vm/tools/profile_ecma_entry.js \
  --fork ecma_5/Object/15.2.3.6-dictionary-redefinition-6-of-8.js
```

Next: compare actual worker CPU/GC/allocation costs on matched images, fix
shared VM costs, check the default-watchdog passing set, and then run the
full ECMA/Test262/Octane/demo/GC/build identity and platform/application cycle.
Do not alter external tests, C code, demos, limits or the approved skip lists.
