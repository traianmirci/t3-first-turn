import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import { formatters, sha256 } from './source.mjs';
import { chatOnly } from './chat-only.mjs';
import { localCounter } from './tokenizer.mjs';

const { values } = parseArgs({ options: {
  help: { type: 'boolean' }, fetch: { type: 'boolean' }, socket: { type: 'string' }, port: { type: 'string' },
} });
if (values.help) {
  console.log('node bench.mjs [--fetch] [--port NUMBER | --socket PATH]\n' +
    '  --fetch    Fetch the two pinned T3 formatters if missing.\n' +
    '  --port     Count with llama-server on 127.0.0.1.\n' +
    '  --socket   Count with llama-server on a local Unix socket.\n' +
    'By default the benchmark verifies inputs and shows recorded counts.');
  process.exit(0);
}
const counter = localCounter(values);
const render = await formatters(values.fetch);
const sample = JSON.parse(await readFile(new URL('./sample.json', import.meta.url), 'utf8'));
const measured = new Map();

async function count(text, record) {
  if (Buffer.byteLength(text) !== record.bytes || sha256(text) !== record.sha256) {
    throw new Error('Input differs from the reference run. Check the formatter and the chat-only transformation.');
  }
  if (!counter) return record.tokens;
  if (!measured.has(text)) measured.set(text, await counter(text));
  return measured.get(text);
}

const plain = await count('hola!', sample.plain);
const rows = [];
for (const { state, input, chat } of sample.cases) {
  const label = !state.hasT3Mcp ? 'No MCP (control)' :
    ['Core', state.hasBrowserTools && 'browser', state.hasDeviceTools && 'device'].filter(Boolean).join(' + ');
  const original = render(state);
  const compact = chatOnly(original);
  const before = await count(original.join('\n\n'), input);
  const after = await count(compact.join('\n\n'), chat);
  rows.push({ 'T3 descriptions': label, 'Input tokens': before, 'Chat tokens': after,
    'Fewer tokens': before - after, 'Reduction': before ? ((before - after) / before * 100).toFixed(1) + '%' : 'n/a' });
}
console.log(counter ? 'Live counts from your local llama-server.' :
  'Verified prompt bytes and hashes. Token counts are recorded Qwen4 measurements.');
console.log('Plain greeting with chat template:', plain, 'tokens');
console.table(rows);
