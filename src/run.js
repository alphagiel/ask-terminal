// "run npm run dev on port 3001" -> runs a script from this folder's package.json, after you say yes.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import readline from 'node:readline/promises';

const RUN_RE = /^\s*(?:(?:please|lets|let's|can you|could you)\s+)*(?:(?:run|start|launch)\s+|(?=(?:npm|pnpm|yarn|bun)\s))(?:(?:the|my)\s+)?(?:(npm|pnpm|yarn|bun)\s+(?:run\s+)?)?([\w:.-]+)/i;

// -> { action: 'run', tool, script, port } or null. Plain pattern match, no AI guessing.
export function buildRun(text) {
  const m = text.match(RUN_RE);
  if (!m) return null;
  const port = text.match(/\bport\s*[:=]?\s*(\d{2,5})\b/i) || text.match(/\bon\s+:?(\d{4,5})\b/i);
  return { action: 'run', tool: m[1]?.toLowerCase() || null, script: m[2], port: port ? Number(port[1]) : null };
}

const LOCKS = [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun']];

export async function runScript({ tool, script, port }, { yes = false } = {}) {
  let scripts;
  try { scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts || {}; }
  catch { console.log('No package.json here. Go to the project folder first.'); return 1; }
  // "start the server" / "run the app" mean the dev script
  const name = Object.hasOwn(scripts, script) ? script : /^(server|app|project)$/i.test(script) && scripts.dev ? 'dev' : null;
  if (!name) { console.log(`No "${script}" script here. You have: ${Object.keys(scripts).join(', ') || 'none'}`); return 1; }
  tool = tool || LOCKS.find(([f]) => existsSync(f))?.[1] || 'npm';

  const args = ['run', name];
  const env = { ...process.env };
  let shown = `${tool} run ${name}`;
  if (port) {
    // vite and astro ignore PORT, they need the flag
    if (/\b(vite|astro)\b/.test(scripts[name])) {
      const flag = [...(tool === 'npm' ? ['--'] : []), '--port', String(port)];
      args.push(...flag);
      shown += ` ${flag.join(' ')}`;
    } else {
      env.PORT = String(port);
      shown = `PORT=${port} ${shown}`;
    }
  }

  console.log(shown);
  if (!yes) {
    if (!process.stdin.isTTY) { console.log('Not running it without a yes. Add --yes.'); return 1; }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const a = (await rl.question('Run it? (y/N) ')).trim().toLowerCase();
    rl.close();
    if (a !== 'y' && a !== 'yes') return 0;
  }
  process.on('SIGINT', () => {}); // Ctrl+C stops the script, not ask
  const r = spawnSync(tool, args, { stdio: 'inherit', env });
  if (r.error) { console.log(`Could not run ${tool}: ${r.error.message}`); return 1; }
  return r.status ?? 0;
}
