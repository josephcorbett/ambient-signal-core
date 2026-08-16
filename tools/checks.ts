import { existsSync } from "node:fs";
import {
  validateDictionaryStructure,
  type Dictionary,
  type VersionManifest,
} from "../core/src/index.js";
import { entriesSha256, PATHS, readJson, sha256File } from "./paths.js";

export interface DictionaryMeta {
  name: string;
  dictionaryVersion: string;
  entryCount: number;
  sha256: string;
  entriesSha256: string;
  algorithmVersion: string;
  coreVersion: string;
  orderingRule: string;
  idBase: number;
}

export interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

export function check(name: string, ok: boolean, detail: string): CheckResult {
  return { name, ok, detail };
}

export function loadCanonicalDictionary(): Dictionary {
  return readJson<Dictionary>(PATHS.dictionary);
}

export function loadVersionManifest(): VersionManifest {
  return readJson<VersionManifest>(PATHS.version);
}

export function loadDictionaryMeta(): DictionaryMeta {
  return readJson<DictionaryMeta>(PATHS.dictionaryMeta);
}

export function validateVersionManifest(manifest: VersionManifest): CheckResult[] {
  const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
  const fields: Array<keyof VersionManifest> = [
    "coreVersion",
    "dictionaryVersion",
    "algorithmVersion",
  ];
  return fields.map((field) => {
    const value = manifest[field];
    return check(
      `version.${field}`,
      typeof value === "string" && semver.test(value),
      typeof value === "string" ? value : `invalid: ${String(value)}`,
    );
  });
}

export function validateCanonicalDictionary(): CheckResult[] {
  const results: CheckResult[] = [];
  const dictionary = loadCanonicalDictionary();
  const manifest = loadVersionManifest();
  const meta = loadDictionaryMeta();
  const fileSha = sha256File(PATHS.dictionary);
  const contentSha = entriesSha256(dictionary.entries);
  const structural = validateDictionaryStructure(dictionary);

  results.push(
    check(
      "dictionary.json.parse",
      true,
      `${structural.entryCount} entries`,
    ),
  );
  results.push(
    check(
      "dictionary.structure",
      structural.ok,
      structural.ok
        ? "IDs, values, categories, and ordering are valid"
        : structural.issues
            .slice(0, 8)
            .map((item) => `${item.code}: ${item.message}`)
            .join("; "),
    ),
  );
  results.push(
    check(
      "dictionary.version.manifest",
      dictionary.metadata.version === manifest.dictionaryVersion,
      `dictionary ${dictionary.metadata.version} / manifest ${manifest.dictionaryVersion}`,
    ),
  );
  results.push(
    check(
      "dictionary.version.meta",
      dictionary.metadata.version === meta.dictionaryVersion,
      `dictionary ${dictionary.metadata.version} / meta ${meta.dictionaryVersion}`,
    ),
  );
  results.push(
    check(
      "dictionary.entryCount.meta",
      dictionary.entries.length === meta.entryCount &&
        dictionary.metadata.entryCount === meta.entryCount,
      `${dictionary.entries.length} entries`,
    ),
  );
  results.push(
    check(
      "dictionary.sha256",
      fileSha === meta.sha256,
      fileSha === meta.sha256
        ? fileSha
        : `file ${fileSha} != published ${meta.sha256}`,
    ),
  );
  results.push(
    check(
      "dictionary.entriesSha256",
      contentSha === meta.entriesSha256,
      contentSha === meta.entriesSha256
        ? contentSha
        : `computed ${contentSha} != published ${meta.entriesSha256}`,
    ),
  );
  results.push(
    check(
      "meta.algorithmVersion",
      meta.algorithmVersion === manifest.algorithmVersion,
      `${meta.algorithmVersion} / ${manifest.algorithmVersion}`,
    ),
  );
  results.push(
    check(
      "meta.coreVersion",
      meta.coreVersion === manifest.coreVersion,
      `${meta.coreVersion} / ${manifest.coreVersion}`,
    ),
  );
  return results;
}

export function validateRequiredFiles(): CheckResult[] {
  const required: Array<[string, string]> = [
    ["LICENSE", PATHS.license],
    ["THIRD_PARTY_NOTICES.md", PATHS.thirdParty],
    ["licenses/SCOWL-ESDB-Copyright.txt", PATHS.scowlCopyright],
    ["CHANGELOG.md", PATHS.changelog],
    ["docs/ALGORITHM.md", PATHS.algorithmDoc],
    ["core/vectors/test-vectors.json", PATHS.vectors],
    ["core/version.json", PATHS.version],
    ["core/dictionary/dictionary-v1.json", PATHS.dictionary],
    ["core/dictionary/dictionary-v1.meta.json", PATHS.dictionaryMeta],
  ];
  return required.map(([name, filePath]) =>
    check(`file.${name}`, existsSync(filePath), filePath),
  );
}

export function printResults(title: string, results: CheckResult[]): boolean {
  console.log(title);
  let ok = true;
  for (const result of results) {
    const mark = result.ok ? "PASS" : "FAIL";
    console.log(`  [${mark}] ${result.name}: ${result.detail}`);
    if (!result.ok) {
      ok = false;
    }
  }
  return ok;
}
