// Searches your home folder. Spotlight first, plain `find` as a fallback.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { statSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const run = promisify(execFile);
const LIMIT_MS = Number(process.env.ASK_SEARCH_TIMEOUT_MS ?? 15000); // stop a runaway search
const JUNK = new Set(['node_modules', 'site-packages', 'venv', '__pycache__', 'Library', 'dist', 'build', 'Pods']);
const esc = (s) => s.replace(/["\\]/g, '\\$&');

// Hidden folders (.venv, .git, .claude...) and dependency junk are never results.
const ALWAYS_SKIP = new Set(['.git', '.Trash']);
const isJunk = (p, hidden) =>
  p.slice(os.homedir().length).split('/').some((seg) =>
    JUNK.has(seg) || (hidden ? ALWAYS_SKIP.has(seg) : seg.startsWith('.')));

export async function search({ name, kind, type, within_days }, limit = 15, { hidden = false } = {}) {
  const words = (name || '').split(/\s+/).filter(Boolean);
  const last = words.slice(-1); // the disk search uses the last word; all words are checked against the path below
  if (!words.length && !kind && !within_days && !type) throw new Error('Nothing to search for.');

  let found = [];
  try {
    const parts = last.map((w) => `kMDItemFSName == "*${esc(w)}*"c`);
    if (kind) parts.push(`kMDItemFSName == "*.${esc(kind)}"c`);
    if (within_days) parts.push(`kMDItemFSContentChangeDate >= $time.today(-${Math.ceil(within_days)})`);
    if (parts.length && !hidden) { // Spotlight does not index hidden folders
      const { stdout } = await run('mdfind', ['-onlyin', os.homedir(), parts.join(' && ')], { maxBuffer: 1 << 26, timeout: LIMIT_MS });
      found = stdout.split('\n');
    }
  } catch { /* fall back to find */ }
  if (!found.filter(Boolean).length) found = await slowFind({ words: last, kind, type, within_days, hidden });

  const q = words.join(' ').toLowerCase();
  const items = found
    .filter((p) => p && !isJunk(p, hidden))
    .filter((p) => { const rel = p.slice(os.homedir().length).toLowerCase(); return words.every((w) => rel.includes(w.toLowerCase())); })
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
    const flatPath = x.path.toLowerCase().replace(/[-_./\s]+/g, ' ');
    if (q && (n === q || flat === q || flatPath.endsWith(' ' + q))) return 0;
    if (flat.startsWith(q)) return 1;
    return 2 + Math.max(0, n.length - q.length) / 100;
  };
  return items.sort((a, b) => score(a) - score(b) || b.mtime - a.mtime).slice(0, limit).map((x) => x.path);
}

async function slowFind({ words, kind, type, within_days, hidden }) {
  const pruned = hidden ? [...ALWAYS_SKIP, ...JUNK] : ['.*', ...JUNK];
  const args = [os.homedir(), '(', '-name', pruned[0], ...pruned.slice(1).flatMap((j) => ['-o', '-name', j]), ')', '-prune', '-o'];
  for (const w of words) args.push('-iname', `*${w}*`);
  if (kind) args.push('-iname', `*.${kind}`);
  if (within_days) args.push('-mtime', `-${Math.ceil(within_days)}`);
  if (type === 'folder' || type === 'repo') args.push('-type', 'd');
  if (type === 'file') args.push('-type', 'f');
  args.push('-print');
  try {
    return (await run('find', args, { maxBuffer: 1 << 26, timeout: LIMIT_MS })).stdout.split('\n');
  } catch (e) {
    if (e.killed) console.error(`\nSearch took over ${LIMIT_MS / 1000}s, so these results may be incomplete. Try a more specific name.`);
    return (e.stdout || '').split('\n');
  }
}
