import { writeFileSync } from "node:fs";
import {
  ALGORITHM_VERSION,
  DOMAIN_SEPARATOR,
  selectDictionaryEntry,
  sha256Hex,
} from "../core/src/index.js";
import { loadCanonicalDictionary, loadDictionaryMeta, loadVersionManifest } from "./checks.js";
import { PATHS } from "./paths.js";
import { generatePcm, type TestVector, type TestVectorFile } from "./vectors.js";

const dictionary = loadCanonicalDictionary();
const meta = loadDictionaryMeta();
const manifest = loadVersionManifest();

if (manifest.algorithmVersion !== ALGORITHM_VERSION) {
  throw new Error(
    `version.json algorithmVersion ${manifest.algorithmVersion} != implementation ${ALGORITHM_VERSION}`,
  );
}

function fromHex(id: string, description: string, pcmHex: string): TestVector {
  const pcm = Buffer.from(pcmHex, "hex");
  const result = selectDictionaryEntry(new Uint8Array(pcm), dictionary);
  return {
    id,
    description,
    pcmHex,
    pcmSha256: sha256Hex(new Uint8Array(pcm)),
    dictionaryVersion: manifest.dictionaryVersion,
    dictionarySha256: meta.sha256,
    algorithmVersion: ALGORITHM_VERSION,
    dictionaryId: result.dictionaryId,
    value: result.value,
    hash: result.hash,
    rejectionCount: result.rejectionCount,
  };
}

function fromGeneration(
  id: string,
  description: string,
  generation: NonNullable<TestVector["generation"]>,
): TestVector {
  const pcm = generatePcm(generation);
  const result = selectDictionaryEntry(pcm, dictionary);
  return {
    id,
    description,
    generation,
    pcmSha256: sha256Hex(pcm),
    dictionaryVersion: manifest.dictionaryVersion,
    dictionarySha256: meta.sha256,
    algorithmVersion: ALGORITHM_VERSION,
    dictionaryId: result.dictionaryId,
    value: result.value,
    hash: result.hash,
    rejectionCount: result.rejectionCount,
  };
}

const vectors: TestVector[] = [
  fromHex("empty", "Zero-length PCM byte string", ""),
  fromHex("all-zero-16", "16 zero bytes", "00".repeat(16)),
  fromHex("sequential-16", "Bytes 0x00 through 0x0F", "000102030405060708090a0b0c0d0e0f"),
  fromHex(
    "ascii-label",
    "UTF-8 bytes of the ASCII string ambient-signal-test-vector-1",
    Buffer.from("ambient-signal-test-vector-1", "utf8").toString("hex"),
  ),
  fromHex("single-ff", "Single byte 0xFF", "ff"),
  fromGeneration("u8-affine-1024", "1024-byte deterministic pseudo-audio (unsigned 8-bit affine sequence)", {
    type: "u8-affine",
    length: 1024,
    multiplier: 17,
    addend: 31,
    modulus: 256,
  }),
  fromGeneration(
    "pcm16le-2048",
    "2048 little-endian signed 16-bit PCM samples (4096 bytes) from an affine integer sequence",
    {
      type: "pcm16le-affine",
      sampleCount: 2048,
      multiplier: 251,
      addend: 1021,
    },
  ),
  fromGeneration("all-zero-4096", "4096 zero bytes", {
    type: "u8-affine",
    length: 4096,
    multiplier: 0,
    addend: 0,
    modulus: 256,
  }),
];

const file: TestVectorFile = {
  algorithmVersion: ALGORITHM_VERSION,
  dictionaryVersion: manifest.dictionaryVersion,
  dictionarySha256: meta.sha256,
  domainSeparator: DOMAIN_SEPARATOR,
  vectors,
};

writeFileSync(PATHS.vectors, `${JSON.stringify(file, null, 2)}\n`);
console.log(`Wrote ${vectors.length} test vectors to ${PATHS.vectors}`);
for (const vector of vectors) {
  console.log(
    `  ${vector.id}: id=${vector.dictionaryId} value=${vector.value} rejections=${vector.rejectionCount} hash=${vector.hash}`,
  );
}
