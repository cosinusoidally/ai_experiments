# Documentation review, 20 December 2026

This is a **documentation-only** review at native contract **171**, standalone
file format **2**. It changes no VM, demo, harness, compiler, build or external
application source. Remaining Date and Unicode implementation work stays
parked. Existing corpus selection, limits and recorded matrix results are
unchanged.

## Scope and authority

The review inventories the 162 existing Markdown files under `mmvm_v2_tests`,
including root setup/demo guides, current topic references, source-adjacent
notes, test/status ledgers, original plans and dated reports. This review
record is the additional file. Current references are checked against their
source owners; historical records are checked for misleading current-status
claims and routing, not re-measured or rewritten as fresh acceptance.

[The index](README.md) now starts with tasks and current references rather
than several competing checkpoint summaries. [The source map](documentation-map.md)
identifies code owners, limitations and which documents are history.
[Validation](validation.md) distinguishes the current completed cycle from
earlier checkpoints; the December-4 tables are explicitly nested under that
date. Dated reports retain their measurements, failed trials and qualifications.

## Material corrections

- Remove conflicting current contracts (167/165 versus 171) and replace stale
  "latest" links, image sizes and bootstrap-memory tables with the completed
  contract-171 report. Keep file format and native contract separate.
- Document the two-phase native/external program-allocation transaction in
  compilation, data structures and GC references, not only its incident report.
- Correct `logHostCalls`: it logs native call/construct fallback events as
  well as explicit embedder events. `forbidHostCalls` does not reject all
  semantic fallback; neither flag is a complete independence audit.
- Remove the obsolete 1-GiB override from the current Windows mishmashvm
  reproduction command. Retain the historical workaround and explain the
  configured temporary-directory prerequisite without changing the application.
- Correct the register-packing note: handler-local packing is implemented;
  actual `with` remains excluded. Distinguish native optimized stack reuse
  from `-O0`, and public versus private argument-list representations.
- Distinguish Linux full-suite results, Wine focused/full checks and old
  physical-XP evidence. Do not imply fresh physical-Windows validation.
- Mark old host-boundary, GC, memory, size and performance investigations as
  historical rather than live missing-feature lists.
- Explain the 105-file Node parity gap, including parked Date/Unicode,
  watchdog workloads and tests requiring post-ES5.1 features. Do not count
  guest-only passes against missing Node passes or change skips to hide gaps.
- Treat ignored artifact paths as temporary receipt locations, not files
  guaranteed to exist after cleanup or a fresh checkout.

## Verification and limits

The final audit covers **163 Markdown files**, **761 local file links** and
**52 heading-fragment links**: zero missing files, unresolved heading links,
absolute file links or system-specific path references. The review also checks
for obsolete current-version claims and whitespace errors. All tracked changes
are Markdown; compatibility versions, source and matrix data are untouched.

Four complete examples are extracted directly from the current API/context
documents and run serially under **Node and the existing i386 js_min**:

1. Basic VM creation, eval completion and teardown.
2. A synchronous embedding callback.
3. Budget/host-call cooperative scheduling and completion.
4. Separate global bindings, shared prototypes, explicit rooting and a
   cross-context function surviving destruction of its original context.

All four pass on each host. The js_min version uses the documented single-load
equivalent instead of CommonJS; no binary is rebuilt. The extraction driver
is temporary under ignored `artifacts/`, not another checked-in language test.

No full Test262/ECMA/Octane run, source snapshot build, cscript build, graphical
session or network/debugger acceptance is performed for this docs-only pass.
Those results remain the dated [full-cycle report](isfinite-full-validation.md),
with its one watchdog-dependent strict-comparison flag and performance caveats.
This review is not new proof of full ES5.1 compliance, host independence or
performance equivalence.
