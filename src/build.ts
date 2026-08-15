import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

import { gzipSync } from "fflate";

import { attachVerifiedFurigana, parseJmdictFuriganaArchive } from "./furigana.js";
import { SNAPSHOT_SCHEMA_VERSION, type DictionarySnapshot, type SnapshotMetadata } from "./schema.js";
import { parseYomitanArchive } from "./yomitan.js";

const DEFAULT_SOURCE_URL = "https://github.com/yomidevs/jmdict-yomitan/releases/latest/download/JMdict_english.zip";
const DEFAULT_FURIGANA_SOURCE_URL = "https://github.com/Doublevil/JmdictFurigana/releases/latest/download/JmdictFurigana.json.zip";
const ASSET_FILE_NAME = "kotoba-dictionary.json.gz";
const METADATA_FILE_NAME = "kotoba-dictionary.metadata.json";
const CHECKSUM_FILE_NAME = "kotoba-dictionary.sha256";

interface BuildOptions {
	sourceUrl: string;
	furiganaSourceUrl: string;
	outputDirectory: string;
}

async function main(): Promise<void> {
	const options = parseArgs(process.argv.slice(2));
	const [source, furiganaSource] = await Promise.all([
		loadSource(options.sourceUrl),
		loadSource(options.furiganaSourceUrl),
	]);
	const entries = attachVerifiedFurigana(
		parseYomitanArchive(source.bytes),
		parseJmdictFuriganaArchive(furiganaSource.bytes),
	);
	const snapshot: DictionarySnapshot = { schemaVersion: SNAPSHOT_SCHEMA_VERSION, entries };
	const compressed = gzipSync(Buffer.from(JSON.stringify(snapshot)), { mtime: 0 });
	const snapshotVersion = new Date().toISOString().slice(0, 10);
	const metadata: SnapshotMetadata = {
		schemaVersion: SNAPSHOT_SCHEMA_VERSION,
		snapshotVersion,
		builtAt: new Date().toISOString(),
		upstream: { url: source.url, sha256: sha256(source.bytes) },
		furiganaUpstream: { url: furiganaSource.url, sha256: sha256(furiganaSource.bytes) },
		asset: { fileName: ASSET_FILE_NAME, sha256: sha256(compressed), bytes: compressed.byteLength },
		licences: {
			data: "https://creativecommons.org/licenses/by-sa/4.0/",
			upstream: "https://www.edrdg.org/edrdg/licence.html",
			furiganaUpstream: "https://creativecommons.org/licenses/by-sa/4.0/",
		},
	};

	await mkdir(options.outputDirectory, { recursive: true });
	await Promise.all([
		writeFile(resolve(options.outputDirectory, ASSET_FILE_NAME), compressed),
		writeFile(resolve(options.outputDirectory, METADATA_FILE_NAME), `${JSON.stringify(metadata, null, 2)}\n`),
		writeFile(resolve(options.outputDirectory, CHECKSUM_FILE_NAME), `${metadata.asset.sha256}  ${ASSET_FILE_NAME}\n`),
	]);

	const alignedForms = entries.reduce((count, entry) => count + entry.forms.filter((form) => form.furigana).length, 0);
	console.log(`Built ${entries.length.toLocaleString("en")} entries from ${source.url}`);
	console.log(`Verified ${alignedForms.toLocaleString("en")} form/reading furigana alignments from ${furiganaSource.url}`);
	console.log(`Wrote ${resolve(options.outputDirectory, ASSET_FILE_NAME)}`);
}

function parseArgs(args: string[]): BuildOptions {
	let sourceUrl = DEFAULT_SOURCE_URL;
	let furiganaSourceUrl = DEFAULT_FURIGANA_SOURCE_URL;
	let outputDirectory = "dist";
	for (let index = 0; index < args.length; index += 1) {
		const value = args[index];
		if (value === "--source-url") sourceUrl = requireValue(args, ++index, value);
		else if (value === "--furigana-source-url") furiganaSourceUrl = requireValue(args, ++index, value);
		else if (value === "--out-dir") outputDirectory = requireValue(args, ++index, value);
		else throw new Error(`Unknown argument: ${value}`);
	}
	return { sourceUrl, furiganaSourceUrl, outputDirectory: resolve(outputDirectory) };
}

function requireValue(args: string[], index: number, flag: string): string {
	const value = args[index];
	if (!value) throw new Error(`${flag} requires a value.`);
	return value;
}

async function loadSource(sourceUrl: string): Promise<{ bytes: Uint8Array; url: string }> {
	if (sourceUrl.startsWith("file:")) {
		const filePath = new URL(sourceUrl);
		return { bytes: await readFile(filePath), url: sourceUrl };
	}
	if (!/^https:\/\//.test(sourceUrl)) {
		return { bytes: await readFile(sourceUrl), url: `file://${basename(sourceUrl)}` };
	}
	const response = await fetch(sourceUrl, { redirect: "follow" });
	if (!response.ok) throw new Error(`Unable to download source (${response.status} ${response.statusText}).`);
	return { bytes: new Uint8Array(await response.arrayBuffer()), url: sourceUrl };
}

function sha256(bytes: Uint8Array): string {
	return createHash("sha256").update(bytes).digest("hex");
}

void main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
