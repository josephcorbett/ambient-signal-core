import { createHash } from "node:crypto";

export function sha256(data: Uint8Array): Uint8Array {
  return new Uint8Array(createHash("sha256").update(data).digest());
}

export function sha256Hex(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function bytesToHex(data: Uint8Array): string {
  return Buffer.from(data).toString("hex");
}

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error("hex string must have even length");
  }
  if (hex.length === 0) {
    return new Uint8Array();
  }
  if (!/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error("hex string contains non-hex characters");
  }
  return Uint8Array.from(Buffer.from(hex, "hex"));
}

export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function encodeUint32Be(value: number): Uint8Array {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new Error(`uint32 counter out of range: ${value}`);
  }
  return Uint8Array.from([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

/** Interpret a 32-byte SHA-256 digest as an unsigned big-endian 256-bit integer. */
export function digestToUint256(digest: Uint8Array): bigint {
  if (digest.length !== 32) {
    throw new Error(`expected 32-byte digest, got ${digest.length}`);
  }
  let value = 0n;
  for (const byte of digest) {
    value = (value << 8n) + BigInt(byte);
  }
  return value;
}
