// Writes precache.json: every file the app needs offline (except data.json and the map, cached separately).
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const roots = ['src', 'vendor', 'icons'];
const files = ['./', 'index.html', 'manifest.json'];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (!p.endsWith('SHA256SUMS')) files.push(p); } };
roots.forEach(walk);
writeFileSync('precache.json', JSON.stringify(files, null, 1));
console.log(`precache.json: ${files.length} files`);
