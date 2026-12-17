// First run (or `ask --setup`): pick Ollama or Claude once, then never ask again.
import readline from 'node:readline/promises';
import { pick } from './picker.js';
import { getBrain, loadConfig, saveConfig } from './config.js';
import { claudeReady } from './claude.js';

const DEFAULT_MODEL = 'qwen2.5vl:3b';

export async function runSetup() {
  const i = await pick('How should ask understand you?', [
    'Ollama (local model: free, private, offline, uses RAM)',
    'Claude subscription (no Ollama, needs internet, counts against your plan)',
    'Cancel',
  ]);
  if (i < 0 || i === 2) { console.log('Nothing changed.'); return false; }
  if (i === 1) {
    const why = await claudeReady();
    if (why) {
      console.log(`Can't use Claude yet: ${why}`);
      console.log('Install Claude Code and log in with your subscription, then run: ask --setup');
      return false;
    }
    saveConfig({ brain: 'claude' });
    console.log('Saved: ask will use your Claude subscription. Ollama is not needed.');
  } else {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const cur = loadConfig().model || DEFAULT_MODEL;
    const m = (await rl.question(`Which Ollama model? (Enter = ${cur}) `)).trim();
    rl.close();
    saveConfig({ brain: 'ollama', model: m || cur });
    console.log(`Saved: ask will use Ollama (${m || cur}). Make sure Ollama is running.`);
  }
  console.log('Change it any time with: ask --setup');
  return true;
}

// Called before every run. Only prompts when nothing is saved and a person is there.
export async function ensureBrain() {
  if (getBrain() || !process.stdin.isTTY || !process.stdout.isTTY) return;
  console.log('First time here. Quick choice (asked once):\n');
  if (!(await runSetup())) saveConfig({ brain: 'ollama' }); // cancel = keep the default, don't nag
}
