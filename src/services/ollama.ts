import type { ChatMessage, OllamaChatChunk } from '../types';

function normalizeBaseUrl(baseUrl: string): string {
	return baseUrl.trim().replace(/\/+$/, '');
}

/** Loads the model names from the Ollama `/api/tags` endpoint. */
export async function listModels(baseUrl: string): Promise<string[]> {
	// window.fetch keeps streaming support, which requestUrl does not provide.
	const response = await window.fetch(`${normalizeBaseUrl(baseUrl)}/api/tags`);
	if (!response.ok) {
		throw new Error(`Ollama returned status ${response.status}`);
	}
	const data: unknown = await response.json();
	if (typeof data !== 'object' || data === null) return [];
	const models = (data as Record<string, unknown>).models;
	if (!Array.isArray(models)) return [];
	const names: string[] = [];
	for (const item of models) {
		if (typeof item === 'object' && item !== null) {
			const name = (item as Record<string, unknown>).name;
			if (typeof name === 'string' && name) names.push(name);
		}
	}
	return names;
}

/** Streams one chat completion from Ollama and calls `onToken` for each text chunk. */
export async function streamChat(
	baseUrl: string,
	model: string,
	messages: ChatMessage[],
	onToken: (token: string) => void,
	signal: AbortSignal,
): Promise<void> {
	// window.fetch keeps streaming support, which requestUrl does not provide.
	const response = await window.fetch(`${normalizeBaseUrl(baseUrl)}/api/chat`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ model, messages, stream: true }),
		signal,
	});
	if (!response.ok) {
		const detail = (await response.text()).trim();
		throw new Error(detail || `Ollama returned status ${response.status}`);
	}
	const reader = response.body?.getReader();
	if (!reader) throw new Error('Ollama returned an empty response.');

	const decoder = new TextDecoder();
	let buffer = '';
	const handleLine = (line: string): void => {
		const trimmed = line.trim();
		if (!trimmed) return;
		const chunk = parseChunk(trimmed);
		if (chunk.error) throw new Error(chunk.error);
		if (chunk.message?.content) onToken(chunk.message.content);
	};

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		let newlineIndex = buffer.indexOf('\n');
		while (newlineIndex !== -1) {
			handleLine(buffer.slice(0, newlineIndex));
			buffer = buffer.slice(newlineIndex + 1);
			newlineIndex = buffer.indexOf('\n');
		}
	}
	buffer += decoder.decode();
	handleLine(buffer);
}

function parseChunk(line: string): OllamaChatChunk {
	let data: unknown;
	try {
		data = JSON.parse(line);
	} catch {
		return {};
	}
	if (typeof data !== 'object' || data === null) return {};
	const record = data as Record<string, unknown>;
	const error = typeof record.error === 'string' ? record.error : undefined;
	const message = record.message;
	if (typeof message === 'object' && message !== null) {
		const content = (message as Record<string, unknown>).content;
		if (typeof content === 'string') return { error, message: { content } };
	}
	return { error };
}
