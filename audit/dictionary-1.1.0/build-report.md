# Ambient Signal Dictionary 1.1.0 Build Report

Generated at (UTC): 2026-08-17T00:00:00+00:00

## Summary

- Previous entry count (Dictionary 1.0.0): **93,096**
- Final entry count: **93,111**
- Net new selectable entries: **15**
- Dictionary SHA-256: `cc754b334ee510a13a7c06182377a92de0be336657dd979e5ce8f9b101e12c70`
- Entries SHA-256 (id + value only): `464a57a9aded103042df71af9c8286776044a799a1e66d1c54466acdbddc35be`
- Ordering rule: `normalized_alphabetical` (zero-based IDs assigned after sort)
- `dictionaryVersion`: **1.1.0**
- `algorithmVersion`: **1.0.0** (unchanged)
- `coreVersion`: **1.0.2**

## Vulgar supplement

- Accepted supplemental list: `core/dictionary/supplements/vulgar-v1.txt`
- Accepted vulgar terms: **102**
- Existing entries retagged with `vulgar`: **87**
- New unique entries added: **15**
- Rejected candidates during review: **465**
- Final entries tagged `vulgar`: **102**

### Rejection breakdown

| Reason | Count |
| --- | ---: |
| `pornographic_primary_use` | 260 |
| `other_documented_reason` | 78 |
| `slur` | 71 |
| `targeted_hate` | 56 |

Review artifacts:

- `audit/dictionary-1.1.0/review/vulgar-accepted.json`
- `audit/dictionary-1.1.0/review/vulgar-rejected.json`

## Candidate sources (not ingested wholesale)

| Source | Repository | Commit | License |
| --- | --- | --- | --- |
| LDNOOBW | https://github.com/cesine/LDNOOBW | `5faf2ba42d7b1c0977169ec3611df25a3c08eb13` | CC BY 4.0 |
| profanity-list | https://github.com/dsojevic/profanity-list | `c27924319aa9bd6f917e3782b4f4b6604a50b652` | See repository LICENSE |

Primary dictionary sources (SCOWL / SSA / Census) are unchanged from Dictionary 1.0.0.

## Category handling

Each unique textual value still receives exactly one dictionary slot. The `vulgar` category is presentation metadata only; it does not duplicate entries or alter selection probability.

New entries from the supplement were inserted in alphabetical order with contiguous IDs reassigned for the full dictionary.

## Dictionary 1.0.0 preservation

Dictionary 1.0.0 remains preserved at `audit/candidate-2/dictionary-candidate-2.json` (byte-identical entries to the released 1.0.0 artifact). Dictionary 1.1.0 adds category tags and 15 supplemental words only.

## Licensing notes

- Curated vulgar supplement: MIT (Ambient Signal Core)
- LDNOOBW / profanity-list were used as redistributable **candidate generators** only; their word lists were not committed wholesale.
- SCOWL / ESDB, SSA, and Census licensing unchanged from Dictionary 1.0.0.

## App-store note

Inclusion of profanity/vulgar language may affect mobile store content-rating questionnaires. Declare dictionary contents accurately during release; do not omit vulgar vocabulary from the canonical dictionary solely to optimize store ratings.
