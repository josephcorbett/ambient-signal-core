import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const PATHS = {
  version: path.join(REPO_ROOT, "core/version.json"),
  dictionary: path.join(REPO_ROOT, "core/dictionary/dictionary-v1.json"),
  dictionaryMeta: path.join(REPO_ROOT, "core/dictionary/dictionary-v1.meta.json"),
  vectors: path.join(REPO_ROOT, "core/vectors/test-vectors.json"),
  license: path.join(REPO_ROOT, "LICENSE"),
  thirdParty: path.join(REPO_ROOT, "THIRD_PARTY_NOTICES.md"),
  scowlCopyright: path.join(REPO_ROOT, "licenses/SCOWL-ESDB-Copyright.txt"),
  changelog: path.join(REPO_ROOT, "CHANGELOG.md"),
  algorithmDoc: path.join(REPO_ROOT, "docs/ALGORITHM.md"),
  packageJson: path.join(REPO_ROOT, "package.json"),
} as const;

export function sha256File(filePath: string): string {
  const digest = createHash("sha256");
  digest.update(readFileSync(filePath));
  return digest.digest("hex");
}

export function sha256Buffer(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

export function readJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

export function entriesSha256(
  entries: ReadonlyArray<{ id: number; value: string }>,
): string {
  const digest = createHash("sha256");
  for (const entry of entries) {
    digest.update(`${entry.id}\t${entry.value}\n`);
  }
  return digest.digest("hex");
}
