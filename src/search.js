// Searches your home folder. Spotlight first, plain `find` as a fallback.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { statSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const run = promisify(execFile);
const JUNK = new Set(['node_modules', 'site-packages', 'venv', '__pycache__', 'Library', 'dist', 'build', 'Pods']);
const esc = (s) => s.replace(/["\\]/g, '\\$&');

// Hidden folders (.venv, .git, .claude...) and dependency junk are never results.
const isJunk = (p) =>
  p.slice(os.homedir().length).split('/').some((seg) => seg.startsWith('.') || JUNK.has(seg));

export async function search({ name, kind, type, within_days }, limit = 15) {
  const words = (name || '').split(/\s+/).filter(Boolean);
  if (!words.length && !kind && !within_days && !type) throw new Error('Nothing to search for.');

  let found = [];
  try {
    const parts = words.map((w) => `kMDItemFSName == "*${esc(w)}*"c`);
    if (kind) parts.push(`kMDItemFSName == "*.${esc(kind)}"c`);
    if (within_days) parts.push(`kMDItemFSContentChangeDate >= $time.today(-${Math.ceil(within_days)})`);
    if (parts.length) {
      const { stdout } = await run('mdfind', ['-onlyin', os.homedir(), parts.join(' && ')], { maxBuffer: 1 << 26 });
      found = stdout.split('\n');
    }
  } catch { /* fall back to find */ }
  if (!found.filter(Boolean).length) found = await slowFind({ words, kind, type, within_days });

  const q = words.join(' ').toLowerCase();
  const items = found
    .filter((p) => p && !isJunk(p))
    .map((p) => {
      try { const s = statSync(p); return { path: p, mtime: s.mtimeMs, dir: s.isDirectory() }; } catch { return null; }
    })
    .filter(Boolean)
    .filter((x) => {
      if (type === 'folder') return x.dir;
      if (type === 'repo') return x.dir && existsSync(path.join(x.path, '.git'));
      if (type === 'file') return !x.dir;
      return true;
    });

  // Best match first: names closest to what you typed, then newest.
  const score = (x) => {
    const n = path.basename(x.path).toLowerCase();
    const flat = n.replace(/[-_.\s]+/g, ' ');
    if (n === q || flat === q) return 0;
    if (flat.startsWith(q)) return 1;
    return 2 + Math.max(0, n.length - q.length) / 100;
  };
  return items.sort((a, b) => score(a) - score(b) || b.mtime - a.mtime).slice(0, limit).map((x) => x.path);
}

async function slowFind({ words, kind, type, within_days }) {
  const args = [os.homedir(), '(', '-name', '.*', ...[...JUNK].flatMap((j) => ['-o', '-name', j]), ')', '-prune', '-o'];
  for (const w of words) args.push('-iname', `*${w}*`);
  if (kind) args.push('-iname', `*.${kind}`);
  if (within_days) args.push('-mtime', `-${Math.ceil(within_days)}`);
  if (type === 'folder' || type === 'repo') args.push('-type', 'd');
  if (type === 'file') args.push('-type', 'f');
  args.push('-print');
  try {
    return (await run('find', args, { maxBuffer: 1 << 26 })).stdout.split('\n');
  } catch (e) {
    return (e.stdout || '').split('\n');
  }
}
