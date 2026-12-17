// Open questions ("how do I free up port 3000?") get a short answer from the local model.
// It only prints text. Nothing it says is ever run.
import { askClaude } from './claude.js';
import { MODEL } from './llm.js';
import { usesClaude } from './config.js';

const OLLAMA = process.env.ASK_OLLAMA_URL || 'http://localhost:11434';
const SYSTEM = `You help with a macOS terminal (zsh). Answer in plain English, 4 short lines at most.
If a command solves it, put the command alone on its own line. No markdown. If you are not sure, say so.`;

// Clearly a question, not a job like "where is my resume" or "what changed".
const OPEN_RE = /^\s*(?:how\s+(?:do|can|would|should)\s+(?:i|you|we)\b|how\s+to\b|why\b|explain\b|what\s+does\b|what(?:'s| is)\s+(?:a|an|the difference)\b)/i;
export const isOpenQuestion = (text) => OPEN_RE.test(text);

// strip control characters so a reply can't mess with the terminal
const clean = (t) => t.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trim();

export async function answer(question) {
  if (usesClaude() || process.env.ASK_ANSWER === 'claude') {
    try { return clean(await askClaude(question, SYSTEM)); }
    catch (e) {
      if (usesClaude()) throw new Error(`Claude is not available (${e.message}). Run: ask --setup`);
      console.error('Claude unavailable, using the local model.');
    }
  }
  let res;
  try {
    res = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        options: { temperature: 0 },
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: question }],
      }),
    });
  } catch {
    throw new Error('Ollama is not running. Start it with: ollama serve');
  }
  if (!res.ok) throw new Error(`Ollama error ${res.status}: ${await res.text()}`);
  return clean((await res.json()).message.content);
}
