# talk-to-terminal

Find and move files from your terminal using plain English.

Runs on a **local LLM through [Ollama](https://ollama.com)**. Free, private, no API key. Nothing leaves your machine.

```
ask find my repo on video repro
ask find invoice pdf from last week
ask move it to Dev/Ideas/
```

## How it works

1. You type a sentence.
2. A local model turns it into a tiny JSON form (action, name, folder).
3. Plain code does the work: searches your home folder (Spotlight, then `find`) and moves files.

The model never touches your files. Moves show a preview and ask `y/N` first. Nothing is overwritten.

## Install

Needs Node 20+ and Ollama with any small chat model.

```
ollama pull qwen2.5:3b
npm install -g talk-to-terminal
```

Pick the model with `ASK_MODEL` (default `qwen2.5vl:3b`):

```
export ASK_MODEL=qwen2.5:3b
```

### Optional: "Go there (cd)"

A program can't change your shell's folder, so add this to `~/.zshrc`:

```
source "$(npm root -g)/talk-to-terminal/shell/ask.zsh"
```

## Use

| Say | Does |
| --- | --- |
| `ask find <name> [pdf] [from last week]` | Search, then pick a result |
| `ask move it to <folder>` | Move the last result |
| `ask copy them to <folder>` | Copy all last results |
| `ask whats my current directory` | Print the folder |
| `ask what is in this folder` | List it |

Picker: `↑/↓` move, `Enter` select, `q` back or quit.
Flags: `--yes` skip confirm, `--debug` show how it understood you.
Quote anything with `?` or `*` in zsh.

## Notes

- macOS first (uses Spotlight, `open`, `pbcopy`). Search falls back to `find`.
- Hidden folders, `node_modules`, `site-packages` and similar are skipped.
- Small models can misread odd phrasing. Use `--debug` to see what it understood.

## License

MIT
