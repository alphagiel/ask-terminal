# talk-to-terminal

**Find and move files from any folder, just by typing what you want.**

```
$ ask find my repo on video repro
Found: ~/Dev/Ideas/video-repro
~/Dev/Ideas/video-repro  (↑/↓ move, enter select, q quit)
❯ Go there (cd)
  Copy path
  Open
  Show in Finder
  Move it...
  Done
```

No flags to remember. No `find . -name ... -mtime ...`. It runs on a **local AI model**, so it's free, private, and works offline. No API key. Nothing leaves your Mac.

[![npm](https://img.shields.io/npm/v/talk-to-terminal)](https://www.npmjs.com/package/talk-to-terminal)
[![license](https://img.shields.io/npm/l/talk-to-terminal)](LICENSE)

---

## Quick start (2 minutes)

You need [Node 20+](https://nodejs.org) and [Ollama](https://ollama.com).

```bash
# 1. get a small local model (one time)
ollama pull qwen2.5vl:3b

# 1b. (recommended) a tiny model that understands many ways of asking
ollama pull nomic-embed-text

# 2. install
npm install -g talk-to-terminal

# 3. try it, from any folder
ask find invoice pdf from last week
```

That's it. Make sure Ollama is running (the menu bar app, or `ollama serve`).

### Optional: jump into folders with "Go there (cd)"

A program can't change your terminal's folder by itself. Add one line to `~/.zshrc` and it can:

```bash
source "$(npm root -g)/talk-to-terminal/shell/ask.zsh"
```

Open a new tab. Now picking **Go there (cd)** takes you right there.

---

## What you can say

| You type | What happens |
| --- | --- |
| `ask find my repo on video repro` | Finds the git project, shows a picker |
| `ask find invoice pdf from last week` | Filters by name, type and date |
| `ask find screenshots from today` | Recent files only |
| `ask move it to Dev/Ideas/` | Moves your last result (with a preview) |
| `ask move the second one to ~/Desktop` | Picks one from the last list |
| `ask copy them to backup/` | Copies all of the last results |
| `ask whats my current directory` | Prints the folder |
| `ask what is in this folder` | Lists it |

Say **"it"**, **"them"**, or **"the second one"** to act on what you just found.

It searches your whole home folder. It understands "repo", "folder" and "file", plus file types like pdf, png and md.

---

## Safe by design

- **The AI never touches your files.** It only turns your sentence into a small form: action, name, folder. Plain code does the searching and moving.
- **Preview first.** Moves and copies show exactly what will happen and wait for `y`.
- **Never overwrites.** If a file already exists at the destination, it's skipped.
- **Vague request? It does nothing** and tells you so.
- **Skips junk.** Hidden folders, `node_modules`, `site-packages`, `Library` and friends never show up in results.

---

## Why local?

| | talk-to-terminal | Cloud AI tools |
| --- | --- | --- |
| Cost | Free | Pay per request |
| Privacy | File names stay on your Mac | Sent to a server |
| Offline | Yes | No |
| Setup | `ollama pull` once | API key and billing |

Trade-off: a small local model is less clever than a big cloud one. Plain phrasing works best. Run with `--debug` to see how it understood you.

---

## Controls

- **Picker:** `↑` `↓` to move, `Enter` to select, `q` or `Esc` to go back or quit.
- **`--yes`** skips the confirm on move and copy.
- **`--hidden`** also searches hidden folders like `.config` and `.wrangler` (skipped by default).
- **`--debug`** prints what the AI understood.
- In zsh, put quotes around anything with `?` or `*`.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `ASK_MODEL` | `qwen2.5vl:3b` | Which Ollama model to use |
| `ASK_OLLAMA_URL` | `http://localhost:11434` | Where Ollama is running |

```bash
export ASK_MODEL=your-model-name   # any small chat model you've pulled
```

---

## Troubleshooting

**"Ollama is not running."** Open the Ollama app, or run `ollama serve`.

**"Didn't get that."** Rephrase with a clear verb: *find*, *move*, *copy*, *open*.

**Wrong or missing results.** Run with `--debug`. If the name it picked out looks off, use fewer, plainer words. Hidden folders are skipped on purpose.

**"Go there (cd)" only copies a `cd` command.** Add the `source` line from the setup section to `~/.zshrc`, then open a new tab.

**First request is slow.** Ollama loads the model on first use. After that it's quicker.

---

## How it works

1. You type a sentence.
2. The local model replies with a tiny JSON form (`action`, `name`, `type`, `dest`...).
3. The tool searches with Spotlight (falls back to `find`), ranks the closest name matches first, and shows a picker.
4. Your last results are saved to `~/.ask-files/last.json`, so "it" works on the next command.

About 350 lines of JavaScript with zero dependencies. Easy to read: it's all in `src/`.

---

## Requirements and limits

- **macOS first.** Uses Spotlight, `open` and `pbcopy`. Linux and Windows are not tested yet.
- **zsh** for the cd helper.
- Tested with `qwen2.5vl:3b`. Other small chat models should work.

## Contributing

Issues and PRs welcome. Ideas: Linux support, bash and fish helpers, more actions (rename, trash, zip), a setup command that picks a model for you.

## License

[MIT](LICENSE)


## How it understands you

1. **Embeddings pick the job.** Every example phrase in `src/jobs.json` is turned into numbers; your sentence is matched to the closest meaning (find, go, list, git status...).
2. **Plain code pulls out the details** (name, file type, dates, destination) in `src/extract.js`.
3. **If it isn't sure, it asks you** ("Did you mean: Find it / Go to that folder"). The small chat model is only a backup.

Teach it a new way of asking: add a phrase to `src/jobs.json` (use `{n}` where a name goes).
Check how well it works: `npm test` (scores `test/cases.json`).
