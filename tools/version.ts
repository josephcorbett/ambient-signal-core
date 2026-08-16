import { readFileSync, writeFileSync } from "node:fs";
import { loadDictionaryMeta, loadVersionManifest } from "./checks.js";
import { PATHS, readJson } from "./paths.js";

const KIND = process.argv[2];
const VALUE = process.argv[3];
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

if (KIND !== "core" && KIND !== "dictionary" && KIND !== "algorithm") {
  console.error("Usage: tsx tools/version.ts <core|dictionary|algorithm> <x.y.z>");
  process.exit(1);
}
if (!VALUE || !SEMVER.test(VALUE)) {
  console.error("Version must be a dotted semantic version such as 1.0.1");
  process.exit(1);
}

const field =
  KIND === "core" ? "coreVersion" : KIND === "dictionary" ? "dictionaryVersion" : "algorithmVersion";

const manifest = loadVersionManifest();
manifest[field] = VALUE;
writeFileSync(PATHS.version, `${JSON.stringify(manifest, null, 2)}\n`);

if (KIND === "core") {
  const pkg = readJson<Record<string, unknown>>(PATHS.packageJson);
  pkg.version = VALUE;
  writeFileSync(PATHS.packageJson, `${JSON.stringify(pkg, null, 2)}\n`);
}

const meta = loadDictionaryMeta();
if (KIND === "core") {
  meta.coreVersion = VALUE;
}
if (KIND === "dictionary") {
  meta.dictionaryVersion = VALUE;
}
if (KIND === "algorithm") {
  meta.algorithmVersion = VALUE;
}
writeFileSync(PATHS.dictionaryMeta, `${JSON.stringify(meta, null, 2)}\n`);

if (KIND === "dictionary") {
  const dictionary = readJson<{ metadata: { version: string } }>(PATHS.dictionary);
  if (dictionary.metadata.version !== VALUE) {
    console.warn(
      `dictionary-v1.json metadata.version is still ${dictionary.metadata.version}.`,
    );
    console.warn(
      "Update dictionary-builder/config.yaml and rebuild, or otherwise rewrite metadata.version without changing entries. release:check will fail until they match.",
    );
  }
}

if (KIND === "algorithm") {
  console.warn(
    "Also update ALGORITHM_VERSION in core/src/constants.ts and regenerate test vectors if behavior changed.",
  );
}

const changelog = readFileSync(PATHS.changelog, "utf8");
if (KIND === "core" && !changelog.includes(VALUE)) {
  console.warn(`CHANGELOG.md does not mention ${VALUE}; update it before release.`);
}

console.log(`Updated ${field} -> ${VALUE}`);
console.log(JSON.stringify(manifest, null, 2));
