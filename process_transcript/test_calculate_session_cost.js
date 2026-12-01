'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var calculator = require('./calculate_session_cost');
var fixture = path.join(__dirname, '.session_cost_test_' + process.pid + '.jsonl');
function usage(input, cached, output) {
  return {input_tokens: input, cached_input_tokens: cached, output_tokens: output,
    reasoning_output_tokens: Math.floor(output / 2)};
}
function tokens(u, last) {
  return {type: 'event_msg', payload: {type: 'token_count', info: {total_token_usage: u,
    last_token_usage: last || u}}};
}
var records = [
  {type: 'session_meta', payload: {id: 'test', cwd: '/repo'}},
  {type: 'turn_context', payload: {model: 'gpt-5.4'}},
  tokens(usage(1000, 800, 100)),
  tokens(usage(1000, 800, 100)),
  {type: 'turn_context', payload: {model: 'gpt-6.1-sol'}},
  tokens(usage(301000, 200800, 200), usage(300000, 200000, 100)),
  {type: 'token_usage_record', payload: {usage: usage(300000, 200000, 100)}},
  tokens(usage(200, 100, 20)),
  {type: 'response_item', payload: {type: 'function_call', arguments: '{"cwd":"guest_vm"}'}},
  {type: 'turn_context', payload: {model: 'gpt-future'}},
  tokens(usage(300, 150, 30))
];
try {
  fs.writeFileSync(fixture, records.map(function (r) { return JSON.stringify(r); }).join('\n') + '\n{broken\n');
  var r = calculator.processFile(fixture, {context: 'auto', match: 'guest_vm'}, calculator.pricing);
  assert.strictEqual(r.matched, true);
  assert.strictEqual(r.counter_resets, 1);
  assert.strictEqual(r.malformed_jsonl_lines, 1);
  assert.strictEqual(r.models['gpt-5.4'].snapshots, 1);
  assert.strictEqual(r.models['gpt-5.4'].usage.output_tokens, 100);
  assert(Math.abs(r.models['gpt-5.4'].costs.total_cost - 0.0022) < 1e-12);
  assert.strictEqual(r.models['gpt-6.1-sol'].long_context_snapshots, 1);
  assert.strictEqual(r.models['gpt-6.1-sol'].usage.input_tokens, 300200);
  assert(Math.abs(r.models['gpt-6.1-sol'].costs.total_cost - 0.44191) < 1e-12);
  assert.strictEqual(r.models['gpt-future'].unpriced_snapshots, 1);
  r = calculator.processFile(fixture, {context: 'short', model: 'gpt-6.1-sol'}, calculator.pricing);
  assert.strictEqual(Object.keys(r.models).length, 1);
  assert.strictEqual(r.models['gpt-6.1-sol'].usage.input_tokens, 300200);
  assert.strictEqual(r.models['gpt-6.1-sol'].long_context_snapshots, 0);
  r = calculator.processFile(fixture, {context: 'auto', match: 'absent'}, calculator.pricing);
  assert.strictEqual(r.matched, false);
  console.log('Passed: duplicate snapshots, model-switch deltas, counter reset, long context, mirror records, unknown models, malformed lines and session matching.');
} finally { if (fs.existsSync(fixture)) { fs.unlinkSync(fixture); } }
