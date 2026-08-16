import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALGORITHM_VERSION,
  DOMAIN_SEPARATOR,
  selectDictionaryEntry,
  sha256Hex,
} from "../src/index.js";
import { loadCanonicalDictionary, loadDictionaryMeta, loadVersionManifest } from "../../tools/checks.js";
import { PATHS, readJson } from "../../tools/paths.js";
import { materializePcm, type TestVectorFile } from "../../tools/vectors.js";

describe("official Algorithm 1.0.0 test vectors", () => {
  const file = readJson<TestVectorFile>(PATHS.vectors);
  const dictionary = loadCanonicalDictionary();
  const meta = loadDictionaryMeta();
  const manifest = loadVersionManifest();

  it("is pinned to the published dictionary and algorithm versions", () => {
    assert.equal(file.algorithmVersion, ALGORITHM_VERSION);
    assert.equal(file.algorithmVersion, manifest.algorithmVersion);
    assert.equal(file.dictionaryVersion, manifest.dictionaryVersion);
    assert.equal(file.dictionarySha256, meta.sha256);
    assert.equal(file.domainSeparator, DOMAIN_SEPARATOR);
    assert.ok(file.vectors.length >= 5);
  });

  for (const vector of file.vectors) {
    it(`matches vector ${vector.id}`, () => {
      const pcm = materializePcm(vector);
      const once = selectDictionaryEntry(pcm, dictionary);
      const twice = selectDictionaryEntry(pcm, dictionary);
      assert.deepEqual(once, twice);
      assert.equal(sha256Hex(pcm), vector.pcmSha256);
      assert.equal(once.hash, vector.hash);
      assert.equal(once.dictionaryId, vector.dictionaryId);
      assert.equal(once.value, vector.value);
      assert.equal(once.rejectionCount, vector.rejectionCount);
      assert.equal(dictionary.entries[once.dictionaryId]?.value, once.value);
    });
  }
});
