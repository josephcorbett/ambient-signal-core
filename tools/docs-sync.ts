import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ALLOWED_CATEGORIES,
  ALLOWED_DISPLAY_SENSITIVITY,
  type Dictionary,
} from "../core/src/index.js";
import { loadDictionaryMeta, loadVersionManifest } from "./checks.js";
import { PATHS, REPO_ROOT, readJson } from "./paths.js";

const MARKER_START = "<!-- GENERATED:CURRENT_RELEASE:START -->";
const MARKER_END = "<!-- GENERATED:CURRENT_RELEASE:END -->";

export interface GeneratedReleaseFacts {
  coreVersion: string;
  dictionaryVersion: string;
  algorithmVersion: string;
  entryCount: string;
  dictionarySha256: string;
  entriesSha256: string;
  categories: string;
  displaySensitivityValues: string;
  canonicalDictionaryPath: string;
}

export function loadGeneratedReleaseFacts(): GeneratedReleaseFacts {
  const manifest = loadVersionManifest();
  const meta = loadDictionaryMeta();
  return {
    coreVersion: manifest.coreVersion,
    dictionaryVersion: manifest.dictionaryVersion,
    algorithmVersion: manifest.algorithmVersion,
    entryCount: meta.entryCount.toLocaleString("en-US"),
    dictionarySha256: meta.sha256,
    entriesSha256: meta.entriesSha256,
    categories: [...ALLOWED_CATEGORIES].map((value) => `\`${value}\``).join(", "),
    displaySensitivityValues: [...ALLOWED_DISPLAY_SENSITIVITY]
      .map((value) => `\`${value}\``)
      .join(", "),
    canonicalDictionaryPath: "core/dictionary/dictionary-v1.json",
  };
}

export function renderGeneratedReleaseBlock(facts: GeneratedReleaseFacts): string {
  return `${MARKER_START}
| Field | Value |
| --- | --- |
| \`coreVersion\` | ${facts.coreVersion} |
| \`dictionaryVersion\` | ${facts.dictionaryVersion} |
| \`algorithmVersion\` | ${facts.algorithmVersion} |
| Entry count | ${facts.entryCount} |
| Dictionary SHA-256 | \`${facts.dictionarySha256}\` |
| entriesSha256 | \`${facts.entriesSha256}\` |
| Categories | ${facts.categories} |
| displaySensitivity | ${facts.displaySensitivityValues} |
| Canonical dictionary | [\`${facts.canonicalDictionaryPath}\`](${facts.canonicalDictionaryPath}) |
${MARKER_END}`;
}

function replaceGeneratedBlock(content: string, block: string): string {
  const start = content.indexOf(MARKER_START);
  const end = content.indexOf(MARKER_END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Missing GENERATED:CURRENT_RELEASE markers");
  }
  const after = end + MARKER_END.length;
  return `${content.slice(0, start)}${block}${content.slice(after)}`;
}

function syncFile(relativePath: string, block: string): boolean {
  const filePath = path.join(REPO_ROOT, relativePath);
  const content = readFileSync(filePath, "utf8");
  const next = replaceGeneratedBlock(content, block);
  if (next === content) {
    return false;
  }
  writeFileSync(filePath, next);
  return true;
}

export function syncGeneratedDocs(): string[] {
  const facts = loadGeneratedReleaseFacts();
  const block = renderGeneratedReleaseBlock(facts);
  const updated: string[] = [];
  for (const relativePath of ["README.md", "docs/DICTIONARY.md"]) {
    if (syncFile(relativePath, block)) {
      updated.push(relativePath);
    }
  }
  return updated;
}

export function checkGeneratedDocs(): { ok: boolean; issues: string[] } {
  const facts = loadGeneratedReleaseFacts();
  const expected = renderGeneratedReleaseBlock(facts);
  const issues: string[] = [];
  for (const relativePath of ["README.md", "docs/DICTIONARY.md"]) {
    const content = readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
    if (!content.includes(expected)) {
      issues.push(`${relativePath} generated block is out of date`);
    }
  }
  const dictionary = readJson<Dictionary>(PATHS.dictionary);
  if (dictionary.metadata.version !== facts.dictionaryVersion) {
    issues.push(
      `dictionary metadata.version ${dictionary.metadata.version} != manifest ${facts.dictionaryVersion}`,
    );
  }
  return { ok: issues.length === 0, issues };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const updated = syncGeneratedDocs();
  if (updated.length === 0) {
    console.log("Generated documentation blocks are already up to date.");
  } else {
    console.log(`Updated generated blocks in: ${updated.join(", ")}`);
  }
}
