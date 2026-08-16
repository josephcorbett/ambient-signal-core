import {
  ALGORITHM_VERSION,
  DOMAIN_SEPARATOR,
  MAX_REJECTION_COUNT,
  RANGE,
} from "./constants.js";
import {
  concatBytes,
  digestToUint256,
  encodeUint32Be,
  sha256,
  sha256Hex,
} from "./hash.js";
import type { Dictionary, SelectionResult } from "./types.js";

export { ALGORITHM_VERSION, DOMAIN_SEPARATOR, RANGE };

export function rejectionLimit(entryCount: bigint): bigint {
  if (entryCount <= 0n) {
    throw new Error("dictionary must contain at least one entry");
  }
  return (RANGE / entryCount) * entryCount;
}

/**
 * Map a 256-bit hash onto [0, entryCount) with rejection sampling.
 * Returns null when the hash falls in the biased remainder region.
 */
export function tryMapUint256(
  hashValue: bigint,
  entryCount: bigint,
  limit: bigint,
): number | null {
  if (hashValue < limit) {
    return Number(hashValue % entryCount);
  }
  return null;
}

/**
 * Rehash input for attempt n >= 1:
 *   SHA-256( UTF8(DOMAIN_SEPARATOR) || h0 || uint32be(n) )
 *
 * h0 is the SHA-256 of the original PCM bytes (32 bytes).
 * n is a 32-bit unsigned big-endian counter. Attempt 0 uses h0 itself.
 */
export function rehashDigest(h0: Uint8Array, counter: number): Uint8Array {
  const separator = new TextEncoder().encode(DOMAIN_SEPARATOR);
  return sha256(concatBytes([separator, h0, encodeUint32Be(counter)]));
}

/**
 * Ambient Signal Algorithm 1.0.0.
 *
 * Input is canonical raw PCM bytes only. Categories, timestamps, device
 * identifiers, question text, and any other metadata are ignored.
 */
export function selectDictionaryEntry(
  pcmBytes: Uint8Array,
  dictionary: Dictionary,
): SelectionResult {
  const entryCount = dictionary.entries.length;
  if (entryCount === 0) {
    throw new Error("dictionary must contain at least one entry");
  }
  if (dictionary.metadata.entryCount !== entryCount) {
    throw new Error(
      `dictionary metadata.entryCount (${dictionary.metadata.entryCount}) does not match entries.length (${entryCount})`,
    );
  }

  const n = BigInt(entryCount);
  const limit = rejectionLimit(n);
  const h0 = sha256(pcmBytes);
  const hash = sha256Hex(pcmBytes);

  let digest = h0;
  let rejectionCount = 0;

  while (rejectionCount <= MAX_REJECTION_COUNT) {
    const hashValue = digestToUint256(digest);
    const index = tryMapUint256(hashValue, n, limit);
    if (index !== null) {
      const entry = dictionary.entries[index];
      if (entry === undefined) {
        throw new Error(`dictionary missing entry at index ${index}`);
      }
      if (entry.id !== index) {
        throw new Error(
          `dictionary IDs are not aligned with array index at ${index} (found id ${entry.id})`,
        );
      }
      return {
        dictionaryId: entry.id,
        value: entry.value,
        hash,
        rejectionCount,
      };
    }
    rejectionCount += 1;
    digest = rehashDigest(h0, rejectionCount);
  }

  throw new Error(
    `rejection sampling exceeded ${MAX_REJECTION_COUNT} attempts for algorithm ${ALGORITHM_VERSION}`,
  );
}
