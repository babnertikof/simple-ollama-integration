import { TFolder } from 'obsidian';
import type { TFile, Vault } from 'obsidian';

/** Trims a folder path and removes leading and trailing slashes. */
export function normalizeFolderPath(folder: string): string {
	return folder.trim().replace(/^\/+|\/+$/g, '');
}

/** Lists the Markdown prompt files directly inside the configured folder. */
export function listPromptFiles(vault: Vault, folder: string): TFile[] {
	const normalized = normalizeFolderPath(folder);
	if (!normalized) return [];
	if (!(vault.getAbstractFileByPath(normalized) instanceof TFolder)) return [];
	return vault
		.getMarkdownFiles()
		.filter((file) => file.parent?.path === normalized)
		.sort((a, b) => a.basename.localeCompare(b.basename));
}

/** Reads a prompt file from disk so edits take effect immediately. */
export async function readPromptFile(vault: Vault, path: string): Promise<string | null> {
	const file = vault.getFileByPath(path);
	if (!file) return null;
	try {
		return await vault.read(file);
	} catch (error) {
		console.error(`Could not read prompt file ${path}:`, error);
		return null;
	}
}
