import { Notice } from 'obsidian';
import { listModels } from '../services/ollama';

/** Fills the model select from Ollama and returns the chosen model name. */
export async function fillModelSelect(
	select: HTMLSelectElement,
	baseUrl: string,
	current: string,
	defaultModel: string,
): Promise<string> {
	select.empty();
	select.createEl('option', { text: 'Loading models...', value: '' });
	try {
		const models = await listModels(baseUrl);
		if (!select.isConnected) return current;
		select.empty();
		if (models.length === 0) {
			select.createEl('option', { text: 'No models found', value: '' });
			return '';
		}
		for (const name of models) {
			select.createEl('option', { text: name, value: name });
		}
		const preferred = current || defaultModel;
		const chosen =
			preferred && models.includes(preferred) ? preferred : (models[0] ?? '');
		select.value = chosen;
		return chosen;
	} catch (error) {
		console.error('Could not load models from Ollama:', error);
		new Notice('Could not load models. Check the endpoint URL.');
		if (!select.isConnected) return current;
		select.empty();
		const fallback = current || defaultModel;
		if (fallback) {
			select.createEl('option', { text: fallback, value: fallback });
			select.value = fallback;
			return fallback;
		}
		select.createEl('option', { text: 'No models found', value: '' });
		return '';
	}
}
