# Kotoba Insert data

This repository builds the offline, English-language dictionary snapshots used by the [Kotoba Insert](https://github.com/fabsamson/Kotoba-Insert) Obsidian plugin.

It downloads the regular English JMdict-for-Yomitan archive and the JmdictFurigana alignment archive, normalizes the approved fields, and publishes one compressed JSON snapshot with verifiable provenance. It does not include example sentences, KANJIDIC data, or deinflection data.

## Licence

The generated dictionary data, metadata, and build code are [CC BY-SA 4.0](LICENSE), because the project is derived from JMdict. See [NOTICE.md](NOTICE.md) for attribution.

## Snapshot contract

The release contains:

- `kotoba-dictionary.json.gz` — the compressed, normalized dictionary.
- `kotoba-dictionary.metadata.json` — schema version, upstream provenance, build date, size, checksum, and licence URLs.
- `kotoba-dictionary.sha256` — integrity checksum for the compressed asset.
- `NOTICE.md` and `LICENSE` — required attribution and data licence material.

The snapshot preserves written forms, readings, priority tags, English definitions, part of speech, alternate forms, cross-references, antonyms, field tags, usage tags, sense notes, and verified per-segment furigana alignment. Alignment is included only when a JmdictFurigana record exactly matches both the written form and reading and its segments reconstruct both values. Absent data remains absent; the build never invents a value.

## Support

If this dictionary project is useful to you, you can support its development through [Buy Me a Coffee](https://buymeacoffee.com/gibbonolive9442).

## Local development

```bash
npm install
npm run check
npm test
npm run build:dictionary -- --source-url https://github.com/yomidevs/jmdict-yomitan/releases/latest/download/JMdict_english.zip --furigana-source-url https://github.com/Doublevil/JmdictFurigana/releases/latest/download/JmdictFurigana.json.zip
```

The build writes release-ready files to `dist/`. GitHub Actions runs the same build monthly and can be started manually.
