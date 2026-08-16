"""Source acquisition helpers for dictionary build inputs."""

from __future__ import annotations

import csv
import subprocess
import zipfile
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from urllib.request import Request, urlretrieve


@dataclass
class SourceVersions:
    scowl_commit: str
    ssa_zip_bytes: int
    census_zip_bytes: int


def ensure_parent(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def download_file(url: str, destination: Path) -> None:
    ensure_parent(destination)
    if destination.exists() and destination.stat().st_size > 0:
        return
    request = Request(url, headers={"User-Agent": "AmbientSignalDictionary/1.0"})
    urlretrieve(request, destination)


def ensure_scowl(wordlist_dir: Path, commit: str) -> None:
    git_dir = wordlist_dir / ".git"
    if not git_dir.exists():
        ensure_parent(wordlist_dir)
        subprocess.run(
            ["git", "clone", "https://github.com/en-wl/wordlist.git", str(wordlist_dir)],
            check=True,
        )
    subprocess.run(["git", "fetch", "origin", commit], cwd=wordlist_dir, check=True)
    subprocess.run(["git", "checkout", commit], cwd=wordlist_dir, check=True)
    db_path = wordlist_dir / "scowl.db"
    if not db_path.exists():
        subprocess.run(["make"], cwd=wordlist_dir, check=True)


def load_offensive_slurs(db_path: Path) -> set[str]:
    import sqlite3

    conn = sqlite3.connect(db_path)
    rows = conn.execute(
        """
        SELECT DISTINCT lower(word)
        FROM scowl_v0
        WHERE usage_note IN ('offensive-1', 'offensive-2')
        """
    ).fetchall()
    conn.close()
    return {word for (word,) in rows}


def extract_scowl_words(wordlist_dir: Path, scowl_config: dict) -> tuple[list[str], dict[str, int], set[str]]:
    cmd = [
        "./scowl",
        "word-list",
        str(scowl_config["max_size"]),
        scowl_config["region"],
        str(scowl_config["variant_level"]),
    ]
    if scowl_config.get("deaccent"):
        cmd.append("--deaccent")
    for pose in scowl_config.get("exclude_poses", []):
        cmd.extend(["--wo-poses", pose])
    if scowl_config.get("exclude_categories"):
        cmd.extend(["--categories", ""])
    notes = scowl_config.get("exclude_usage_notes", [])
    if notes:
        cmd.extend(["--wo-usage-notes", ",".join(notes)])

    result = subprocess.run(
        cmd,
        cwd=wordlist_dir,
        capture_output=True,
        text=True,
        check=True,
    )
    words = [line.strip() for line in result.stdout.splitlines() if line.strip()]

    conn_words = _query_scowl_min_sizes(wordlist_dir / "scowl.db")
    offensive_slurs = load_offensive_slurs(wordlist_dir / "scowl.db")
    return words, conn_words, offensive_slurs


def _query_scowl_min_sizes(db_path: Path) -> dict[str, int]:
    import sqlite3

    conn = sqlite3.connect(db_path)
    rows = conn.execute(
        """
        SELECT lower(word) AS word, MIN(size) AS min_size
        FROM scowl_v0
        WHERE spelling IN ('A', '_')
          AND variant_level <= 1
          AND (region IS NULL OR region IN ('US', ''))
          AND (usage_note IS NULL OR usage_note NOT IN ('offensive-1', 'offensive-2'))
          AND pos != 'abbr'
        GROUP BY lower(word)
        """
    ).fetchall()
    conn.close()
    return {word: min_size for word, min_size in rows}


def load_first_names(
    zip_path: Path,
    rules: dict,
) -> tuple[set[str], dict]:
    min_total = rules["selection_rules"][0]["min_total_count"]
    min_decades = rules["selection_rules"][1]["min_decades"]
    min_count_per_decade = rules["selection_rules"][1]["min_count_per_decade"]
    min_vintage = rules["selection_rules"][2]["min_vintage_count"]
    vintage_end = rules["selection_rules"][2]["vintage_end_year"]

    totals: Counter[str] = Counter()
    decade_counts: dict[str, Counter[int]] = defaultdict(Counter)
    vintage_counts: Counter[str] = Counter()

    with zipfile.ZipFile(zip_path) as archive:
        for filename in archive.namelist():
            if not filename.startswith("yob") or not filename.endswith(".txt"):
                continue
            year = int(filename[3:7])
            decade = (year // 10) * 10
            with archive.open(filename) as handle:
                for line in handle.read().decode("utf-8").splitlines():
                    name, _sex, count_raw = line.split(",")
                    name = name.lower()
                    count = int(count_raw)
                    totals[name] += count
                    decade_counts[name][decade] += count
                    if year <= vintage_end:
                        vintage_counts[name] += count

    selected: set[str] = set()
    rule_hits = {
        "lifetime_popularity": 0,
        "historical_breadth": 0,
        "vintage_popularity": 0,
    }

    for name, total in totals.items():
        active_decades = sum(
            1 for decade, count in decade_counts[name].items() if count >= min_count_per_decade
        )
        reasons: list[str] = []
        if total >= min_total:
            reasons.append("lifetime_popularity")
        if active_decades >= min_decades:
            reasons.append("historical_breadth")
        if vintage_counts[name] >= min_vintage:
            reasons.append("vintage_popularity")
        if reasons:
            selected.add(name)
            for reason in reasons:
                rule_hits[reason] += 1

    metadata = {
        "candidate_count": len(totals),
        "selected_count": len(selected),
        "rule_hits": rule_hits,
        "min_total_selected": min(totals[name] for name in selected) if selected else 0,
        "max_total_unselected": max(
            (total for name, total in totals.items() if name not in selected),
            default=0,
        ),
    }
    return selected, metadata


def load_surnames(
    zip_path: Path,
    csv_file: str,
    count: int,
    excluded: set[str] | None = None,
) -> tuple[list[str], dict]:
    excluded = excluded or set()
    with zipfile.ZipFile(zip_path) as archive:
        with archive.open(csv_file) as handle:
            reader = csv.DictReader(line.decode("utf-8") for line in handle)
            rows = []
            for row in reader:
                rank = int(row["rank"])
                name = row["name"].strip().lower()
                if rank <= 0 or not name.isalpha():
                    continue
                rows.append(
                    {
                        "name": name,
                        "rank": rank,
                        "count": int(row["count"]),
                    }
                )

    rows.sort(key=lambda row: row["rank"])
    selected = []
    skipped = []
    for row in rows:
        if row["name"] in excluded:
            skipped.append(row)
            continue
        selected.append(row)
        if len(selected) >= count:
            break

    metadata = {
        "candidate_count": len(rows),
        "selected_count": len(selected),
        "skipped_as_offensive_slur": len(skipped),
        "lowest_rank": selected[-1]["rank"] if selected else None,
        "lowest_count": selected[-1]["count"] if selected else None,
    }
    return [row["name"] for row in selected], metadata


def collect_source_versions(
    wordlist_dir: Path,
    scowl_commit: str,
    ssa_zip: Path,
    census_zip: Path,
) -> SourceVersions:
    result = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=wordlist_dir,
        capture_output=True,
        text=True,
        check=True,
    )
    actual_commit = result.stdout.strip()
    if actual_commit != scowl_commit:
        raise RuntimeError(
            f"SCOWL commit mismatch: expected {scowl_commit}, found {actual_commit}"
        )
    return SourceVersions(
        scowl_commit=actual_commit,
        ssa_zip_bytes=ssa_zip.stat().st_size,
        census_zip_bytes=census_zip.stat().st_size,
    )
