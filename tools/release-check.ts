import { spawnSync } from "node:child_process";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  check,
  loadDictionaryMeta,
  loadVersionManifest,
  printResults,
  validateCanonicalDictionary,
  validateRequiredFiles,
  validateVersionManifest,
  type CheckResult,
} from "./checks.js";
import { validateDocConsistency } from "./doc-consistency.js";
import { PATHS, REPO_ROOT, readJson } from "./paths.js";
import { verifyTestVectors } from "./vectors.js";

function run(command: string, args: string[]): CheckResult {
  const result = spawnSync(command, args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  const ok = result.status === 0;
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  const detail = ok
    ? `${command} ${args.join(" ")}`
    : output.split("\n").slice(-12).join(" | ") || `exit ${result.status}`;
  return check(`cmd.${path.basename(args[0] ?? command)}`, ok, detail);
}

function git(args: string[]): string | null {
  try {
    return execFileSync("git", args, { cwd: REPO_ROOT, encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function gitShow(pathFromRoot: string): string | null {
  try {
    return execFileSync("git", ["show", `HEAD:${pathFromRoot}`], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
  } catch {
    return null;
  }
}

function workingTreeChanged(paths: string[]): boolean {
  const result = spawnSync("git", ["diff", "--quiet", "HEAD", "--", ...paths], {
    cwd: REPO_ROOT,
  });
  return result.status !== 0;
}

function detectVersionDrift(): CheckResult[] {
  if (!existsSync(path.join(REPO_ROOT, ".git")) || !git(["rev-parse", "--verify", "HEAD"])) {
    return [check("git.history", true, "no HEAD commit yet; skip version-bump drift checks")];
  }

  const currentManifest = loadVersionManifest();
  const currentMeta = loadDictionaryMeta();
  const previousVersionRaw = gitShow("core/version.json");
  const previousMetaRaw = gitShow("core/dictionary/dictionary-v1.meta.json");

  const results: CheckResult[] = [];

  if (previousVersionRaw && previousMetaRaw) {
    const previousManifest = JSON.parse(previousVersionRaw) as { dictionaryVersion: string };
    const previousMeta = JSON.parse(previousMetaRaw) as { entriesSha256: string };
    const dictionaryChanged = previousMeta.entriesSha256 !== currentMeta.entriesSha256;
    const bumped = previousManifest.dictionaryVersion !== currentManifest.dictionaryVersion;
    results.push(
      check(
        "dictionary.version.bump",
        !dictionaryChanged || bumped,
        dictionaryChanged
          ? `selection-relevant dictionary changed but dictionaryVersion is still ${currentManifest.dictionaryVersion}`
          : "no selection-relevant dictionary change versus HEAD",
      ),
    );
  } else {
    results.push(check("dictionary.version.bump", true, "no previous dictionary metadata in HEAD"));
  }

  if (previousVersionRaw) {
    const previousManifest = JSON.parse(previousVersionRaw) as { algorithmVersion: string };
    const algorithmSourcesChanged = workingTreeChanged([
      "core/src/select.ts",
      "core/src/hash.ts",
      "core/src/constants.ts",
    ]);
    const bumped = previousManifest.algorithmVersion !== currentManifest.algorithmVersion;
    results.push(
      check(
        "algorithm.version.bump",
        !algorithmSourcesChanged || bumped,
        algorithmSourcesChanged
          ? `algorithm or test-vector sources changed versus HEAD but algorithmVersion is still ${currentManifest.algorithmVersion}`
          : "no algorithm/test-vector source change versus HEAD",
      ),
    );
  }

  return results;
}

function packageVersionMatches(): CheckResult {
  const pkg = readJson<{ version: string }>(PATHS.packageJson);
  const manifest = loadVersionManifest();
  return check(
    "package.coreVersion",
    pkg.version === manifest.coreVersion,
    `package.json ${pkg.version} / coreVersion ${manifest.coreVersion}`,
  );
}

const results: CheckResult[] = [
  run("npx", [
    "tsx",
    "--test",
    "core/tests/select.test.ts",
    "core/tests/dictionary.test.ts",
    "core/tests/vectors.test.ts",
  ]),
  ...validateVersionManifest(loadVersionManifest()),
  packageVersionMatches(),
  ...validateRequiredFiles(),
  ...validateCanonicalDictionary(),
  ...verifyTestVectors(),
  ...validateDocConsistency(),
  run("npx", ["tsx", "tools/docs-check.ts"]),
  ...detectVersionDrift(),
];

const ok = printResults("Release check", results);
if (!ok) {
  process.exit(1);
}
console.log("Release check passed.");
