export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
	role: ChatRole;
	content: string;
}

export interface SOISettings {
	ollamaUrl: string;
	defaultModel: string;
	promptFolder: string;
	defaultPrompt: string;
	contextWindow: number;
	closeChatOnReopen: boolean;
}

/** Maps a note path to the system prompt file last selected for it. */
export type PromptMappings = Record<string, string>;

export interface OllamaChatChunk {
	error?: string;
	message?: { content: string };
	prompt_eval_count?: number;
	eval_count?: number;
}

/** Token counts that Ollama reports when a chat request finishes. */
export interface ChatStats {
	promptTokens?: number;
	responseTokens?: number;
}
