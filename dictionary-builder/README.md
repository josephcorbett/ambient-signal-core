# Dictionary builder

Python tooling that builds the canonical Ambient Signal dictionary from SCOWL / SSA / Census sources plus the curated vulgar supplement.

## Canonical build

```bash
python3 dictionary-builder/build_dictionary.py --config dictionary-builder/config.yaml
```

Or `npm run dictionary:build` from the repository root.

Output (Dictionary 1.1.0):

- `core/dictionary/dictionary-v1.json` (canonical, no timestamp)
- `audit/dictionary-1.1.0/build-report.json` and `.md` (timestamped)
- `audit/dictionary-1.1.0/review/` (including vulgar accepted/rejected review JSON)

Vulgar review only:

```bash
python3 dictionary-builder/review_vulgar.py
```

## Historical candidates

| Config | Meaning |
| --- | --- |
| `config-candidate-1.yaml` | Candidate #1, SCOWL size 70 |
| `config-candidate-2.yaml` | Candidate #2, SCOWL size 60, internal version `2.0.0-candidate` |
| `config.yaml` | Canonical Dictionary 1.1.0 (Candidate #2 rules + vulgar supplement) |

Dictionary 1.0.0 historical build reports remain under `audit/dictionary-1.0.0/`.

```bash
python3 dictionary-builder/compare_candidates.py
```

## Sources

Gitignored under `sources/` at the repository root. First run clones SCOWL at the pinned commit and downloads SSA/Census archives. Vulgar candidate clones are stored under `sources/vulgar-review/` when running `review_vulgar.py`.
