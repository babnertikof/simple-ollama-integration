import { Plugin } from 'obsidian';
import { openChat, registerCommands } from './commands';
import { PromptMappingStore } from './services/prompt-mappings';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';
import { SOISettingTab } from './settings-tab';
import type { SOISettings } from './types';
import { ChatView } from './ui/chat-view';
import { CHAT_ICON, VIEW_TYPE_CHAT } from './utils/constants';

export default class SimpleOllamaIntegrationPlugin extends Plugin {
	settings: SOISettings = { ...DEFAULT_SETTINGS };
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
		this.addRibbonIcon(CHAT_ICON, 'Open chat', () =>
			openChat(this, this.settings.closeChatOnReopen),
		);
		registerCommands(this);
		this.addSettingTab(new SOISettingTab(this.app, this));
	}

	onUserEnable(): void {
		openChat(this);
	}

	onunload(): void {
		// Obsidian cleans up registered views and listeners on unload.
	}

	async loadSettings(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.notifyChatViews();
	}

	/** Pushes changed settings to any open chat panel. */
	private notifyChatViews(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT)) {
			if (leaf.view instanceof ChatView) leaf.view.onSettingsChanged();
		}
	}
}
