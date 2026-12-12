// Move/copy with a preview and a confirm. Never overwrites.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';

export function resolveDest(dest) {
  let d = dest.replace(/^(~|home)(?=$|\/)/, (m) => (m === 'home' && fs.existsSync(path.join(os.homedir(), 'home')) ? m : os.homedir()));
  if (!path.isAbsolute(d)) {
    const fromHome = path.join(os.homedir(), d);
    d = fs.existsSync(fromHome) || !fs.existsSync(path.resolve(d)) ? fromHome : path.resolve(d);
  }
  return d;
}

const tidy = (p) => p.replace(os.homedir(), 'home');

export async function transfer(files, dest, mode, { yes = false } = {}) {
  const dir = resolveDest(dest);
  const plan = files.map((f) => ({ from: f, to: path.join(dir, path.basename(f)) }));
  const clash = plan.filter((p) => fs.existsSync(p.to));

  console.log(`\n${mode === 'copy' ? 'Copy' : 'Move'} ${plan.length} file(s) to ${tidy(dir)}${fs.existsSync(dir) ? '' : '  (new folder)'}:`);
  for (const p of plan) console.log(`  ${tidy(p.from)}${clash.includes(p) ? '   ⚠ already exists there, skipped' : ''}`);

  const todo = plan.filter((p) => !clash.includes(p));
  if (!todo.length) return console.log('\nNothing to do.');

  if (!yes) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const a = (await rl.question('\nGo ahead? [y/N] ')).trim().toLowerCase();
    rl.close();
    if (a !== 'y' && a !== 'yes') return console.log('Cancelled. Nothing changed.');
  }

  fs.mkdirSync(dir, { recursive: true });
  for (const p of todo) {
    if (mode === 'copy') fs.cpSync(p.from, p.to, { recursive: true });
    else {
      try { fs.renameSync(p.from, p.to); }
      catch (e) {
        if (e.code !== 'EXDEV') throw e;
        fs.cpSync(p.from, p.to, { recursive: true });
        fs.rmSync(p.from, { recursive: true });
      }
    }
  }
  console.log(`Done. ${todo.length} ${mode === 'copy' ? 'copied' : 'moved'}.`);
  return todo.map((p) => p.to);
}
