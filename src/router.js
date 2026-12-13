// Picks the job (find, go, list, git_status...) by meaning, not by exact words.
// Each example phrase in jobs.json becomes a vector; the closest one to what you typed wins.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { embed, dot, EMBED_MODEL } from './embed.js';

const RAW = JSON.parse(fs.readFileSync(new URL('./jobs.json', import.meta.url), 'utf8'));
// Templates with {n} are filled with several different names, so a name never hints at a job.
const JOBS = Object.fromEntries(Object.entries(RAW.jobs).map(([job, list]) => [job, list.flatMap((t, i) =>
  t.includes('{n}') ? [0, 4, 9].map((k) => t.replace('{n}', RAW.names[(i * 3 + k) % RAW.names.length]).replace('{m}', RAW.names[(i * 3 + k + 5) % RAW.names.length])) : [t])]));
const CACHE = path.join(os.homedir(), '.ask-files', 'examples.json');
export const MIN_SCORE = Number(process.env.ASK_MIN_SCORE ?? 0.7);   // closest example must be at least this similar
export const MIN_GAP = Number(process.env.ASK_MIN_GAP ?? 0.02);      // and beat the next-best job by this much

const prep = (t) => `classification: ${t.toLowerCase().trim()}`;

async function loadExamples() {
  const flat = Object.entries(JOBS).flatMap(([job, list]) => list.map((text) => ({ job, text })));
  const hash = crypto.createHash('sha1').update(EMBED_MODEL + JSON.stringify(flat)).digest('hex');
  try {
    const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (c.hash === hash) return c.items;
  } catch { /* no cache yet */ }
  const vecs = await embed(flat.map((e) => prep(e.text)));
  const items = flat.map((e, i) => ({ ...e, vec: vecs[i] }));
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify({ hash, items }));
  return items;
}

// -> { job, score, gap, confident, ranked: [{job, score}, ...] }
// "make a file ..." is unmistakable, and the file's name would otherwise confuse the AI match.
const MAKE_RE = /^\s*(?:(?:please|lets|let's|can you|could you)\s+)*(?:(?:make|create)\s+(?:me\s+)?(?:a|an|the|new|empty|another)\b.*\b(?:file|folder|directory|dir)\b|new\s+(?:file|folder|directory)\b|(?:touch|mkdir)\s+\S)/i;

export async function route(text) {
  if (MAKE_RE.test(text)) return { job: 'make', score: 1, gap: 1, confident: true, ranked: [{ job: 'make', score: 1 }, { job: 'find', score: 0 }] };
  const items = await loadExamples();
  const [q] = await embed([prep(text)]);
  const best = new Map();
  for (const e of items) best.set(e.job, Math.max(best.get(e.job) ?? -1, dot(q, e.vec)));
  const ranked = [...best].map(([job, score]) => ({ job, score })).sort((a, b) => b.score - a.score);
  const gap = ranked[0].score - ranked[1].score;
  return { job: ranked[0].job, score: ranked[0].score, gap, confident: ranked[0].score >= MIN_SCORE && gap >= MIN_GAP, ranked };
}
