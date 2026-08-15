# Kotoba Insert data

This repository builds the offline, English-language dictionary snapshots used by the [Kotoba Insert](https://github.com/fabsamson/Kotoba-Insert) Obsidian plugin.

It downloads the regular English JMdict-for-Yomitan archive, normalizes the approved V1 fields, and publishes one compressed JSON snapshot with verifiable provenance. It does not include example sentences, KANJIDIC data, deinflection data, or per-kanji furigana alignment.

## Licence

The generated dictionary data and its metadata are [CC BY-SA 4.0](LICENSE), because they are derived from JMdict. The build code is [MIT](LICENSE-CODE). See [NOTICE.md](NOTICE.md) for attribution.

## Snapshot contract

The release contains:

- `kotoba-dictionary.json.gz` — the compressed, normalized dictionary.
- `kotoba-dictionary.metadata.json` — schema version, upstream provenance, build date, size, checksum, and licence URLs.
- `kotoba-dictionary.sha256` — integrity checksum for the compressed asset.
- `NOTICE.md` and `LICENSE` — required attribution and data licence material.

The snapshot preserves written forms, readings, priority tags, English definitions, part of speech, alternate forms, cross-references, antonyms, field tags, usage tags, and sense notes. Absent data remains absent; the build never invents a value.

## Local development

```bash
npm install
npm run check
npm test
npm run build:dictionary -- --source-url https://github.com/yomidevs/jmdict-yomitan/releases/latest/download/JMdict_english.zip
```

The build writes release-ready files to `dist/`. GitHub Actions runs the same build monthly and can be started manually.
