import { MarkdownView, Notice } from 'obsidian';
import type ObsidianKiPlugin from '../main';
import { ChatView } from '../ui/chat-view';
import { VIEW_TYPE_CHAT } from '../utils/constants';

export function registerCommands(plugin: ObsidianKiPlugin): void {
	plugin.addCommand({
		id: 'open-chat',
		name: 'Open chat',
		callback: () => {
			const markdownView =
				plugin.app.workspace.getActiveViewOfType(MarkdownView);
			const selection = markdownView?.editor.getSelection() ?? '';
			void openChatView(plugin, selection);
		},
	});
}

async function openChatView(
	plugin: ObsidianKiPlugin,
	selection: string,
): Promise<void> {
	try {
		const existingLeaf = plugin.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT)[0];
		const targetLeaf = existingLeaf ?? plugin.app.workspace.getRightLeaf(false);
		if (!targetLeaf) {
			new Notice('Could not open the chat panel.');
			return;
		}
		if (!existingLeaf) {
			await targetLeaf.setViewState({ type: VIEW_TYPE_CHAT, active: true });
		}
		await plugin.app.workspace.revealLeaf(targetLeaf);
		const view = targetLeaf.view;
		if (view instanceof ChatView && selection.trim()) {
			view.insertQuote(selection);
		}
	} catch (error) {
		console.error('Could not open chat view:', error);
		new Notice('Could not open the chat panel.');
	}
}
