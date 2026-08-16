#!/usr/bin/env python3
"""Generate a comparison report between dictionary Candidate #1 and Candidate #2."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

V1_PATH = ROOT / "audit" / "candidate-1" / "dictionary-candidate-1.json"
V2_PATH = ROOT / "audit" / "candidate-2" / "dictionary-candidate-2.json"
V1_REPORT = ROOT / "audit" / "candidate-1" / "build-report.json"
V2_REPORT = ROOT / "audit" / "candidate-2" / "build-report.json"
OUTPUT = ROOT / "audit" / "candidate-1-vs-2.md"

DIAGNOSTIC_WORDS = [
    "abfarad",
    "abhenry",
    "acanthocephalan",
    "acetophenetidin",
    "actinouranium",
    "absquatulate",
    "abandonedly",
    "enforceabilities",
]

RETAINED_EXAMPLES = [
    "abandon",
    "abandoned",
    "abandoning",
    "abandonment",
    "death",
    "blood",
    "table",
    "rose",
]


def load_dictionary(path: Path) -> dict:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def entry_map(dictionary: dict) -> dict[str, dict]:
    return {entry["value"]: entry for entry in dictionary["entries"]}


def category_counts(dictionary: dict) -> dict[str, int]:
    counts = {"word": 0, "first_name": 0, "surname": 0}
    for entry in dictionary["entries"]:
        for category in entry["categories"]:
            counts[category] += 1
    return counts


def main() -> None:
    v1 = load_dictionary(V1_PATH)
    v2 = load_dictionary(V2_PATH)
    v1_report = json.loads(V1_REPORT.read_text(encoding="utf-8"))
    v2_report = json.loads(V2_REPORT.read_text(encoding="utf-8"))

    v1_map = entry_map(v1)
    v2_map = entry_map(v2)
    v1_values = set(v1_map)
    v2_values = set(v2_map)
    removed = sorted(v1_values - v2_values)
    added = sorted(v2_values - v1_values)
    removed_words = sorted(
        value for value in removed if "word" in v1_map[value]["categories"]
    )

    v1_counts = category_counts(v1)
    v2_counts = category_counts(v2)

    diagnostic_results = []
    for word in DIAGNOSTIC_WORDS:
        diagnostic_results.append(
            {
                "word": word,
                "in_v1": word in v1_values,
                "in_v2": word in v2_values,
            }
        )

    removed_examples = removed_words[:40]
    retained_examples = [
        word for word in RETAINED_EXAMPLES if word in v2_values
    ]

    surprising = []
    if added:
        surprising.append(
            f"Candidate #2 added {len(added):,} values not present in Candidate #1 "
            "(expected to be zero or near-zero when only SCOWL max size changed)."
        )
    if v1_counts["first_name"] != v2_counts["first_name"]:
        surprising.append(
            "First-name category counts differ unexpectedly between candidates."
        )
    if v1_counts["surname"] != v2_counts["surname"]:
        surprising.append(
            "Surname category counts differ unexpectedly between candidates."
        )
    if not surprising:
        surprising.append(
            "No surprising name/category changes observed; differences are limited to general English vocabulary."
        )

    lines = [
        "# Ambient Signal Dictionary Candidate #1 vs Candidate #2",
        "",
        "## Overview",
        "",
        "| Metric | Candidate #1 | Candidate #2 |",
        "| --- | ---: | ---: |",
        f"| Total entries | {len(v1['entries']):,} | {len(v2['entries']):,} |",
        f"| General words | {v1_counts['word']:,} | {v2_counts['word']:,} |",
        f"| First names | {v1_counts['first_name']:,} | {v2_counts['first_name']:,} |",
        f"| Surnames | {v1_counts['surname']:,} | {v2_counts['surname']:,} |",
        "",
        "## SCOWL configuration difference",
        "",
        "| Setting | Candidate #1 | Candidate #2 |",
        "| --- | --- | --- |",
        f"| Commit | `{v1_report['sourceVersions']['scowlCommit']}` | `{v2_report['sourceVersions']['scowlCommit']}` |",
        f"| Region | `{v1_report['scowlConfiguration']['region']}` | `{v2_report['scowlConfiguration']['region']}` |",
        f"| Max size | `{v1_report['scowlConfiguration']['max_size']}` | `{v2_report['scowlConfiguration']['max_size']}` |",
        f"| Variant level | `{v1_report['scowlConfiguration']['variant_level']}` | `{v2_report['scowlConfiguration']['variant_level']}` |",
        "",
        "Candidate #2 lowers SCOWL max size from **70** to **60**. In SCOWL documentation, size 60 is the default/general spell-check tier; size 70 is the broader large spell-check tier that admits many additional low-frequency dictionary forms.",
        "",
        "## Entry delta",
        "",
        f"- Removed from Candidate #1: **{len(removed):,}**",
        f"- Added in Candidate #2: **{len(added):,}**",
        f"- General words removed: **{len(removed_words):,}**",
        "",
        "## Diagnostic examples",
        "",
        "These Candidate #1 examples were used to diagnose overly broad vocabulary. They were not manually blacklisted.",
        "",
        "| Word | In #1 | In #2 |",
        "| --- | --- | --- |",
    ]
    for item in diagnostic_results:
        lines.append(
            f"| `{item['word']}` | {'yes' if item['in_v1'] else 'no'} | {'yes' if item['in_v2'] else 'no'} |"
        )

    lines.extend(
        [
            "",
            "## Examples of removed general words",
            "",
        ]
    )
    for word in removed_examples:
        lines.append(f"- `{word}`")
    if len(removed_words) > len(removed_examples):
        lines.append(f"- ... and {len(removed_words) - len(removed_examples):,} more")

    lines.extend(
        [
            "",
            "## Examples retained in Candidate #2",
            "",
        ]
    )
    for word in retained_examples:
        lines.append(f"- `{word}`")

    lines.extend(
        [
            "",
            "## Surprising changes",
            "",
        ]
    )
    lines.extend(f"- {item}" for item in surprising)

    lines.extend(
        [
            "",
            "## Name/category behavior",
            "",
            f"- First-name count unchanged: {'yes' if v1_counts['first_name'] == v2_counts['first_name'] else 'no'}",
            f"- Surname count unchanged: {'yes' if v1_counts['surname'] == v2_counts['surname'] else 'no'}",
            f"- Multi-category entries: {v1_report['multiCategoryEntryCount']:,} → {v2_report['multiCategoryEntryCount']:,}",
            "",
            "## SHA-256",
            "",
            f"- Candidate #1: `{v1_report['dictionarySha256']}`",
            f"- Candidate #2: `{v2_report['dictionarySha256']}`",
            "",
        ]
    )

    OUTPUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
