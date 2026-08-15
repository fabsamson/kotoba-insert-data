import { describe, expect, it } from "vitest";

import { attachVerifiedFurigana, createFixtureFuriganaArchive, parseJmdictFuriganaArchive } from "../src/furigana.js";
import type { DictionaryEntry } from "../src/schema.js";

describe("JmdictFurigana integration", () => {
	it("attaches aligned segments only when both the written form and reading match", () => {
		const index = parseJmdictFuriganaArchive(createFixtureFuriganaArchive([
			{
				text: "食べる",
				reading: "たべる",
				furigana: [{ ruby: "食", rt: "た" }, { ruby: "べる" }],
			},
		]));

		const entries = attachVerifiedFurigana([entryWithForms(
			{ written: "食べる", reading: "たべる", priority: [] },
			{ written: "食べる", reading: "しょくべる", priority: [] },
		)], index);

		expect(entries[0].forms).toEqual([
			{
				written: "食べる",
				reading: "たべる",
				priority: [],
				furigana: [{ ruby: "食", rt: "た" }, { ruby: "べる" }],
			},
			{ written: "食べる", reading: "しょくべる", priority: [] },
		]);
	});

	it("rejects malformed alignment whose segments do not reconstruct its form and reading", () => {
		const index = parseJmdictFuriganaArchive(createFixtureFuriganaArchive([
			{
				text: "食べる",
				reading: "たべる",
				furigana: [{ ruby: "食", rt: "しょく" }, { ruby: "べる" }],
			},
		]));

		expect(index.size).toBe(0);
	});
});

function entryWithForms(...forms: DictionaryEntry["forms"]): DictionaryEntry {
	return {
		id: "1",
		forms,
		senses: [{ definitions: ["to eat"], partOfSpeech: [], fieldTags: [], usageTags: [], senseNotes: [], crossReferences: [], antonyms: [] }],
	};
}
