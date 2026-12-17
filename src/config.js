// Remembers how ask should think: "ollama" (local) or "claude" (your subscription).
// Saved once in ~/.ask-files/config.json. ASK_BRAIN overrides it for one run.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FILE = path.join(os.homedir(), '.ask-files', 'config.json');
const BRAINS = ['ollama', 'claude'];

export function loadConfig() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; }
}
export function saveConfig(patch) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ ...loadConfig(), ...patch }, null, 2));
}
// null means "never chosen yet"
export function getBrain() {
  const b = process.env.ASK_BRAIN || loadConfig().brain;
  return BRAINS.includes(b) ? b : null;
}
// Everything except an explicit "claude" means Ollama, so existing users see no change.
export const usesClaude = () => getBrain() === 'claude';
