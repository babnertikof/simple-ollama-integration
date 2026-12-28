import type { Vault } from 'obsidian';
import { streamChat } from './ollama';
import { readPromptFile } from './prompts';
import type { ChatMessage, ChatStats } from '../types';

/** Rough token count for live context updates until Ollama reports exact numbers. */
export function estimateTokens(text: string): number {
	return Math.ceil(text.length / 4);
}

export interface ChatRequest {
	baseUrl: string;
	model: string;
	vault: Vault;
	promptPath: string | null;
	history: ChatMessage[];
	numCtx: number;
	signal: AbortSignal;
	onToken: (response: string) => void;
	onUsedTokens: (used: number) => void;
}

export interface ChatResult {
	response: string;
	usedTokens: number;
}

/** Builds the request from the prompt and history, then streams the reply. */
export async function runChatRequest(req: ChatRequest): Promise<ChatResult> {
	const messages: ChatMessage[] = [];
	if (req.promptPath) {
		const promptText = await readPromptFile(req.vault, req.promptPath);
		if (promptText?.trim()) {
			messages.push({ role: 'system', content: promptText });
		}
	}
	messages.push(...req.history);
	const estPrompt = messages.reduce(
		(sum, message) => sum + estimateTokens(message.content) + 4,
		0,
	);
	req.onUsedTokens(estPrompt);
	let response = '';
	let liveUsed = estPrompt;
	const stats = await streamChat(
		req.baseUrl,
		req.model,
		messages,
		req.numCtx,
		(token) => {
			response += token;
			req.onToken(response);
			const nextUsed = estPrompt + estimateTokens(response) + 4;
			if (nextUsed !== liveUsed) {
				liveUsed = nextUsed;
				req.onUsedTokens(liveUsed);
			}
		},
		req.signal,
	);
	return {
		response,
		usedTokens: resolveUsedTokens(stats, response, estPrompt),
	};
}

function resolveUsedTokens(
	stats: ChatStats,
	response: string,
	estPrompt: number,
): number {
	if (typeof stats.promptTokens === 'number') {
		return stats.promptTokens + (stats.responseTokens ?? estimateTokens(response));
	}
	return estPrompt + estimateTokens(response) + 4;
}
