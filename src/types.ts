export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
	role: ChatRole;
	content: string;
}

export interface KISettings {
	ollamaUrl: string;
	defaultModel: string;
	promptFolder: string;
	defaultPrompt: string;
}

/** Maps a note path to the system prompt file last selected for it. */
export type PromptMappings = Record<string, string>;

export interface OllamaChatChunk {
	error?: string;
	message?: { content: string };
}
