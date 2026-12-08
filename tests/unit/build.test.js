import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
test('vendor files match their pinned hashes', () => {
  for (const line of readFileSync('vendor/SHA256SUMS', 'utf8').trim().split('\n')) {
    const [hash, file] = line.split(/\s+/);
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), hash, file);
  }
});
test('size budgets: app code under 150 KB, whole app under 600 KB (map file excluded)', () => {
  const size = (p) => statSync(p).isDirectory() ? readdirSync(p).reduce((s, f) => s + size(join(p, f)), 0) : statSync(p).size;
  const code = ['index.html', 'manifest.json', 'sw.js', 'src'].reduce((s, p) => s + size(p), 0);
  const total = code + size('vendor') + size('icons');
  console.log(`app code ${Math.round(code / 1024)} KB, whole app ${Math.round(total / 1024)} KB`);
  assert.ok(code < 150 * 1024, `code ${code}`); assert.ok(total < 600 * 1024, `total ${total}`);
});
