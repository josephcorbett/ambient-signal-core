import { readFileSync } from "node:fs";
import path from "node:path";
import { check, printResults, type CheckResult } from "./checks.js";
import { checkGeneratedDocs } from "./docs-sync.js";
import { REPO_ROOT } from "./paths.js";

function readDoc(relativePath: string): string {
  return readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

/** Ensure generated release blocks and static algorithm docs remain consistent. */
export function validateDocConsistency(): CheckResult[] {
  const generated = checkGeneratedDocs();
  const algorithmDoc = readDoc("docs/ALGORITHM.md");
  const results: CheckResult[] = [
    check(
      "docs.generated.sync",
      generated.ok,
      generated.ok ? "README.md and docs/DICTIONARY.md" : generated.issues.join("; "),
    ),
    check(
      "docs.algorithm.dictionaryCoupling",
      algorithmDoc.includes("Algorithm versus dictionary versions"),
      "Algorithm versus dictionary versions",
    ),
    check(
      "docs.algorithm.vectorDictionaryVersion",
      algorithmDoc.includes("`dictionaryVersion`"),
      "`dictionaryVersion`",
    ),
    check(
      "docs.algorithm.vectorDictionarySha256",
      algorithmDoc.includes("`dictionarySha256`"),
      "`dictionarySha256`",
    ),
  ];
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ok = printResults("Documentation consistency", validateDocConsistency());
  if (!ok) {
    process.exit(1);
  }
  console.log("Documentation consistency passed.");
}
