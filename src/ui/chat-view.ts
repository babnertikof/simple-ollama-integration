import { ItemView, MarkdownRenderer, Notice } from 'obsidian';
import type { Plugin, TFile, WorkspaceLeaf } from 'obsidian';
import { runChatRequest } from '../services/chat-request';
import type { PromptMappingStore } from '../services/prompt-mappings';
import { isInPromptFolder, listPromptFiles } from '../services/prompts';
import type { ChatMessage, SOISettings } from '../types';
import { CHAT_ICON, VIEW_TYPE_CHAT } from '../utils/constants';
import { buildChatHeader } from './chat-header';
import { fillModelSelect } from './model-select';
import { fillPromptSelect, pickPrompt } from './prompt-select';

/** The parts of the plugin that the chat view needs. */
interface SOIChatPlugin extends Plugin {
	settings: SOISettings;
	promptMappings: PromptMappingStore;
}

export class ChatView extends ItemView {
	private readonly plugin: SOIChatPlugin;
	private promptSelectEl!: HTMLSelectElement;
	private modelSelectEl!: HTMLSelectElement;
	private contextEl!: HTMLElement;
	private messagesEl!: HTMLElement;
	private inputEl!: HTMLTextAreaElement;
	private sendBtnEl!: HTMLButtonElement;
	private messages: ChatMessage[] = [];
	private promptFiles: TFile[] = [];
	private selectedPrompt: string | null = null;
	private selectedModel = '';
	private generating = false;
	private abortController: AbortController | null = null;
	private pendingQuote: string | null = null;
	private usedTokens = 0;

	constructor(leaf: WorkspaceLeaf, plugin: SOIChatPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return VIEW_TYPE_CHAT;
	}

	getDisplayText(): string {
		return 'Chat';
	}

	getIcon(): string {
		return CHAT_ICON;
	}

	async onOpen(): Promise<void> {
		this.contentEl.empty();
		this.contentEl.addClass('soi-chat-view');
		this.usedTokens = 0;
		this.buildHeader();
		this.messagesEl = this.contentEl.createDiv({ cls: 'soi-messages' });
		this.buildInput();
		this.selectedModel = this.plugin.settings.defaultModel;
		this.refreshPrompts(true);
		this.applyActiveNotePrompt();
		this.registerEvent(
			this.app.workspace.on('file-open', () => this.applyActiveNotePrompt()),
		);
		this.registerEvent(
			this.app.vault.on('create', (file) => this.onPromptFolderChange(file.path)),
		);
		this.registerEvent(
			this.app.vault.on('delete', (file) => this.onPromptFolderChange(file.path)),
		);
		this.registerEvent(
			this.app.vault.on('rename', (file, oldPath) =>
				this.onPromptFolderChange(file.path, oldPath),
			),
		);
		if (this.pendingQuote) {
			const quote = this.pendingQuote;
			this.pendingQuote = null;
			this.insertQuote(quote);
		}
		await this.refreshModels();
	}

	onClose(): Promise<void> {
		this.abortController?.abort();
		this.abortController = null;
		return Promise.resolve();
	}

	/** Applies changed plugin settings to the open panel. */
	onSettingsChanged(): void {
		this.refreshPrompts();
		this.applyActiveNotePrompt();
		this.updateContextLabel();
		void this.refreshModels(this.plugin.settings.defaultModel);
	}

	/** Focuses the chat input field. */
	focusInput(): void {
		this.inputEl?.focus();
	}

	/** Adds selected editor text to the input as a Markdown blockquote. */
	insertQuote(text: string): void {
		const trimmed = text.trim();
		if (!trimmed) return;
		if (!this.inputEl) {
			this.pendingQuote = trimmed;
			return;
		}
		const quote = trimmed
			.split(/\r?\n/)
			.map((line) => `> ${line}`)
			.join('\n');
		const current = this.inputEl.value.trim();
		this.inputEl.value = current ? `${current}\n\n${quote}\n\n` : `${quote}\n\n`;
		this.inputEl.focus();
		this.inputEl.setSelectionRange(
			this.inputEl.value.length,
			this.inputEl.value.length,
		);
	}

	private buildHeader(): void {
		const { newBtnEl, promptSelectEl, modelSelectEl } = buildChatHeader(
			this.contentEl,
		);
		this.promptSelectEl = promptSelectEl;
		this.modelSelectEl = modelSelectEl;
		this.registerDomEvent(newBtnEl, 'click', () => this.newSession());
		this.registerDomEvent(this.promptSelectEl, 'change', () => {
			this.selectedPrompt = this.promptSelectEl.value || null;
			void this.savePromptMapping();
		});
		this.registerDomEvent(this.modelSelectEl, 'change', () => {
			this.selectedModel = this.modelSelectEl.value;
		});
		this.registerDomEvent(this.contentEl, 'keydown', (event: KeyboardEvent) => {
			const isNewSession =
				(event.ctrlKey || event.metaKey) &&
				event.shiftKey &&
				event.key.toLowerCase() === 'n';
			if (!isNewSession) return;
			event.preventDefault();
			event.stopPropagation();
			this.newSession();
		});
	}

	/** Clears the conversation and stops any running request. */
	newSession(): void {
		this.abortController?.abort();
		this.abortController = null;
		this.generating = false;
		this.messages = [];
		this.messagesEl.empty();
		this.inputEl.value = '';
		this.sendBtnEl.disabled = false;
		this.usedTokens = 0;
		this.updateContextLabel();
		this.inputEl.focus();
	}

	private updateContextLabel(usedTokens = this.usedTokens): void {
		const total = this.plugin.settings.contextWindow;
		const remaining = Math.max(0, total - usedTokens);
		const percent = Math.round((remaining / total) * 100);
		this.contextEl.setText(`${percent}%`);
		this.contextEl.setAttr(
			'title',
			`${percent}% left (${usedTokens} of ${total} tokens used)`,
		);
	}

	private buildInput(): void {
		const wrapEl = this.contentEl.createDiv({ cls: 'soi-input-wrap' });
		this.inputEl = wrapEl.createEl('textarea', {
			cls: 'soi-input',
			attr: { placeholder: 'Write a message...', rows: '3', spellcheck: 'false' },
		});
		const actionsEl = wrapEl.createDiv({ cls: 'soi-actions' });
		this.contextEl = actionsEl.createDiv({
			cls: 'soi-context-card',
			attr: { 'aria-label': 'Context window' },
		});
		this.updateContextLabel();
		this.sendBtnEl = actionsEl.createEl('button', {
			cls: 'mod-cta soi-send soi-icon-btn',
			attr: { 'aria-label': 'Send', title: 'Send' },
		});
		this.sendBtnEl.createSpan({ cls: 'soi-btn-icon' });
		this.registerDomEvent(this.inputEl, 'keydown', (event: KeyboardEvent) => {
			if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
				event.preventDefault();
				void this.sendMessage();
			}
		});
		this.registerDomEvent(this.sendBtnEl, 'click', () => {
			void this.sendMessage();
		});
	}

	/** Refills the prompt select. Returns false when the list did not change. */
	private refreshPrompts(force = false): boolean {
		const next = listPromptFiles(
			this.app.vault,
			this.plugin.settings.promptFolder,
		);
		const same =
			next.length === this.promptFiles.length &&
			next.every((file, index) => file.path === this.promptFiles[index]?.path);
		if (!force && same) return false;
		this.promptFiles = next;
		fillPromptSelect(this.promptSelectEl, next);
		return true;
	}

	/** Reloads the prompt list when a file in the prompt folder changes. */
	private onPromptFolderChange(...paths: string[]): void {
		const folder = this.plugin.settings.promptFolder;
		if (!paths.some((path) => isInPromptFolder(path, folder))) return;
		if (!this.refreshPrompts()) return;
		this.applyActiveNotePrompt();
	}

	private applyActiveNotePrompt(): void {
		const note = this.app.workspace.getActiveFile();
		const mapped = note ? this.plugin.promptMappings.get(note.path) : undefined;
		const prompt = pickPrompt(
			this.promptFiles,
			mapped,
			this.plugin.settings.defaultPrompt,
		);
		this.selectedPrompt = prompt;
		this.promptSelectEl.value = prompt ?? '';
	}

	private async refreshModels(current = this.selectedModel): Promise<void> {
		this.selectedModel = await fillModelSelect(
			this.modelSelectEl,
			this.plugin.settings.ollamaUrl,
			current,
			this.plugin.settings.defaultModel,
		);
	}

	private async savePromptMapping(): Promise<void> {
		const note = this.app.workspace.getActiveFile();
		const prompt = this.selectedPrompt;
		if (!note || !prompt) return;
		try {
			await this.plugin.promptMappings.set(note.path, prompt);
		} catch (error) {
			console.error('Could not save prompt mapping:', error);
			new Notice('Could not save the prompt selection.');
		}
	}

	private async sendMessage(): Promise<void> {
		if (this.generating) return;
		const text = this.inputEl.value.trim();
		if (!text) return;
		if (!this.selectedModel) {
			new Notice('Select a model first.');
			return;
		}
		const model = this.selectedModel;
		this.generating = true;
		this.sendBtnEl.disabled = true;
		this.inputEl.value = '';
		this.appendMessage('user', text);
		const assistantEl = this.appendMessage('assistant', '');
		this.messages.push({ role: 'user', content: text });

		const controller = new AbortController();
		this.abortController = controller;
		try {
			const { response, usedTokens } = await runChatRequest({
				baseUrl: this.plugin.settings.ollamaUrl,
				model,
				vault: this.app.vault,
				promptPath: this.selectedPrompt,
				history: [...this.messages],
				numCtx: this.plugin.settings.contextWindow,
				signal: controller.signal,
				onToken: (nextResponse) => {
					assistantEl.setText(nextResponse);
					this.scrollToBottom();
				},
				onUsedTokens: (used) => this.updateContextLabel(used),
			});
			if (response) {
				await this.renderMarkdown(assistantEl, response);
				this.messages.push({ role: 'assistant', content: response });
			} else {
				assistantEl.setText('No response received.');
			}
			this.usedTokens = usedTokens;
			this.updateContextLabel();
		} catch (error) {
			if (controller.signal.aborted) {
				assistantEl.remove();
			} else {
				const message = error instanceof Error ? error.message : String(error);
				console.error('Ollama chat failed:', error);
				new Notice(`Ollama request failed: ${message}`);
				assistantEl.setText(`Request failed: ${message}`);
				this.updateContextLabel();
			}
		} finally {
			if (this.abortController === controller) {
				this.abortController = null;
				this.generating = false;
				this.sendBtnEl.disabled = false;
				this.inputEl.focus();
				this.scrollToBottom();
			}
		}
	}

	private appendMessage(
		role: 'user' | 'assistant',
		text: string,
	): HTMLElement {
		const el = this.messagesEl.createDiv({
			cls: `soi-message soi-message-${role}`,
		});
		if (role === 'user') el.setText(text);
		this.scrollToBottom();
		return el;
	}

	private async renderMarkdown(
		el: HTMLElement,
		markdown: string,
	): Promise<void> {
		el.empty();
		try {
			await MarkdownRenderer.render(this.app, markdown, el, '', this);
		} catch (error) {
			console.error('Could not render assistant markdown:', error);
			el.setText(markdown);
		}
	}

	private scrollToBottom(): void {
		this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
	}
}
