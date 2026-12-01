# Process Transcript

This directory contains an ECMAScript 5.1 Node.js script that converts a Codex/OpenAI transcript `.jsonl` file into a plain text conversation log.

It also contains a separate ECMAScript 5.1 Node.js script that scans `~/.codex/sessions/` logs and estimates the total token cost for `gpt-5.4`.

## What it does

- Reads an explicit `.jsonl` transcript file
- Extracts only visible `user` and `assistant` messages
- Includes reasoning entries when present
- Includes tool calls and tool call outputs
- Includes patch tool calls and patch results
- Includes explicit file-read and file-listing events when the transcript tagged them
- Includes command results by default
- Includes user interrupt events (`turn_aborted`) by default
- Supports `--verbose` to include broader operational and lifecycle events
- Writes to standard output by default
- Writes to a `.txt` file when an output path is provided
- Preserves the transcript timestamp for each message
- Skips hidden `encrypted_content`
- Ignores internal aborted-turn marker messages

## Location

- Script: `ai_experiments/process_transcript/process_transcript.js`
- Cost script: `ai_experiments/process_transcript/calculate_gpt54_session_cost.js`
- Literate cost script: `ai_experiments/process_transcript/calculate_gpt54_session_cost_literate.js`
- Input: explicit `.jsonl` file path
- Default output location: standard output

## Requirements

- Node.js
- The script itself uses ES5.1-style syntax (`var`, classic functions, no arrow functions, no `let`/`const`)

## Usage

From the repository root:

```sh
node ai_experiments/process_transcript/process_transcript.js transcripts/example.jsonl
```

This reads the given transcript file and prints the rendered log to standard output.

You can also provide an output file:

```sh
node ai_experiments/process_transcript/process_transcript.js transcripts/example.jsonl transcripts/example.txt
```

Verbose mode includes extra non-encrypted event data such as generic command completions, custom tool outputs, and lifecycle events:

```sh
node ai_experiments/process_transcript/process_transcript.js --verbose transcripts/example.jsonl
node ai_experiments/process_transcript/process_transcript.js --verbose transcripts/example.jsonl transcripts/example.txt
```

To estimate the total `gpt-5.4` session cost from Codex logs:

```sh
node ai_experiments/process_transcript/calculate_gpt54_session_cost.js
```

The literate version is also a directly runnable JavaScript file:

```sh
node ai_experiments/process_transcript/calculate_gpt54_session_cost_literate.js
```

You can also point it at a different sessions directory:

```sh
node ai_experiments/process_transcript/calculate_gpt54_session_cost.js ~/.codex/sessions
```

You can point it at a single `.jsonl` log file instead of a directory tree:

```sh
node ai_experiments/process_transcript/calculate_gpt54_session_cost.js /path/to/session.jsonl
```

Use `--detailed` for a per-session breakdown in addition to the aggregate summary:

```sh
node ai_experiments/process_transcript/calculate_gpt54_session_cost.js --detailed
node ai_experiments/process_transcript/calculate_gpt54_session_cost.js --detailed ~/.codex/sessions
```

## Output format

Each message is written like this:

```text
[2026-04-30T09:09:49.191Z] GPT
The build is still running.

[2026-04-30T09:09:45.795Z line 123] Tool Call
name: exec_command
call_id: example_call_id
arguments:
  {"cmd":"./bootstrap-i386.sh","workdir":"/home/foo/src/gpt/tcc-0.9.27"}

[2026-04-30T09:09:46.988Z line 124] Tool Output
call_id: example_call_id
output:
  Chunk ID: f6171d
  Wall time: 1.0009 seconds
  Process running with session ID <example-process-id>

[2026-04-30T09:06:35.340Z line 9] Reasoning
[encrypted reasoning omitted]

[2026-04-30T09:07:50.708Z line 79] Custom Tool Call
name: apply_patch
call_id: example_call_id
status: completed
input:
  *** Begin Patch
  ...

[2026-04-30T09:07:51.244Z line 81] Patch Result
call_id: example_call_id
status: completed
success: true
stdout:
  Success. Updated the following files:
  A /path/to/file

[2026-04-30T09:11:47.923Z line 173] File Read
call_id: example_call_id
status: completed
exit_code: 0
operation: read
  path: /home/foo/src/gpt/tcc-0.9.27/bootstrap-i386.sh
content:
  #!/bin/sh
  ...

[2026-04-30T09:09:41.952Z line 150] User
run the bootstrap
```

## Notes

- Every rendered section includes the source `.jsonl` line number or line range.
- The converter uses `response_item` entries for visible chat, reasoning, tool calls, tool outputs, and custom tool calls.
- It also uses `event_msg` entries for `patch_apply_end` and file-oriented `exec_command_end` records.
- It includes `turn_aborted` by default so user interruptions are visible.
- In `--verbose` mode it also includes additional non-encrypted operational events such as `custom_tool_call_output`, `task_started`, `task_complete`, and similar lifecycle records.
- Most reasoning entries in these transcripts are encrypted. Those are rendered as `[encrypted reasoning omitted]` because the script skips `encrypted_content`.
- If you pass an output file path, the script writes there. Otherwise it writes to standard output.

## Cost Calculation Notes

- `calculate_gpt54_session_cost.js` is separate from `process_transcript.js`; it does not change the transcript rendering path.
- It scans `~/.codex/sessions/` recursively by default, but it can also scan an explicit directory or a single `.jsonl` file.
- It follows `turn_context.payload.model` to determine which token-count snapshots belong to `gpt-5.4`.
- It uses `event_msg` records of type `token_count` and reads `payload.info.total_token_usage`, which is cumulative within a session file.
- To avoid double-counting, it prices the delta between consecutive cumulative snapshots rather than summing every snapshot directly.
- It treats `cached_input_tokens` as a subset of `input_tokens`, so uncached input is `input_tokens - cached_input_tokens`.
- It treats `reasoning_output_tokens` as informational only because reasoning tokens are included inside `output_tokens`, so the script does not bill them separately.
- In default mode it prints one aggregate summary. With `--detailed`, it also prints a per-session breakdown sorted by estimated total cost.
- The script uses the OpenAI GPT-5.4 standard API prices verified on 2026-05-07: input `$2.50 / 1M`, cached input `$0.25 / 1M`, output `$15.00 / 1M`.
- Official references used in the code comments:
  - Pricing: https://openai.com/api/pricing/
  - Usage schema: https://platform.openai.com/docs/api-reference/responses/list
  - Prompt caching: https://developers.openai.com/api/docs/guides/prompt-caching

## Generic session cost calculator (GPT-5.4 and later)

`calculate_session_cost.js` is a separate ES5.1 Node.js program. It includes the
published GPT-5.4, 5.5, 5.6, 6, 6.1 and 6.2 model variants in the official text
model pricing tables, including mini/nano, Pro, Sol/Terra/Luna and the listed
specialist configurations. It streams JSONL input so large rollouts do not have
to fit in one JavaScript string. It leaves the existing calculators unchanged.

```sh
node ai_experiments/process_transcript/calculate_session_cost.js --help
node ai_experiments/process_transcript/calculate_session_cost.js --detailed
node ai_experiments/process_transcript/calculate_session_cost.js --model gpt-5.4 --context short
node ai_experiments/process_transcript/calculate_session_cost.js --match guest_vm --json --detailed
```

The optional positional input is a single JSONL file or a recursively scanned
directory (default `~/.codex/sessions`). `--match TEXT` selects **whole sessions**
whose cwd, user messages or tool calls contain that literal string. A mention
selects all usage in that session, including earlier work on other projects.
It does not attempt to allocate individual requests to projects. Use a specific
rollout file for a reproducible session total. `--exclude-session ID` is
repeatable and can exclude this calculator-development conversation when using
`--match guest_vm` across the entire sessions directory.

The calculation subtracts each preceding cumulative usage snapshot before
filtering by model. Repeated snapshots contribute zero. Counter decreases start
fresh segments, matching the original calculator's reset policy. The report
records resets and malformed lines; malformed lines are skipped. Mirrored
`token_usage_record` entries are not added to `token_count` entries. Cached input
is subtracted from input before charging the normal input rate, and reasoning
output is already included in output. See the official
[usage and caching documentation](https://developers.openai.com/api/docs/guides/prompt-caching).

Rates are USD per million tokens from the
[official pricing tables](https://developers.openai.com/api/docs/pricing.md),
checked on 2026-12-01. The default `--context auto` selects the long-context rate
when `last_token_usage.input_tokens` exceeds 272,000. If that field is absent,
it uses the snapshot input delta. It never uses the cumulative session input or
model context-window capacity as the request size. A snapshot that aggregates
multiple requests cannot reliably expose each request's size; automatic context
classification is an estimate in that case. `--context short` and `--context long`
force a rate tier, with short rates used for models that have no separate long
rate. `--context short` also reproduces the original GPT-5.4 pricing policy.

These are fixed **standard API reference prices**, applied to historical tokens.
They do not reconstruct historical promotions, Fast/Priority/Flex/Batch pricing,
regional surcharges, explicit cache-write charges or separately billed tools.
They are not a ChatGPT subscription bill. To use different rates or add future
models, pass `--pricing FILE`, with a JSON object like this (arrays are uncached
input, cached input, output; `null` cached price means unsupported):

```json
{
  "gpt-6.1-sol": {
    "short": [2, 0.1, 10],
    "long": [4, 0.2, 15]
  }
}
```

Unrecognized models and unsupported cached usage remain in token totals and
increase `unpriced_snapshots`; the JSON report has `complete: false` and the
command exits with status 2. A no-match result also exits with status 2. Invalid
arguments and read errors exit with status 1. Known dated model names inherit
the corresponding base model's rates; other aliases require an explicit entry.

### Guest VM session estimate

The guest VM work is in a long-running session logged from 2026-08-17 through
2026-11-30. To reproduce the saved report:

```sh
node ai_experiments/process_transcript/calculate_session_cost.js --json --detailed \
  /path/to/guest-vm-session.jsonl \
  > ai_experiments/process_transcript/guest_vm_session_cost.json
```

The result in `guest_vm_session_cost.json` is **$2,109.631564 USD**:

| Model | Estimated cost |
| --- | ---: |
| GPT-5.6 Sol | $1,346.486369 |
| GPT-6.1 Sol | $763.145195 |

This is the entire session, including its initial MMVM work before `guest_vm`
was introduced. It contains 6,266,184,368 input tokens (6,191,201,536 cached) and
17,252,246 output tokens. There are 5,060 long-context snapshots, seven counter
resets, four malformed JSONL lines and no unpriced snapshots. A complete pricing
mapping does not imply that malformed records contain no missing usage.

Validation: on the five GPT-5.4 sessions under `~/.codex/sessions/2026/05/07`,
`--model gpt-5.4 --context short` matches every input/cached/output/reasoning count
and every cost component of `calculate_gpt54_session_cost.js` (total
$17.5207105, within floating-point rounding). Run the focused synthetic checks:

```sh
node ai_experiments/process_transcript/test_calculate_session_cost.js
```
