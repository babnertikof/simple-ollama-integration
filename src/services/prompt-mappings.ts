import type { DataAdapter } from 'obsidian';
import type { PromptMappings } from '../types';
import { PROMPT_MAPPINGS_FILE } from '../utils/constants';

/** Stores note path to prompt file mappings in the plugin folder. */
export class PromptMappingStore {
	private mappings: PromptMappings = {};
	private readonly adapter: DataAdapter;
	private readonly pluginDir: string;

	constructor(adapter: DataAdapter, pluginDir: string) {
		this.adapter = adapter;
		this.pluginDir = pluginDir.replace(/\/+$/, '');
	}

	private get filePath(): string {
		return `${this.pluginDir}/${PROMPT_MAPPINGS_FILE}`;
	}

	async load(): Promise<void> {
		try {
			if (!(await this.adapter.exists(this.filePath))) {
				this.mappings = {};
				return;
			}
			const raw = await this.adapter.read(this.filePath);
			this.mappings = parseMappings(raw);
		} catch (error) {
			console.error('Could not load prompt mappings:', error);
			this.mappings = {};
		}
	}

	get(notePath: string): string | undefined {
		return this.mappings[notePath];
	}

	async set(notePath: string, promptPath: string): Promise<void> {
		if (this.mappings[notePath] === promptPath) return;
		this.mappings[notePath] = promptPath;
		await this.save();
	}

	private async save(): Promise<void> {
		if (!(await this.adapter.exists(this.pluginDir))) {
			await this.adapter.mkdir(this.pluginDir);
		}
		await this.adapter.write(this.filePath, JSON.stringify(this.mappings, null, 2));
	}
}

function parseMappings(raw: string): PromptMappings {
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch (error) {
		console.error('Invalid prompt mappings file:', error);
		return {};
	}
	if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
	const result: PromptMappings = {};
	for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
		if (typeof value === 'string') result[key] = value;
	}
	return result;
}
