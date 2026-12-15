// Type `ask` alone and stay inside: each line you type runs as `ask <line>`.
import { spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('./cli.js', import.meta.url));
const QUIT = ['q', 'quit', 'exit'];

export async function runRepl(help) {
  const helpText = help('');
  const icon = '🐕';
  const banner = () => console.log(`${icon}  I'll help you with your terminal needs.\n`);
  banner();
  for (;;) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let line;
    try { line = (await rl.question(`${icon} \x1b[36mask ❯\x1b[0m `)).trim(); }
    catch { rl.close(); return; } // Ctrl+D or Ctrl+C
    rl.close();
    line = line.replace(/^ask\s+/i, ''); // old habit: "ask find x" still works
    if (!line) continue;
    if (QUIT.includes(line.toLowerCase())) return;
    if (['clear', 'cls'].includes(line.toLowerCase())) { process.stdout.write('\x1b[2J\x1b[3J\x1b[H'); banner(); continue; }
    if (line.toLowerCase() === 'help') { console.log(helpText); continue; }
    const ignore = () => {}; // Ctrl+C in a running script should not leave ask
    process.on('SIGINT', ignore);
    spawnSync(process.execPath, [CLI, ...line.split(/\s+/)], { stdio: 'inherit', env: process.env });
    setImmediate(() => process.off('SIGINT', ignore));
    // "Go there (cd)" asked the shell to change folder: leave so it can.
    const f = process.env.ASK_CD_FILE;
    if (f) { try { if (readFileSync(f, 'utf8').trim()) return; } catch { /* nothing written */ } }
    console.log();
  }
}
