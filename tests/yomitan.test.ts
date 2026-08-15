import { describe, expect, it } from "vitest";

import { createFixtureArchive, parseYomitanArchive } from "../src/yomitan.js";

describe("parseYomitanArchive", () => {
	it("normalizes forms, senses, tags and structured glossary content", () => {
		const archive = createFixtureArchive({
			"tag_bank_1.json": JSON.stringify([
				["v1", "partOfSpeech", 0, "Ichidan verb", 0],
				["vt", "partOfSpeech", 0, "transitive verb", 0],
				["comp", "field", 0, "computer terminology", 0],
				["abbr", "misc", 0, "abbreviation", 0],
				["ichi1", "frequent", 0, "common vocabulary", 0],
				["news1", "frequent", 0, "news frequency", 0],
				["nf15", "frequent", 0, "frequency band 15", 0],
			]),
			"term_bank_1.json": JSON.stringify([
				["煮る", "にる", "v1 vt comp abbr", "", 0, [{ type: "structured-content", content: [{ data: { content: "glossary" }, content: [{ tag: "li", content: "to boil" }, { tag: "li", content: "to simmer" }] }, { data: { content: "references" }, content: [{ tag: "li", content: ["See: 茹でる (ゆでる)", { data: { content: "refGlosses" }, content: " 1. gloss" }] }] }] }], 1322540, "ichi1 news1 nf15"],
				["烹る", "にる", "v1 vt comp abbr", "", 0, [{ type: "structured-content", content: [{ data: { content: "glossary" }, content: [{ tag: "li", content: "to boil" }, { tag: "li", content: "to simmer" }] }, { data: { content: "references" }, content: [{ tag: "li", content: "See: 茹でる (ゆでる)" }] }] }], 1322540, ""],
			]),
		});

		const entries = parseYomitanArchive(archive);

		expect(entries).toEqual([{
			id: "1322540",
			forms: [
				{ written: "煮る", reading: "にる", priority: ["common vocabulary", "news frequency", "frequency band 15"] },
				{ written: "烹る", reading: "にる", priority: [] },
			],
			senses: [{
				definitions: ["to boil", "to simmer"],
				partOfSpeech: ["Ichidan verb", "transitive verb"],
				fieldTags: ["computer terminology"],
				usageTags: ["abbreviation"],
				senseNotes: [],
				crossReferences: ["茹でる (ゆでる)"],
				antonyms: [],
			}],
		}]);
	});

	it("extracts commonness tags and a news-frequency band for search ranking", () => {
		const archive = createFixtureArchive({
			"tag_bank_1.json": JSON.stringify([
				["spec", "frequent", -2, "specified as common by JMdict editors", 0],
				["gai", "frequent", -2, "common loanword", 0],
				["news4k", "frequent", -2, "ranked between the top 3,000 and 4,000 words", 0],
			]),
			"term_bank_1.json": JSON.stringify([
				["example", "example", "", "", 0, ["definition"], 1, "spec gai news4k"],
			]),
		});

		const [entry] = parseYomitanArchive(archive);
		expect(entry.forms).toEqual([{
			written: "example",
			reading: "example",
			priority: ["specified as common by JMdict editors", "common loanword", "ranked between the top 3,000 and 4,000 words"],
			commonness: ["specified as common by JMdict editors", "common loanword"],
			newsFrequencyBand: 4,
		}]);
	});
});
