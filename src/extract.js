// Pulls the details out of a sentence with plain code: name, file type, time, destination, "it/them".
const KINDS = new Set(['pdf', 'png', 'jpg', 'jpeg', 'gif', 'docx', 'xls', 'xlsx', 'csv', 'md', 'txt', 'zip', 'mp4', 'mov', 'ppt', 'pptx', 'json', 'html']);
const ORDINALS = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, fifth: 5, '5th': 5 };
const PRONOUNS = new Set(['it', 'that', 'them', 'those', 'these', 'one', 'ones']);
const STOP = new Set(`a an the my me i we you your our please pls can could would will do does did have has got any some
  find show list search look looking locate where wheres is are was were am hunt track pull up out down over back there here
  go cd take bring get gimme give need want switch navigate jump hop head step change directory dir folder folders repo repos
  repository project projects codebase file files called named name named about with of for to into onto in on at from by under
  ls ll la and or but if what which whos who whose how open reveal launch view move copy put send relocate transfer duplicate clone make
  drop shift file stuff everything all every this help helps helping lemme let lets let's us just kindly hey hi hello yo ok okay so then also quickly real quick`.split(/\s+/));

const TIME = [
  [/\b(?:from |since |in |within )?(?:the )?(?:last|past|previous)\s+(\d+)\s+days?\b/, (m) => +m[1]],
  [/\b(\d+)\s+days?\s+ago\b/, (m) => +m[1]],
  [/\b(?:from |since )?yesterday\b/, () => 2],
  [/\b(?:from |since )?today\b/, () => 1],
  [/\b(?:from |since |in |within )?(?:the )?(?:last|past|this|previous)\s+week\b|\brecently\b/, () => 7],
  [/\b(?:from |since |in |within )?(?:the )?(?:last|past|this|previous)\s+month\b/, () => 30],
  [/\b(?:from |since |in |within )?(?:the )?(?:last|past|this|previous)\s+year\b/, () => 365],
];

const clean = (t) => t.replace(/^[("'`]+|[)"'`?!,;:]+$/g, '');

export function extract(text, { splitDest = false } = {}) {
  let src = text.trim().replace(/[’']s\b/g, '');
  let dest = null;
  if (splitDest) {
    const m = src.match(/\b(?:to|into|onto|under|in)\s+(\S.*)$/i);
    if (m) { dest = clean(m[1].trim()).replace(/^(?:the|my)\s+/i, ''); src = src.slice(0, m.index).trim(); }
  }
  let low = src.toLowerCase();
  let days = null;
  for (const [re, fn] of TIME) {
    const m = low.match(re);
    if (m) { days = fn(m); low = low.replace(re, ' '); break; }
  }
  let kind = null, type = null, pick = null, previous = false;
  const name = [];
  for (const raw of low.split(/\s+/)) {
    const w = clean(raw);
    if (!w) continue;
    const bare = w.replace(/^\./, '').replace(/s$/, '');
    if (KINDS.has(bare) || KINDS.has(w.replace(/^\./, ''))) { kind = KINDS.has(bare) ? bare : w.replace(/^\./, ''); continue; }
    if (/^screenshots?$/.test(w)) { kind = kind || 'png'; name.push('screenshot'); continue; }
    if (/^(repo|repos|repository|project|projects|codebase)$/.test(w)) { type = type || 'repo'; continue; }
    if (/^(folder|folders|directory|dir)$/.test(w)) { type = type || 'folder'; continue; }
    if (ORDINALS[w]) { pick = ORDINALS[w]; previous = true; continue; }
    if (PRONOUNS.has(w)) { previous = true; continue; }
    if (w === 'all' || w === 'every' || w === 'everything') { if (previous || pick === null) pick = pick ?? 'all'; continue; }
    if (STOP.has(w)) continue;
    name.push(w);
  }
  const n = name.join(' ').trim();
  return { name: n || null, kind, days, type, pick, previous: previous && !n, dest };
}
