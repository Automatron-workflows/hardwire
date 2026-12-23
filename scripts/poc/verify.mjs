import { verify } from './checksums.mjs';

if (process.argv.length !== 3) throw new Error('Usage: npm run poc:verify -- <review folder>');
await verify(process.argv[2]);
console.log('All review files match SHA256SUMS. This checks consistency only.');
