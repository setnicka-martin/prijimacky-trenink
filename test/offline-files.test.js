import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const ROOT = new URL('../', import.meta.url);

test('seznam v sw.js odpovídá souborům aplikace', () => {
  const code = readFileSync(new URL('sw.js', ROOT), 'utf8');
  const listed = [...runInNewContext(`${code}\nFILES`, { self: { addEventListener() {} } })];

  const scripts = readdirSync(new URL('js/', ROOT), { recursive: true })
    .filter(path => path.endsWith('.js'))
    .map(path => `js/${path.replaceAll('\\', '/')}`);
  const icons = readdirSync(ROOT).filter(name => name.endsWith('.png'));
  const expected = ['./', 'index.html', 'style.css', 'manifest.webmanifest', ...icons, ...scripts];

  assert.equal(icons.length, 2);
  assert.deepEqual(listed.sort(), expected.sort());
});
