import type { TFile } from 'obsidian';

/** Fills the prompt select with the files from the prompt folder. */
export function fillPromptSelect(
	select: HTMLSelectElement,
	files: TFile[],
): void {
	select.empty();
	select.createEl('option', { text: 'No prompt', value: '' });
	for (const file of files) {
		select.createEl('option', { text: file.basename, value: file.path });
	}
}

/** Picks the saved note prompt, else the default prompt, if the file exists. */
export function pickPrompt(
	files: TFile[],
	mapped: string | undefined,
	defaultPrompt: string,
): string | null {
	const validPaths = new Set(files.map((file) => file.path));
	if (mapped && validPaths.has(mapped)) return mapped;
	if (defaultPrompt && validPaths.has(defaultPrompt)) return defaultPrompt;
	return null;
}
