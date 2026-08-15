import { strToU8, unzipSync, zipSync } from "fflate";

import type { DictionaryEntry, FuriganaSegment } from "./schema.js";

interface RawFuriganaSegment {
	ruby: unknown;
	rt?: unknown;
}

interface RawFuriganaRecord {
	text: unknown;
	reading: unknown;
	furigana: unknown;
}

export type FuriganaIndex = ReadonlyMap<string, FuriganaSegment[]>;

const DECODER = new TextDecoder();

/**
 * Parses the JSON ZIP published by JmdictFurigana into an exact form/reading
 * index. Invalid records are ignored rather than risking an incorrect ruby
 * rendering in a user's note.
 */
export function parseJmdictFuriganaArchive(zipBytes: Uint8Array): FuriganaIndex {
	const files = unzipSync(zipBytes);
	const jsonFile = Object.entries(files).find(([name]) => name === "JmdictFurigana.json");
	if (!jsonFile) throw new Error("The archive does not contain JmdictFurigana.json.");

	const raw = parseJson(DECODER.decode(jsonFile[1]));
	if (!Array.isArray(raw)) throw new Error("JmdictFurigana.json is not an array.");

	const index = new Map<string, FuriganaSegment[]>();
	for (const value of raw) {
		const record = parseRecord(value);
		if (!record) continue;
		const key = formKey(record.text, record.reading);
		if (!index.has(key)) index.set(key, record.furigana);
	}
	return index;
}

/**
 * Adds alignment only when both the written form and reading are identical to
 * a verified JmdictFurigana record. No reading conversion or approximate
 * matching is used.
 */
export function attachVerifiedFurigana(entries: DictionaryEntry[], index: FuriganaIndex): DictionaryEntry[] {
	return entries.map((entry) => ({
		...entry,
		forms: entry.forms.map((form) => {
			const furigana = index.get(formKey(form.written, form.reading));
			return furigana ? { ...form, furigana } : form;
		}),
	}));
}

function parseRecord(value: unknown): { text: string; reading: string; furigana: FuriganaSegment[] } | null {
	if (!value || typeof value !== "object") return null;
	const record = value as RawFuriganaRecord;
	if (typeof record.text !== "string" || typeof record.reading !== "string" || !Array.isArray(record.furigana)) return null;

	const furigana = record.furigana.flatMap((value) => parseSegment(value));
	if (furigana.length === 0) return null;

	const renderedText = furigana.map((segment) => segment.ruby).join("");
	const renderedReading = furigana.map((segment) => segment.rt ?? segment.ruby).join("");
	return renderedText === record.text && renderedReading === record.reading
		? { text: record.text, reading: record.reading, furigana }
		: null;
}

function parseSegment(value: unknown): FuriganaSegment[] {
	if (!value || typeof value !== "object") return [];
	const segment = value as RawFuriganaSegment;
	if (typeof segment.ruby !== "string" || segment.ruby.length === 0) return [];
	if (segment.rt !== undefined && (typeof segment.rt !== "string" || segment.rt.length === 0)) return [];
	return [segment.rt === undefined ? { ruby: segment.ruby } : { ruby: segment.ruby, rt: segment.rt }];
}

function parseJson(content: string): unknown {
	try {
		return JSON.parse(content);
	} catch (error) {
		throw new Error(`Unable to parse JmdictFurigana.json: ${error instanceof Error ? error.message : String(error)}`);
	}
}

function formKey(text: string, reading: string): string {
	return `${text}\u0000${reading}`;
}

export function createFixtureFuriganaArchive(records: unknown[]): Uint8Array {
	return zipSync({ "JmdictFurigana.json": strToU8(JSON.stringify(records)) });
}
