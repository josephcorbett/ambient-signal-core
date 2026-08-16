#!/usr/bin/env python3
"""Generate vulgar-language review artifacts from candidate sources.

Candidate sources (not ingested wholesale):
- LDNOOBW: https://github.com/cesine/LDNOOBW
- profanity-list: https://github.com/dsojevic/profanity-list

Run after updating source pins in config or refreshing clones under /tmp.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CONFIG = ROOT / "dictionary-builder" / "config.yaml"
WORD_PATTERN = re.compile(r"^[a-z]+$")

# Documented source pins for audit reports.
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

AUTO_REJECT_TAGS = {"racial", "lgbtq", "religious"}


def load_config() -> dict[str, Any]:
    with DEFAULT_CONFIG.open(encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def load_dictionary_values(path: Path | None = None) -> set[str]:
    dictionary_path = path or (ROOT / "core" / "dictionary" / "dictionary-v1.json")
    with dictionary_path.open(encoding="utf-8") as handle:
        payload = json.load(handle)
    return {entry["value"] for entry in payload["entries"]}


def load_accepted(path: Path) -> list[str]:
    words: list[str] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        word = line.strip().lower()
        if not word or word.startswith("#"):
            continue
        words.append(word)
    return sorted(set(words))


def clone_source(name: str, repository: str, commit: str, dest: Path) -> None:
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


def classify_candidate(
    word: str,
    tags: set[str],
    accepted: set[str],
    seen: set[str],
) -> tuple[str | None, str]:
    if word in accepted:
        return None, ""
    if word in seen:
        return "duplicate", "duplicate candidate from merged sources"
    seen.add(word)
    if not WORD_PATTERN.match(word):
        return "malformed", "not a lowercase alphabetic single token"
    if tags.intersection({"racial"}):
        return "slur", "profanity-list racial tag"
    if tags.intersection({"lgbtq"}):
        return "targeted_hate", "profanity-list lgbtq slur tag"
    if word in {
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
    }:
        return "slur", "targeted hate epithet present in dictionary sources"
    if tags.intersection({"sexual", "shock"}):
        return "pornographic_primary_use", "profanity-list sexual or shock tag"
    if tags.intersection({"religious"}):
        return "other_documented_reason", "religious profanity tag; not in curated vulgar supplement"
    return "other_documented_reason", "not selected in manual vulgar supplement review"


def main() -> int:
    config = load_config()
    supplement_rel = config.get("vulgar_supplement", {}).get(
        "path",
        "core/dictionary/supplements/vulgar-v1.txt",
    )
    accepted_path = ROOT / supplement_rel
    if not accepted_path.exists():
        print(f"Accepted supplement missing: {accepted_path}", file=sys.stderr)
        return 1

    accepted = load_accepted(accepted_path)
    accepted_set = set(accepted)
    baseline_rel = config.get("vulgar_supplement", {}).get(
        "baseline_dictionary",
        "audit/candidate-2/dictionary-candidate-2.json",
    )
    baseline_path = ROOT / baseline_rel
    existing = load_dictionary_values(baseline_path)

    sources_root = ROOT / "sources" / "vulgar-review"
    ldnoobw_dir = sources_root / "ldnoobw"
    profanity_dir = sources_root / "profanity-list"
    clone_source(
        "ldnoobw",
        SOURCE_PINS["ldnoobw"]["repository"],
        SOURCE_PINS["ldnoobw"]["commit"],
        ldnoobw_dir,
    )
    clone_source(
        "profanity-list",
        SOURCE_PINS["profanity_list"]["repository"],
        SOURCE_PINS["profanity_list"]["commit"],
        profanity_dir,
    )

    ld_words = load_ldnoobw_words(ldnoobw_dir)
    pl_words = load_profanity_list_words(profanity_dir)
    candidates = ld_words | set(pl_words)

    review_dir = ROOT / config.get("output", {}).get(
        "review_dir",
        "audit/dictionary-1.1.0/review",
    )
    review_dir.mkdir(parents=True, exist_ok=True)

    accepted_records = []
    retagged = 0
    newly_added = 0
    for word in accepted:
        if word in existing:
            retagged += 1
            accepted_records.append(
                {
                    "value": word,
                    "action": "retag",
                    "categoriesAdded": ["vulgar"],
                }
            )
        else:
            newly_added += 1
            accepted_records.append(
                {
                    "value": word,
                    "action": "add",
                    "categories": ["vulgar", "word"],
                }
            )

    rejected_records = []
    seen: set[str] = set()
    reason_counts: dict[str, int] = {}
    for word in sorted(candidates):
        if word in accepted_set:
            continue
        reason, detail = classify_candidate(word, pl_words.get(word, set()), accepted_set, seen)
        if reason is None:
            continue
        rejected_records.append({"value": word, "reason": reason, "detail": detail})
        reason_counts[reason] = reason_counts.get(reason, 0) + 1

    accepted_out = {
        "dictionaryVersion": config["dictionary"]["version"],
        "supplementPath": supplement_rel,
        "sourcePins": SOURCE_PINS,
        "acceptedCount": len(accepted),
        "retaggedExistingCount": retagged,
        "newEntryCount": newly_added,
        "entries": accepted_records,
    }
    rejected_out = {
        "dictionaryVersion": config["dictionary"]["version"],
        "sourcePins": SOURCE_PINS,
        "rejectedCandidateCount": len(rejected_records),
        "rejectedCountsByReason": dict(sorted(reason_counts.items())),
        "entries": rejected_records,
    }

    write_json(review_dir / "vulgar-accepted.json", accepted_out)
    write_json(review_dir / "vulgar-rejected.json", rejected_out)

    print(f"Accepted vulgar terms: {len(accepted)}")
    print(f"  retag existing: {retagged}")
    print(f"  new entries: {newly_added}")
    print(f"Rejected candidates: {len(rejected_records)}")
    for reason, count in sorted(reason_counts.items()):
        print(f"  {reason}: {count}")
    return 0


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


if __name__ == "__main__":
    sys.exit(main())
