import type { Dictionary, DictionaryEntry } from "./types.js";

export const ALLOWED_CATEGORIES = ["first_name", "surname", "vulgar", "word"] as const;

export const ALLOWED_DISPLAY_SENSITIVITY = ["explicit", "slur", "vulgar"] as const;

export interface DictionaryValidationIssue {
  code: string;
  message: string;
}

export interface DictionaryValidationResult {
  ok: boolean;
  entryCount: number;
  issues: DictionaryValidationIssue[];
}

function issue(code: string, message: string): DictionaryValidationIssue {
  return { code, message };
}

export function validateDictionaryStructure(
  dictionary: Dictionary,
): DictionaryValidationResult {
  const issues: DictionaryValidationIssue[] = [];
  const entries = dictionary.entries;

  if (!dictionary.metadata || typeof dictionary.metadata !== "object") {
    issues.push(issue("metadata", "missing metadata object"));
    return { ok: false, entryCount: 0, issues };
  }

  if (typeof dictionary.metadata.name !== "string" || dictionary.metadata.name.length === 0) {
    issues.push(issue("metadata.name", "metadata.name must be a non-empty string"));
  }
  if (typeof dictionary.metadata.version !== "string" || dictionary.metadata.version.length === 0) {
    issues.push(issue("metadata.version", "metadata.version must be a non-empty string"));
  }
  if (typeof dictionary.metadata.orderingRule !== "string") {
    issues.push(issue("metadata.orderingRule", "metadata.orderingRule must be a string"));
  }
  if (!Array.isArray(dictionary.metadata.sources) || dictionary.metadata.sources.length === 0) {
    issues.push(issue("metadata.sources", "metadata.sources must be a non-empty array"));
  }
  if (!Array.isArray(entries)) {
    issues.push(issue("entries", "entries must be an array"));
    return { ok: false, entryCount: 0, issues };
  }

  if (dictionary.metadata.entryCount !== entries.length) {
    issues.push(
      issue(
        "entryCount",
        `metadata.entryCount (${dictionary.metadata.entryCount}) does not match entries.length (${entries.length})`,
      ),
    );
  }

  const seenValues = new Map<string, number>();
  let previousValue: string | undefined;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i] as DictionaryEntry | undefined;
    if (!entry || typeof entry !== "object") {
      issues.push(issue("entry", `entry at index ${i} is missing`));
      continue;
    }
    if (entry.id !== i) {
      issues.push(
        issue("id.contiguous", `entry at index ${i} has id ${entry.id}; IDs must be contiguous from 0`),
      );
    }
    if (typeof entry.value !== "string" || entry.value.length === 0) {
      issues.push(issue("value", `entry ${i} has an empty or non-string value`));
      continue;
    }
    if (entry.value !== entry.value.toLowerCase()) {
      issues.push(issue("value.lowercase", `entry ${i} value is not lowercase: ${entry.value}`));
    }
    if (previousValue !== undefined && entry.value <= previousValue) {
      issues.push(
        issue(
          "ordering",
          `entries are not in strict alphabetical order at id ${i}: "${entry.value}" after "${previousValue}"`,
        ),
      );
    }
    previousValue = entry.value;

    const prior = seenValues.get(entry.value);
    if (prior !== undefined) {
      issues.push(
        issue("value.duplicate", `duplicate value "${entry.value}" at ids ${prior} and ${i}`),
      );
    } else {
      seenValues.set(entry.value, i);
    }

    if (!Array.isArray(entry.categories) || entry.categories.length === 0) {
      issues.push(issue("categories", `entry ${i} (${entry.value}) has no categories`));
      continue;
    }

    const categorySeen = new Set<string>();
    for (let c = 0; c < entry.categories.length; c += 1) {
      const category = entry.categories[c];
      if (typeof category !== "string") {
        issues.push(issue("categories.type", `entry ${i} has a non-string category`));
        continue;
      }
      if (!ALLOWED_CATEGORIES.includes(category as (typeof ALLOWED_CATEGORIES)[number])) {
        issues.push(
          issue("categories.unknown", `entry ${i} (${entry.value}) has unknown category "${category}"`),
        );
      }
      if (categorySeen.has(category)) {
        issues.push(
          issue("categories.duplicate", `entry ${i} (${entry.value}) repeats category "${category}"`),
        );
      }
      categorySeen.add(category);
      if (c > 0) {
        const prev = entry.categories[c - 1];
        if (typeof prev === "string" && category < prev) {
          issues.push(
            issue(
              "categories.order",
              `entry ${i} (${entry.value}) categories are not sorted: ${JSON.stringify(entry.categories)}`,
            ),
          );
          break;
        }
      }
    }

    if (entry.displaySensitivity !== undefined) {
      if (!Array.isArray(entry.displaySensitivity) || entry.displaySensitivity.length === 0) {
        issues.push(
          issue(
            "displaySensitivity.empty",
            `entry ${i} (${entry.value}) displaySensitivity must be a non-empty array when present`,
          ),
        );
      } else {
        const sensitivitySeen = new Set<string>();
        for (let s = 0; s < entry.displaySensitivity.length; s += 1) {
          const value = entry.displaySensitivity[s];
          if (typeof value !== "string") {
            issues.push(
              issue(
                "displaySensitivity.type",
                `entry ${i} (${entry.value}) has a non-string displaySensitivity value`,
              ),
            );
            continue;
          }
          if (
            !ALLOWED_DISPLAY_SENSITIVITY.includes(
              value as (typeof ALLOWED_DISPLAY_SENSITIVITY)[number],
            )
          ) {
            issues.push(
              issue(
                "displaySensitivity.unknown",
                `entry ${i} (${entry.value}) has unknown displaySensitivity "${value}"`,
              ),
            );
          }
          if (sensitivitySeen.has(value)) {
            issues.push(
              issue(
                "displaySensitivity.duplicate",
                `entry ${i} (${entry.value}) repeats displaySensitivity "${value}"`,
              ),
            );
          }
          sensitivitySeen.add(value);
          if (s > 0) {
            const prev = entry.displaySensitivity[s - 1];
            if (typeof prev === "string" && value < prev) {
              issues.push(
                issue(
                  "displaySensitivity.order",
                  `entry ${i} (${entry.value}) displaySensitivity is not sorted: ${JSON.stringify(entry.displaySensitivity)}`,
                ),
              );
              break;
            }
          }
        }
      }
    }
  }

  return {
    ok: issues.length === 0,
    entryCount: entries.length,
    issues,
  };
}
