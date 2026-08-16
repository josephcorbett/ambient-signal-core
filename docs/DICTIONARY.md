# Ambient Signal English-US Dictionary 1.2.0

Canonical artifact: `core/dictionary/dictionary-v1.json`

Machine-readable hash metadata: `core/dictionary/dictionary-v1.meta.json`

<!-- GENERATED:CURRENT_RELEASE:START -->
| Field | Value |
| --- | --- |
| `coreVersion` | 1.0.3 |
| `dictionaryVersion` | 1.2.0 |
| `algorithmVersion` | 1.0.0 |
| Entry count | 93,111 |
| Dictionary SHA-256 | `f2334978b74abe0c754cea95fcd200d62179aa6b949d0ea2a4e1579451158dfc` |
| entriesSha256 | `464a57a9aded103042df71af9c8286776044a799a1e66d1c54466acdbddc35be` |
| Categories | `first_name`, `surname`, `vulgar`, `word` |
| displaySensitivity | `explicit`, `slur`, `vulgar` |
| Canonical dictionary | [`core/dictionary/dictionary-v1.json`](core/dictionary/dictionary-v1.json) |
<!-- GENERATED:CURRENT_RELEASE:END -->

## Provenance from Dictionary 1.0.0

Dictionary 1.1.0 extends the released Dictionary 1.0.0 entry set. Primary sources (SCOWL / SSA / Census) and Candidate #2 selection rules are unchanged.

Dictionary 1.0.0 was the accepted Candidate #2 build. Candidate #1 was a development artifact (SCOWL size 70) and was not released as a public dictionary.

The only canonicalization change from the Candidate #2 file to Dictionary 1.0.0 was `metadata.version`: `2.0.0-candidate` → `1.0.0`. Selectable entries, IDs, order, and categories were not changed at that step.

Dictionary 1.1.0 then:

- retagged **87** existing entries with the `vulgar` category
- added **15** new lowercase words from the curated supplement
- reassigned contiguous zero-based IDs after alphabetical merge

Dictionary 1.2.0 then:

- added presentation-only `displaySensitivity` metadata on **220** existing entries
- made no selection-relevant changes (`entriesSha256` unchanged; 93,111 entries; IDs and values unchanged)
- retained the `vulgar` category for backward compatibility

Historical files:

- `audit/candidate-2/dictionary-candidate-2.json` — original Candidate #2 (byte-identical entries to Dictionary 1.0.0)
- `audit/dictionary-1.0.0/` — Dictionary 1.0.0 build reports
- `audit/dictionary-1.1.0/` — Dictionary 1.1.0 build report and vulgar review artifacts
- `audit/dictionary-1.2.0/` — Dictionary 1.2.0 display-sensitivity classification audit
- `audit/candidate-1/` — Candidate #1 review artifacts
- `audit/candidate-1-vs-2.md` — comparison
- `audit/DICTIONARY-1.0.0-PROVENANCE.md` — Dictionary 1.0.0 selection record

Dictionary 1.0.0 remains preserved at `audit/candidate-2/dictionary-candidate-2.json` (93,096 entries, SHA-256 `51e17bfed6c5b5db868554fc7e9cb9f668a75d9390309af93d3bc433172eabb4`).

## Sources

| Source | Role | Pin / rule |
| --- | --- | --- |
| SCOWL / ESDB | General US English words | commit `1e5b7d3a72f47a71da5d28686c1dd4b397178485`, region `A`, max size `60`, variant level `1` |
| SSA baby names | First names | union of lifetime, decade-breadth, and vintage rules in `dictionary-builder/config.yaml` |
| US Census 2010 surnames | Surnames | top 5,000 by published rank, skipping SCOWL offensive-1/2 tokens |
| Vulgar supplement v1 | Curated contemporary US-English vulgar vocabulary | `core/dictionary/supplements/vulgar-v1.txt` (102 accepted terms; audit in `audit/dictionary-1.1.0/review/`) |

LDNOOBW and profanity-list were used only as redistributable **candidate generators** during manual review; their word lists were not ingested wholesale.

## Categories

Supported categories: `word`, `first_name`, `surname`, `vulgar`.

Each unique textual value occupies exactly one dictionary slot. Categories are metadata only. The `vulgar` category does not duplicate entries, does not weight entries, and does not change selection probability under Algorithm 1.0.0.

## displaySensitivity

Supported presentation-only values: `vulgar`, `explicit`, `slur` (sorted alphabetically when multiple apply).

| Value | Meaning |
| --- | --- |
| `vulgar` | Common profanity, crude insults, coarse bodily-function language, or coarse emphasis |
| `explicit` | Sexually explicit terminology or graphically sexual language inappropriate for unmasked default display |
| `slur` | Targeted derogatory epithet against a protected or vulnerable group |

`displaySensitivity` does not add or remove selection slots, does not change probability, and does not affect Algorithm 1.0.0. UI masking should use `displaySensitivity`, not the `vulgar` category alone. The `vulgar` category remains for Dictionary 1.1.0 backward compatibility and supplement provenance.

Classification audit: `audit/dictionary-1.2.0/display-sensitivity-report.md`.

## Normalization and merge

- lowercase single-token values matching `^[a-z]+$`
- minimum length 2
- reject all-uppercase acronyms, apostrophes, and the contraction list
- exclude SCOWL abbreviation POS, special categories, and usage notes `offensive-1` / `offensive-2`
- merge SCOWL words, names, surnames, and accepted vulgar supplement terms by textual value
- entries sorted alphabetically; IDs assigned contiguously from 0 after sort

## Rebuild

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm run dictionary:build
```

The builder clones the pinned SCOWL commit into `sources/wordlist/` and downloads SSA/Census zip archives into `sources/ssa/` and `sources/census/` if they are missing. Those downloads are gitignored.

A successful rebuild of Dictionary 1.1.0 must match the committed `core/dictionary/dictionary-v1.json` bytes and published SHA-256. Build reports contain timestamps and are not byte-stable; they are written under `audit/dictionary-1.1.0/` and are not the canonical dictionary.

CI does not regenerate the dictionary from upstream sources. It verifies the committed artifact against published hashes and structural rules. Full regeneration needs network access, `git`, `make`, Python, and SQLite.

## Verify without rebuilding

```bash
npm run dictionary:verify
```
