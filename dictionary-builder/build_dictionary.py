#!/usr/bin/env python3
"""Build Ambient Signal dictionary candidates from authoritative public sources."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml

from filters import (
    FilterStats,
    deterministic_sample,
    filter_english_word,
    filter_name_token,
    load_contractions,
)
from sources import (
    collect_source_versions,
    download_file,
    ensure_scowl,
    extract_scowl_words,
    load_first_names,
    load_surnames,
)


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CONFIG_PATH = ROOT / "dictionary-builder" / "config.yaml"


@dataclass
class DictionaryEntry:
    value: str
    categories: set[str] = field(default_factory=set)

    def to_json(self, entry_id: int) -> dict[str, Any]:
        return {
            "id": entry_id,
            "value": self.value,
            "categories": sorted(self.categories),
        }


def load_config(config_path: Path) -> dict[str, Any]:
    with config_path.open(encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def output_paths(config: dict[str, Any]) -> dict[str, Path]:
    output = config.get("output", {})
    candidate = config.get("dictionary", {}).get("candidate", "v1")
    defaults = {
        "dictionary": f"dictionary-{candidate}.json",
        "report_json": f"dictionary-{candidate}-build-report.json",
        "report_md": f"dictionary-{candidate}-build-report.md",
        "review_dir": f"review-{candidate}" if candidate != "v1" else "review",
    }
    return {
        key: ROOT / output.get(key, defaults[key])
        for key in defaults
    }


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


def load_vulgar_supplement(config: dict[str, Any]) -> list[str]:
    supplement = config.get("vulgar_supplement")
    if not supplement:
        return []
    path = ROOT / supplement["path"]
    if not path.exists():
        raise FileNotFoundError(f"vulgar supplement not found: {path}")
    words: list[str] = []
    seen: set[str] = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        word = line.strip().lower()
        if not word or word.startswith("#"):
            continue
        if word in seen:
            raise ValueError(f"duplicate vulgar supplement entry: {word}")
        seen.add(word)
        words.append(word)
    return sorted(words)


def build_dictionary(config: dict[str, Any]) -> dict[str, Any]:
    sources_dir = ROOT / "sources"
    wordlist_dir = sources_dir / "wordlist"
    ssa_zip = sources_dir / "ssa" / "names.zip"
    census_zip = sources_dir / "census" / "names.zip"

    print("Ensuring source datasets...")
    ensure_scowl(wordlist_dir, config["scowl"]["commit"])
    download_file(config["first_names"]["source_url"], ssa_zip)
    download_file(config["surnames"]["source_url"], census_zip)
    versions = collect_source_versions(
        wordlist_dir,
        config["scowl"]["commit"],
        ssa_zip,
        census_zip,
    )

    contractions = load_contractions(ROOT / "dictionary-builder" / "contractions.txt")
    english_pattern = re.compile(config["english_word_filters"]["pattern"])
    name_pattern = re.compile(config["first_names"]["pattern"])

    print("Extracting SCOWL words...")
    raw_scowl_words, scowl_min_sizes, offensive_slurs = extract_scowl_words(wordlist_dir, config["scowl"])
    english_stats = FilterStats()
    accepted_words: set[str] = set()
    word_min_size: dict[str, int] = {}

    for raw_word in raw_scowl_words:
        normalized = filter_english_word(
            raw_word,
            min_length=config["english_word_filters"]["min_length"],
            pattern=english_pattern,
            contractions=contractions,
            exclude_uppercase_acronyms=config["english_word_filters"]["exclude_uppercase_acronyms"],
            exclude_apostrophes=config["english_word_filters"]["exclude_apostrophes"],
            exclude_contractions=config["english_word_filters"]["exclude_contractions"],
            stats=english_stats,
        )
        if normalized:
            accepted_words.add(normalized)
            word_min_size[normalized] = scowl_min_sizes.get(normalized, config["scowl"]["max_size"])

    print("Loading first names...")
    first_name_stats = FilterStats()
    first_names_raw, first_name_meta = load_first_names(ssa_zip, config["first_names"])
    first_names: set[str] = set()
    first_name_slur_rejections = 0
    for name in first_names_raw:
        if name in offensive_slurs:
            first_name_stats.reject(name, "offensive_slur", source="first_name")
            first_name_slur_rejections += 1
            continue
        normalized = filter_name_token(
            name,
            min_length=config["first_names"]["min_length"],
            pattern=name_pattern,
            stats=first_name_stats,
            source="first_name",
        )
        if normalized:
            first_names.add(normalized)

    print("Loading surnames...")
    surname_stats = FilterStats()
    surnames_raw, surname_meta = load_surnames(
        census_zip,
        config["surnames"]["csv_file"],
        config["surnames"]["count"],
        excluded=offensive_slurs,
    )
    surnames: set[str] = set()
    for name in surnames_raw:
        normalized = filter_name_token(
            name,
            min_length=config["surnames"]["min_length"],
            pattern=re.compile(config["surnames"]["pattern"]),
            stats=surname_stats,
            source="surname",
        )
        if normalized:
            surnames.add(normalized)

    print("Merging categories...")
    entries: dict[str, DictionaryEntry] = {}
    duplicates_merged = 0

    def add_values(values: set[str], category: str) -> None:
        nonlocal duplicates_merged
        for value in values:
            if value in entries:
                if category not in entries[value].categories:
                    if entries[value].categories:
                        duplicates_merged += 1
                    entries[value].categories.add(category)
            else:
                entries[value] = DictionaryEntry(value=value, categories={category})

    add_values(accepted_words, "word")
    add_values(first_names, "first_name")
    add_values(surnames, "surname")

    vulgar_words = load_vulgar_supplement(config)
    vulgar_retagged = 0
    vulgar_added = 0
    for word in vulgar_words:
        if word in entries:
            if "vulgar" not in entries[word].categories:
                entries[word].categories.add("vulgar")
                vulgar_retagged += 1
        else:
            entries[word] = DictionaryEntry(value=word, categories={"vulgar", "word"})
            vulgar_added += 1

    ordered_values = sorted(entries.keys())
    final_entries = [entries[value].to_json(index) for index, value in enumerate(ordered_values)]

    dictionary = {
        "metadata": {
            "name": config["dictionary"]["name"],
            "version": config["dictionary"]["version"],
            "entryCount": len(final_entries),
            "orderingRule": config["ordering"]["rule"],
            "sources": [
                {
                    "id": "scowl",
                    "name": "SCOWL / English Speller Database (ESDB)",
                    "url": config["scowl"]["repository"],
                    "commit": versions.scowl_commit,
                    "configuration": {
                        "region": config["scowl"]["region"],
                        "maxSize": config["scowl"]["max_size"],
                        "variantLevel": config["scowl"]["variant_level"],
                        "deaccent": config["scowl"]["deaccent"],
                        "excludePoses": config["scowl"]["exclude_poses"],
                        "excludeCategories": config["scowl"]["exclude_categories"],
                        "excludeUsageNotes": config["scowl"]["exclude_usage_notes"],
                    },
                    "license": "See sources/wordlist/Copyright (permissive; includes upstream notices)",
                },
                {
                    "id": "ssa-baby-names",
                    "name": "SSA Baby Names from Social Security Card Applications",
                    "url": config["first_names"]["source_url"],
                    "license": config["first_names"]["license"],
                    "selectionRules": config["first_names"]["selection_rules"],
                },
                {
                    "id": "census-2010-surnames",
                    "name": "US Census 2010 Frequently Occurring Surnames",
                    "url": config["surnames"]["source_url"],
                    "license": "US Government work (public domain)",
                    "selectionRules": {
                        "topByRank": config["surnames"]["count"],
                    },
                },
            ]
            + (
                [
                    {
                        "id": "vulgar-supplement-v1",
                        "name": "Curated contemporary US-English vulgar supplement",
                        "path": config["vulgar_supplement"]["path"],
                        "license": "MIT (Ambient Signal Core curated list)",
                        "reviewArtifacts": config["vulgar_supplement"].get(
                            "review_artifacts",
                            [
                                "audit/dictionary-1.1.0/review/vulgar-accepted.json",
                                "audit/dictionary-1.1.0/review/vulgar-rejected.json",
                            ],
                        ),
                    }
                ]
                if config.get("vulgar_supplement")
                else []
            ),
        },
        "entries": final_entries,
    }

    paths = output_paths(config)
    candidate = config.get("dictionary", {}).get("candidate", "v1")
    print(f"Writing {paths['dictionary'].name}...")
    dictionary_path = paths["dictionary"]
    write_json(dictionary_path, dictionary)
    dictionary_sha256 = sha256_file(dictionary_path)

    category_counts = Counter()
    multi_category_entries: list[dict[str, Any]] = []
    for entry in final_entries:
        for category in entry["categories"]:
            category_counts[category] += 1
        if len(entry["categories"]) > 1:
            multi_category_entries.append(entry)

    rare_word_candidates = [
        entry
        for entry in final_entries
        if "word" in entry["categories"] and word_min_size.get(entry["value"], 0) >= config["scowl"]["max_size"]
    ]
    rare_word_candidates.sort(key=lambda item: item["value"])

    longest_entries = sorted(final_entries, key=lambda item: (-len(item["value"]), item["value"]))[
        : config["review"]["longest_entries_count"]
    ]

    rejected_records = [
        {"value": record.value, "reason": record.reason, "source": record.source}
        for record in english_stats.rejections
    ]
    rejected_sample = deterministic_sample(
        [json.dumps(record, sort_keys=True) for record in rejected_records],
        seed=config["review"]["rejected_sample_seed"],
        size=config["review"]["rejected_sample_size"],
    )
    rejected_sample_entries = [json.loads(item) for item in rejected_sample]

    sample_pool = final_entries
    sample_categories = config["review"].get("random_sample_categories", [])
    if sample_categories:
        allowed = set(sample_categories)
        sample_pool = [
            entry for entry in final_entries if allowed.intersection(entry["categories"])
        ]
    random_sample_values = deterministic_sample(
        [entry["value"] for entry in sample_pool],
        seed=config["review"]["random_sample_seed"],
        size=config["review"]["random_sample_size"],
    )
    random_sample = [entry for entry in sample_pool if entry["value"] in set(random_sample_values)]
    random_sample.sort(key=lambda item: item["value"])

    build_timestamp = datetime.now(timezone.utc).replace(microsecond=0).isoformat()

    report = {
        "name": config["dictionary"]["name"],
        "version": config["dictionary"]["version"],
        "generatedAt": build_timestamp,
        "dictionarySha256": dictionary_sha256,
        "finalEntryCount": len(final_entries),
        "orderingRule": config["ordering"]["rule"],
        "sources": dictionary["metadata"]["sources"],
        "sourceVersions": {
            "scowlCommit": versions.scowl_commit,
            "ssaNamesZipBytes": versions.ssa_zip_bytes,
            "censusNamesZipBytes": versions.census_zip_bytes,
        },
        "candidateCounts": {
            "scowlRaw": len(raw_scowl_words),
            "englishAccepted": len(accepted_words),
            "englishRejected": len(english_stats.rejections),
            "firstNameCandidates": first_name_meta["candidate_count"],
            "firstNameAccepted": len(first_names),
            "surnameCandidates": surname_meta["candidate_count"],
            "surnameAccepted": len(surnames),
        },
        "rejectedCountsByReason": english_stats.rejected_counts,
        "firstNameSelection": first_name_meta,
        "surnameSelection": surname_meta,
        "offensiveSlurExclusionsFromNames": {
            "source": "SCOWL usage notes offensive-1 and offensive-2",
            "firstNameRejections": first_name_slur_rejections,
            "surnameSkippedDuringSelection": surname_meta.get("skipped_as_offensive_slur", 0),
        },
        "duplicatesMerged": duplicates_merged,
        "vulgarSupplement": {
            "path": config.get("vulgar_supplement", {}).get("path"),
            "acceptedCount": len(vulgar_words),
            "retaggedExistingCount": vulgar_retagged,
            "newEntryCount": vulgar_added,
            "entriesTaggedVulgar": len(vulgar_words),
        },
        "entriesByCategory": dict(sorted(category_counts.items())),
        "multiCategoryEntryCount": len(multi_category_entries),
        "englishWordFilters": config["english_word_filters"],
        "scowlConfiguration": config["scowl"],
        "reviewFiles": {
            "randomSample": str((paths["review_dir"] / "random-sample.json").relative_to(ROOT)),
            "longestEntries": str((paths["review_dir"] / "longest-entries.json").relative_to(ROOT)),
            "rareWordCandidates": str((paths["review_dir"] / "rare-word-candidates.json").relative_to(ROOT)),
            "multiCategory": str((paths["review_dir"] / "multi-category.json").relative_to(ROOT)),
            "rejectedSample": str((paths["review_dir"] / "rejected-sample.json").relative_to(ROOT)),
        },
    }

    print("Writing reports and review files...")
    write_json(paths["report_json"], report)
    write_json(paths["review_dir"] / "random-sample.json", random_sample)
    write_json(paths["review_dir"] / "longest-entries.json", longest_entries)
    write_json(paths["review_dir"] / "rare-word-candidates.json", rare_word_candidates)
    write_json(paths["review_dir"] / "multi-category.json", multi_category_entries)
    write_json(paths["review_dir"] / "rejected-sample.json", rejected_sample_entries)

    write_markdown_report(report, config, multi_category_entries, rare_word_candidates, paths)

    return report


def write_markdown_report(
    report: dict[str, Any],
    config: dict[str, Any],
    multi_category_entries: list[dict[str, Any]],
    rare_word_candidates: list[dict[str, Any]],
    paths: dict[str, Path],
) -> None:
    candidate = config.get("dictionary", {}).get("candidate", "v1")
    max_size = config["scowl"]["max_size"]
    size_note = (
        "Size 60 is SCOWL's documented default spell-check tier and the largest tier "
        "recommended for general spell checking without the broader vocabulary admitted at size 70."
        if max_size <= 60
        else "Size 70 is the documented large spell-check tier; deeper tiers (80+) were excluded."
    )
    sample_categories = config["review"].get("random_sample_categories", [])
    sample_note = (
        f"deterministic {config['review']['random_sample_size']:,}-entry sample"
        + (f" of `{sample_categories[0]}` entries only" if len(sample_categories) == 1 else "")
        + f" (seed {config['review']['random_sample_seed']})"
    )
    review_dir = paths["review_dir"].name
    lines = [
        f"# Ambient Signal Dictionary {candidate} Build Report",
        "",
        f"Generated at (UTC): {report['generatedAt']}",
        "",
        "## Summary",
        "",
        f"- Final entry count: **{report['finalEntryCount']:,}**",
        f"- Dictionary SHA-256: `{report['dictionarySha256']}`",
        f"- Ordering rule: `{report['orderingRule']}` (zero-based IDs assigned after sort)",
        "",
        "## Entries by category",
        "",
    ]
    for category, count in report["entriesByCategory"].items():
        lines.append(f"- `{category}`: {count:,}")
    lines.extend(
        [
            "",
            f"- Multi-category entries: {report['multiCategoryEntryCount']:,}",
            f"- Duplicates merged during category union: {report['duplicatesMerged']:,}",
            "",
            "## Sources",
            "",
            "### SCOWL / English Speller Database",
            "",
            f"- Repository: {config['scowl']['repository']}",
            f"- Commit: `{report['sourceVersions']['scowlCommit']}`",
            f"- Region: `{config['scowl']['region']}` (American English)",
            f"- Maximum ESDB size tier: `{config['scowl']['max_size']}`",
            f"- Variant level: `{config['scowl']['variant_level']}`",
            "- Excluded abbreviation POS, special SCOWL categories, and SCOWL usage notes `offensive-1` and `offensive-2`",
            "",
            f"SCOWL is the primary general-English source. {size_note}",
            "",
            "License: permissive ESDB license with upstream notices. See `sources/wordlist/Copyright`. COCA-derived 3-gram data is embedded in ESDB under the contributor's licensed usage; review that notice before commercial redistribution.",
            "",
            "### SSA baby names",
            "",
            f"- URL: {config['first_names']['source_url']}",
            "- License: CC0 / public domain (per data.gov catalog entry)",
            "- Selection uses a union of three reproducible rules:",
        ]
    )
    for rule in config["first_names"]["selection_rules"]:
        lines.append(f"  - **{rule['id']}**: {rule['description']}")
    lines.extend(
        [
            "",
            f"- SSA candidates parsed: {report['candidateCounts']['firstNameCandidates']:,}",
            f"- Accepted first names: {report['candidateCounts']['firstNameAccepted']:,}",
            "",
            "### US Census 2010 surnames",
            "",
            f"- URL: {config['surnames']['source_url']}",
            "- License: US government work (public domain)",
            f"- Selected top {config['surnames']['count']:,} surnames by published rank/frequency",
            "",
            "## English-word filtering",
            "",
            "After SCOWL extraction, candidates were normalized to lowercase and filtered with these deterministic rules:",
            "",
            f"- Minimum length: {config['english_word_filters']['min_length']}",
            f"- Pattern: `{config['english_word_filters']['pattern']}`",
            "- Reject all-uppercase acronyms",
            "- Reject apostrophe/possessive forms",
            "- Reject a fixed contraction list in `dictionary-builder/contractions.txt`",
            "- Reject SCOWL usage notes `offensive-1` and `offensive-2` (hate-speech slurs)",
            "",
            "First names and surnames are also checked against the SCOWL offensive slur list. Names selected from SSA/Census data are rejected when SCOWL marks the identical lowercase token as `offensive-1` or `offensive-2`.",
            "",
            "### Rejection counts",
            "",
        ]
    )
    for reason, count in sorted(report["rejectedCountsByReason"].items()):
        lines.append(f"- `{reason}`: {count:,}")

    lines.extend(
        [
            "",
            "## Duplicate and category handling",
            "",
            "Each unique textual value receives exactly one dictionary slot. Categories are metadata only; they do not duplicate or weight entries.",
            "",
            "Examples of merged multi-category entries appear in `review/multi-category.json`.",
            "",
            "## Review outputs",
            "",
            f"- `{review_dir}/random-sample.json`: {sample_note}",
            f"- `{review_dir}/longest-entries.json`: 200 longest entries",
            f"- `{review_dir}/rare-word-candidates.json`: accepted words whose minimum SCOWL size equals the configured maximum tier",
            f"- `{review_dir}/rare-word-candidates.json` count: {len(rare_word_candidates):,}",
            f"- `{review_dir}/multi-category.json`: all entries with more than one category",
            f"- `{review_dir}/rejected-sample.json`: deterministic sample of rejected English candidates",
            "",
            "## Manual review notes",
            "",
            f"- Inspect `{review_dir}/rare-word-candidates.json` for size-{max_size} English words that may still feel specialized or obscure.",
            "- Inspect `review/multi-category.json` for values that are common words and also common names/surnames; this overlap is expected and intentional.",
            "- SCOWL includes upstream material from many public-domain word lists plus COCA-derived data; confirm your legal review covers ESDB redistribution in a commercial mobile app.",
            "- SSA and Census name files should be redownloaded for future rebuilds; archive checksums are recorded in `dictionary-build-report.json`.",
            "",
            "## Licensing summary for commercial redistribution",
            "",
            "| Source | Likely status | Action |",
            "| --- | --- | --- |",
            "| SCOWL / ESDB | Permissive with attribution and upstream notices | Include ESDB copyright/attribution; review COCA-related notice |",
            "| SSA baby names | Public domain / CC0 | Document source; no special restriction expected |",
            "| US Census 2010 surnames | Public domain | Document source; no special restriction expected |",
            "",
        ]
    )

    paths["report_md"].write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Build an Ambient Signal dictionary candidate")
    parser.add_argument(
        "--config",
        type=Path,
        default=DEFAULT_CONFIG_PATH,
        help="Path to build configuration YAML (default: dictionary-builder/config.yaml)",
    )
    args = parser.parse_args()
    config = load_config(args.config)
    report = build_dictionary(config)
    print("")
    print(f"Built {report['finalEntryCount']:,} entries")
    print(f"SHA-256: {report['dictionarySha256']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
