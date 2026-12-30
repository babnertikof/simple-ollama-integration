import { Notice, PluginSettingTab, Setting } from 'obsidian';
import type {
	App,
	DropdownComponent,
	Plugin,
	SettingDefinitionItem,
} from 'obsidian';
import { listModels } from './services/ollama';
import {
	isInPromptFolder,
	listPromptFiles,
	normalizeFolderPath,
} from './services/prompts';
import { DEFAULT_OLLAMA_URL } from './utils/constants';
import {
	DEFAULT_SETTINGS,
	normalizeContextWindow,
	normalizeUrl,
} from './settings';
import type { SOISettings } from './types';

/** The parts of the plugin that the settings tab needs. */
interface SOISettingsPlugin extends Plugin {
	settings: SOISettings;
	saveSettings(): Promise<void>;
}

/** The plugin's tab in the Obsidian settings window. */
export class SOISettingTab extends PluginSettingTab {
	plugin: SOISettingsPlugin;
	private modelOptions: Record<string, string> = { '': 'None' };
	private modelsRequested = false;
	private modelDropdown: DropdownComponent | null = null;
	private promptDropdown: DropdownComponent | null = null;

	constructor(app: App, plugin: SOISettingsPlugin) {
		super(app, plugin);
		this.plugin = plugin;
		this.plugin.registerEvent(
			this.app.vault.on('create', (file) => this.onPromptFolderChange(file.path)),
		);
		this.plugin.registerEvent(
			this.app.vault.on('delete', (file) => this.onPromptFolderChange(file.path)),
		);
		this.plugin.registerEvent(
			this.app.vault.on('rename', (file, oldPath) =>
				this.onPromptFolderChange(file.path, oldPath),
			),
		);
	}

	/** Refreshes prompt options when a file in the prompt folder changes. */
	private onPromptFolderChange(...paths: string[]): void {
		if (!this.containerEl.isConnected) return;
		const folder = this.plugin.settings.promptFolder;
		if (!paths.some((path) => isInPromptFolder(path, folder))) return;
		this.populatePromptDropdown();
		this.refreshSettings();
	}

	/** Declarative settings for Obsidian 1.13 and newer. */
	getSettingDefinitions(): SettingDefinitionItem[] {
		const modelOptions = this.buildModelOptions();
		const promptOptions = this.buildPromptOptions();
		this.requestModels();
		return [
			{
				name: 'Ollama endpoint URL',
				desc: 'Address of your local model server. The plugin contacts only this address.',
				control: {
					type: 'text',
					key: 'ollamaUrl',
					placeholder: DEFAULT_OLLAMA_URL,
					validate: (value) => {
						const trimmed = value.trim();
						if (!trimmed) return 'Enter an endpoint URL.';
						if (!/^https?:\/\/.+/i.test(trimmed)) {
							return 'Enter a URL that starts with http:// or https://.';
						}
						return;
					},
				},
			},
			{
				name: 'Default model',
				desc: 'Model to use when the chat panel opens.',
				control: {
					type: 'dropdown',
					key: 'defaultModel',
					options: modelOptions,
				},
			},
			{
				name: 'System prompt folder',
				desc: 'Vault folder that holds your .md prompt files.',
				control: {
					type: 'folder',
					key: 'promptFolder',
					placeholder: 'Prompts',
				},
			},
			{
				name: 'Default system prompt',
				desc: 'Prompt file to use when a note has no saved prompt.',
				control: {
					type: 'dropdown',
					key: 'defaultPrompt',
					options: promptOptions,
				},
			},
			{
				name: 'Context window',
				desc: 'Tokens of chat the model can see. A new value applies on the next message.',
				control: {
					type: 'number',
					key: 'contextWindow',
					min: 256,
					max: 1048576,
					step: 256,
					placeholder: String(DEFAULT_SETTINGS.contextWindow),
				},
			},
			{
				name: 'Close chat when opened again',
				desc: 'Close the chat panel when open chat runs while the chat has focus.',
				control: {
					type: 'toggle',
					key: 'closeChatOnReopen',
				},
			},
		];
	}

	/** Fallback settings UI for Obsidian versions before 1.13. */
	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		this.modelDropdown = null;
		this.promptDropdown = null;

		new Setting(containerEl)
			.setName('Ollama endpoint URL')
			.setDesc('Address of your local model server. The plugin contacts only this address.')
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_OLLAMA_URL)
					.setValue(this.plugin.settings.ollamaUrl)
					.onChange(async (value) => {
						this.plugin.settings.ollamaUrl = normalizeUrl(value);
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Default model')
			.setDesc('Model to use when the chat panel opens.')
			.addDropdown((dropdown) => {
				this.modelDropdown = dropdown;
				this.populateModelDropdown(dropdown);
				this.requestModels();
				dropdown.onChange(async (value) => {
					await this.setControlValue('defaultModel', value);
				});
			});

		new Setting(containerEl)
			.setName('System prompt folder')
			.setDesc('Vault folder that holds your .md prompt files.')
			.addText((text) =>
				text
					.setPlaceholder('Prompts')
					.setValue(this.plugin.settings.promptFolder)
					.onChange(async (value) => {
						await this.setControlValue('promptFolder', value);
					}),
			);

		new Setting(containerEl)
			.setName('Default system prompt')
			.setDesc('Prompt file to use when a note has no saved prompt.')
			.addDropdown((dropdown) => {
				this.promptDropdown = dropdown;
				this.populatePromptDropdown();
				dropdown.onChange(async (value) => {
					await this.setControlValue('defaultPrompt', value);
				});
			});

		new Setting(containerEl)
			.setName('Context window')
			.setDesc('Tokens of chat the model can see. A new value applies on the next message.')
			.addText((text) => {
				text.inputEl.type = 'number';
				text.inputEl.min = '256';
				text.inputEl.max = '1048576';
				text.inputEl.step = '256';
				text
					.setPlaceholder(String(DEFAULT_SETTINGS.contextWindow))
					.setValue(String(this.plugin.settings.contextWindow))
					.onChange(async (value) => {
						await this.setControlValue('contextWindow', value);
					});
			});

		new Setting(containerEl)
			.setName('Close chat when opened again')
			.setDesc('Close the chat panel when open chat runs while the chat has focus.')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.closeChatOnReopen)
					.onChange(async (value) => {
						await this.setControlValue('closeChatOnReopen', value);
					}),
			);
	}

	getControlValue(key: string): unknown {
		switch (key) {
			case 'ollamaUrl':
				return this.plugin.settings.ollamaUrl;
			case 'defaultModel':
				return this.plugin.settings.defaultModel;
			case 'promptFolder':
				return this.plugin.settings.promptFolder;
			case 'defaultPrompt':
				return this.plugin.settings.defaultPrompt;
			case 'contextWindow':
				return this.plugin.settings.contextWindow;
			case 'closeChatOnReopen':
				return this.plugin.settings.closeChatOnReopen;
			default:
				return '';
		}
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		switch (key) {
			case 'ollamaUrl':
				this.plugin.settings.ollamaUrl = normalizeUrl(value);
				await this.plugin.saveSettings();
				this.modelsRequested = true;
				await this.loadModels();
				break;
			case 'defaultModel':
				this.plugin.settings.defaultModel =
					typeof value === 'string' ? value : '';
				await this.plugin.saveSettings();
				break;
			case 'promptFolder':
				this.plugin.settings.promptFolder = normalizeFolderPath(
					typeof value === 'string' ? value : '',
				);
				await this.plugin.saveSettings();
				this.populatePromptDropdown();
				this.refreshSettings();
				break;
			case 'defaultPrompt':
				this.plugin.settings.defaultPrompt =
					typeof value === 'string' ? value : '';
				await this.plugin.saveSettings();
				break;
			case 'contextWindow':
				this.plugin.settings.contextWindow = normalizeContextWindow(value);
				await this.plugin.saveSettings();
				break;
			case 'closeChatOnReopen':
				this.plugin.settings.closeChatOnReopen = value === true;
				await this.plugin.saveSettings();
				break;
		}
	}

	private buildModelOptions(): Record<string, string> {
		const options: Record<string, string> = { ...this.modelOptions };
		const selected = this.plugin.settings.defaultModel;
		if (selected && options[selected] === undefined) {
			options[selected] = `${selected} (not found)`;
		}
		return options;
	}

	private buildPromptOptions(): Record<string, string> {
		const options: Record<string, string> = { '': 'None' };
		const files = listPromptFiles(
			this.app.vault,
			this.plugin.settings.promptFolder,
		);
		for (const file of files) options[file.path] = file.basename;
		const selected = this.plugin.settings.defaultPrompt;
		if (selected && options[selected] === undefined) {
			options[selected] = `${selected} (not found)`;
		}
		return options;
	}

	private populateModelDropdown(dropdown: DropdownComponent): void {
		const options = this.buildModelOptions();
		const selected = this.plugin.settings.defaultModel;
		dropdown.selectEl.empty();
		for (const [value, label] of Object.entries(options)) {
			dropdown.addOption(value, label);
		}
		dropdown.setValue(options[selected] === undefined ? '' : selected);
	}

	private populatePromptDropdown(): void {
		const dropdown = this.promptDropdown;
		if (!dropdown) return;
		const options = this.buildPromptOptions();
		const selected = this.plugin.settings.defaultPrompt;
		dropdown.selectEl.empty();
		for (const [value, label] of Object.entries(options)) {
			dropdown.addOption(value, label);
		}
		dropdown.setValue(options[selected] === undefined ? '' : selected);
	}

	private requestModels(): void {
		if (this.modelsRequested) return;
		this.modelsRequested = true;
		void this.loadModels();
	}

	private refreshSettings(): void {
		const tab = this as unknown as { update?: () => void };
		tab.update?.();
	}

	private async loadModels(): Promise<void> {
		try {
			const models = await listModels(this.plugin.settings.ollamaUrl);
			const options: Record<string, string> = { '': 'None' };
			for (const name of models) options[name] = name;
			this.modelOptions = options;
		} catch (error) {
			console.error('Could not load models from Ollama:', error);
			new Notice('Could not load models. Check the endpoint URL.');
		}
		if (this.modelDropdown) this.populateModelDropdown(this.modelDropdown);
		this.refreshSettings();
	}
}
