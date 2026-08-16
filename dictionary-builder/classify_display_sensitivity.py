#!/usr/bin/env python3
"""Classify displaySensitivity metadata for existing canonical dictionary entries.

Candidate sources (not ingested wholesale):
- LDNOOBW
- dsojevic/profanity-list

Only entries already present in the canonical dictionary receive displaySensitivity.
New entries are not added by this pass.
"""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CONFIG = ROOT / "dictionary-builder" / "config.yaml"
WORD_PATTERN = re.compile(r"^[a-z]+$")
ALLOWED_SENSITIVITY = ("explicit", "slur", "vulgar")

SOURCE_PINS = {
    "ldnoobw": {
        "repository": "https://github.com/cesine/LDNOOBW",
        "commit": "5faf2ba42d7b1c0977169ec3611df25a3c08eb13",
        "license": "Creative Commons Attribution 4.0 International (CC BY 4.0)",
        "path": "en",
    },
    "profanity_list": {
        "repository": "https://github.com/dsojevic/profanity-list",
        "commit": "c27924319aa9bd6f917e3782b4f4b6604a50b652",
        "license": "Copyright (c) 2021 David Sojevic (see repository LICENSE)",
        "path": "en.json",
    },
}

KNOWN_SLURS = {
    "retard",
    "retarded",
    "spastic",
    "fag",
    "faggot",
    "fagot",
    "dyke",
    "kike",
    "chink",
    "chinks",
    "spic",
    "spics",
    "gook",
    "gooks",
    "wetback",
    "beaner",
    "beaners",
    "honky",
    "honkies",
    "negro",
    "darkie",
    "darkies",
    "golliwog",
    "wog",
    "wogs",
}

# Words with strong non-offensive primary dictionary senses; skip auto explicit/slur tagging.
BENIGN_CONTEXT = {
    "bondage",
    "breasts",
    "collared",
    "collaring",
    "domination",
    "escort",
    "eunuch",
    "fecal",
    "hardcore",
    "lovemaking",
    "sadism",
    "scat",
    "sexual",
    "sexuality",
    "sexually",
}

EXPLICIT_LDNOOBW = {
    "bimbos",
    "busty",
    "clitoris",
    "erotic",
    "hooker",
    "kinky",
    "lolita",
    "masturbate",
    "milf",
    "orgy",
    "penis",
    "sexy",
    "smut",
    "swinger",
    "undressing",
    "voyeur",
    "vulva",
}

EXPLICIT_STEMS = {
    "blowjob",
    "dildo",
    "orgasm",
}


def load_config() -> dict[str, Any]:
    with DEFAULT_CONFIG.open(encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def clone_source(repository: str, commit: str, dest: Path) -> None:
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["git", "clone", "--depth", "1", repository, str(dest)],
        check=True,
    )
    subprocess.run(["git", "-C", str(dest), "fetch", "--depth", "1", "origin", commit], check=True)
    subprocess.run(["git", "-C", str(dest), "checkout", commit], check=True)


def load_ldnoobw_words(source_dir: Path) -> set[str]:
    en_path = source_dir / "en"
    lines: list[str] = []
    if en_path.is_dir():
        for child in sorted(en_path.iterdir()):
            lines.extend(child.read_text(encoding="utf-8", errors="ignore").splitlines())
    elif en_path.is_file():
        lines = en_path.read_text(encoding="utf-8", errors="ignore").splitlines()
    else:
        raise FileNotFoundError(f"LDNOOBW en path missing under {source_dir}")
    return {line.strip().lower() for line in lines if WORD_PATTERN.match(line.strip().lower())}


def load_profanity_list_words(source_dir: Path) -> dict[str, set[str]]:
    json_path = source_dir / "en.json"
    with json_path.open(encoding="utf-8") as handle:
        payload = json.load(handle)
    tagged: dict[str, set[str]] = {}
    for item in payload:
        tags = set(item.get("tags") or [])
        for part in item["match"].split("|"):
            token = part.strip().lower()
            if "*" in token or "?" in token or "+" in token:
                continue
            if " " in token or not WORD_PATTERN.match(token):
                continue
            tagged.setdefault(token, set()).update(tags)
    return tagged


def entries_sha256(entries: list[dict[str, Any]]) -> str:
    digest = hashlib.sha256()
    for entry in entries:
        digest.update(f"{entry['id']}\t{entry['value']}\n".encode())
    return digest.hexdigest()


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def classify_entry(
    entry: dict[str, Any],
    ld_words: set[str],
    pl_tags: dict[str, set[str]],
) -> tuple[list[str], list[str], str]:
    """Return (sensitivity values, sources, rationale)."""
    word = entry["value"]
    categories = entry.get("categories") or []
    tags = pl_tags.get(word, set())
    sources: list[str] = []
    rationale_parts: list[str] = []
    sensitivity: set[str] = set()

    if "vulgar" in categories:
        sensitivity.add("vulgar")
        sources.append("vulgar_supplement_v1")
        rationale_parts.append("existing vulgar category from curated supplement")

    if word in KNOWN_SLURS or tags.intersection({"racial", "lgbtq"}):
        if word not in BENIGN_CONTEXT:
            sensitivity.add("slur")
            if word in KNOWN_SLURS:
                sources.append("known_slur_list")
                rationale_parts.append("targeted hate epithet in canonical dictionary")
            if tags.intersection({"racial"}):
                sources.append("profanity_list:racial")
                rationale_parts.append("profanity-list racial tag")
            if tags.intersection({"lgbtq"}):
                sources.append("profanity_list:lgbtq")
                rationale_parts.append("profanity-list lgbtq tag")

    explicit = False
    if tags.intersection({"sexual", "shock"}):
        if word not in BENIGN_CONTEXT:
            explicit = True
            sources.append("profanity_list:sexual_or_shock")
            rationale_parts.append("profanity-list sexual or shock tag")
    elif word in EXPLICIT_LDNOOBW:
        explicit = True
        sources.append("ldnoobw:explicit")
        rationale_parts.append("LDNOOBW sexually explicit candidate")
    elif word in ld_words and not tags.intersection({"religious"}):
        if word not in BENIGN_CONTEXT and word not in sensitivity:
            sensitivity.add("vulgar")
            sources.append("ldnoobw")
            rationale_parts.append("LDNOOBW general profanity candidate")
    elif tags.intersection({"general"}):
        sensitivity.add("vulgar")
        sources.append("profanity_list:general")
        rationale_parts.append("profanity-list general tag")

    for stem in EXPLICIT_STEMS:
        if word == stem or word == f"{stem}s":
            explicit = True
            sources.append("explicit_stem")
            rationale_parts.append(f"explicit stem variant of {stem}")

    if explicit:
        sensitivity.add("explicit")

    ordered = [value for value in ALLOWED_SENSITIVITY if value in sensitivity]
    rationale = "; ".join(dict.fromkeys(rationale_parts)) or "no classification rule matched"
    return ordered, sorted(set(sources)), rationale


def _entry_sources(word: str, ld_words: set[str], pl_tags: dict[str, set[str]]) -> list[str]:
    sources: list[str] = []
    if word in ld_words:
        sources.append("ldnoobw")
    for tag in sorted(pl_tags.get(word, set())):
        sources.append(f"profanity_list:{tag}")
    return sources


def classify_candidates_not_in_dictionary(
    dictionary_values: set[str],
    ld_words: set[str],
    pl_tags: dict[str, set[str]],
) -> list[dict[str, Any]]:
    rejected: list[dict[str, Any]] = []
    candidates = ld_words | set(pl_tags)
    for word in sorted(candidates):
        if word in dictionary_values:
            continue
        tags = pl_tags.get(word, set())
        if tags.intersection({"racial", "lgbtq"}) or word in KNOWN_SLURS:
            reason = "not_in_dictionary"
            detail = "slur candidate not added; dictionary policy prohibits expansion"
        elif tags.intersection({"sexual", "shock"}):
            reason = "not_in_dictionary"
            detail = "explicit candidate not in canonical dictionary; classification-only pass"
        elif word in ld_words:
            reason = "not_in_dictionary"
            detail = "vulgar candidate not in canonical dictionary; supplement policy applies separately"
        else:
            reason = "not_in_dictionary"
            detail = "candidate not present in canonical dictionary"
        rejected.append(
            {
                "value": word,
                "reason": reason,
                "detail": detail,
                "sources": _entry_sources(word, ld_words, pl_tags),
            }
        )
    return rejected


def main() -> int:
    config = load_config()
    dictionary_path = ROOT / config["output"]["dictionary"]
    review_dir = ROOT / "audit" / "dictionary-1.2.0" / "review"
    review_dir.mkdir(parents=True, exist_ok=True)

    with dictionary_path.open(encoding="utf-8") as handle:
        dictionary = json.load(handle)

    baseline_entries = json.loads(json.dumps(dictionary["entries"]))
    baseline_id_value = [(entry["id"], entry["value"]) for entry in baseline_entries]

    for entry in dictionary["entries"]:
        entry.pop("displaySensitivity", None)

    sources_root = ROOT / "sources" / "vulgar-review"
    ld_dir = sources_root / "ldnoobw"
    pl_dir = sources_root / "profanity-list"
    clone_source(
        SOURCE_PINS["ldnoobw"]["repository"],
        SOURCE_PINS["ldnoobw"]["commit"],
        ld_dir,
    )
    clone_source(
        SOURCE_PINS["profanity_list"]["repository"],
        SOURCE_PINS["profanity_list"]["commit"],
        pl_dir,
    )

    ld_words = load_ldnoobw_words(ld_dir)
    pl_tags = load_profanity_list_words(pl_dir)
    dictionary_values = {entry["value"] for entry in dictionary["entries"]}

    accepted: list[dict[str, Any]] = []
    rejected: list[dict[str, Any]] = []
    ambiguous: list[dict[str, Any]] = []
    counts = Counter()

    for entry in dictionary["entries"]:
        sensitivity, sources, rationale = classify_entry(entry, ld_words, pl_tags)
        if sensitivity:
            record = {
                "value": entry["value"],
                "id": entry["id"],
                "categories": entry["categories"],
                "displaySensitivity": sensitivity,
                "sources": sources,
                "rationale": rationale,
            }
            accepted.append(record)
            for value in sensitivity:
                counts[value] += 1
            entry["displaySensitivity"] = sensitivity
        elif entry["value"] in BENIGN_CONTEXT and (
            entry["value"] in ld_words or entry["value"] in pl_tags
        ):
            ambiguous.append(
                {
                    "value": entry["value"],
                    "id": entry["id"],
                    "categories": entry["categories"],
                    "reason": "benign_context",
                    "detail": "candidate source match withheld due to strong non-offensive primary sense",
                    "sources": _entry_sources(entry["value"], ld_words, pl_tags),
                }
            )

    rejected.extend(classify_candidates_not_in_dictionary(dictionary_values, ld_words, pl_tags))

    new_id_value = [(entry["id"], entry["value"]) for entry in dictionary["entries"]]
    if baseline_id_value != new_id_value:
        print("ERROR: id/value sequence changed during classification pass", file=sys.stderr)
        return 1

    dictionary["metadata"]["version"] = "1.2.0"
    with dictionary_path.open("w", encoding="utf-8") as handle:
        json.dump(dictionary, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    accepted_out = {
        "dictionaryVersion": "1.2.0",
        "sourcePins": SOURCE_PINS,
        "acceptedCount": len(accepted),
        "countsBySensitivity": {key: counts[key] for key in ALLOWED_SENSITIVITY},
        "entries": accepted,
    }
    rejected_out = {
        "dictionaryVersion": "1.2.0",
        "sourcePins": SOURCE_PINS,
        "rejectedCandidateCount": len(rejected),
        "ambiguousInDictionaryCount": len(ambiguous),
        "entries": rejected,
        "ambiguousInDictionary": ambiguous,
    }

    write_json(review_dir / "display-sensitive-accepted.json", accepted_out)
    write_json(review_dir / "display-sensitive-rejected.json", rejected_out)

    total_sensitive = len(accepted)
    report = f"""# Dictionary 1.2.0 display sensitivity report

Generated by `dictionary-builder/classify_display_sensitivity.py`.

## Summary

| Metric | Value |
| --- | --- |
| Dictionary entries reviewed | {len(dictionary['entries']):,} |
| `vulgar` sensitivity | {counts['vulgar']:,} |
| `explicit` sensitivity | {counts['explicit']:,} |
| `slur` sensitivity | {counts['slur']:,} |
| Total display-sensitive entries | {total_sensitive:,} |
| Selection entries added | 0 |
| Selection entries removed | 0 |
| Ordered id/value sequence unchanged | yes |
| Entry count | {len(dictionary['entries']):,} (unchanged) |
| entriesSha256 unchanged | {entries_sha256(dictionary['entries']) == entries_sha256(baseline_entries)} |

## Policy

- **Case A (in dictionary):** add `displaySensitivity` metadata only; no duplicate slots.
- **Case B (not in dictionary):** do not add entries; record in rejected audit.
- **`vulgar` category retained** for backward compatibility; masking transitions to `displaySensitivity`.
- **Benign-context exclusions:** {", ".join(sorted(BENIGN_CONTEXT))}.

## Artifacts

- Accepted: `audit/dictionary-1.2.0/review/display-sensitive-accepted.json`
- Rejected: `audit/dictionary-1.2.0/review/display-sensitive-rejected.json`

## Licensing

Candidate sources remain review-only and are not ingested wholesale. See source pins in accepted/rejected JSON artifacts.
"""
    report_path = ROOT / "audit" / "dictionary-1.2.0" / "display-sensitivity-report.md"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(report, encoding="utf-8")

    print(f"Reviewed {len(dictionary['entries'])} entries")
    print(f"  vulgar: {counts['vulgar']}")
    print(f"  explicit: {counts['explicit']}")
    print(f"  slur: {counts['slur']}")
    print(f"  total display-sensitive: {total_sensitive}")
    print(f"  ambiguous benign-context: {len(ambiguous)}")
    print(f"  rejected not-in-dictionary candidates: {len(rejected)}")
    print(f"  entriesSha256 unchanged: {entries_sha256(dictionary['entries']) == entries_sha256(baseline_entries)}")
    print(f"  dictionary sha256: {file_sha256(dictionary_path)}")
    return 0


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


if __name__ == "__main__":
    sys.exit(main())
