// Turns what you typed into an "intent" the rest of the tool understands.
// 1) embeddings pick the job  2) plain code pulls out the details  3) small AI model is the backup.
import { route } from './router.js';
import { extract } from './extract.js';
import { parseIntent as askModel, normalize } from './llm.js';
import { pick } from './picker.js';
import { busy } from './spinner.js';
import { CANT, CANT_LABEL } from './cant.js';
import { isOpenQuestion } from './answer.js';
import { buildRun } from './run.js';
import { usesClaude } from './config.js';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';


// A real path in the sentence (/xyz, ~/Dev, ./here) skips the name search.
function exactPath(text) {
  for (const raw of text.split(/\s+/)) {
    const t = raw.replace(/^[("'`]+|[)"'`?!,;:]+$/g, '');
    if (!/^(?:\/|~\/|\.\.?\/)/.test(t) && t !== '~') continue;
    const p = path.resolve(t.replace(/^~(?=\/|$)/, os.homedir()));
    if (existsSync(p)) return p;
  }
  return null;
}

const GIT = {
  git_status: ['status', '-sb'], git_branch: ['branch', '--show-current'], git_branches: ['branch', '-vv'],
  git_log: ['log', '--oneline', '--graph', '-n', '10'], git_last: ['log', '-1', '--stat'],
  git_diff: ['diff', '--stat'], git_stash: ['stash', 'list'], git_remote: ['remote', '-v'],
};
const LABEL = {
  ...CANT_LABEL,
  make: 'Make a new file or folder', find: 'Find it', go: 'Go to that folder (cd)', list: 'List this folder', pwd: 'Show my current folder',
  move: 'Move files', copy: 'Copy files', open: 'Open a file', reveal: 'Show in Finder',
  git_status: 'Git: what changed', git_branch: 'Git: current branch', git_branches: 'Git: all branches',
  git_log: 'Git: recent commits', git_last: 'Git: last commit', git_diff: 'Git: diff summary',
  git_stash: 'Git: stashes', git_remote: 'Git: remotes',
};


// "make a file called notes.txt in Projects/Apps" -> { name, folder, dest }. Keeps your capital letters.
const MAKE_SKIP = new Set(`make create new a an the file folder directory dir empty please lets let's let us just touch mkdir called named name for my`.split(/\s+/));
function buildMake(text) {
  let src = text.trim();
  let dest = null;
  const d = src.match(/\b(?:in|inside|under|into|at)\s+(\S.*)$/i);
  if (d) { dest = d[1].trim().replace(/^(?:the|my)\s+/i, '').replace(/\s+(?:folder|directory|dir)$/i, ''); src = src.slice(0, d.index).trim(); }
  const named = src.match(/\b(?:called|named)\s+(\S+)/i);
  const name = named ? named[1] : src.split(/\s+/).find((w) => !MAKE_SKIP.has(w.toLowerCase())) || null;
  const folder = /\b(folder|directory|dir)\b/i.test(text) || (!/\bfile\b/i.test(text) && name && !name.includes('.'));
  return { action: 'make', name: name ? name.replace(/^[("'`]+|[)"'`?!,;:]+$/g, '') : null, folder: !!folder, dest };
}

function build0(job, text) {
  if (job === 'make') return buildMake(text);
  if (CANT[job]) return { action: 'cant', help: CANT[job] };
  if (GIT[job]) return normalize({ action: 'git', git: GIT[job] });
  if (job === 'pwd') return normalize({ action: job });
  if (job === 'list') return normalize({ action: job, dir: extract(text).name }); // "list files in Projects/Apps"
  const moving = job === 'move' || job === 'copy';
  const x = extract(text, { splitDest: moving });
  const base = { name: x.name, type: x.type, kind: x.kind, within_days: x.days, pick: x.pick };
  if (job === 'go') return normalize({ ...base, action: 'find', type: x.type || 'folder' });
  if (moving) return normalize({ ...base, action: job, dest: x.dest, previous: x.previous || !x.name });
  if (job === 'open' || job === 'reveal') return normalize({ ...base, action: job, previous: x.previous || !x.name });
  return normalize({ ...base, action: 'find' });
}

export function build(job, text) {
  const i = build0(job, text);
  if (!['go', 'find', 'open', 'reveal', 'move', 'copy'].includes(job)) return i;
  // for move/copy only the part before "to/into" is the thing to find
  const src = job === 'move' || job === 'copy' ? text.split(/\b(?:to|into|onto)\b/i)[0] : text;
  const exact = exactPath(src);
  if (exact) { i.exact = exact; i.previous = false; if (job === 'go') i.type = 'folder'; }
  return i;
}

export async function parseIntent(text) {
  const run = buildRun(text);
  if (run) return run;
  const open = { action: 'answer', question: text };
  if (isOpenQuestion(text)) return open;
  if (usesClaude()) return busy('thinking', () => askModel(text)); // no Ollama: skip the embeddings router
  let r;
  try { r = await busy('thinking', () => route(text)); }
  catch {
    console.error('Tip: for smarter matching run: ollama pull nomic-embed-text');
    return busy('thinking', () => askModel(text));
  }
  if (process.env.ASK_DEBUG_ROUTE) console.error(JSON.stringify({ job: r.job, score: +r.score.toFixed(3), gap: +r.gap.toFixed(3) }));
  if (r.confident) return r.job === 'cant_chat' ? open : build(r.job, text);
  if (!process.stdin.isTTY) return busy('thinking', () => askModel(text)); // can't ask a person, so use the AI backup
  const top = r.ranked.slice(0, 3);
  const i = await pick("Not sure what you meant. Did you mean:", [...top.map((t) => LABEL[t.job]), 'Just answer my question', 'Cancel']);
  if (i < 0 || i > top.length) process.exit(0);
  if (i === top.length) return open;
  return build(top[i].job, text);
}
