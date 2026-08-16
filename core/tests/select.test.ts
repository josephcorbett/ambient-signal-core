import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALGORITHM_VERSION,
  DOMAIN_SEPARATOR,
  RANGE,
  digestToUint256,
  encodeUint32Be,
  rehashDigest,
  rejectionLimit,
  selectDictionaryEntry,
  sha256,
  sha256Hex,
  tryMapUint256,
  type Dictionary,
  type DictionaryEntry,
} from "../src/index.js";

function entry(id: number, value: string, categories: string[] = ["word"]): DictionaryEntry {
  return { id, value, categories };
}

function dictionary(values: string[], categories?: string[][]): Dictionary {
  return {
    metadata: {
      name: "test",
      version: "1.0.0",
      entryCount: values.length,
      orderingRule: "normalized_alphabetical",
      sources: [
        {
          id: "test",
          name: "test",
          url: "https://example.test",
          license: "test",
        },
      ],
    },
    entries: values.map((value, id) => entry(id, value, categories?.[id] ?? ["word"])),
  };
}

describe("Algorithm 1.0.0 primitives", () => {
  it("uses the documented domain separator and version", () => {
    assert.equal(ALGORITHM_VERSION, "1.0.0");
    assert.equal(DOMAIN_SEPARATOR, "ambient-signal-select-v1");
    assert.equal(new TextEncoder().encode(DOMAIN_SEPARATOR).length, 24);
  });

  it("encodes counters as 4-byte big-endian integers", () => {
    assert.deepEqual(Array.from(encodeUint32Be(0)), [0, 0, 0, 0]);
    assert.deepEqual(Array.from(encodeUint32Be(1)), [0, 0, 0, 1]);
    assert.deepEqual(Array.from(encodeUint32Be(256)), [0, 0, 1, 0]);
    assert.deepEqual(Array.from(encodeUint32Be(0x01020304)), [1, 2, 3, 4]);
  });

  it("interprets digests as unsigned big-endian 256-bit integers", () => {
    const bytes = new Uint8Array(32);
    bytes[31] = 1;
    assert.equal(digestToUint256(bytes), 1n);
    bytes[30] = 1;
    assert.equal(digestToUint256(bytes), 256n + 1n);
  });

  it("computes LIMIT = floor(2^256 / N) * N", () => {
    const n = 3n;
    const limit = rejectionLimit(n);
    assert.equal(limit, (RANGE / n) * n);
    assert.equal(RANGE - limit, RANGE % n);
    assert.ok(limit % n === 0n);
    assert.ok(limit < RANGE);
  });

  it("rejects hashes in the biased remainder region", () => {
    const n = 3n;
    const limit = rejectionLimit(n);
    assert.equal(tryMapUint256(0n, n, limit), 0);
    assert.equal(tryMapUint256(limit - 1n, n, limit), Number((limit - 1n) % n));
    assert.equal(tryMapUint256(limit, n, limit), null);
    assert.equal(tryMapUint256(RANGE - 1n, n, limit), null);
  });

  it("uses domain-separated rehash framing", () => {
    const h0 = sha256(new Uint8Array([1, 2, 3]));
    const digest = rehashDigest(h0, 1);
    assert.equal(digest.length, 32);
    const again = rehashDigest(h0, 1);
    assert.deepEqual(Array.from(digest), Array.from(again));
    const next = rehashDigest(h0, 2);
    assert.notDeepEqual(Array.from(digest), Array.from(next));
  });
});

describe("selectDictionaryEntry", () => {
  const dict = dictionary(["alpha", "bravo", "charlie"]);

  it("is deterministic for the same PCM bytes", () => {
    const pcm = new Uint8Array([9, 8, 7, 6, 5]);
    const a = selectDictionaryEntry(pcm, dict);
    const b = selectDictionaryEntry(pcm, dict);
    assert.deepEqual(a, b);
    assert.equal(a.hash, sha256Hex(pcm));
  });

  it("ignores category metadata", () => {
    const pcm = new Uint8Array([42, 42, 42]);
    const weighted = dictionary(
      ["alpha", "bravo", "charlie"],
      [["word"], ["first_name", "surname", "word"], ["word"]],
    );
    const plain = dictionary(["alpha", "bravo", "charlie"]);
    assert.deepEqual(
      selectDictionaryEntry(pcm, weighted),
      selectDictionaryEntry(pcm, plain),
    );
  });

  it("does not use entry values except as the returned payload", () => {
    const pcm = new Uint8Array([0, 1, 2, 3]);
    const first = selectDictionaryEntry(pcm, dictionary(["alpha", "bravo", "charlie"]));
    const renamed = selectDictionaryEntry(pcm, dictionary(["one", "two", "three"]));
    assert.equal(first.dictionaryId, renamed.dictionaryId);
    assert.equal(first.rejectionCount, renamed.rejectionCount);
    assert.equal(first.hash, renamed.hash);
    assert.notEqual(first.value, renamed.value);
  });

  it("maps empty PCM with a defined SHA-256", () => {
    const result = selectDictionaryEntry(new Uint8Array(), dict);
    assert.equal(result.hash, sha256Hex(new Uint8Array()));
    assert.equal(result.hash, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    assert.ok(result.dictionaryId >= 0 && result.dictionaryId < dict.entries.length);
  });

  it("throws when the dictionary is empty", () => {
    assert.throws(() => selectDictionaryEntry(new Uint8Array([1]), dictionary([])));
  });
});
