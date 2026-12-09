import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
// No code in argv/history. Interactive terminal entry is still visible locally.
const rl = createInterface({ input: process.stdin, output: process.stdout });
const code = (await rl.question('새 구조대 코드 (4~128자): ')).trim();
rl.close();
if (code.length < 4 || code.length > 128) throw new Error('4~128자로 입력하세요.');
console.log(createHash('sha256').update(code).digest('hex'));
