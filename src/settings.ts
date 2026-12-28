import { App, Notice, PluginSettingTab, Setting } from 'obsidian';
import type { DropdownComponent } from 'obsidian';
import type ObsidianKiPlugin from './main';
import { listModels } from './services/ollama';
import { listPromptFiles, normalizeFolderPath } from './services/prompts';
import type { KISettings } from './types';
import { DEFAULT_OLLAMA_URL } from './utils/constants';

export const DEFAULT_SETTINGS: KISettings = {
	ollamaUrl: DEFAULT_OLLAMA_URL,
	defaultModel: '',
	promptFolder: '',
	defaultPrompt: '',
};

function normalizeUrl(value: unknown): string {
	if (typeof value !== 'string') return DEFAULT_OLLAMA_URL;
	const trimmed = value.trim().replace(/\/+$/, '');
	if (!/^https?:\/\/.+/i.test(trimmed)) return DEFAULT_OLLAMA_URL;
	return trimmed;
}

/** Fills missing settings with defaults and validates stored values. */
export function normalizeSettings(raw: unknown): KISettings {
	const data =
		typeof raw === 'object' && raw !== null
			? (raw as Record<string, unknown>)
			: {};
	return {
		ollamaUrl: normalizeUrl(data.ollamaUrl ?? DEFAULT_SETTINGS.ollamaUrl),
		defaultModel:
			typeof data.defaultModel === 'string' ? data.defaultModel.trim() : '',
		promptFolder:
			typeof data.promptFolder === 'string'
				? normalizeFolderPath(data.promptFolder)
				: '',
		defaultPrompt:
			typeof data.defaultPrompt === 'string' ? data.defaultPrompt.trim() : '',
	};
}

/** The plugin's tab in the Obsidian settings window. */
export class KISettingTab extends PluginSettingTab {
	plugin: ObsidianKiPlugin;
	private modelDropdown: DropdownComponent | null = null;
	private promptDropdown: DropdownComponent | null = null;

	constructor(app: App, plugin: ObsidianKiPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		this.modelDropdown = null;
		this.promptDropdown = null;

		new Setting(containerEl)
			.setName('Ollama endpoint URL')
			.setDesc('Address of your local model server.')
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
				void this.loadModels(dropdown);
				dropdown.onChange(async (value) => {
					this.plugin.settings.defaultModel = value;
					await this.plugin.saveSettings();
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
						this.plugin.settings.promptFolder = normalizeFolderPath(value);
						await this.plugin.saveSettings();
						this.populatePromptDropdown();
					}),
			);

		new Setting(containerEl)
			.setName('Default system prompt')
			.setDesc('Prompt file to use when a note has no saved prompt.')
			.addDropdown((dropdown) => {
				this.promptDropdown = dropdown;
				this.populatePromptDropdown();
				dropdown.onChange(async (value) => {
					this.plugin.settings.defaultPrompt = value;
					await this.plugin.saveSettings();
				});
			});
	}

	private async loadModels(dropdown: DropdownComponent): Promise<void> {
		dropdown.addOption('', 'None');
		dropdown.setValue(this.plugin.settings.defaultModel);
		try {
			const models = await listModels(this.plugin.settings.ollamaUrl);
			if (this.modelDropdown !== dropdown) return;
			const selected = this.plugin.settings.defaultModel;
			dropdown.selectEl.empty();
			dropdown.addOption('', 'None');
			for (const name of models) dropdown.addOption(name, name);
			if (selected && !models.includes(selected)) {
				dropdown.addOption(selected, `${selected} (not found)`);
			}
			dropdown.setValue(selected);
		} catch (error) {
			console.error('Could not load models from Ollama:', error);
			new Notice('Could not load models. Check the endpoint URL.');
			if (this.modelDropdown !== dropdown) return;
			const selected = this.plugin.settings.defaultModel;
			if (selected) dropdown.setValue(selected);
			else dropdown.setValue('');
		}
	}

	private populatePromptDropdown(): void {
		const dropdown = this.promptDropdown;
		if (!dropdown) return;
		const files = listPromptFiles(this.app.vault, this.plugin.settings.promptFolder);
		const selected = this.plugin.settings.defaultPrompt;
		dropdown.selectEl.empty();
		dropdown.addOption('', 'None');
		for (const file of files) dropdown.addOption(file.path, file.basename);
		if (selected && !files.some((file) => file.path === selected)) {
			dropdown.addOption(selected, `${selected} (not found)`);
		}
		dropdown.setValue(selected);
	}
}
