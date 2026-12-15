import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const indexPath = resolve('dist/index.html');
await access(indexPath);
const html = await readFile(indexPath, 'utf8');
if (!html.includes('/assets/')) throw new Error('Build output does not reference generated assets.');
console.log('BUILD CHECK PASSED: dist/index.html and generated asset references exist.');
