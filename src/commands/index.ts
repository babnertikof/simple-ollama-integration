import { MarkdownView, Notice } from 'obsidian';
import type { Plugin } from 'obsidian';
import { ChatView } from '../ui/chat-view';
import { VIEW_TYPE_CHAT } from '../utils/constants';

/** Opens the chat panel and inserts any selected editor text. */
export function openChat(plugin: Plugin): void {
	const markdownView = plugin.app.workspace.getActiveViewOfType(MarkdownView);
	const selection = markdownView?.editor.getSelection() ?? '';
	void openChatView(plugin, selection);
}

export function registerCommands(plugin: Plugin): void {
	plugin.addCommand({
		id: 'open-chat',
		name: 'Open chat',
		callback: () => openChat(plugin),
	});
	plugin.addCommand({
		id: 'new-session',
		name: 'New session',
		callback: () => startNewSession(plugin),
	});
}

function startNewSession(plugin: Plugin): void {
	const leaf = plugin.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT)[0];
	if (leaf && leaf.view instanceof ChatView) {
		void plugin.app.workspace.revealLeaf(leaf);
		leaf.view.newSession();
		return;
	}
	openChat(plugin);
}

async function openChatView(
	plugin: Plugin,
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
