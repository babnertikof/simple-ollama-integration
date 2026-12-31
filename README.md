# Simple Ollama Integration

An Obsidian desktop plugin that adds a chat side panel backed by a local [Ollama](https://ollama.com) server. This MVP supports chat mode only.

## Features

- Chat side panel in the right sidebar. Open it from the left ribbon chat icon, the **Simple Ollama Integration: Open chat** command, or by enabling the plugin.
- Streaming answers from Ollama via `/api/chat`.
- Model dropdown loaded from Ollama via `/api/tags`.
- System prompt dropdown loaded from a vault folder of `.md` files. The dropdown updates at once when you add, delete, or rename a prompt file. Prompt file edits take effect on the next message.
- Per-note prompt memory in `prompt-mappings.json` inside the plugin folder.
- New session button in the top left of the panel, plus the **Simple Ollama Integration: New session** command and `Ctrl/Cmd+Shift+N`. It clears the conversation and stops a running reply. Selected editor text is added to the input as a Markdown blockquote. If no text is selected, the cursor moves to the input.
- Context window setting sent to Ollama as `num_ctx`. A small card above the Send button shows the percent of the context window that is left. The percent updates while a reply streams and settles on the exact token count when the reply ends. Hover the card to see used and total tokens.
- Icon buttons for New session and Send.
- Selected editor text is inserted into the input as a Markdown blockquote when you run **Open chat** or **New session**.
- Optional **Close chat when opened again** setting. When it is on, **Open chat** (or the ribbon icon) closes the chat panel if the chat panel already has focus. This collapses the right sidebar and returns focus to the note editor.
- The chat tab header does not flash yellow when the panel opens.
- Light and dark themes via Obsidian CSS variables.

Not included yet: interactive mode, mode slider, saved chat history.

## Network requests

The plugin makes two network requests. Both go only to the Ollama endpoint URL in the plugin settings (default `http://localhost:11434`):

- `GET /api/tags` loads the list of models. It runs when the settings tab opens and when the chat panel opens.
- `POST /api/chat` sends your prompt and chat messages and streams the answer. It runs when you send a message.

The plugin sends no other requests and does not contact any other server.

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
<Vault>/.obsidian/plugins/simple-ollama-integration/
```

Then enable **Simple Ollama Integration** in Obsidian settings → Community plugins. The chat panel opens in the right sidebar when you enable the plugin.

For development, place this repository in `<Vault>/.obsidian/plugins/simple-ollama-integration/` (the folder name should match the plugin id) and run `npm run dev` to rebuild on change. Reload Obsidian after each build.

## Usage

1. Open the plugin settings and set:
   - **Ollama endpoint URL** – default `http://localhost:11434`.
   - **Default model** – picked from the loaded models.
   - **System prompt folder** – a vault folder with `.md` prompt files, for example `Prompts`.
   - **Default system prompt** – the prompt used when a note has no saved prompt.
   - **Context window** – tokens of chat the model can see, from 256 to 1,048,576 (default `4096`). A new value applies on the next message.
   - **Close chat when opened again** – closes the chat panel when **Open chat** runs while the chat panel has focus (default off).
2. Open the chat panel in one of these ways:
   - Click the speech-bubble icon in the **left ribbon** (the vertical strip on the far left of the window). Its tooltip is **Open chat**.
   - Run **Simple Ollama Integration: Open chat** from the command palette (`Ctrl/Cmd+P`). You can assign a shortcut to it.
   - Turn the plugin off and back on in **Settings → Community plugins**.
3. Pick a prompt and a model in the panel header, write a message, and press Enter or click the Send icon. Shift+Enter adds a new line.
4. Click the circular-arrow icon in the top left of the panel, run **Simple Ollama Integration: New session** from the command palette, or press `Ctrl/Cmd+Shift+N` to start a new session. This clears the messages and input and resets the context card to 100%. If you have text selected in a note, the new session adds that selection to the input as a Markdown blockquote. If no text is selected, the cursor moves to the input.
5. Watch the card above the Send button. It shows the percent of the context window that is left, for example `100%` when the session starts and `12%` when the window is almost full. Hover the card to see how many tokens are used and how many exist in total.
6. Select text in a note, then run **Simple Ollama Integration: Open chat**, **Simple Ollama Integration: New session**, or click the ribbon icon. The selection is added to the input as a Markdown blockquote.
7. To close the chat panel, focus the chat and run **Open chat** again or click the ribbon icon. Do this only if **Close chat when opened again** is on. The right sidebar collapses and focus returns to the note editor.

If neither the icon nor the command appears, reload Obsidian and check that **Simple Ollama Integration** is enabled.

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
  settings.ts             # settings data, defaults, validation
  settings-tab.ts         # settings tab (declarative API and fallback)
  types.ts                # shared types
  commands/index.ts       # Open chat and New session commands
  services/ollama.ts      # Ollama model list and streaming chat
  services/chat-request.ts # prompt request build, streaming, token use
  services/prompts.ts     # prompt folder listing and reads
  services/prompt-mappings.ts # per-note prompt mapping JSON store
  ui/chat-view.ts         # chat side panel view
  ui/chat-header.ts       # panel header DOM (new session, prompt, model)
  ui/model-select.ts      # model dropdown loader
  ui/prompt-select.ts     # prompt dropdown options and note prompt pick
  utils/constants.ts      # shared constants
```

The repository includes GitHub Actions workflows for linting and for building a draft release when a version tag is pushed. See `.github/workflows/release.yml`.

## License

0BSD – see [LICENSE](LICENSE).
