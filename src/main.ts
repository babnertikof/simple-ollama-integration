import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { PromptMappingStore } from './services/prompt-mappings';
import { DEFAULT_SETTINGS, KISettingTab, normalizeSettings } from './settings';
import type { KISettings } from './types';
import { ChatView } from './ui/chat-view';
import { VIEW_TYPE_CHAT } from './utils/constants';

export default class ObsidianKiPlugin extends Plugin {
	settings: KISettings = { ...DEFAULT_SETTINGS };
	promptMappings!: PromptMappingStore;

	async onload(): Promise<void> {
		await this.loadSettings();
		const pluginDir =
			this.manifest.dir ??
			`${this.app.vault.configDir}/plugins/${this.manifest.id}`;
		this.promptMappings = new PromptMappingStore(
			this.app.vault.adapter,
			pluginDir,
		);
		await this.promptMappings.load();

		this.registerView(VIEW_TYPE_CHAT, (leaf) => new ChatView(leaf, this));
		registerCommands(this);
		this.addSettingTab(new KISettingTab(this.app, this));
	}

	onunload(): void {
		// Obsidian cleans up registered views and listeners on unload.
	}

	async loadSettings(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
