#!/usr/bin/env node
'use strict';

/* ES5.1. USD API token-cost estimates, not ChatGPT subscription charges.
 * Rates: https://developers.openai.com/api/docs/pricing.md (2026-12-01).
 * Usage: https://developers.openai.com/api/docs/guides/prompt-caching
 * Cached input is a subset of input; reasoning is already included in output.
 * Consecutive cumulative token_count snapshots are differenced BEFORE filtering
 * by model. A counter decrease starts a new accounting segment, as in the old
 * GPT-5.4 calculator. token_usage_record mirrors are never added a second time.
 */
var fs = require('fs');
var path = require('path');
var os = require('os');
var StringDecoder = require('string_decoder').StringDecoder;
var KEYS = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
/* Arrays are [uncached input, cached input, output], dollars per million.
 * Long context means request input >272000, NOT cumulative session input.
 * These are fixed reference rates; historical promotions are not inferred.
 */
var PRICING = {
  'gpt-5.4': {short: [2.5, 0.25, 15], long: [5, 0.5, 22.5]},
  'gpt-5.4-pro': {short: [30, null, 180], long: [60, null, 270]},
  'gpt-5.4-mini': {short: [0.75, 0.075, 4.5]},
  'gpt-5.4-nano': {short: [0.2, 0.02, 1.25]},
  'gpt-5.5': {short: [5, 0.5, 30], long: [10, 1, 45]},
  'gpt-5.5-pro': {short: [30, null, 180], long: [60, null, 270]},
  'gpt-5.6-sol': {short: [4, 0.4, 20], long: [8, 0.8, 30]},
  'gpt-5.6-terra': {short: [2, 0.2, 12], long: [4, 0.4, 18]},
  'gpt-5.6-luna': {short: [0.2, 0.02, 1.2], long: [0.4, 0.04, 1.8]},
  'gpt-6-sol': {short: [2, 0.2, 10], long: [4, 0.4, 15]},
  'gpt-6-astra': {short: [10, 1, 50], long: [20, 2, 75]},
  'gpt-6.1-sol': {short: [2, 0.1, 10], long: [4, 0.2, 15]},
  'gpt-6.1-terra': {short: [1, 0.05, 5], long: [2, 0.1, 7.5]},
  'gpt-6-luna': {short: [0.1, 0.01, 0.5], long: [0.2, 0.02, 0.75]},
  'gpt-6.2-astra': {short: [8, 0.4, 40], long: [16, 0.8, 60]},
  'gpt-6.2-sol': {short: [2, 0.1, 10], long: [4, 0.2, 15]},
  'gpt-6-cyber': {short: [20, 2, 100]},
  'gpt-6-rosalind': {short: [10, 1, 50]},
  'gpt-6-astra-law': {short: [10, 1, 50]},
  'gpt-6.2-astra-law': {short: [8, 0.4, 40]},
  'gpt-6-astra-healthcare': {short: [10, 1, 50]},
  'gpt-6.1-sol-healthcare': {short: [2, 0.1, 10]},
  'gpt-6.2-astra-healthcare': {short: [8, 0.4, 40]},
  'gpt-6.2-sol-healthcare': {short: [2, 0.1, 10]}
};
function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function zero() {
  return {input_tokens: 0, cached_input_tokens: 0, output_tokens: 0, reasoning_output_tokens: 0};
}
function add(a, b) { KEYS.forEach(function (k) { a[k] += b[k]; }); }
function snapshot(raw) {
  var u = zero();
  KEYS.forEach(function (k) {
    var n = raw[k];
    if (n !== undefined && (typeof n !== 'number' || !isFinite(n) || n < 0)) {
      throw new Error('Invalid token count: ' + k);
    }
    u[k] = n || 0;
  });
  return u;
}
function difference(prev, now) {
  var reset = !prev || KEYS.some(function (k) { return now[k] < prev[k]; });
  var d = zero();
  KEYS.forEach(function (k) { d[k] = now[k] - (reset ? 0 : prev[k]); });
  return d;
}
function expand(p) {
  return p === '~' ? os.homedir() : p.indexOf('~/') === 0 ? path.join(os.homedir(), p.slice(2)) : p;
}
/* Read incrementally: the guest VM rollout alone is over 800 MB. */
function eachLine(file, callback) {
  var fd = fs.openSync(file, 'r');
  var buffer = Buffer.alloc ? Buffer.alloc(65536) : new Buffer(65536);
  var decoder = new StringDecoder('utf8');
  var pending = '';
  var n, at;
  try {
    while ((n = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      pending += decoder.write(buffer.slice(0, n));
      while ((at = pending.indexOf('\n')) >= 0) {
        callback(pending.slice(0, at));
        pending = pending.slice(at + 1);
      }
    }
    pending += decoder.end();
    if (pending.trim()) { callback(pending); }
  } finally { fs.closeSync(fd); }
}
function filesUnder(p, out) {
  var stat = fs.lstatSync(p);
  if (stat.isDirectory()) {
    fs.readdirSync(p).sort().forEach(function (name) { filesUnder(path.join(p, name), out); });
  } else if (stat.isFile() && /\.jsonl$/i.test(p)) { out.push(p); }
}
function bucket() {
  return {usage: zero(), costs: {uncached_input_cost: 0, cached_input_cost: 0, output_cost: 0, total_cost: 0},
    snapshots: 0, long_context_snapshots: 0, unpriced_snapshots: 0};
}
function normalizeModel(name, rates) {
  if (own(rates, name)) { return name; }
  return name.replace(/-\d{4}-\d{2}-\d{2}$/, '');
}
function processFile(file, options, rates) {
  var result = {file_path: file, session_id: null, cwd: null, first_timestamp: null,
    last_timestamp: null, matched: !options.match, malformed_jsonl_lines: 0,
    counter_resets: 0, models: Object.create(null)};
  var model = 'unknown';
  var prev = null;
  eachLine(file, function (line) {
    var r, p, now, d, name, b, rate, longContext, requestInput;
    if (!line.trim()) { return; }
    try { r = JSON.parse(line); } catch (e) { result.malformed_jsonl_lines += 1; return; }
    p = r.payload || {};
    if (!result.first_timestamp) { result.first_timestamp = r.timestamp || null; }
    result.last_timestamp = r.timestamp || result.last_timestamp;
    if (r.type === 'session_meta') {
      result.session_id = p.id || p.session_id;
      result.cwd = p.cwd || null;
    }
    /* Match session cwd, user messages and executed tool arguments, not quoted
     * tool output or assistant prose. Matching selects the WHOLE session. */
    if (options.match && ((r.type === 'session_meta' && (p.cwd || '').indexOf(options.match) >= 0) ||
        (r.type === 'turn_context' && (p.cwd || '').indexOf(options.match) >= 0) ||
        (r.type === 'response_item' && (p.role === 'user' || p.type === 'function_call' ||
          p.type === 'custom_tool_call') && JSON.stringify(p).indexOf(options.match) >= 0) ||
        (r.type === 'event_msg' && p.type === 'user_message' && JSON.stringify(p).indexOf(options.match) >= 0))) {
      result.matched = true;
    }
    if (r.type === 'turn_context' && p.model) { model = p.model; }
    if (r.type !== 'event_msg' || p.type !== 'token_count' || !p.info || !p.info.total_token_usage) { return; }
    now = snapshot(p.info.total_token_usage);
    if (prev && KEYS.some(function (k) { return now[k] < prev[k]; })) { result.counter_resets += 1; }
    d = difference(prev, now);
    prev = now;
    if (options.model && model !== options.model) { return; }
    if (!KEYS.some(function (k) { return d[k] > 0; })) { return; }
    name = normalizeModel(model, rates);
    b = result.models[model] || (result.models[model] = bucket());
    add(b.usage, d);
    b.snapshots += 1;
    requestInput = p.info.last_token_usage && p.info.last_token_usage.input_tokens;
    longContext = options.context === 'long' || (options.context === 'auto' &&
      (typeof requestInput === 'number' ? requestInput : d.input_tokens) > 272000);
    if (longContext) { b.long_context_snapshots += 1; }
    rate = own(rates, name) ? rates[name][longContext ? 'long' : 'short'] || rates[name].short : null;
    if (!rate || (d.cached_input_tokens && rate[1] === null) || d.cached_input_tokens > d.input_tokens) {
      b.unpriced_snapshots += 1;
      return;
    }
    b.costs.uncached_input_cost += (d.input_tokens - d.cached_input_tokens) * rate[0] / 1000000;
    b.costs.cached_input_cost += d.cached_input_tokens * (rate[1] || 0) / 1000000;
    b.costs.output_cost += d.output_tokens * rate[2] / 1000000;
    b.costs.total_cost = b.costs.uncached_input_cost + b.costs.cached_input_cost + b.costs.output_cost;
  });
  return result;
}
function usage() {
  console.log('Usage: node calculate_session_cost.js [options] [logPath]');
  console.log('Default logPath: ~/.codex/sessions (file or recursive directory)');
  console.log('--model NAME       Only price this exact logged model');
  console.log('--match TEXT       Select WHOLE sessions mentioning TEXT in user messages, tool calls or cwd');
  console.log('--exclude-session ID  Exclude a session (repeatable)');
  console.log('--context auto|short|long  Default auto: request input >272000 uses long rates');
  console.log('--pricing FILE     Override/add models: {"model":{"short":[input,cached,output],"long":[...]}}');
  console.log('--json             Machine-readable output');
  console.log('--detailed         Include individual sessions');
  console.log('--help             Show help');
}
function main(args) {
  var opts = {context: 'auto', exclude: []};
  var files = [], sessions = [], models = Object.create(null), totals = bucket();
  var input = null, rates = JSON.parse(JSON.stringify(PRICING)), i, arg, overrides;
  for (i = 0; i < args.length; i += 1) {
    arg = args[i];
    if (arg === '--help' || arg === '-h') { usage(); return; }
    if (arg === '--json' || arg === '--detailed') { opts[arg.slice(2)] = true; continue; }
    if (['--model', '--match', '--exclude-session', '--context', '--pricing'].indexOf(arg) >= 0) {
      if (!args[i + 1] || args[i + 1].indexOf('--') === 0) { throw new Error('Missing value for ' + arg); }
      i += 1;
      if (arg === '--exclude-session') { opts.exclude.push(args[i]); } else { opts[arg.slice(2)] = args[i]; }
    } else {
      if (arg.charAt(0) === '-' || input !== null) { throw new Error('Unexpected argument: ' + arg); }
      input = arg;
    }
  }
  if (['auto', 'short', 'long'].indexOf(opts.context) < 0) { throw new Error('Invalid --context'); }
  if (opts.pricing) {
    overrides = JSON.parse(fs.readFileSync(expand(opts.pricing), 'utf8'));
    Object.keys(overrides).forEach(function (k) { rates[k] = overrides[k]; });
  }
  Object.keys(rates).forEach(function (k) {
    if (!rates[k].short) { throw new Error('Missing short rates for ' + k); }
    ['short', 'long'].forEach(function (tier) {
      var a = rates[k][tier];
      if (a && (a.length !== 3 || a.some(function (n, index) {
        return !(n === null && index === 1) && (typeof n !== 'number' || !isFinite(n) || n < 0);
      }))) { throw new Error('Invalid ' + tier + ' rates for ' + k); }
    });
  });
  input = path.resolve(expand(input || '~/.codex/sessions'));
  filesUnder(input, files);
  if (!files.length) { throw new Error('No .jsonl files found: ' + input); }
  files.forEach(function (file) {
    var s = processFile(file, opts, rates);
    if (!s.matched || opts.exclude.indexOf(s.session_id) >= 0) { return; }
    delete s.matched;
    sessions.push(s);
    Object.keys(s.models).forEach(function (name) {
      var b = s.models[name];
      var target = models[name] || (models[name] = bucket());
      [target, totals].forEach(function (t) {
        add(t.usage, b.usage);
        Object.keys(t.costs).forEach(function (k) { t.costs[k] += b.costs[k]; });
        t.snapshots += b.snapshots;
        t.long_context_snapshots += b.long_context_snapshots;
        t.unpriced_snapshots += b.unpriced_snapshots;
      });
    });
  });
  var report = {input_path: input, match: opts.match || null, model: opts.model || null,
    context: opts.context, pricing_verified_on: '2026-12-01',
    pricing_source: 'https://developers.openai.com/api/docs/pricing.md', pricing: rates,
    estimate_basis: 'Fixed standard API reference rates; not historical invoices or subscription charges.',
    jsonl_files_scanned: files.length, sessions_selected: sessions.length,
    malformed_jsonl_lines: sessions.reduce(function (n, s) { return n + s.malformed_jsonl_lines; }, 0),
    complete: totals.unpriced_snapshots === 0, totals: totals, models: models};
  if (opts.detailed) { report.sessions = sessions; }
  if (opts.json) { console.log(JSON.stringify(report, null, 2)); } else {
    console.log('Selected sessions: ' + sessions.length + ' / ' + files.length + ' files');
    console.log(report.estimate_basis);
    console.log('Context pricing: ' + opts.context);
    Object.keys(models).sort().forEach(function (name) {
      var b = models[name];
      console.log(name + ': $' + b.costs.total_cost.toFixed(6) + ' (' + b.usage.input_tokens +
        ' input, ' + b.usage.cached_input_tokens + ' cached, ' + b.usage.output_tokens + ' output; ' +
        b.long_context_snapshots + ' long-context snapshots)');
    });
    console.log('Total estimated cost (USD): $' + totals.costs.total_cost.toFixed(6));
    console.log('Unpriced snapshots: ' + totals.unpriced_snapshots);
    console.log('Malformed JSONL lines: ' + report.malformed_jsonl_lines);
    if (opts.detailed) { sessions.forEach(function (s) { console.log(JSON.stringify(s, null, 2)); }); }
  }
  if (!sessions.length || !report.complete) { process.exitCode = 2; }
  return report;
}
module.exports = {main: main, processFile: processFile, pricing: PRICING, difference: difference};
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
