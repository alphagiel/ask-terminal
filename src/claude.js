// Claude subscription backend (ASK_BRAIN=claude, or ASK_ANSWER=claude for open questions only).
// Subscription login only. API keys are removed first, so it can't bill API credits.
import { execFile } from 'node:child_process';
import os from 'node:os';

// no keys, no alternate providers, no custom endpoints
const cleanEnv = () => Object.fromEntries(Object.entries(process.env)
  .filter(([k]) => !/^(ANTHROPIC_|CLAUDE_CODE_USE_)/.test(k)));

const run = (args, input) => new Promise((resolve, reject) => {
  const c = execFile('claude', args, { env: cleanEnv(), cwd: os.tmpdir(), timeout: 60000 },
    (err, out) => (err ? reject(err) : resolve(out.trim())));
  c.stdin.on('error', () => {});
  c.stdin.end(input || '');
});

// user settings are skipped so an apiKeyHelper or env block can't switch the billing
const ISOLATED = ['--setting-sources', ''];

// null when ready, otherwise a short reason
export async function claudeReady() {
  try {
    const status = JSON.parse(await run([...ISOLATED, 'auth', 'status']));
    if (status.authMethod !== 'claude.ai' || !status.subscriptionType) return 'not logged in with a subscription';
    return null;
  } catch { return 'the claude command was not found or did not answer'; }
}

export async function askClaude(question, system) {
  const why = await claudeReady();
  if (why) throw new Error(why);
  return run(['-p', ...ISOLATED, '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--system-prompt', system], question);
}
