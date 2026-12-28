import { ItemView, MarkdownRenderer, Notice } from 'obsidian';
import type { Plugin, TFile, WorkspaceLeaf } from 'obsidian';
import { listModels, streamChat } from '../services/ollama';
import type { PromptMappingStore } from '../services/prompt-mappings';
import { listPromptFiles, readPromptFile } from '../services/prompts';
import type { ChatMessage, KISettings } from '../types';
import { CHAT_ICON, VIEW_TYPE_CHAT } from '../utils/constants';

/** The parts of the plugin that the chat view needs. */
interface KIChatPlugin extends Plugin {
	settings: KISettings;
	promptMappings: PromptMappingStore;
}

export class ChatView extends ItemView {
	private readonly plugin: KIChatPlugin;
	private promptSelectEl!: HTMLSelectElement;
	private modelSelectEl!: HTMLSelectElement;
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

	constructor(leaf: WorkspaceLeaf, plugin: KIChatPlugin) {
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
		this.contentEl.addClass('ki-chat-view');
		this.buildHeader();
		this.messagesEl = this.contentEl.createDiv({ cls: 'ki-messages' });
		this.buildInput();
		this.selectedModel = this.plugin.settings.defaultModel;
		this.refreshPrompts();
		this.applyActiveNotePrompt();
		this.registerEvent(
			this.app.workspace.on('file-open', () => this.applyActiveNotePrompt()),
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
		const headerEl = this.contentEl.createDiv({ cls: 'ki-header' });
		this.promptSelectEl = headerEl.createEl('select', {
			cls: 'dropdown ki-select',
			attr: { 'aria-label': 'System prompt' },
		});
		this.registerDomEvent(this.promptSelectEl, 'change', () => {
			this.selectedPrompt = this.promptSelectEl.value || null;
			void this.savePromptMapping();
		});
		this.modelSelectEl = headerEl.createEl('select', {
			cls: 'dropdown ki-select',
			attr: { 'aria-label': 'Model' },
		});
		this.registerDomEvent(this.modelSelectEl, 'change', () => {
			this.selectedModel = this.modelSelectEl.value;
		});
	}

	private buildInput(): void {
		const wrapEl = this.contentEl.createDiv({ cls: 'ki-input-wrap' });
		this.inputEl = wrapEl.createEl('textarea', {
			cls: 'ki-input',
			attr: { placeholder: 'Write a message...', rows: '3' },
		});
		this.sendBtnEl = wrapEl.createEl('button', {
			cls: 'mod-cta ki-send',
			text: 'Send',
		});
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

	private refreshPrompts(): void {
		this.promptFiles = listPromptFiles(
			this.app.vault,
			this.plugin.settings.promptFolder,
		);
		this.promptSelectEl.empty();
		this.promptSelectEl.createEl('option', { text: 'No prompt', value: '' });
		for (const file of this.promptFiles) {
			this.promptSelectEl.createEl('option', {
				text: file.basename,
				value: file.path,
			});
		}
	}

	private applyActiveNotePrompt(): void {
		const validPaths = new Set(this.promptFiles.map((file) => file.path));
		const note = this.app.workspace.getActiveFile();
		const mapped = note ? this.plugin.promptMappings.get(note.path) : undefined;
		const defaultPrompt = this.plugin.settings.defaultPrompt;
		let prompt: string | null = null;
		if (mapped && validPaths.has(mapped)) prompt = mapped;
		else if (defaultPrompt && validPaths.has(defaultPrompt)) {
			prompt = defaultPrompt;
		}
		this.selectedPrompt = prompt;
		this.promptSelectEl.value = prompt ?? '';
	}

	private async refreshModels(): Promise<void> {
		const select = this.modelSelectEl;
		select.empty();
		select.createEl('option', { text: 'Loading models...', value: '' });
		try {
			const models = await listModels(this.plugin.settings.ollamaUrl);
			if (!select.isConnected) return;
			select.empty();
			if (models.length === 0) {
				select.createEl('option', { text: 'No models found', value: '' });
				this.selectedModel = '';
				return;
			}
			for (const name of models) {
				select.createEl('option', { text: name, value: name });
			}
			const preferred = this.selectedModel || this.plugin.settings.defaultModel;
			this.selectedModel =
				preferred && models.includes(preferred)
					? preferred
					: (models[0] ?? '');
			select.value = this.selectedModel;
		} catch (error) {
			console.error('Could not load models from Ollama:', error);
			new Notice('Could not load models. Check the endpoint URL.');
			if (!select.isConnected) return;
			select.empty();
			const saved = this.selectedModel || this.plugin.settings.defaultModel;
			if (saved) {
				select.createEl('option', { text: saved, value: saved });
				select.value = saved;
				this.selectedModel = saved;
			} else {
				select.createEl('option', { text: 'No models found', value: '' });
				this.selectedModel = '';
			}
		}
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

		const requestMessages: ChatMessage[] = [];
		if (this.selectedPrompt) {
			const promptText = await readPromptFile(
				this.app.vault,
				this.selectedPrompt,
			);
			if (promptText?.trim()) {
				requestMessages.push({ role: 'system', content: promptText });
			}
		}
		requestMessages.push(...this.messages);

		const controller = new AbortController();
		this.abortController = controller;
		let response = '';
		try {
			await streamChat(
				this.plugin.settings.ollamaUrl,
				model,
				requestMessages,
				(token) => {
					response += token;
					assistantEl.setText(response);
					this.scrollToBottom();
				},
				controller.signal,
			);
			if (response) {
				await this.renderMarkdown(assistantEl, response);
				this.messages.push({ role: 'assistant', content: response });
			} else {
				assistantEl.setText('No response received.');
			}
		} catch (error) {
			if (controller.signal.aborted) {
				assistantEl.remove();
			} else {
				const message = error instanceof Error ? error.message : String(error);
				console.error('Ollama chat failed:', error);
				new Notice(`Ollama request failed: ${message}`);
				assistantEl.setText(`Request failed: ${message}`);
			}
		} finally {
			this.abortController = null;
			this.generating = false;
			this.sendBtnEl.disabled = false;
			this.inputEl.focus();
			this.scrollToBottom();
		}
	}

	private appendMessage(
		role: 'user' | 'assistant',
		text: string,
	): HTMLElement {
		const el = this.messagesEl.createDiv({
			cls: `ki-message ki-message-${role}`,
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
