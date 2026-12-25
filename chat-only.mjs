// Reference port of the Swift connector's two text-block transformation.
// For this benchmark the client supplies a T3 instruction block and a runtime block.
// No tool client exists. Never apply this to an agent that can use those tools.
import { createHash } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest('base64');
const toolHelp = new Set([
  '9X0pAm/v/UytdRshNo2OmxVZx7j1x4Bt/YIWc4JrTes=',
  'e5fai7mwHgN7KImHQsZjp6K1bIoWB4Yc0LTsABHABuY=',
  'dt/UD6eL3Q4RJiLhsVnPO+SDQ7kqKtuNjjBrIIn3wvE=',
  '6c+C5KU3+08rusvJ2SaUQK8wLXi4v5K7dR9kjvUMNlE=',
  'wxGL7FqoKbAw49ZR+/HGf7UCWJjHTFFQBRiC/Gmb+7I=',
  'ubgvjKCf0P1jNwekDtcdC/hdzSPJ//dHSjZLipLdntA=',
  'O+6nziibSun5o2TOacEXYbiGpI8t+Gm3ZIqjb84TcSg=',
  'P8D3URqSwkvywbfTwQLDndZrm5P5zAQkJVou1+wdDho=',
]);
const prHelp = 'H/ZEfiRNDJ/pT9rOmr+4hf7mNo2qna3GXqUdzV1jGOY=';
const capability = 'This local chat can discuss text and pasted code. It has no tools, file access or terminal.';

export function chatOnly(blocks) {
  const [first, runtime] = blocks;
  const boundary = first.indexOf('\n</t3_code_instructions>\n\n<user_request>\n');
  const start = first.indexOf('\n\n## T3 Code ');
  if (!first.startsWith('<t3_code_instructions>\n## T3 Code interaction mode: ') ||
      !first.endsWith('\n</user_request>') || start < 0 || start >= boundary ||
      !toolHelp.has(digest(first.slice(start, boundary)))) return blocks;

  const result = [...blocks];
  result[0] = first.slice(0, start) + '\n\n' + capability + first.slice(boundary);
  const head = '</runtime_info>';
  const end = '</pull_request_linking>';
  if (runtime?.startsWith('<runtime_info>') && runtime.includes(head)) {
    const from = runtime.indexOf(head) + head.length;
    const to = runtime.indexOf(end, from);
    if (to >= 0 && digest(runtime.slice(from, to + end.length)) === prHelp) {
      result[1] = runtime.slice(0, from) + runtime.slice(to + end.length);
    }
  }
  return result;
}
