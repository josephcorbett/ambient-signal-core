/**
 * Algorithm 1.0.0 constants.
 *
 * DOMAIN_SEPARATOR is UTF-8 and has a fixed length. Combined with the fixed
 * 32-byte SHA-256 digest and 4-byte big-endian counter, rehash input framing
 * is unambiguous without length prefixes.
 */
export const ALGORITHM_VERSION = "1.0.0";
export const DOMAIN_SEPARATOR = "ambient-signal-select-v1";
export const RANGE = 1n << 256n;
export const MAX_REJECTION_COUNT = 1_000_000;
