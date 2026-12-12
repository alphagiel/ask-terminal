// Turns text into numbers (embeddings) with a small local Ollama model.
const OLLAMA = process.env.ASK_OLLAMA_URL || 'http://localhost:11434';
export const EMBED_MODEL = process.env.ASK_EMBED_MODEL || 'nomic-embed-text';

const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };

export async function embed(texts) {
  const res = await fetch(`${OLLAMA}/api/embed`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: EMBED_MODEL, input: texts }),
  });
  if (!res.ok) throw new Error(`embed ${res.status}: ${await res.text()}`);
  return (await res.json()).embeddings.map(unit);
}

export const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
