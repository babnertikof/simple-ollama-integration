import { setIcon } from 'obsidian';

export interface ChatHeaderParts {
	newBtnEl: HTMLButtonElement;
	promptSelectEl: HTMLSelectElement;
	modelSelectEl: HTMLSelectElement;
}

function createSelect(parentEl: HTMLElement, label: string): HTMLSelectElement {
	const wrapEl = parentEl.createDiv({ cls: 'ki-select-wrap' });
	const selectEl = wrapEl.createEl('select', {
		cls: 'ki-select',
		attr: { 'aria-label': label },
	});
	const iconEl = wrapEl.createSpan({ cls: 'ki-select-icon' });
	setIcon(iconEl, 'chevron-down');
	return selectEl;
}

/** Builds the panel header with the New session button and both selects. */
export function buildChatHeader(parentEl: HTMLElement): ChatHeaderParts {
	const headerEl = parentEl.createDiv({ cls: 'ki-header' });
	const newBtnEl = headerEl.createEl('button', {
		cls: 'ki-new-session ki-icon-btn',
		attr: {
			'aria-label': 'New session',
			title: 'Start a new session (Mod+Shift+N)',
		},
	});
	newBtnEl.createSpan({ cls: 'ki-btn-icon' });
	return {
		newBtnEl,
		promptSelectEl: createSelect(headerEl, 'System prompt'),
		modelSelectEl: createSelect(headerEl, 'Model'),
	};
}
