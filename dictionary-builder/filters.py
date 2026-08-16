"""Reusable filtering helpers for dictionary candidates."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable


@dataclass
class RejectionRecord:
    value: str
    reason: str
    source: str = "english"


@dataclass
class FilterStats:
    accepted: set[str] = field(default_factory=set)
    rejections: list[RejectionRecord] = field(default_factory=list)

    def reject(self, value: str, reason: str, source: str = "english") -> None:
        self.rejections.append(RejectionRecord(value=value, reason=reason, source=source))

    @property
    def rejected_counts(self) -> dict[str, int]:
        counts: dict[str, int] = {}
        for record in self.rejections:
            counts[record.reason] = counts.get(record.reason, 0) + 1
        return counts


def load_contractions(path: Path) -> set[str]:
    return {
        line.strip().lower()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.startswith("#")
    }


def normalize_token(value: str) -> str:
    return value.strip().lower()


def filter_english_word(
    raw_value: str,
    *,
    min_length: int,
    pattern: re.Pattern[str],
    contractions: set[str],
    exclude_uppercase_acronyms: bool,
    exclude_apostrophes: bool,
    exclude_contractions: bool,
    stats: FilterStats | None = None,
) -> str | None:
    original = raw_value.strip()
    if not original:
        if stats:
            stats.reject(original, "empty")
        return None

    if exclude_uppercase_acronyms and original.isupper() and len(original) >= 2:
        if stats:
            stats.reject(original, "acronym")
        return None

    normalized = normalize_token(original)

    if len(normalized) < min_length:
        if stats:
            stats.reject(original, "single_letter")
        return None

    if exclude_apostrophes and "'" in normalized:
        if stats:
            stats.reject(original, "possessive_or_apostrophe")
        return None

    if not pattern.fullmatch(normalized):
        if stats:
            stats.reject(original, "malformed_token")
        return None

    if exclude_contractions and normalized in contractions:
        if stats:
            stats.reject(original, "contraction")
        return None

    if stats is not None:
        stats.accepted.add(normalized)
    return normalized


def filter_name_token(
    raw_value: str,
    *,
    min_length: int,
    pattern: re.Pattern[str],
    stats: FilterStats | None = None,
    source: str,
) -> str | None:
    normalized = normalize_token(raw_value)
    if len(normalized) < min_length:
        if stats:
            stats.reject(raw_value, "too_short", source=source)
        return None
    if not pattern.fullmatch(normalized):
        if stats:
            stats.reject(raw_value, "malformed_token", source=source)
        return None
    if stats is not None:
        stats.accepted.add(normalized)
    return normalized


def deterministic_sample(
    values: Iterable[str],
    *,
    seed: int,
    size: int,
) -> list[str]:
    import random

    items = sorted(set(values))
    rng = random.Random(seed)
    if len(items) <= size:
        return items
    return sorted(rng.sample(items, size))
