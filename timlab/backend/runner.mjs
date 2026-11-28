/** Fixed stdin/stdout bridge. Browser and HTTP API run one solver implementation. */
import { validateDesign, simulate, generateCandidates } from '../dist/engine.js';

const limit = 131072;
let bytes = 0;
const chunks = [];
let phase = 'validation';
try {
  for await (const chunk of process.stdin) {
    bytes += chunk.length;
    if (bytes > limit) throw new Error('입력은 128 KiB 이하여야 합니다.');
    chunks.push(chunk);
  }
  const request = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!request || !request.design || typeof request.design !== 'object') throw new Error('design 객체가 필요합니다.');
  const validation = validateDesign(request.design);
  if (Array.isArray(validation) && validation.length) throw new Error(validation.join(' / '));
  if (validation && validation.valid === false) throw new Error((validation.errors || ['입력 오류']).join(' / '));
  let result;
  phase = 'calculation';
  if (request.operation === 'simulate') {
    result = simulate(request.design, request.options || {});
  } else if (request.operation === 'candidates') {
    const count = request.count ?? 8;
    if (!Number.isInteger(count) || count < 1 || count > 12) throw new RangeError('후보 수는 1–12여야 합니다.');
    const descriptors = generateCandidates(request.design, count);
    result = descriptors.map(candidate => simulate(request.design, candidate));
  } else {
    throw new RangeError('지원하지 않는 연산입니다.');
  }
  process.stdout.write(JSON.stringify({ ok: true, result }));
} catch (error) {
  const kind = phase === 'validation' || error instanceof RangeError ? 'validation' : 'internal';
  process.stdout.write(JSON.stringify({ ok: false, kind, error: kind === 'validation' ? String(error?.message || '입력 오류') : '계산 엔진에서 오류가 발생했습니다.' }));
  process.exitCode = 1;
}
