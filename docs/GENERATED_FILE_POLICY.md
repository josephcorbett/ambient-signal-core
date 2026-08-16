# Generated file policy

## 1. Source files

Hand-written and versioned as source:

- `core/src/`
- `dictionary-builder/*.py`
- `dictionary-builder/config.yaml`
- `dictionary-builder/contractions.txt`
- `docs/`
- `tools/`
- CI, licenses, README, CHANGELOG

## 2. Canonical generated artifacts

Must be deterministic. Their SHA-256 is published and verified.

- `core/dictionary/dictionary-v1.json`
- `core/vectors/test-vectors.json` (generated from the reference implementation, then committed)

Do not put volatile timestamps in these files.

Never silently modify the canonical dictionary during validation. Validators read and hash; they do not rewrite.

## 3. Audit / review artifacts

Historical or human-review material. Not selection-relevant.

- `audit/candidate-1/`
- `audit/candidate-2/`
- `audit/candidate-1-vs-2.md`
- `audit/dictionary-1.0.0/` build reports and review samples (Dictionary 1.0.0)
- `audit/dictionary-1.1.0/` build reports and vulgar review artifacts (Dictionary 1.1.0)
- `core/dictionary/supplements/vulgar-v1.txt` (curated accepted vulgar supplement for Dictionary 1.1.0)

Build reports may contain `generatedAt` timestamps.

## 4. Volatile / local-only

Gitignored. Not canonical.

- `sources/wordlist/` SCOWL clone and `scowl.db`
- `sources/ssa/names.zip`
- `sources/census/names.zip`
- `node_modules/`, `dist/`, `.venv/`

## Hash metadata

`core/dictionary/dictionary-v1.meta.json` records:

- `sha256` — SHA-256 of the canonical dictionary file bytes
- `entriesSha256` — SHA-256 of selection-relevant `id`/`value` lines
- versions and entry count

Updating metadata-only dictionary fields changes `sha256` but should not change `entriesSha256`.
