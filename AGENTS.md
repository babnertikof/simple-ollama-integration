# AGENTS.md – Obsidian KI Plugin (MVP: Chatmodus)

## 1. Project Overview & Scope
Build an Obsidian desktop plugin that integrates a local **Ollama** backend into a side-panel chat view.

- **Target:** Obsidian Community Plugin (TypeScript → bundled JavaScript).
- **Entry point:** `src/main.ts` compiled to `main.js` and loaded by Obsidian.
- **Required release artifacts:** `main.js`, `manifest.json`, and `styles.css`.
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

### Suggested structure
```text
src/
  main.ts                 # Plugin entry point, lifecycle management
  settings.ts             # Settings interface, defaults, and PluginSettingTab
  types.ts                # Shared TypeScript interfaces and types
  commands/               # Command registrations (e.g., open chat shortcut)
    index.ts
  services/
    ollama.ts             # Ollama HTTP client (/api/tags, streaming /api/chat)
    prompt-mappings.ts    # JSON persistence for note -> system prompt file mapping
  ui/
    chat-view.ts          # ItemView for the chat panel (pure DOM + Obsidian APIs)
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
- Dockable in the left or right sidebar (`getRightLeaf` / `getLeftLeaf` / `revealLeaf`).
- Opened via a **command / shortcut** (`this.addCommand(...)`).
- Panel layout:
  1. **Header:** Dropdown to select the system prompt file + dropdown to select the Ollama model.
  2. **Message area:** User and assistant messages (render assistant Markdown via `MarkdownRenderer.render`). No chat history saved across sessions.
  3. **Input area:** Text input + send button.
- **Selected text:** When the chat command is triggered while text is selected in the active editor (`editor.getSelection()`), automatically insert that selection as a **Markdown blockquote** into the prompt/input.
- Styling: Use Obsidian CSS variables (`--background-*`, `--text-*`, `--interactive-accent`) so light and dark themes work automatically.

### 5.2 Ollama Integration
- **Endpoint:** Defaults to `http://localhost:11434` (configurable in settings).
- **Streaming:** Send chat requests to `/api/chat` with streaming enabled and update the assistant message incrementally in the view.
- **Model list:** Dynamically load available models from `/api/tags`.
- **Default model:** Configurable in plugin settings.
- Report errors (e.g., Ollama unreachable) using `Notice` and clear console logging.

### 5.3 System Prompts & Persistence (JSON)
- **System prompt folder:** Vault folder path configured in settings containing `.md` prompt files. Changes to these files take effect immediately (read file contents when used).
- **Default prompt:** Configurable in settings.
- **Persistent mapping (JSON in plugin folder):**
  - Store a JSON file inside the plugin folder (e.g., `prompt-mappings.json`) recording which system prompt file the user last selected for each note (file path).
  - When the user changes the system prompt file for a note, save that mapping.
  - When the user opens/uses the plugin on that note again, automatically preselect and use that exact saved system prompt file.

## 6. Settings (`PluginSettingTab`)
Persist settings with `this.loadData()` / `this.saveData()`. Include sensible defaults and validation for:
- Ollama endpoint URL (default: `http://localhost:11434`)
- Default model (populated from loaded Ollama models)
- System prompt folder path
- Default system prompt file

## 7. Security, Performance & UX
- Keep startup light; defer network calls and heavy work until needed.
- Only read/write inside the vault and plugin folder. No hidden telemetry or remote code execution. Only contact the configured local Ollama endpoint.
- Use sentence case for headings, buttons, and titles; keep UI labels short and jargon-free.

## 8. Agent Do / Don't

### Do
- Use stable command IDs (do not rename once set).
- Use `this.register*` helpers for events, DOM listeners, and intervals.
- Run `npm run lint` and `npm run build` after changes to verify clean compilation and lint compliance.
- Ensure `onunload` leaves no lingering views or listeners.

### Don't
- Don't add React, Svelte, or other heavy UI frameworks.
- Don't implement interactive mode or chat history persistence yet.
- Don't add unrequested network calls or cloud dependencies.
