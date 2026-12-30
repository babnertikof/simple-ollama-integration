import { normalizeFolderPath } from './services/prompts';
import type { SOISettings } from './types';
import { DEFAULT_OLLAMA_URL } from './utils/constants';

export const DEFAULT_SETTINGS: SOISettings = {
	ollamaUrl: DEFAULT_OLLAMA_URL,
	defaultModel: '',
	promptFolder: '',
	defaultPrompt: '',
	contextWindow: 4096,
	closeChatOnReopen: false,
};

/** Keeps the context window a whole number between 256 and 1,048,576. */
export function normalizeContextWindow(value: unknown): number {
	const parsed =
		typeof value === 'number'
			? value
			: typeof value === 'string' && value.trim()
				? Number(value)
				: NaN;
	if (!Number.isFinite(parsed)) return DEFAULT_SETTINGS.contextWindow;
	const rounded = Math.round(parsed);
	if (rounded < 256 || rounded > 1048576) return DEFAULT_SETTINGS.contextWindow;
	return rounded;
}

export function normalizeUrl(value: unknown): string {
	if (typeof value !== 'string') return DEFAULT_OLLAMA_URL;
	const trimmed = value.trim().replace(/\/+$/, '');
	if (!/^https?:\/\/.+/i.test(trimmed)) return DEFAULT_OLLAMA_URL;
	return trimmed;
}

/** Fills missing settings with defaults and validates stored values. */
export function normalizeSettings(raw: unknown): SOISettings {
	const data =
		typeof raw === 'object' && raw !== null
			? (raw as Record<string, unknown>)
			: {};
	return {
		ollamaUrl: normalizeUrl(data.ollamaUrl ?? DEFAULT_SETTINGS.ollamaUrl),
		defaultModel:
			typeof data.defaultModel === 'string' ? data.defaultModel.trim() : '',
		promptFolder:
			typeof data.promptFolder === 'string'
				? normalizeFolderPath(data.promptFolder)
				: '',
		defaultPrompt:
			typeof data.defaultPrompt === 'string' ? data.defaultPrompt.trim() : '',
		contextWindow: normalizeContextWindow(data.contextWindow),
		closeChatOnReopen:
			typeof data.closeChatOnReopen === 'boolean'
				? data.closeChatOnReopen
				: DEFAULT_SETTINGS.closeChatOnReopen,
	};
}
