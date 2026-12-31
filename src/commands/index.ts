import { MarkdownView, Notice } from 'obsidian';
import type { Plugin } from 'obsidian';
import type { SOISettings } from '../types';
import { ChatView } from '../ui/chat-view';
import { VIEW_TYPE_CHAT } from '../utils/constants';

interface SOICommandPlugin extends Plugin {
	settings: SOISettings;
}

function readSelection(plugin: Plugin): string {
	const markdownView = plugin.app.workspace.getActiveViewOfType(MarkdownView);
	return markdownView?.editor.getSelection() ?? '';
}

/** Opens the chat panel and inserts any selected editor text. */
export function openChat(plugin: SOICommandPlugin, toggle = false): void {
	const activeChat = plugin.app.workspace.getActiveViewOfType(ChatView);
	if (toggle && activeChat) {
		plugin.app.workspace.rightSplit.collapse();
		const markdownView =
			plugin.app.workspace.getActiveViewOfType(MarkdownView) ??
			plugin.app.workspace.getLeavesOfType('markdown')[0]?.view;
		if (markdownView instanceof MarkdownView) markdownView.editor.focus();
		return;
	}
	void openChatView(plugin, readSelection(plugin));
}

export function registerCommands(plugin: SOICommandPlugin): void {
	plugin.addCommand({
		id: 'open-chat',
		name: 'Open chat',
		callback: () => openChat(plugin, plugin.settings.closeChatOnReopen),
	});
	plugin.addCommand({
		id: 'new-session',
		name: 'New session',
		callback: () => void startNewSession(plugin),
	});
}

async function startNewSession(plugin: SOICommandPlugin): Promise<void> {
	const selection = readSelection(plugin);
	const leaf = plugin.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT)[0];
	if (leaf && leaf.view instanceof ChatView) {
		await plugin.app.workspace.revealLeaf(leaf);
		if (!(leaf.view instanceof ChatView)) return;
		leaf.view.newSession();
		if (selection.trim()) leaf.view.insertQuote(selection);
		else leaf.view.focusInput();
		return;
	}
	await openChatView(plugin, selection);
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
		if (view instanceof ChatView) {
			if (selection.trim()) view.insertQuote(selection);
			else view.focusInput();
		}
	} catch (error) {
		console.error('Could not open chat view:', error);
		new Notice('Could not open the chat panel.');
	}
}
