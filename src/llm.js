// Turns a plain-English request into a small JSON "intent" using local Ollama.
import { askClaude } from './claude.js';
import { loadConfig, usesClaude } from './config.js';

const OLLAMA = process.env.ASK_OLLAMA_URL || 'http://localhost:11434';
export const MODEL = process.env.ASK_MODEL || loadConfig().model || 'qwen2.5vl:3b';

const SYSTEM = `You turn a file request into JSON. Reply with JSON only.
Fields:
- action: "find" | "move" | "copy" | "open" | "reveal" | "pwd" | "list" | "unknown"
  (pwd = asks what the current folder/directory is; list = asks what is in the current folder; unknown = anything else)
- name: the words to look for in the name, keep multi-word names whole, drop filler like "my", "the", "on", "repo", "folder", "file"; or null
- type: "repo" (git repo / project / codebase), "folder", "file", or null
- kind: file extension without dot (pdf, png, md...), or null
- within_days: number if the user limits by recent time, else null
- dest: destination folder path for move/copy, else null
- previous: true only if the user says it/that/them/those/the first one (means earlier results), else false
- pick: which previous result the user means: a number, "all", or null
"it", "that", "them", "those" mean the previous results (set name to null).
Examples:
"whats my current directory" -> {"action":"pwd","name":null,"kind":null,"within_days":null,"dest":null,"previous":false,"pick":null}
"what is in this folder" -> {"action":"list","name":null,"kind":null,"within_days":null,"dest":null,"previous":false,"pick":null}
"find my repo on todo app" -> {"action":"find","name":"todo app","type":"repo","kind":null,"within_days":null,"dest":null,"previous":false,"pick":null}
"find invoice pdf from last week" -> {"action":"find","name":"invoice","type":"file","kind":"pdf","within_days":7,"dest":null,"previous":false,"pick":null}
"cd into reading" -> {"action":"find","name":"reading","type":"folder","kind":null,"within_days":null,"dest":null,"previous":false,"pick":null}
"move it to Projects/Apps/" -> {"action":"move","name":null,"kind":null,"within_days":null,"dest":"Projects/Apps/","previous":true,"pick":null}
"move the second one to ~/Desktop" -> {"action":"move","name":null,"kind":null,"within_days":null,"dest":"~/Desktop","previous":true,"pick":2}
"copy them to backup/" -> {"action":"copy","name":null,"kind":null,"within_days":null,"dest":"backup/","previous":true,"pick":"all"}`;

// Claude mode: same job, same JSON form, no Ollama.
async function parseWithClaude(text) {
  let out;
  try { out = await askClaude(text, SYSTEM); }
  catch (e) { throw new Error(`Claude is not available (${e.message}). Run: ask --setup`); }
  const json = out.match(/\{[\s\S]*\}/);
  try { return normalize(JSON.parse(json ? json[0] : out)); }
  catch { throw new Error('Could not understand that. Try rephrasing.'); }
}

export async function parseIntent(text) {
  if (usesClaude()) return parseWithClaude(text);
  let res;
  try {
    res = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        format: 'json',
        options: { temperature: 0 },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: text },
        ],
      }),
    });
  } catch {
    throw new Error('Ollama is not running. Start it with: ollama serve');
  }
  if (!res.ok) throw new Error(`Ollama error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  let intent;
  try {
    intent = JSON.parse(data.message.content);
  } catch {
    throw new Error('Could not understand that. Try rephrasing.');
  }
  return normalize(intent);
}

export function normalize(i) {
  const actions = ['find', 'move', 'copy', 'open', 'reveal', 'pwd', 'list', 'git', 'unknown'];
  const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
  const kind = i.kind ? String(i.kind).replace(/^\./, '').toLowerCase() : null;
  let name = i.name ? String(i.name).replace(/[\/\\~]+/g, ' ').trim() || null : null; // "/Dev" -> "Dev"
  if (name && kind && name.toLowerCase() === kind) name = null; // model echoed the type as a name
  return {
    action: actions.includes(i.action) ? i.action : 'unknown',
    dir: i.dir ? String(i.dir) : null,
    git: Array.isArray(i.git) ? i.git.map(String) : null,
    previous: i.previous === true,
    // "file" is only trusted when a file type (pdf, png...) is given; otherwise the match may be a folder
    type: ['repo', 'folder', 'file'].includes(i.type) && !(i.type === 'file' && !kind) ? i.type : null,
    name,
    kind,
    within_days: num(i.within_days),
    dest: i.dest ? String(i.dest).trim() : null,
    pick: i.pick === 'all' ? 'all' : num(i.pick),
  };
}
