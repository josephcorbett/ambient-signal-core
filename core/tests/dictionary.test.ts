import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { validateDictionaryStructure, type Dictionary } from "../src/index.js";
import { entriesSha256, PATHS, readJson, sha256File } from "../../tools/paths.js";
import { loadDictionaryMeta, loadVersionManifest } from "../../tools/checks.js";

describe("canonical dictionary 1.0.0", () => {
  const dictionary = readJson<Dictionary>(PATHS.dictionary);
  const meta = loadDictionaryMeta();
  const manifest = loadVersionManifest();

  it("passes structural validation", () => {
    const result = validateDictionaryStructure(dictionary);
    assert.equal(result.ok, true, result.issues.map((issue) => issue.message).join("\n"));
    assert.equal(result.entryCount, dictionary.entries.length);
  });

  it("matches published metadata and version manifest", () => {
    assert.equal(dictionary.metadata.version, "1.0.0");
    assert.equal(dictionary.metadata.version, manifest.dictionaryVersion);
    assert.equal(dictionary.metadata.entryCount, meta.entryCount);
    assert.equal(dictionary.entries.length, meta.entryCount);
    assert.equal(sha256File(PATHS.dictionary), meta.sha256);
    assert.equal(entriesSha256(dictionary.entries), meta.entriesSha256);
  });

  it("uses contiguous zero-based IDs in alphabetical order", () => {
    assert.equal(dictionary.entries[0]?.id, 0);
    assert.equal(dictionary.entries.at(-1)?.id, dictionary.entries.length - 1);
    for (let i = 0; i < dictionary.entries.length; i += 1) {
      const entry = dictionary.entries[i];
      assert.ok(entry);
      assert.equal(entry.id, i);
      if (i > 0) {
        const previous = dictionary.entries[i - 1];
        assert.ok(previous);
        assert.ok(entry.value > previous.value);
      }
    }
  });

  it("contains unique lowercase values", () => {
    const seen = new Set<string>();
    for (const entry of dictionary.entries) {
      assert.equal(entry.value, entry.value.toLowerCase());
      assert.equal(seen.has(entry.value), false);
      seen.add(entry.value);
    }
    assert.equal(seen.size, dictionary.entries.length);
  });

  it("does not duplicate entries across categories", () => {
    for (const entry of dictionary.entries) {
      assert.equal(entry.categories.length, new Set(entry.categories).size);
    }
  });

  it("is the committed file bytes, not a reformatted object", () => {
    const raw = readFileSync(PATHS.dictionary);
    assert.equal(raw.subarray(raw.length - 1)[0], 10);
    assert.equal(dictionary.metadata.version, "1.0.0");
    assert.match(raw.toString("utf8", 0, 400), /"version": "1\.0\.0"/);
  });
});
