# Dictionary builder

Python tooling that generated Ambient Signal Dictionary 1.0.0. Filtering and source-selection rules were not changed when this repository was packaged; only output paths and the public version field were updated.

## Canonical build

```bash
python3 dictionary-builder/build_dictionary.py --config dictionary-builder/config.yaml
```

Or `npm run dictionary:build` from the repository root.

Output:

- `core/dictionary/dictionary-v1.json` (canonical, no timestamp)
- `audit/dictionary-1.0.0/build-report.json` and `.md` (timestamped)
- `audit/dictionary-1.0.0/review/`

## Historical candidates

| Config | Meaning |
| --- | --- |
| `config-candidate-1.yaml` | Candidate #1, SCOWL size 70 |
| `config-candidate-2.yaml` | Candidate #2, SCOWL size 60, internal version `2.0.0-candidate` |
| `config.yaml` | Canonical Dictionary 1.0.0 (Candidate #2 rules, version `1.0.0`) |

```bash
python3 dictionary-builder/compare_candidates.py
```

## Sources

Gitignored under `sources/` at the repository root. First run clones SCOWL at the pinned commit and downloads SSA/Census archives.
