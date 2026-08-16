import { printResults, validateCanonicalDictionary, validateRequiredFiles, validateVersionManifest, loadVersionManifest } from "./checks.js";
import { verifyTestVectors } from "./vectors.js";

const results = [
  ...validateVersionManifest(loadVersionManifest()),
  ...validateRequiredFiles(),
  ...validateCanonicalDictionary(),
  ...verifyTestVectors(),
];

const ok = printResults("Core verification", results);
if (!ok) {
  process.exit(1);
}
console.log("Core verification passed.");
