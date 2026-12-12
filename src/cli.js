#!/usr/bin/env node
import { execFile } from 'node:child_process';
import os from 'node:os';
import { parseIntent, MODEL } from './llm.js';
import { search } from './search.js';
import { saveLast, loadLast } from './state.js';
import { transfer } from './mover.js';
import { pick } from './picker.js';
import readline from 'node:readline/promises';
import { statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const yes = args.includes('--yes');
const debug = args.includes('--debug');
const text = args.filter((a) => !a.startsWith('--')).join(' ').trim();

if (!text) {
  console.log(`ask - find and move files in plain English (local AI: ${MODEL})

  ask find invoice pdf from last week
  ask find screenshots from today
  ask move it to Dev/Ideas/
  ask move the second one to ~/Desktop
  ask copy them to backup/

Flags: --yes (skip confirm)  --debug (show how it understood you)`);
  process.exit(0);
}

const tidy = (p) => p.replace(os.homedir(), '~');
const list = (paths) => paths.forEach((p, i) => console.log(`  ${i + 1}. ${tidy(p)}`));

try {
  const intent = await parseIntent(text);
  if (debug) console.log(JSON.stringify(intent));

  if (intent.action === 'pwd') { console.log(process.cwd()); process.exit(0); }
  if (intent.action === 'list') {
    const { readdirSync } = await import('node:fs');
    console.log(readdirSync(process.cwd()).filter((n) => !n.startsWith('.')).join('\n'));
    process.exit(0);
  }
  const hasSearch = intent.name || intent.kind || intent.within_days || intent.type;
  if (intent.action === 'unknown' || (!hasSearch && !intent.previous)) {
    console.log("Didn't get that. Try: ask find invoice pdf, or ask move it to Dev/Ideas/");
    process.exit(1);
  }

  let files;
  if (hasSearch || intent.kind || intent.within_days) {
    files = await search(intent);
    if (!files.length) { console.log('No files found.'); process.exit(0); }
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
    console.log('Which one? Say "the first one", "the second one", or "all of them":');
    list(files);
    process.exit(1);
  }

  if (intent.action === 'open' || intent.action === 'reveal') {
    for (const f of chosen) execFile('open', intent.action === 'reveal' ? ['-R', f] : [f]);
    process.exit(0);
  }

  if (!intent.dest) { console.log('Move it where? Add a folder, e.g. "to Dev/Ideas/".'); process.exit(1); }
  const moved = await transfer(chosen, intent.dest, intent.action, { yes });
  if (moved) saveLast(moved);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
