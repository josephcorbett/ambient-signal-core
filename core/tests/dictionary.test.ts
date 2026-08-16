import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  ALLOWED_CATEGORIES,
  selectDictionaryEntry,
  validateDictionaryStructure,
  type Dictionary,
} from "../src/index.js";
import { entriesSha256, PATHS, readJson, sha256File } from "../../tools/paths.js";
import { loadDictionaryMeta, loadVersionManifest } from "../../tools/checks.js";

const DICTIONARY_1_0_0_PATH = "audit/candidate-2/dictionary-candidate-2.json";
const DICTIONARY_1_0_0_META = {
  entryCount: 93096,
  sha256: "51e17bfed6c5b5db868554fc7e9cb9f668a75d9390309af93d3bc433172eabb4",
  entriesSha256: "490b9bbfe1aeda56a890e88b991b151fa6c6f72c9299e50f038cd13f8cd4f8e2",
};

describe("canonical dictionary 1.1.0", () => {
  const dictionary = readJson<Dictionary>(PATHS.dictionary);
  const meta = loadDictionaryMeta();
  const manifest = loadVersionManifest();

  it("passes structural validation including vulgar category", () => {
    assert.deepEqual([...ALLOWED_CATEGORIES], [
      "first_name",
      "surname",
      "vulgar",
      "word",
    ]);
    const result = validateDictionaryStructure(dictionary);
    assert.equal(result.ok, true, result.issues.map((issue) => issue.message).join("\n"));
    assert.equal(result.entryCount, dictionary.entries.length);
  });

  it("matches published metadata and version manifest", () => {
    assert.equal(dictionary.metadata.version, "1.1.0");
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

  it("retags an existing word with vulgar without adding a second slot", () => {
    const hellEntries = dictionary.entries.filter((entry) => entry.value === "hell");
    assert.equal(hellEntries.length, 1);
    assert.deepEqual(hellEntries[0]?.categories, ["vulgar", "word"]);
  });

  it("adds a new vulgar supplemental word as a single entry", () => {
    const added = dictionary.entries.filter((entry) => entry.value === "douchebag");
    assert.equal(added.length, 1);
    assert.deepEqual(added[0]?.categories, ["vulgar", "word"]);
  });

  it("does not weight vulgar category during selection", () => {
    const hell = dictionary.entries.find((entry) => entry.value === "hell");
    assert.ok(hell);
    const withoutVulgar: Dictionary = {
      ...dictionary,
      entries: dictionary.entries.map((entry) =>
        entry.value === "hell"
          ? { ...entry, categories: entry.categories.filter((c) => c !== "vulgar") }
          : entry,
      ),
    };
    const pcm = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    const tagged = selectDictionaryEntry(pcm, dictionary);
    const untagged = selectDictionaryEntry(pcm, withoutVulgar);
    assert.deepEqual(tagged, untagged);
  });

  it("can find vulgar entries by canonical value", () => {
    const fuck = dictionary.entries.find((entry) => entry.value === "fuck");
    assert.ok(fuck);
    assert.ok(fuck.categories.includes("vulgar"));
  });
});

describe("Dictionary 1.0.0 preservation", () => {
  const preserved = readJson<Dictionary>(DICTIONARY_1_0_0_PATH);

  it("remains byte-stable as the released 1.0.0 entry set", () => {
    assert.equal(preserved.metadata.entryCount, DICTIONARY_1_0_0_META.entryCount);
    assert.equal(entriesSha256(preserved.entries), DICTIONARY_1_0_0_META.entriesSha256);
    assert.equal(preserved.metadata.version, "2.0.0-candidate");
  });

  it("has no vulgar category tags in the preserved artifact", () => {
    for (const entry of preserved.entries) {
      assert.equal(entry.categories.includes("vulgar"), false);
    }
  });
});

describe("dictionary artifact bytes", () => {
  it("is the committed file with dictionary version 1.1.0", () => {
    const raw = readFileSync(PATHS.dictionary);
    assert.equal(raw.subarray(raw.length - 1)[0], 10);
    assert.match(raw.toString("utf8", 0, 400), /"version": "1\.1\.0"/);
  });
});
