# ask-terminal

**Your terminal, in plain English. Find, go to, list, make, move, copy and open files, and check git, just by typing what you want.**

![ask-terminal demo: finding a PDF, finding a project, checking the branch](https://raw.githubusercontent.com/alphagiel/ask-terminal/main/assets/demo.gif)

```
$ ask find my repo on todo app
Found: ~/Projects/Apps/todo-app
~/Projects/Apps/todo-app  (↑/↓ move, enter select, q quit)
❯ Go there (cd)
  Copy path
  Open
  Show in Finder
  Move it...
  Done
```

No flags to remember. No `find . -name ... -mtime ...`, no `mkdir`, no `git branch -vv`. By default it runs on a **local AI model**, so it's free, private, and works offline. No API key. Nothing leaves your Mac, unless you choose Claude instead (`ask --setup`).

[![npm](https://img.shields.io/npm/v/ask-terminal)](https://www.npmjs.com/package/ask-terminal)
[![license](https://img.shields.io/npm/l/ask-terminal)](LICENSE)

---

## Quick start (2 minutes)

You need [Node 20+](https://nodejs.org) and **one** of these:

- [Ollama](https://ollama.com): local, free, private, offline (the default)
- A Claude subscription with [Claude Code](https://claude.com/claude-code) installed: no Ollama, no model download

```bash
# 1. get a small local model (one time)
ollama pull qwen2.5vl:3b

# 1b. (recommended) a tiny model that understands many ways of asking
ollama pull nomic-embed-text

# 2. install
npm install -g ask-terminal

# 3. try it, from any folder
ask find invoice pdf from last week
```

The first time you run `ask`, it asks once how it should think: **Ollama** or **Claude subscription**. Your choice is saved. Change it any time with `ask --setup`.

If you pick Ollama, make sure it's running (the menu bar app, or `ollama serve`). If you pick Claude, skip steps 1 and 1b above.

### Optional: jump into folders with "Go there (cd)"

A program can't change your terminal's folder by itself. Add one line to `~/.zshrc` and it can:

```bash
source "$(npm root -g)/ask-terminal/shell/ask.zsh"
```

Open a new tab. Now picking **Go there (cd)** takes you right there.

---

## Stay inside it

Type `ask` by itself and you're in. Just type what you want, no need to say `ask` every time.

```
$ ask
🐕  I'll help you with your terminal needs.

🐕 ask ❯ find demo
🐕 ask ❯ make a folder called stuff in Projects/Apps
🐕 ask ❯ clear
```

- `help` shows examples. `clear` wipes the screen. `q` leaves.
- A little spinner shows while it thinks and searches.

---

## What you can say

| You type | What happens |
| --- | --- |
| `ask find my repo on todo app` | Finds the git project, shows a picker |
| `ask find invoice pdf from last week` | Filters by name, type and date |
| `ask find screenshots from today` | Recent files only |
| `ask move it to Projects/Apps/` | Moves your last result (with a preview) |
| `ask move the second one to ~/Desktop` | Picks one from the last list |
| `ask copy them to backup/` | Copies all of the last results |
| `ask cd into Projects/Apps` | Goes to that folder (needs the zsh line above) |
| `ask list files in Projects/Apps` | Lists that folder |
| `ask make a file called notes.txt` | Creates it (never overwrites) |
| `ask make a folder called stuff in Projects/Apps` | Creates it where you say |
| `ask move invoice to Projects/Apps` | Finds it, then moves it |
| `ask open it` / `ask show it in Finder` | Opens your last result |
| `ask whats my current directory` | Prints the folder |
| `ask run dev on port 3001` | Runs that script from `package.json` (asks first) |
| `ask how do I free up port 3000` | Answers with the local model (runs nothing) |
| `ask what changed` | Git status |
| `ask what branch am I on` | Current branch |
| `ask show recent commits` | Last 10 commits |

Say **"it"**, **"them"**, or **"the second one"** to act on what you just found. Real paths work too: `ask cd into ~/Dev` or `ask move ~/a.txt to ~/b`.

It searches your whole home folder. It understands "repo", "folder" and "file", plus file types like pdf, png and md.

---

## Safe by design

- **The AI never touches your files.** It only turns your sentence into a small form: action, name, folder. Plain code does the searching and moving.
- **Preview first.** Moves and copies show exactly what will happen and wait for `y`.
- **Never overwrites.** If a file already exists at the destination, it's skipped.
- **Vague request? It asks you** what you meant, or does nothing.
- **Things it doesn't do yet** (deleting files or branches, commit, push, pull) get a friendly "not yet" and the steps to do it yourself.
- **Skips junk.** Hidden folders, `node_modules`, `site-packages`, `Library` and friends never show up in results.

---

## Don't want Ollama?

Run `ask --setup` and pick **Claude subscription**. Ollama never starts, so it never eats your RAM.

| | Ollama (default) | Claude subscription |
| --- | --- | --- |
| Cost | Free | Counts against your Claude plan |
| Privacy | Stays on your Mac | Your sentence is sent to Claude |
| Offline | Yes | No |
| Speed | Fast once the model is loaded | A few seconds per request |
| RAM | A few GB while the model is loaded | None |
| Needs | Ollama and a model | Claude Code, logged in with a subscription |

It uses your subscription login only. API keys and custom endpoints are stripped from the environment first, so it can't bill API credits.

For one run without saving, set `ASK_BRAIN=claude` (or `ASK_BRAIN=ollama`).

---

## Why local?

| | ask-terminal | Cloud AI tools |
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
- **`--setup`** choose Ollama or your Claude subscription (and the Ollama model).
- Searches stop after 15 seconds and say so. Change it with `ASK_SEARCH_TIMEOUT_MS`.
- In zsh, put quotes around anything with `?` or `*`.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `ASK_BRAIN` | saved choice | `ollama` or `claude`. Overrides the choice saved by `ask --setup` for this run |
| `ASK_ANSWER` | off | Set to `claude` to answer only open questions with Claude while the rest stays on Ollama |
| `ASK_MODEL` | `qwen2.5vl:3b` | Which Ollama model to use (overrides the one saved by `ask --setup`) |
| `ASK_OLLAMA_URL` | `http://localhost:11434` | Where Ollama is running |
| `ASK_SEARCH_TIMEOUT_MS` | `15000` | How long a search can run |

```bash
export ASK_MODEL=your-model-name   # any small chat model you've pulled
```

---

## Troubleshooting

**"Ollama is not running."** Open the Ollama app, or run `ollama serve`. Or run `ask --setup` and switch to Claude.

**"Claude is not available."** Install Claude Code and log in with your subscription (not an API key), then run `ask --setup`.

**"Didn't get that."** Rephrase with a clear verb: *find*, *move*, *copy*, *open*.

**Wrong or missing results.** Run with `--debug`. If the name it picked out looks off, use fewer, plainer words. Hidden folders are skipped on purpose.

**"Go there (cd)" only copies a `cd` command.** Add the `source` line from the setup section to `~/.zshrc`, then open a new tab.

**First request is slow.** Ollama loads the model on first use. After that it's quicker.

### Tip: make `cd` ignore upper/lower case

zsh is picky: `cd DEv` fails, only `cd Dev` works. This is plain zsh, not `ask`. To fix it, add this to `~/.zshrc`, then open a new tab.

Tab fixes the case (`cd dev` + Tab becomes `cd Dev/`):

```zsh
autoload -Uz compinit && compinit
zstyle ':completion:*' matcher-list 'm:{a-zA-Z}={A-Za-z}'
```

Or make `cd DEv` just work (only when exactly one folder matches):

```zsh
cd() {
  builtin cd "$@" 2>/dev/null && return
  setopt localoptions extendedglob
  local m=( (#i)${~1}(N/) )
  (( $#m == 1 )) && builtin cd "$m" || builtin cd "$@"
}
```

---

## How it works

1. You type a sentence.
2. The local model replies with a tiny JSON form (`action`, `name`, `type`, `dest`...).
3. The tool searches with Spotlight (falls back to `find`), ranks the closest name matches first, and shows a picker.
4. Your last results are saved to `~/.ask-files/last.json`, so "it" works on the next command.
5. Your choice of Ollama or Claude is saved to `~/.ask-files/config.json`.

Small JavaScript with zero dependencies. Easy to read: it's all in `src/`.

---

## Requirements and limits

- **macOS first.** Uses Spotlight, `open` and `pbcopy`. Linux and Windows are not tested yet.
- **zsh** for the cd helper.
- Tested with `qwen2.5vl:3b`. Other small chat models should work.

## Contributing

Issues and PRs welcome. Ideas: Linux support, bash and fish helpers, more actions (rename, delete, zip, git changes).

## License

[MIT](LICENSE)


## How it understands you

1. **Embeddings pick the job.** Every example phrase in `src/jobs.json` is turned into numbers; your sentence is matched to the closest meaning (find, go, list, git status...).
2. **Plain code pulls out the details** (name, file type, dates, destination) in `src/extract.js`.
3. **If it isn't sure, it asks you** ("Did you mean: Find it / Go to that folder"). The small chat model is only a backup.

Teach it a new way of asking: add a phrase to `src/jobs.json` (use `{n}` where a name goes).
Check how well it works: `npm test` (scores `test/cases.json`).
