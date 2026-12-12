// Turns what you typed into an "intent" the rest of the tool understands.
// 1) embeddings pick the job  2) plain code pulls out the details  3) small AI model is the backup.
import { route } from './router.js';
import { extract } from './extract.js';
import { parseIntent as askModel, normalize } from './llm.js';
import { pick } from './picker.js';

const GIT = {
  git_status: ['status', '-sb'], git_branch: ['branch', '--show-current'], git_branches: ['branch', '-vv'],
  git_log: ['log', '--oneline', '--graph', '-n', '10'], git_last: ['log', '-1', '--stat'],
  git_diff: ['diff', '--stat'], git_stash: ['stash', 'list'], git_remote: ['remote', '-v'],
};
const LABEL = {
  find: 'Find it', go: 'Go to that folder (cd)', list: 'List this folder', pwd: 'Show my current folder',
  move: 'Move files', copy: 'Copy files', open: 'Open a file', reveal: 'Show in Finder',
  git_status: 'Git: what changed', git_branch: 'Git: current branch', git_branches: 'Git: all branches',
  git_log: 'Git: recent commits', git_last: 'Git: last commit', git_diff: 'Git: diff summary',
  git_stash: 'Git: stashes', git_remote: 'Git: remotes',
};

export function build(job, text) {
  if (GIT[job]) return normalize({ action: 'git', git: GIT[job] });
  if (job === 'pwd') return normalize({ action: job });
  if (job === 'list') return normalize({ action: job, dir: extract(text).name }); // "list files in Dev/Ideas"
  const moving = job === 'move' || job === 'copy';
  const x = extract(text, { splitDest: moving });
  const base = { name: x.name, type: x.type, kind: x.kind, within_days: x.days, pick: x.pick };
  if (job === 'go') return normalize({ ...base, action: 'find', type: x.type || 'folder' });
  if (moving) return normalize({ ...base, action: job, dest: x.dest, previous: x.previous || !x.name });
  if (job === 'open' || job === 'reveal') return normalize({ ...base, action: job, previous: x.previous || !x.name });
  return normalize({ ...base, action: 'find' });
}

export async function parseIntent(text) {
  let r;
  try { r = await route(text); }
  catch {
    console.error('Tip: for smarter matching run: ollama pull nomic-embed-text');
    return askModel(text);
  }
  if (process.env.ASK_DEBUG_ROUTE) console.error(JSON.stringify({ job: r.job, score: +r.score.toFixed(3), gap: +r.gap.toFixed(3) }));
  if (r.confident) return build(r.job, text);
  if (!process.stdin.isTTY) return askModel(text); // can't ask a person, so use the AI backup
  const top = r.ranked.slice(0, 3);
  const i = await pick("Not sure what you meant. Did you mean:", [...top.map((t) => LABEL[t.job]), 'Cancel']);
  if (i < 0 || i === top.length) process.exit(0);
  return build(top[i].job, text);
}
