export const SNAPSHOT_SCHEMA_VERSION = 1 as const;

export interface DictionaryForm {
	written: string;
	reading: string;
	priority: string[];
	commonness?: string[];
	newsFrequencyBand?: number;
}

export interface DictionarySense {
	definitions: string[];
	partOfSpeech: string[];
	fieldTags: string[];
	usageTags: string[];
	senseNotes: string[];
	crossReferences: string[];
	antonyms: string[];
}

export interface DictionaryEntry {
	id: string;
	forms: DictionaryForm[];
	senses: DictionarySense[];
}

export interface DictionarySnapshot {
	schemaVersion: typeof SNAPSHOT_SCHEMA_VERSION;
	entries: DictionaryEntry[];
}

export interface SnapshotMetadata {
	schemaVersion: typeof SNAPSHOT_SCHEMA_VERSION;
	snapshotVersion: string;
	builtAt: string;
	upstream: {
		url: string;
		sha256: string;
	};
	asset: {
		fileName: string;
		sha256: string;
		bytes: number;
	};
	licences: {
		data: string;
		upstream: string;
	};
}
