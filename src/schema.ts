export const SNAPSHOT_SCHEMA_VERSION = 1 as const;

export interface FuriganaSegment {
	ruby: string;
	rt?: string;
}

export interface DictionaryForm {
	written: string;
	reading: string;
	priority: string[];
	commonness?: string[];
	newsFrequencyBand?: number;
	/**
	 * Verified per-segment ruby alignment from JmdictFurigana. The field is
	 * deliberately absent when an exact written-form and reading match is not
	 * available, so clients can use a conservative whole-word fallback.
	 */
	furigana?: FuriganaSegment[];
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
	furiganaUpstream: {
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
		furiganaUpstream: string;
	};
}
