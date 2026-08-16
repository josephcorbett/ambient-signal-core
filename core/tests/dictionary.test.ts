import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  ALLOWED_CATEGORIES,
  ALLOWED_DISPLAY_SENSITIVITY,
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
const DICTIONARY_1_1_0_ENTRIES_SHA256 =
  "464a57a9aded103042df71af9c8286776044a799a1e66d1c54466acdbddc35be";

describe("canonical dictionary 1.2.0", () => {
  const dictionary = readJson<Dictionary>(PATHS.dictionary);
  const meta = loadDictionaryMeta();
  const manifest = loadVersionManifest();

  it("passes structural validation including displaySensitivity", () => {
    assert.deepEqual([...ALLOWED_CATEGORIES], [
      "first_name",
      "surname",
      "vulgar",
      "word",
    ]);
    assert.deepEqual([...ALLOWED_DISPLAY_SENSITIVITY], ["explicit", "slur", "vulgar"]);
    const result = validateDictionaryStructure(dictionary);
    assert.equal(result.ok, true, result.issues.map((issue) => issue.message).join("\n"));
    assert.equal(result.entryCount, dictionary.entries.length);
  });

  it("matches published metadata and version manifest", () => {
    assert.equal(dictionary.metadata.version, "1.2.0");
    assert.equal(dictionary.metadata.version, manifest.dictionaryVersion);
    assert.equal(dictionary.metadata.entryCount, meta.entryCount);
    assert.equal(dictionary.entries.length, meta.entryCount);
    assert.equal(sha256File(PATHS.dictionary), meta.sha256);
    assert.equal(entriesSha256(dictionary.entries), meta.entriesSha256);
  });

  it("preserves Dictionary 1.1.0 ordered id/value selection space", () => {
    assert.equal(entriesSha256(dictionary.entries), DICTIONARY_1_1_0_ENTRIES_SHA256);
    const idValues = dictionary.entries.map((entry) => ({ id: entry.id, value: entry.value }));
    for (let i = 0; i < idValues.length; i += 1) {
      assert.equal(idValues[i]?.id, i);
      if (i > 0) {
        assert.ok((idValues[i]?.value ?? "") > (idValues[i - 1]?.value ?? ""));
      }
    }
  });

  it("uses contiguous zero-based IDs in alphabetical order", () => {
    assert.equal(dictionary.entries[0]?.id, 0);
    assert.equal(dictionary.entries.at(-1)?.id, dictionary.entries.length - 1);
  });

  it("classifies known vulgar, explicit, and slur entries", () => {
    const fuck = dictionary.entries.find((entry) => entry.value === "fuck");
    const blowjob = dictionary.entries.find((entry) => entry.value === "blowjob");
    const chink = dictionary.entries.find((entry) => entry.value === "chink");
    const hello = dictionary.entries.find((entry) => entry.value === "hello");
    assert.ok(fuck?.displaySensitivity?.includes("vulgar"));
    assert.deepEqual(blowjob?.displaySensitivity, ["explicit"]);
    assert.deepEqual(chink?.displaySensitivity, ["slur"]);
    assert.equal(hello?.displaySensitivity, undefined);
  });

  it("does not create duplicate selection slots for display-sensitive entries", () => {
    const seen = new Map<string, number>();
    for (const entry of dictionary.entries) {
      const prior = seen.get(entry.value);
      assert.equal(prior, undefined, `duplicate value ${entry.value} at ${prior} and ${entry.id}`);
      seen.set(entry.value, entry.id);
    }
    assert.equal(seen.size, dictionary.entries.length);
  });

  it("does not weight displaySensitivity during selection", () => {
    const hell = dictionary.entries.find((entry) => entry.value === "hell");
    assert.ok(hell);
    const withoutPresentation: Dictionary = {
      ...dictionary,
      entries: dictionary.entries.map((entry) => {
        if (entry.value !== "hell") {
          return entry;
        }
        const { displaySensitivity: _ignored, ...rest } = entry;
        return rest;
      }),
    };
    const pcm = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    const tagged = selectDictionaryEntry(pcm, dictionary);
    const untagged = selectDictionaryEntry(pcm, withoutPresentation);
    assert.deepEqual(tagged, untagged);
  });

  it("retains vulgar category compatibility from Dictionary 1.1.0", () => {
    const vulgarCount = dictionary.entries.filter((entry) =>
      entry.categories.includes("vulgar"),
    ).length;
    assert.equal(vulgarCount, 102);
  });
});

describe("Dictionary 1.0.0 preservation", () => {
  const preserved = readJson<Dictionary>(DICTIONARY_1_0_0_PATH);

  it("remains byte-stable as the released 1.0.0 entry set", () => {
    assert.equal(preserved.metadata.entryCount, DICTIONARY_1_0_0_META.entryCount);
    assert.equal(entriesSha256(preserved.entries), DICTIONARY_1_0_0_META.entriesSha256);
    assert.equal(preserved.metadata.version, "2.0.0-candidate");
  });
});

describe("dictionary artifact bytes", () => {
  it("is the committed file with dictionary version 1.2.0", () => {
    const raw = readFileSync(PATHS.dictionary);
    assert.equal(raw.subarray(raw.length - 1)[0], 10);
    assert.match(raw.toString("utf8", 0, 400), /"version": "1\.2\.0"/);
  });
});

describe("docs sync tooling", () => {
  it("docs:check passes on synchronized generated blocks", () => {
    execFileSync("npm", ["run", "docs:check"], {
      cwd: PATHS.packageJson.replace("/package.json", ""),
      stdio: "pipe",
    });
  });

  it("docs:check fails when a generated block drifts", () => {
    const readmePath = `${PATHS.packageJson.replace("/package.json", "")}/README.md`;
    const original = readFileSync(readmePath, "utf8");
    const drifted = original.replace("Dictionary SHA-256", "Dictionary SHA-256 (stale)");
    writeFileSync(readmePath, drifted);
    try {
      assert.throws(
        () =>
          execFileSync("npm", ["run", "docs:check"], {
            cwd: PATHS.packageJson.replace("/package.json", ""),
            stdio: "pipe",
          }),
        /Command failed/,
      );
    } finally {
      writeFileSync(readmePath, original);
    }
  });
});
