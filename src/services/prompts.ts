import { TFile, TFolder } from 'obsidian';
import type { Vault } from 'obsidian';

/** Trims a folder path and removes leading and trailing slashes. */
export function normalizeFolderPath(folder: string): string {
	return folder.trim().replace(/^\/+|\/+$/g, '');
}

/** True when a vault path is the prompt folder itself or lies inside it. */
export function isInPromptFolder(path: string, folder: string): boolean {
	const normalized = normalizeFolderPath(folder);
	if (!normalized) return false;
	return path === normalized || path.startsWith(`${normalized}/`);
}

/** Lists the Markdown prompt files directly inside the configured folder. */
export function listPromptFiles(vault: Vault, folder: string): TFile[] {
	const normalized = normalizeFolderPath(folder);
	if (!normalized) return [];
	const folderItem = vault.getAbstractFileByPath(normalized);
	if (!(folderItem instanceof TFolder)) return [];
	return folderItem.children
		.filter(
			(child): child is TFile =>
				child instanceof TFile && child.extension === 'md',
		)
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
