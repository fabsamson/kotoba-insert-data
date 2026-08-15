import { strToU8, unzipSync, zipSync } from "fflate";

import type { DictionaryEntry, DictionaryForm, DictionarySense } from "./schema.js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

interface TagDefinition {
	category: string;
	note: string;
}

interface RawTerm {
	expression: string;
	reading: string;
	definitionTags: string[];
	rules: string[];
	score: number;
	glossary: Json[];
	sequence: number;
	termTags: string[];
}

const DECODER = new TextDecoder();

export function parseYomitanArchive(zipBytes: Uint8Array): DictionaryEntry[] {
	const files = unzipSync(zipBytes);
	const tags = parseTagBanks(files);
	const rawTerms = Object.entries(files)
		.filter(([name]) => /^term_bank_\d+\.json$/.test(name))
		.flatMap(([, content]) => parseTermBank(DECODER.decode(content)));

	if (rawTerms.length === 0) {
		throw new Error("The archive does not contain Yomitan term-bank files.");
	}

	return groupTerms(rawTerms, tags);
}

function parseTagBanks(files: Record<string, Uint8Array>): Map<string, TagDefinition> {
	const tags = new Map<string, TagDefinition>();
	for (const [name, content] of Object.entries(files)) {
		if (!/^tag_bank_\d+\.json$/.test(name)) continue;
		const raw = parseJson(DECODER.decode(content), name);
		if (!Array.isArray(raw)) continue;
		for (const row of raw) {
			if (!Array.isArray(row) || typeof row[0] !== "string") continue;
			tags.set(row[0], {
				category: typeof row[1] === "string" ? row[1] : "",
				note: typeof row[3] === "string" ? row[3] : "",
			});
		}
	}
	return tags;
}

function parseTermBank(content: string): RawTerm[] {
	const raw = parseJson(content, "term bank");
	if (!Array.isArray(raw)) throw new Error("A Yomitan term bank is not an array.");

	return raw.flatMap((row) => {
		if (!Array.isArray(row) || typeof row[0] !== "string") return [];
		const glossary = Array.isArray(row[5]) ? row[5] as Json[] : [];
		return [{
			expression: row[0],
			reading: typeof row[1] === "string" && row[1].length > 0 ? row[1] : row[0],
			definitionTags: splitTags(row[2]),
			rules: splitTags(row[3]),
			score: typeof row[4] === "number" ? row[4] : 0,
			glossary,
			sequence: typeof row[6] === "number" ? row[6] : 0,
			termTags: splitTags(row[7]),
		}];
	});
}

function groupTerms(terms: RawTerm[], tags: Map<string, TagDefinition>): DictionaryEntry[] {
	const grouped = new Map<string, RawTerm[]>();
	for (const term of terms) {
		const key = term.sequence > 0 ? String(term.sequence) : `${term.expression}\u0000${term.reading}`;
		const group = grouped.get(key) ?? [];
		group.push(term);
		grouped.set(key, group);
	}

	return [...grouped.entries()]
		.map(([id, group]) => buildEntry(id, group, tags))
		.filter((entry): entry is DictionaryEntry => entry !== null)
		.sort((left, right) => left.id.localeCompare(right.id, "en"));
}

function buildEntry(id: string, group: RawTerm[], tags: Map<string, TagDefinition>): DictionaryEntry | null {
	const forms = uniqueForms(group.map((term) => toForm(term, tags)));
	const senses = uniqueSenses(group.map((term) => toSense(term, tags)));
	if (forms.length === 0 || senses.length === 0) return null;
	return { id, forms, senses };
}

function toForm(term: RawTerm, tags: Map<string, TagDefinition>): DictionaryForm {
	const frequentTags = term.termTags.filter((tag) => tagCategory(tags, tag) === "frequent");
	const commonness = frequentTags.filter(isCommonnessTag);
	const newsFrequencyBand = findNewsFrequencyBand(frequentTags);
	return {
		written: term.expression,
		reading: term.reading,
		priority: uniqueStrings(frequentTags.map((tag) => tagLabel(tags, tag))),
		...(commonness.length > 0 ? { commonness: uniqueStrings(commonness) } : {}),
		...(newsFrequencyBand !== null ? { newsFrequencyBand } : {}),
	};
}

function toSense(term: RawTerm, tags: Map<string, TagDefinition>): DictionarySense {
	const tagValues = [...term.definitionTags, ...term.rules];
	const partOfSpeech = tagValues
		.filter((tag) => tagCategory(tags, tag) === "partofspeech")
		.map((tag) => tagLabel(tags, tag));
	const fieldTags = tagValues
		.filter((tag) => FIELD_TAGS.has(tag))
		.map((tag) => tagLabel(tags, tag));
	const usageTags = tagValues
		.filter((tag) => !isSenseNumber(tag) && tagCategory(tags, tag) !== "partofspeech" && !FIELD_TAGS.has(tag))
		.map((tag) => tagLabel(tags, tag));
	const sections = extractStructuredSections(term.glossary);
	const fallbackGlossary = term.glossary.filter((value) => !isStructuredContent(value)).flatMap(extractText);
	const definitions = uniqueStrings([...(sections.get("glossary") ?? []), ...fallbackGlossary].map(cleanText).filter(Boolean));
	const references = uniqueStrings((sections.get("references") ?? []).flatMap((value) => extractLabeledValues(value, /^(?:see also|see|reference)\s*[:：]\s*/i)));
	const antonyms = uniqueStrings((sections.get("antonyms") ?? []).flatMap((value) => extractLabeledValues(value, /^(?:antonym|opposite)\s*[:：]\s*/i)));
	const notes = uniqueStrings([...(sections.get("notes") ?? []), ...(sections.get("infoGlossary") ?? [])].map(cleanText).filter(Boolean));

	return {
		definitions,
		partOfSpeech: uniqueStrings(partOfSpeech),
		fieldTags: uniqueStrings(fieldTags),
		usageTags: uniqueStrings(usageTags),
		senseNotes: uniqueStrings(notes),
		crossReferences: references,
		antonyms,
	};
}

const FIELD_TAGS = new Set([
	"Buddh", "MA", "Shinto", "anat", "archit", "astron", "baseb", "biol", "bot", "bus", "chem", "Christn", "comp", "cryst", "dent", "econ", "electr", "engr", "ent", "finc", "food", "geol", "geom", "law", "ling", "logic", "mahj", "math", "med", "mil", "mining", "music", "physics", "print", "psy", "rail", "sports", "stat", "sumo", "telec", "tradem", "vidg", "zool",
]);

function extractStructuredSections(glossary: Json[]): Map<string, string[]> {
	const sections = new Map<string, string[]>();
	for (const value of glossary) visitStructuredContent(value, sections);
	return sections;
}

function visitStructuredContent(value: Json, sections: Map<string, string[]>): void {
	if (Array.isArray(value)) {
		for (const child of value) visitStructuredContent(child, sections);
		return;
	}
	if (!value || typeof value !== "object") return;
	const section = getContentKind(value);
	if (section) {
		const values = section === "glossary" ? extractListItems(value.content) : [extractTextExcluding(value.content, new Set(["refGlosses"]))];
		const current = sections.get(section) ?? [];
		sections.set(section, [...current, ...values.map(cleanText).filter(Boolean)]);
		return;
	}
	if ("content" in value) visitStructuredContent(value.content, sections);
}

function getContentKind(value: { [key: string]: Json }): string | null {
	const data = value.data;
	if (!data || typeof data !== "object" || Array.isArray(data)) return null;
	const kind = data.content;
	return typeof kind === "string" ? kind : null;
}

function extractListItems(value: Json): string[] {
	if (Array.isArray(value)) return value.flatMap(extractListItems);
	if (!value || typeof value !== "object") return [];
	if (value.tag === "li" && "content" in value) return [extractTextExcluding(value.content, new Set())];
	return "content" in value ? extractListItems(value.content) : [];
}

function extractTextExcluding(value: Json, excludedKinds: Set<string>): string {
	if (typeof value === "string") return value;
	if (Array.isArray(value)) return value.map((child) => extractTextExcluding(child, excludedKinds)).join("");
	if (!value || typeof value !== "object") return "";
	const kind = getContentKind(value);
	if (kind && excludedKinds.has(kind)) return "";
	return "content" in value ? extractTextExcluding(value.content, excludedKinds) : "";
}

function isStructuredContent(value: Json): boolean {
	return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.type === "structured-content");
}

function extractText(value: Json): string[] {
	if (typeof value === "string") return [value];
	if (Array.isArray(value)) return value.flatMap(extractText);
	if (value && typeof value === "object") {
		if ("content" in value) return extractText(value.content);
		if ("text" in value && typeof value.text === "string") return [value.text];
	}
	return [];
}

function extractLabeledValues(value: string, label: RegExp): string[] {
	const withoutLabel = value.replace(label, "");
	return withoutLabel === value ? [] : withoutLabel.split(/[;,]/).map(cleanText).filter(Boolean);
}

function cleanText(value: string): string {
	return value.replace(/\s+/g, " ").trim();
}

function splitTags(value: unknown): string[] {
	if (typeof value !== "string") return [];
	return value.split(/\s+/).map((tag) => tag.trim()).filter(Boolean);
}

function tagCategory(tags: Map<string, TagDefinition>, tag: string): string {
	return (tags.get(tag)?.category ?? "").replace(/[^a-z]/gi, "").toLowerCase();
}

function tagLabel(tags: Map<string, TagDefinition>, tag: string): string {
	return tags.get(tag)?.note || tag;
}

function findNewsFrequencyBand(tags: string[]): number | null {
	const bands = tags.flatMap((tag) => {
		const match = /^news(\d+)k$/.exec(tag);
		return match ? [Number(match[1])] : [];
	});
	return bands.length > 0 ? Math.min(...bands) : null;
}

function isCommonnessTag(tag: string): boolean {
	return tag === "spec" || tag === "gai" || /^news\d+k$/.test(tag);
}

function isSenseNumber(tag: string): boolean {
	return /^\d+$/.test(tag);
}

function uniqueForms(forms: DictionaryForm[]): DictionaryForm[] {
	const seen = new Set<string>();
	return forms.filter((form) => {
		const key = `${form.written}\u0000${form.reading}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

function uniqueSenses(senses: DictionarySense[]): DictionarySense[] {
	const seen = new Set<string>();
	return senses.filter((sense) => {
		if (sense.definitions.length === 0) return false;
		const key = JSON.stringify(sense);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

function uniqueStrings(values: string[]): string[] {
	return [...new Set(values)];
}

function parseJson(content: string, source: string): Json {
	try {
		return JSON.parse(content) as Json;
	} catch (error) {
		throw new Error(`Unable to parse ${source}: ${error instanceof Error ? error.message : String(error)}`);
	}
}

export function createFixtureArchive(files: Record<string, string>): Uint8Array {
	return zipSync(Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strToU8(content)])));
}
