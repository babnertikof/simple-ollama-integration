# AGENTS.md – Simple Ollama Integration Plugin (MVP: chat mode)

## 1. Project Overview & Scope
Obsidian desktop plugin that adds a chat side panel backed by a local **Ollama** server.

- **Plugin id:** `simple-ollama-integration` (do not change after release).
- **Target:** Obsidian Community Plugin (TypeScript → bundled JavaScript).
- **Entry point:** `src/main.ts` compiled to `main.js` and loaded by Obsidian.
- **Required release artifacts:** `main.js`, `manifest.json`, and `styles.css`.
- **Minimum Obsidian version:** `1.7.2` (needed by `revealLeaf`, `getFileByPath`, and `onUserEnable`).
- **Current focus (MVP):** **Chat mode only.**
- **Explicitly out of scope:** No interactive mode, no mode slider, no persistent chat history. Keep code and UI lean for the MVP.

## 2. Environment & Tooling
- **Node.js:** Current LTS (Node 18+ recommended).
- **Package manager:** `npm`
- **Bundler:** `esbuild` (bundles everything into `main.js`; no unbundled runtime dependencies).
- **Language:** TypeScript with `"strict": true`.
- **UI:** Pure DOM / TypeScript using Obsidian UI APIs (`ItemView`, `Setting`, `DropdownComponent`, `MarkdownRenderer`, `Notice`, `setIcon`). **No React, no Svelte, no heavy UI frameworks.**
- **Platform:** **Desktop only** (`isDesktopOnly: true` in `manifest.json`).

### Commands
- Install dependencies: `npm install`
- Dev (watch): `npm run dev`
- Production build: `npm run build`
- Lint (`eslint-plugin-obsidianmd`): `npm run lint`

## 3. File & Folder Conventions
- Keep `main.ts` minimal: focus only on plugin lifecycle (`onload`, `onunload`, registering views and commands). Delegate all feature logic to separate modules.
- Split files that grow beyond ~200–300 lines into smaller, focused modules.
- **Do not commit build artifacts:** Never commit `node_modules/` or `main.js`.

### Current structure
```text
src/
  main.ts                 # Plugin entry point, lifecycle management
  settings.ts             # Settings data, defaults, validation
  settings-tab.ts         # Settings tab (declarative API and fallback)
  types.ts                # Shared TypeScript interfaces and types
  commands/
    index.ts              # openChat() helper, Open chat and New session commands
  services/
    ollama.ts             # Ollama HTTP client (/api/tags, streaming /api/chat)
    chat-request.ts       # Prompt build, streaming, token use
    prompt-mappings.ts    # JSON persistence for note -> system prompt file mapping
    prompts.ts            # Prompt folder listing and fresh file reads
  ui/
    chat-view.ts          # ItemView for the chat panel (pure DOM + Obsidian APIs)
    chat-header.ts        # Panel header (new session, prompt, model)
    model-select.ts       # Model dropdown loader
    prompt-select.ts      # Prompt dropdown options and note prompt pick
  utils/
    constants.ts          # Shared constants (view type ID, default URL, etc.)
```

## 4. Coding Conventions & Commenting
- Write clean, readable, modular code with single-responsibility modules.
- **Comment rule:** Keep comments short and clear — **maximum 2 lines, preferably 1 line**. Avoid long comment blocks or comments that merely restate the obvious.
- Prefer `async/await` over promise chains; handle errors gracefully.
- Register and clean up all DOM, app, and interval listeners using `this.register*` helpers so the plugin unloads safely.

## 5. Architecture & MVP Features

### 5.1 Chat Panel (`ItemView`)
- Opens in the right sidebar via the `open-chat` command, a ribbon icon, or automatically once when the user enables the plugin (`onUserEnable`). Uses `getRightLeaf` / `revealLeaf` and reuses an existing chat leaf when one is open.
- The ribbon icon sits in the **left ribbon** with tooltip **Open chat** and uses `CHAT_ICON` (`message-square`). Obsidian shows the command in the palette as **Simple Ollama Integration: Open chat**.
- `openChat(plugin)` in `commands/index.ts` is shared by the command, the ribbon icon, and `onUserEnable`; it reads editor selection before opening the panel.
- Panel layout:
  1. **Header:** Dropdowns for the system prompt file and the Ollama model.
  2. **Message area:** User messages as plain text; assistant messages stream as plain text and render Markdown via `MarkdownRenderer.render` when done. No chat history saved across sessions.
  3. **Input area:** Textarea + Send button. Enter sends; Shift+Enter inserts a newline.
- **Selected text:** When the chat command is triggered while text is selected in the active editor (`editor.getSelection()`), insert that selection as a **Markdown blockquote** into the input. Read the selection before opening the panel.
- Styling: Use Obsidian CSS variables (`--background-*`, `--text-*`, `--interactive-accent`) so light and dark themes work automatically.

### 5.2 Ollama Integration
- **Endpoint:** Defaults to `http://localhost:11434` (configurable in settings).
- **Streaming:** Send chat requests to `/api/chat` with streaming enabled and update the assistant message incrementally in the view. Use `window.fetch` because `requestUrl` cannot stream responses.
- **Model list:** Dynamically load available models from `/api/tags` when the chat view opens and when the settings tab opens.
- **Default model:** Configurable in plugin settings; falls back to the first available model.
- Report errors (e.g., Ollama unreachable) using `Notice` and clear console logging.

### 5.3 System Prompts & Persistence (JSON)
- **System prompt folder:** Vault folder path configured in settings containing `.md` prompt files. Only files directly in that folder are listed. Read file contents fresh on each request so edits take effect immediately.
- **Default prompt:** Configurable in settings; stored as a vault path.
- **Persistent mapping (JSON in plugin folder):**
  - Store `prompt-mappings.json` inside the plugin folder (`manifest.dir`, fallback `.obsidian/plugins/<id>/`) recording which system prompt file the user last selected for each note (note path → prompt file path).
  - When the user changes the system prompt file for a note, save that mapping.
  - When the user opens or uses the plugin on that note again (including via the `file-open` event), automatically preselect and use that saved prompt. Fall back to the default prompt when there is no valid mapping.

## 6. Settings (`PluginSettingTab`)
Persist settings with `this.loadData()` / `this.saveData()`. `normalizeSettings()` validates stored values and fills defaults:
- Ollama endpoint URL (default: `http://localhost:11434`, must start with `http://` or `https://`)
- Default model (dropdown populated from loaded Ollama models, with a "None" option)
- System prompt folder path (slashes trimmed)
- Default system prompt file (dropdown populated from the prompt folder)

The settings tab uses `getSettingDefinitions()` with the declarative settings API on Obsidian 1.13+. It keeps a `display()` fallback for Obsidian 1.7.2–1.12, so keep `minAppVersion` at `1.7.2` while both paths exist. The installed `obsidian` dev types are 1.16.0. `getControlValue()` and `setControlValue()` normalize values, save them, and refresh dynamic dropdown options; `update()` is called only when the app provides it.

## 7. Security, Performance & UX
- Keep startup light; defer network calls and heavy work until needed.
- Only read/write inside the vault and plugin folder. No hidden telemetry or remote code execution. Only contact the configured local Ollama endpoint.
- Use sentence case for headings, buttons, and titles; keep UI labels short and jargon-free. Avoid the word "Ollama" inside UI strings that the lint rule flags; use "model server" where needed.
- Keep the chat panel easy to find: the left-ribbon icon, the command palette entry, and auto-open on enable must stay in place.

## 8. Agent Do / Don't

### Do
- Use stable command IDs (do not rename once set; current id: `open-chat`).
- Use `this.register*` helpers for events, DOM listeners, and intervals.
- Run `npm run lint` and `npm run build` after changes to verify clean compilation and lint compliance.
- Ensure plugin unload leaves no lingering listeners; `ChatView.onClose()` aborts any running request.

### Don't
- Don't add React, Svelte, or other heavy UI frameworks.
- Don't implement interactive mode or chat history persistence yet.
- Don't add unrequested network calls or cloud dependencies.
- Don't detach leaves in `onunload`; Obsidian handles registered views.
