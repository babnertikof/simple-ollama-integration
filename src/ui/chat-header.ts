import { setIcon } from 'obsidian';

export interface ChatHeaderParts {
	newBtnEl: HTMLButtonElement;
	promptSelectEl: HTMLSelectElement;
	modelSelectEl: HTMLSelectElement;
}

function createSelect(parentEl: HTMLElement, label: string): HTMLSelectElement {
	const wrapEl = parentEl.createDiv({ cls: 'soi-select-wrap' });
	const selectEl = wrapEl.createEl('select', {
		cls: 'soi-select',
		attr: { 'aria-label': label },
	});
	const iconEl = wrapEl.createSpan({ cls: 'soi-select-icon' });
	setIcon(iconEl, 'chevron-down');
	return selectEl;
}

/** Builds the panel header with the New session button and both selects. */
export function buildChatHeader(parentEl: HTMLElement): ChatHeaderParts {
	const headerEl = parentEl.createDiv({ cls: 'soi-header' });
	const newBtnEl = headerEl.createEl('button', {
		cls: 'soi-new-session soi-icon-btn',
		attr: {
			'aria-label': 'New session',
			title: 'Start a new session (Mod+Shift+N)',
		},
	});
	newBtnEl.createSpan({ cls: 'soi-btn-icon' });
	return {
		newBtnEl,
		promptSelectEl: createSelect(headerEl, 'System prompt'),
		modelSelectEl: createSelect(headerEl, 'Model'),
	};
}
