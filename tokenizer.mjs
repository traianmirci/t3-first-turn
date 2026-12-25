// Talk only to an explicitly selected local llama-server. No inference requests.
import { request } from 'node:http';

function post(endpoint, path, body) {
  return new Promise((resolve, reject) => {
    const req = request({ ...endpoint, path, method: 'POST', agent: false,
      headers: { 'Content-Type': 'application/json' } }, res => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`${path} returned HTTP ${res.statusCode}`));
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (err) { reject(err); }
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(180000, () => req.destroy(new Error(`${path} timed out`)));
    req.end(JSON.stringify(body));
  });
}

export function localCounter({ socket, port }) {
  if (socket === undefined && port === undefined) return null;
  if (socket !== undefined && port !== undefined) throw new Error('Pick --socket or --port.');
  if (socket !== undefined && !socket) throw new Error('Expected a local socket path.');
  if (port !== undefined && (!/^[0-9]+$/.test(port) || +port < 1 || +port > 65535)) {
    throw new Error('Expected a port from 1 to 65535.');
  }
  const endpoint = socket ? { socketPath: socket } : { host: '127.0.0.1', port: +port };
  return async content => {
    const { prompt } = await post(endpoint, '/apply-template', {
      messages: [{ role: 'user', content }],
      chat_template_kwargs: { enable_thinking: false, reasoning_effort: 'off' },
    });
    if (typeof prompt !== 'string') throw new Error('Missing chat template output.');
    const { tokens } = await post(endpoint, '/tokenize', {
      content: prompt, add_special: true, parse_special: true,
    });
    if (!Array.isArray(tokens)) throw new Error('Missing token IDs.');
    return tokens.length;
  };
}
