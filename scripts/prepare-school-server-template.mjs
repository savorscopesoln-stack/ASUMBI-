#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, '..');
const NAME = 'Doravo-School-Server-template-v1.exe';
const TAG = 'school-server-template-v1';
const REPO = 'savorscopesoln-stack/doravo-apps';
const EXPECTED = 'd09d0356d6f82db6af649d028a282be20c24770964fea9a963f63e883777c8ae';
const SIZE = 39382016;
const defaultOutput = path.join(FRONTEND, 'public', 'downloads', NAME);
const defaultSources = [process.env.DORAVO_TEMPLATE_FILE, defaultOutput,
  path.join(FRONTEND, '..', 'apps', 'offline-server', 'Doravo-School-Server-template.exe'),
  path.join(FRONTEND, '..', 'apps', 'offline-server', 'source', 'windows', 'Doravo-School-Server-template.exe'),
  path.join(FRONTEND, '..', 'backend', 'services', 'offlineExams', 'school-server', 'windows', 'Doravo-School-Server-template.exe')].filter(Boolean);

export async function verify(file, expected = EXPECTED, size = SIZE) {
  if (!fs.existsSync(file)) return false;
  if (fs.statSync(file).size !== size) return false;
  const fd = fs.openSync(file, 'r'); const head = Buffer.alloc(2);
  try { fs.readSync(fd, head, 0, 2, 0); } finally { fs.closeSync(fd); }
  if (head.toString() !== 'MZ') return false;
  const digest = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) digest.update(chunk);
  return digest.digest('hex') === expected;
}
function copy(source, target) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.tmp-${process.pid}`;
  try { fs.copyFileSync(source, temp); fs.renameSync(temp, target); }
  finally { fs.rmSync(temp, { force: true }); }
}
async function assetUrl(repo, token) {
  if (process.env.DORAVO_TEMPLATE_URL) return process.env.DORAVO_TEMPLATE_URL;
  if (!token) return `https://github.com/${repo}/releases/download/${TAG}/${NAME}`;
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'User-Agent': 'Doravo-template-build' };
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${TAG}`, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`GitHub template release returned HTTP ${response.status}. Publish ${TAG} first.`);
  const data = await response.json(); const asset = data.assets?.find((a) => a.name === NAME);
  if (!asset?.id) throw new Error(`GitHub release ${TAG} has no ${NAME}.`);
  return `https://api.github.com/repos/${repo}/releases/assets/${asset.id}`;
}
async function download(url, target, token, verification) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.tmp-${process.pid}`;
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const headers = { 'User-Agent': 'Doravo-template-build' };
      if (token && url.startsWith('https://api.github.com/')) { headers.Authorization = `Bearer ${token}`; headers.Accept = 'application/octet-stream'; }
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(300000) });
      if (!response.ok) throw new Error(`GitHub template returned HTTP ${response.status}.`);
      if (!response.body) throw new Error('GitHub returned an empty template response.');
      await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(temp));
      if (!(await verify(temp, verification.sha, verification.size))) throw new Error('The downloaded template failed SHA-256 or size verification.');
      fs.renameSync(temp, target); return;
    } catch (err) { last = err; fs.rmSync(temp, { force: true }); if (attempt < 3) await new Promise((r) => setTimeout(r, 1000 * attempt)); }
  }
  throw last;
}
export async function prepare({ output = defaultOutput, sources = defaultSources, repo = process.env.DORAVO_TEMPLATE_REPO || REPO, token = process.env.DORAVO_TEMPLATE_TOKEN || '', optional = process.env.DORAVO_TEMPLATE_OPTIONAL === '1', build = process.env.DORAVO_TEMPLATE_BUILD === '1', url = process.env.DORAVO_TEMPLATE_URL || '', verification = { sha: EXPECTED, size: SIZE } } = {}) {
  if (await verify(output, verification.sha, verification.size)) { console.log(`School-server template already verified: ${output}`); return true; }
  for (const source of sources) {
    if (source && await verify(source, verification.sha, verification.size)) { copy(source, output); console.log(`School-server template copied and verified: ${source}`); return true; }
  }
  const builder = path.join(FRONTEND, '..', 'apps', 'offline-server', 'source', 'launcher', 'build.py');
  if (build && fs.existsSync(builder)) {
    const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
    const args = [builder]; if (process.env.DORAVO_TEMPLATE_CACHE) args.push('--cache', process.env.DORAVO_TEMPLATE_CACHE);
    const child = spawnSync(python, args, { stdio: 'inherit' }); if (child.error) throw child.error; if (child.status !== 0) throw new Error(`Template build exited ${child.status}.`);
    const built = path.join(path.dirname(path.dirname(builder)), 'windows', 'Doravo-School-Server-template.exe');
    if (await verify(built, verification.sha, verification.size)) { copy(built, output); return true; }
    throw new Error('The locally built template failed checksum verification.');
  }
  try {
    await download(url || await assetUrl(repo, token), output, token, verification);
    console.log(`School-server template downloaded and verified from GitHub (${EXPECTED}).`); return true;
  } catch (err) {
    if (optional) { console.warn(`WARNING: static school-server template omitted (${err.message}). The browser will use the legacy API fallback. Do not use DORAVO_TEMPLATE_OPTIONAL for production.`); return false; }
    throw new Error(`Cannot prepare the static school-server template: ${err.message} Run GitHub Actions > Build offline school-server template first, or set DORAVO_TEMPLATE_FILE to a verified local copy.`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  prepare({ output: process.env.DORAVO_TEMPLATE_OUTPUT || defaultOutput }).catch((err) => { console.error(err.message); process.exitCode = 1; });
}
