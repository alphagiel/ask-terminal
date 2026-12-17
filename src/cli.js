#!/usr/bin/env node
import { execFile } from 'node:child_process';
import os from 'node:os';
import { MODEL } from './llm.js';
import { parseIntent } from './intent.js';
import { search } from './search.js';
import { saveLast, loadLast } from './state.js';
import { transfer } from './mover.js';
import { pick } from './picker.js';
import { answer } from './answer.js';
import { runScript } from './run.js';
import { busy } from './spinner.js';
import { ensureBrain, runSetup } from './setup.js';
import { usesClaude } from './config.js';
import readline from 'node:readline/promises';
import { statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const yes = args.includes('--yes');
const debug = args.includes('--debug');
const hidden = args.includes('--hidden');
const text = args.filter((a) => !a.startsWith('--')).join(' ').trim();

const HELP = (p = 'ask ') => `ask - plain English for your terminal (${usesClaude() ? 'Claude subscription' : `local AI: ${MODEL}`})

Find
  ${p}find invoice pdf from last week
  ${p}find my repo called demo-app
Go to a folder
  ${p}cd into Projects/Apps
  ${p}go to the demo-app repo
List what is in a folder
  ${p}list files in Projects/Apps
  ${p}what is in this folder
Make a file or folder
  ${p}make a file called notes.txt
  ${p}make a folder called stuff in Projects/Apps
Move or copy
  ${p}move invoice to Projects/Apps
  ${p}copy it to ~/Desktop        ("it" = what you just found)
Open
  ${p}open it
  ${p}show it in Finder
Run a project script
  ${p}run dev on port 3001
Ask a question (answers only, runs nothing)
  ${p}how do I free up port 3000
Git (read only)
  ${p}what changed
  ${p}what branch am I on
  ${p}show recent commits
Where am I
  ${p}where am I

Not done yet: deleting files or branches, changing git. Ask and I'll show you how.
Flags: --yes (skip confirm)  --hidden (search hidden folders)  --debug (show how it understood you)
       --setup (choose Ollama or your Claude subscription)`;

if (args.includes('--setup')) process.exit((await runSetup()) ? 0 : 1);
if (!args.includes('--help')) await ensureBrain();

if (args.includes('--help') || !text) {
  if (!args.includes('--help') && process.stdin.isTTY && process.stdout.isTTY) {
    await (await import('./repl.js')).runRepl(HELP);
  } else console.log(HELP());
  process.exit(0);
}

const tidy = (p) => p.replace(os.homedir(), 'home');
const list = (paths) => paths.forEach((p, i) => console.log(`  ${i + 1}. ${tidy(p)}`));

try {
  const intent = await parseIntent(text);
  if (debug) console.log(JSON.stringify(intent));

  if (intent.action === 'make') {
    const { existsSync, mkdirSync, writeFileSync, statSync: st } = await import('node:fs');
    if (!intent.name) { console.log('What should it be called? Try: make a file called notes.txt'); process.exit(1); }
    if (/[\/\\]/.test(intent.name)) { console.log('Give just a name (no slashes). Say where with "in Projects/Apps".'); process.exit(1); }
    let dir = process.cwd();
    if (intent.dest) {
      const want = intent.dest.replace(/^~(?=\/|$)/, os.homedir());
      const tries = [path.resolve(want), path.join(os.homedir(), want)];
      dir = tries.find((d) => existsSync(d) && st(d).isDirectory());
      if (!dir) dir = (await search({ name: intent.dest, type: 'folder' }, 1))[0];
      if (!dir) { console.log(`Could not find a folder called "${intent.dest}".`); process.exit(1); }
    }
    const target = path.join(dir, intent.name);
    if (existsSync(target)) { console.log(`Already exists: ${tidy(target)}. Nothing changed.`); process.exit(1); }
    if (intent.folder) mkdirSync(target); else writeFileSync(target, '');
    saveLast([target]);
    console.log(`Made ${intent.folder ? 'folder' : 'file'}: ${tidy(target)}`);
    process.exit(0);
  }
  if (intent.action === 'answer') {
    console.log(await busy('thinking', () => answer(intent.question)));
    process.exit(0);
  }
  if (intent.action === 'run') process.exit(await runScript(intent, { yes }));
  if (intent.action === 'cant') { console.log(intent.help); process.exit(0); }
  if (intent.action === 'git') {
    const { spawnSync } = await import('node:child_process');
    const inRepo = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' }).status === 0;
    if (!inRepo) { console.log('This folder is not a git repo.'); process.exit(1); }
    const r = spawnSync('git', ['--no-pager', ...intent.git], { stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }
  if (intent.action === 'pwd') { console.log(process.cwd()); process.exit(0); }
  if (intent.action === 'list') {
    const { readdirSync, existsSync, statSync } = await import('node:fs');
    let dir = process.cwd();
    intent.dir = intent.dir || intent.name; // the AI backup puts the folder in `name`
    if (intent.dir) {
      const want = intent.dir.replace(/^~(?=\/|$)/, os.homedir());
      const tries = [path.resolve(want), path.join(os.homedir(), want)];
      dir = tries.find((d) => existsSync(d) && statSync(d).isDirectory());
      if (!dir) { // not a path: look for a folder with that name
        dir = (await search({ name: intent.dir, type: 'folder' }, 1))[0];
        if (!dir) { console.log(`Could not find a folder called "${intent.dir}".`); process.exit(1); }
      }
    }
    if (intent.dir) console.log(tidy((await import('node:fs')).realpathSync.native(dir)) + ':');
    console.log(readdirSync(dir).filter((n) => !n.startsWith('.')).join('\n'));
    process.exit(0);
  }
  const hasSearch = intent.exact || intent.name || intent.kind || intent.within_days || intent.type;
  if (intent.action === 'unknown' || (!hasSearch && !intent.previous)) {
    console.log("Didn't get that. Try: ask find invoice pdf, or ask move it to Projects/Apps/");
    process.exit(1);
  }

  let files;
  if (intent.exact) {
    files = [intent.exact];
    saveLast(files);
  } else if (hasSearch || intent.kind || intent.within_days) {
    const SHOW = 12;
    files = await busy('searching', () => search(intent, 1000, { hidden }));
    // Odd phrasing can leave a stray word in front ("gimme gel docs"). Retry without leading words.
    for (let w = (intent.name || '').split(/\s+/).filter(Boolean); !files.length && w.length > 1;) {
      w.shift();
      files = await busy('searching', () => search({ ...intent, name: w.join(' ') }, 1000, { hidden }));
      if (files.length) intent.name = w.join(' ');
    }
    if (!files.length) {
      console.log('No files found.');
      if (!hidden) console.log('Hidden folders (like .wrangler or .venv) are skipped. Add --hidden to include them.');
      process.exit(0);
    }

    // Too many matches? Offer to narrow down by adding a word.
    if (intent.action === 'find' && process.stdin.isTTY) {
      while (files.length > SHOW) {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        const more = (await rl.question(`Found ${files.length} matches. Add a word to narrow down (Enter = show top ${SHOW}): `)).trim();
        rl.close();
        if (!more) break;
        if (['q', 'quit', 'exit', 'cancel'].includes(more.toLowerCase())) process.exit(0);
        const next = await busy('searching', () => search({ ...intent, name: `${intent.name || ''} ${more}`.trim() }, 1000, { hidden }));
        if (!next.length) { console.log(`Nothing matches "${more}". Try another word.${more.startsWith('.') && !hidden ? ' (Hidden folders are skipped. Run again with --hidden.)' : ''}`); continue; }
        intent.name = `${intent.name || ''} ${more}`.trim();
        files = next;
      }
    }
    files = files.slice(0, SHOW);
    saveLast(files);
  } else {
    files = loadLast();
    if (!files.length) { console.log('Nothing to act on. Find something first.'); process.exit(1); }
  }

  if (intent.action === 'find') {
    if (!process.stdin.isTTY) { list(files); process.exit(0); }
    const copy = (t) => { const c = execFile('pbcopy'); c.stdin.end(t); };
    const acts = ['Go there (cd)', 'Copy path', 'Open', 'Show in Finder', 'Move it...', files.length > 1 ? 'Back to results' : 'Done'];
    for (;;) {
      let chosenPath = files[0];
      if (files.length > 1) {
        const i = await pick(`Found ${files.length}. Which one?`, files.map(tidy));
        if (i < 0) process.exit(0);
        chosenPath = files[i];
      } else console.log(`Found: ${tidy(chosenPath)}`);
      saveLast([chosenPath]);

      let back = false;
      while (!back) {
        const a = await pick(tidy(chosenPath), acts);
        if (a < 0 || a === 5) { if (files.length > 1) back = true; else process.exit(0); }
        else if (a === 0) {
          const dir = statSync(chosenPath).isDirectory() ? chosenPath : path.dirname(chosenPath);
          if (process.env.ASK_CD_FILE) writeFileSync(process.env.ASK_CD_FILE, dir);
          else { copy(`cd "${dir}"`); console.log(`Can't cd from here. Copied: cd "${tidy(dir)}"  (paste it). To make it automatic, see README.`); }
          process.exit(0);
        }
        else if (a === 1) { copy(chosenPath); console.log('Path copied.'); process.exit(0); }
        else if (a === 2) { execFile('open', [chosenPath]); process.exit(0); }
        else if (a === 3) { execFile('open', ['-R', chosenPath]); process.exit(0); }
        else if (a === 4) {
          const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
          const dest = (await rl.question('Move to which folder? (empty or q = go back) ')).trim();
          rl.close();
          if (!dest || ['q', 'quit', 'cancel', 'back'].includes(dest.toLowerCase())) continue; // back to actions
          const moved = await transfer([chosenPath], dest, 'move');
          if (moved) saveLast(moved);
          process.exit(0);
        }
      }
    }
    process.exit(0);
  }

  // pick which files to act on
  let chosen = files;
  if (typeof intent.pick === 'number') {
    const f = files[intent.pick - 1];
    if (!f) { console.log(`There is no #${intent.pick}.`); process.exit(1); }
    chosen = [f];
  } else if (intent.pick !== 'all' && files.length > 1) {
    if (!process.stdin.isTTY) {
      console.log('Which one? Say "the first one", "the second one", or "all of them":');
      list(files);
      process.exit(1);
    }
    // Nobody is there to answer a typed question (it would go to the shell), so show a menu.
    const i = await pick('Which one?', [...files.map(tidy), 'All of them']);
    if (i < 0) process.exit(0);
    chosen = i === files.length ? files : [files[i]];
  }

  if (intent.action === 'open' || intent.action === 'reveal') {
    for (const f of chosen) execFile('open', intent.action === 'reveal' ? ['-R', f] : [f]);
    process.exit(0);
  }

  if (!intent.dest) { console.log('Move it where? Add a folder, e.g. "to Projects/Apps/".'); process.exit(1); }
  const moved = await transfer(chosen, intent.dest, intent.action, { yes });
  if (moved) saveLast(moved);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
