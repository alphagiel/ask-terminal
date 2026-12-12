// Scores the router: node test/run.js   (needs Ollama + nomic-embed-text)
// cases.json uses phrasings that are NOT in src/jobs.json, so the score is honest.
import fs from 'node:fs';
import { route } from '../src/router.js';
import { build } from '../src/intent.js';

const cases = JSON.parse(fs.readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
let jobOk = 0, detailOk = 0, detailTotal = 0, unsure = 0;
const fails = [];
for (const c of cases) {
  const r = await route(c.say);
  const ok = r.job === c.job;
  if (ok && r.confident) jobOk++; else if (ok) { unsure++; fails.push(`UNSURE ${c.say}  (${r.job} ${r.score.toFixed(2)}, gap ${r.gap.toFixed(2)})`); }
  else fails.push(`WRONG  ${c.say}  -> ${r.job} ${r.score.toFixed(2)} gap ${r.gap.toFixed(2)} (wanted ${c.job})${r.confident ? '' : ' [unsure, would ask]'}`);
  if (c.expect) {
    detailTotal++;
    const i = build(c.job, c.say);
    const bad = Object.entries(c.expect).filter(([k, v]) => (k === 'days' ? i.within_days : i[k]) !== v);
    if (!bad.length) detailOk++; else fails.push(`DETAIL ${c.say} -> ${JSON.stringify(i)}`);
  }
}
const wrongConfident = cases.length - jobOk - unsure - fails.filter((f) => f.includes('[unsure')).length;
console.log(fails.join('\n'));
console.log(`\nright & confident: ${jobOk}/${cases.length}  | right but unsure (would ask): ${unsure}  | wrong & confident: ${wrongConfident}`);
console.log(`details (name/kind/time/dest): ${detailOk}/${detailTotal}`);
