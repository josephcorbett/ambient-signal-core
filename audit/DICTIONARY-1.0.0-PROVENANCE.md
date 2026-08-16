# Dictionary 1.0.0 provenance

**Ambient Signal English-US Dictionary 1.0.0** was selected from **Candidate #2**.

Candidate #1 (SCOWL size 70, 145,708 entries) was a development/review artifact. It was never a public dictionary release.

## Candidate #2

| Field | Value |
| --- | --- |
| Artifact | `audit/candidate-2/dictionary-candidate-2.json` |
| Builder config | `dictionary-builder/config-candidate-2.yaml` (historical) / canonical rules now in `dictionary-builder/config.yaml` |
| SCOWL max size | 60 |
| Entry count | 93,096 |
| SHA-256 | `d6422b964291d6ac2d6b5e23f166b254f489b9001a2a5e9fb430f2fc1e5999f9` |
| Internal version field | `2.0.0-candidate` |

## Canonicalization

The canonical public file is `core/dictionary/dictionary-v1.json`.

Change applied: `metadata.version` from `2.0.0-candidate` to `1.0.0`.

Entries, IDs, order, and categories are identical to Candidate #2.

Because metadata is inside the JSON file, the canonical file SHA-256 differs from the Candidate #2 SHA-256. The published hash for Dictionary 1.0.0 is in `core/dictionary/dictionary-v1.meta.json`.
