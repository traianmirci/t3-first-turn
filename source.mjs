// Only the two public, type-only-importing formatters from this T3 release.
// Keep dependencies out of the repo. Check the exact bytes before each import.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const revision = '98a435d242584e85c1053ce7996f6e0e6ed9f9c8';
const base = `https://raw.githubusercontent.com/pingdotgg/t3code/${revision}/packages/provider-core/src/server`;
const cache = new URL('./.cache/', import.meta.url);
const expected = {
  orchestrationInstructions: '2a29de2358620feb26b69870781ef97f86aac8cc59d904d5a2588fd91ac5e02e',
  runtimeInstructions: '1df69ca64b2cd0fbb2ae63412a280521a33941907d6da165a4fff0feb28a5045',
};
export const sha256 = value => createHash('sha256').update(value).digest('hex');

async function load(name, download) {
  const local = new URL(name + '.mts', cache);
  let bytes;
  try {
    bytes = await readFile(local);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    if (!download) throw new Error('Missing T3 sources. Run node bench.mjs --fetch once.');
    const response = await fetch(`${base}/${name}.ts`, {
      signal: AbortSignal.timeout(20000), redirect: 'error',
    });
    if (!response.ok) throw new Error(`Could not fetch ${name} (HTTP ${response.status})`);
    bytes = Buffer.from(await response.arrayBuffer());
    if (sha256(bytes) !== expected[name]) throw new Error(`Unexpected download for ${name}`);
    await mkdir(cache, { recursive: true, mode: 0o700 });
    await writeFile(local, bytes, { flag: 'wx', mode: 0o600 });
  }
  if (sha256(bytes) !== expected[name]) throw new Error(`Unexpected contents in ${name}.mts`);
  return import(local.href);
}

export async function formatters(download = false) {
  const { t3AcpPromptWithInstructions } = await load('orchestrationInstructions', download);
  const { buildRuntimeInstructions } = await load('runtimeInstructions', download);
  const runtime = buildRuntimeInstructions({
    agentFeedback: 'off', harness: 'acpRegistry',
    model: 'huihui-qwen4-35b-a3b-ud-iq1-s', pullRequestLinking: true,
  });
  return (state, prompt = 'hola!', previousState) => [
    t3AcpPromptWithInstructions({ prompt, state, previousState }),
    runtime,
  ];
}
