import {
  loadVersionManifest,
  printResults,
  validateCanonicalDictionary,
  validateRequiredFiles,
  validateVersionManifest,
} from "./checks.js";
import { validateDocConsistency } from "./doc-consistency.js";

const results = [
  ...validateVersionManifest(loadVersionManifest()),
  ...validateRequiredFiles(),
  ...validateCanonicalDictionary(),
  ...validateDocConsistency(),
];

const ok = printResults("Ambient Signal Core validation", results);
if (!ok) {
  process.exit(1);
}
console.log("Validation passed.");
