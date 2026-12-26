import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import { test } from 'node:test';
import { prepare, verify } from './prepare-school-server-template.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'doravo-template-web-'));
const bytes = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(1024, 65)]);
const verification = { sha: crypto.createHash('sha256').update(bytes).digest('hex'), size: bytes.length };
const fixture = path.join(root, 'fixture.exe');
fs.writeFileSync(fixture, bytes);

test('verifies a local template and copies it atomically', async () => {
  const output = path.join(root, 'local', 'template.exe');
  assert.equal(await verify(fixture, verification.sha, verification.size), true);
  assert.equal(await prepare({ output, sources: [fixture], verification }), true);
  assert.deepEqual(fs.readFileSync(output), bytes);
  assert.equal(await prepare({ output, sources: [], verification }), true);
});

test('downloads from a mock GitHub asset and rejects a corrupt response', async () => {
  let corrupt = false;
  const server = http.createServer((req, res) => { assert.equal(req.url, '/template.exe'); res.end(corrupt ? Buffer.from('MZbad') : bytes); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/template.exe`;
  try {
    const output = path.join(root, 'network', 'template.exe');
    assert.equal(await prepare({ output, sources: [], url, verification }), true);
    assert.deepEqual(fs.readFileSync(output), bytes);
    corrupt = true;
    const bad = path.join(root, 'network', 'bad.exe');
    assert.equal(await prepare({ output: bad, sources: [], url, verification, optional: true }), false);
    assert.equal(fs.existsSync(bad), false);
    assert.equal(fs.readdirSync(path.dirname(bad)).some((n) => n.startsWith('bad.exe.tmp')), false);
  } finally { server.close(); }
});

test.after(() => fs.rmSync(root, { recursive: true, force: true }));
