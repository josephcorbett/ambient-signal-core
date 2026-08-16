# Ambient Signal English-US Dictionary 1.0.0

Canonical artifact: `core/dictionary/dictionary-v1.json`

Machine-readable hash metadata: `core/dictionary/dictionary-v1.meta.json`

## Provenance

Dictionary 1.0.0 is the accepted Candidate #2 build. Candidate #1 was a development artifact (SCOWL size 70) and was not released as a public dictionary.

The only canonicalization change from the Candidate #2 file was `metadata.version`: `2.0.0-candidate` → `1.0.0`. Selectable entries, IDs, order, and categories were not changed.

Historical files:

- `audit/candidate-2/dictionary-candidate-2.json` — original Candidate #2, SHA-256 `d6422b964291d6ac2d6b5e23f166b254f489b9001a2a5e9fb430f2fc1e5999f9`
- `audit/candidate-1/` — Candidate #1 review artifacts
- `audit/candidate-1-vs-2.md` — comparison
- `audit/DICTIONARY-1.0.0-PROVENANCE.md` — this selection record

## Sources

| Source | Role | Pin / rule |
| --- | --- | --- |
| SCOWL / ESDB | General US English words | commit `1e5b7d3a72f47a71da5d28686c1dd4b397178485`, region `A`, max size `60`, variant level `1` |
| SSA baby names | First names | union of lifetime, decade-breadth, and vintage rules in `dictionary-builder/config.yaml` |
| US Census 2010 surnames | Surnames | top 5,000 by published rank, skipping SCOWL offensive-1/2 tokens |

## Normalization and merge

Unchanged from Candidate #2:

- lowercase single-token values matching `^[a-z]+$`
- minimum length 2
- reject all-uppercase acronyms, apostrophes, and the contraction list
- exclude SCOWL abbreviation POS, special categories, and usage notes `offensive-1` / `offensive-2`
- each unique textual value occupies exactly one slot
- categories (`word`, `first_name`, `surname`) are metadata; they do not duplicate or weight entries
- entries sorted alphabetically; IDs assigned contiguously from 0 after sort

## Rebuild

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm run dictionary:build
```

The builder clones the pinned SCOWL commit into `sources/wordlist/` and downloads SSA/Census zip archives into `sources/ssa/` and `sources/census/` if they are missing. Those downloads are gitignored.

A successful rebuild of Dictionary 1.0.0 must be byte-identical to `core/dictionary/dictionary-v1.json`. Build reports contain timestamps and are not byte-stable; they are written under `audit/dictionary-1.0.0/` and are not the canonical dictionary.

CI does not regenerate the dictionary from upstream sources. It verifies the committed artifact against published hashes and structural rules. Full regeneration needs network access, `git`, `make`, Python, and SQLite.

## Verify without rebuilding

```bash
npm run dictionary:verify
```
