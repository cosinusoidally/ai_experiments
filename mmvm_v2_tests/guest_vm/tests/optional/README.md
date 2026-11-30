# Optional long-running tests

These workloads are explicitly opt-in. They are not included by
`guest_vm/tests/run_tests.js` or `run_tests.sh`, and must not be added to the
standard regression runs merely because they live below `tests/`.

## Array and string allocation churn

`array_string_churn.js` reproduces the array/`toString()` allocation workload:
each call creates an array of 1,000 integers and converts it to a string. It
retains neither the array nor the result between calls, and does not force GC
or change VM collection policy. The default **1,000,000 calls is very slow**.
Progress is printed every 1,000 calls. This is a memory-behaviour reproduction,
not an automatic pass/fail assertion about RSS.

Run explicitly from `mmvm_v2_tests`, substituting your executable name:

```sh
./artifacts/guest_vm.exe guest_vm/tests/optional/array_string_churn.js
```

An optional positive integer argument selects a shorter workload. For example,
a one-call smoke check, without running the long reproduction:

```sh
./artifacts/guest_vm.exe guest_vm/tests/optional/array_string_churn.js 1
node guest_vm/tests/optional/array_string_churn.js 1
LD_LIBRARY_PATH=../../firefox-1.0.8/lib ../../mmvm_v2/artifacts/js_min.exe guest_vm/tests/optional/array_string_churn.js 1
```

When investigating memory use, observe RSS over time with your usual process
monitor. There is deliberately no fixed RSS threshold: committed heap pages
can remain resident after collection, so RSS alone does not prove a live-object
leak. Use VM heap/collection instrumentation to distinguish retained objects,
reusable free space and committed memory.
