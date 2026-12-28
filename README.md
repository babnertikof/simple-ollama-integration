# Obsidian KI

An Obsidian desktop plugin that adds a chat side panel backed by a local [Ollama](https://ollama.com) server. This MVP supports chat mode only.

## Features

- Chat side panel in the right sidebar. Open it from the left ribbon chat icon, the **Obsidian KI: Open chat** command, or by enabling the plugin.
- Streaming answers from Ollama via `/api/chat`.
- Model dropdown loaded from Ollama via `/api/tags`.
- System prompt dropdown loaded from a vault folder of `.md` files. Prompt file edits take effect on the next message.
- Per-note prompt memory in `prompt-mappings.json` inside the plugin folder.
- Selected editor text is inserted into the input as a Markdown blockquote when you run the command.
- Light and dark themes via Obsidian CSS variables.

Not included yet: interactive mode, mode slider, saved chat history.

## Requirements

- Obsidian desktop version 1.7.2 or newer.
- A local Ollama server (default endpoint: `http://localhost:11434`).
- Node.js 18+ for building from source.

## Install

Build the plugin:

```bash
npm install
npm run build
```

Copy `main.js`, `manifest.json`, and `styles.css` into:

```text
<Vault>/.obsidian/plugins/obsidian-ki/
```

Then enable **Obsidian KI** in Obsidian settings → Community plugins. The chat panel opens in the right sidebar when you enable the plugin.

For development, place this repository in `<Vault>/.obsidian/plugins/obsidian-ki/` (the folder name should match the plugin id) and run `npm run dev` to rebuild on change. Reload Obsidian after each build.

## Usage

1. Open the plugin settings and set:
   - **Ollama endpoint URL** – default `http://localhost:11434`.
   - **Default model** – picked from the loaded models.
   - **System prompt folder** – a vault folder with `.md` prompt files, for example `Prompts`.
   - **Default system prompt** – the prompt used when a note has no saved prompt.
2. Open the chat panel in one of these ways:
   - Click the speech-bubble icon in the **left ribbon** (the vertical strip on the far left of the window). Its tooltip is **Open chat**.
   - Run **Obsidian KI: Open chat** from the command palette (`Ctrl/Cmd+P`). You can assign a shortcut to it.
   - Turn the plugin off and back on in **Settings → Community plugins**.
3. Pick a prompt and a model in the panel header, write a message, and press Enter. Shift+Enter adds a new line.
4. Select text in a note, then run **Obsidian KI: Open chat** or click the ribbon icon. The selection is added to the input as a Markdown blockquote.

If neither the icon nor the command appears, reload Obsidian and check that **Obsidian KI** is enabled.

The prompt you pick for a note is saved per note in `prompt-mappings.json` in the plugin folder. It is selected again when you return to that note. Chat history is not saved.

## Development

```bash
npm install     # install dependencies
npm run dev     # build on change
npm run build   # type-check and production build
npm run lint    # eslint with obsidianmd rules
```

Project layout:

```text
src/
  main.ts                 # plugin lifecycle
  settings.ts             # settings, validation, settings tab
  types.ts                # shared types
  commands/index.ts       # Open chat command
  services/ollama.ts      # Ollama model list and streaming chat
  services/prompts.ts     # prompt folder listing and reads
  services/prompt-mappings.ts # per-note prompt mapping JSON store
  ui/chat-view.ts         # chat side panel view
  utils/constants.ts      # shared constants
```

The repository includes GitHub Actions workflows for linting and for building a draft release when a version tag is pushed. See `.github/workflows/release.yml`.

## License

0BSD – see [LICENSE](LICENSE).
