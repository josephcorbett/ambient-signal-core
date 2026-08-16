import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  hexToBytes,
  selectDictionaryEntry,
  sha256Hex,
  type Dictionary,
  type SelectionResult,
} from "../core/src/index.js";
import { loadCanonicalDictionary, loadVersionManifest, printResults, check, type CheckResult } from "./checks.js";
import { PATHS, readJson } from "./paths.js";

export interface GeneratedBytes {
  type: "u8-affine";
  length: number;
  multiplier: number;
  addend: number;
  modulus: number;
}

export interface PackedPcm16 {
  type: "pcm16le-affine";
  sampleCount: number;
  multiplier: number;
  addend: number;
}

export type VectorGeneration = GeneratedBytes | PackedPcm16;

export interface TestVector {
  id: string;
  description: string;
  pcmHex?: string;
  generation?: VectorGeneration;
  pcmSha256: string;
  dictionaryVersion: string;
  dictionarySha256: string;
  algorithmVersion: string;
  dictionaryId: number;
  value: string;
  hash: string;
  rejectionCount: number;
}

export interface TestVectorFile {
  algorithmVersion: string;
  dictionaryVersion: string;
  dictionarySha256: string;
  domainSeparator: string;
  vectors: TestVector[];
}

export function materializePcm(vector: TestVector): Uint8Array {
  if (vector.generation) {
    return generatePcm(vector.generation);
  }
  if (vector.pcmHex !== undefined) {
    return hexToBytes(vector.pcmHex);
  }
  throw new Error(`test vector ${vector.id} has neither pcmHex nor generation`);
}

export function generatePcm(spec: VectorGeneration): Uint8Array {
  if (spec.type === "u8-affine") {
    const bytes = new Uint8Array(spec.length);
    for (let i = 0; i < spec.length; i += 1) {
      bytes[i] = (i * spec.multiplier + spec.addend) % spec.modulus;
    }
    return bytes;
  }
  const bytes = new Uint8Array(spec.sampleCount * 2);
  for (let i = 0; i < spec.sampleCount; i += 1) {
    const sample = (i * spec.multiplier + spec.addend) & 0xffff;
    bytes[i * 2] = sample & 0xff;
    bytes[i * 2 + 1] = (sample >>> 8) & 0xff;
  }
  return bytes;
}

export function verifyVector(
  dictionary: Dictionary,
  vector: TestVector,
  expectedDictionarySha256: string,
): CheckResult[] {
  const pcm = materializePcm(vector);
  const pcmHash = sha256Hex(pcm);
  const result: SelectionResult = selectDictionaryEntry(pcm, dictionary);
  const results: CheckResult[] = [];
  results.push(
    check(
      `${vector.id}.pcmSha256`,
      pcmHash === vector.pcmSha256,
      pcmHash === vector.pcmSha256 ? pcmHash : `${pcmHash} != ${vector.pcmSha256}`,
    ),
  );
  results.push(
    check(
      `${vector.id}.hash`,
      result.hash === vector.hash && result.hash === pcmHash,
      result.hash,
    ),
  );
  results.push(
    check(
      `${vector.id}.dictionaryId`,
      result.dictionaryId === vector.dictionaryId,
      `${result.dictionaryId} / expected ${vector.dictionaryId}`,
    ),
  );
  results.push(
    check(
      `${vector.id}.value`,
      result.value === vector.value,
      `${result.value} / expected ${vector.value}`,
    ),
  );
  results.push(
    check(
      `${vector.id}.rejectionCount`,
      result.rejectionCount === vector.rejectionCount,
      String(result.rejectionCount),
    ),
  );
  results.push(
    check(
      `${vector.id}.dictionarySha256`,
      vector.dictionarySha256 === expectedDictionarySha256,
      vector.dictionarySha256,
    ),
  );
  return results;
}

export function verifyTestVectors(): CheckResult[] {
  const dictionary = loadCanonicalDictionary();
  const file = readJson<TestVectorFile>(PATHS.vectors);
  const dictionarySha256 = createHash("sha256")
    .update(readFileSync(PATHS.dictionary))
    .digest("hex");
  const manifest = loadVersionManifest();
  const results: CheckResult[] = [
    check(
      "vectors.algorithmVersion",
      file.algorithmVersion === manifest.algorithmVersion,
      file.algorithmVersion,
    ),
    check(
      "vectors.dictionaryVersion",
      file.dictionaryVersion === manifest.dictionaryVersion,
      file.dictionaryVersion,
    ),
    check(
      "vectors.dictionarySha256",
      file.dictionarySha256 === dictionarySha256,
      file.dictionarySha256,
    ),
    check("vectors.count", file.vectors.length > 0, `${file.vectors.length} vectors`),
  ];
  for (const vector of file.vectors) {
    results.push(...verifyVector(dictionary, vector, dictionarySha256));
  }
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ok = printResults("Test vector verification", verifyTestVectors());
  if (!ok) {
    process.exit(1);
  }
  console.log("Test vectors passed.");
}
