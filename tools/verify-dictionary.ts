import { printResults, validateCanonicalDictionary } from "./checks.js";

const ok = printResults("Dictionary verification", validateCanonicalDictionary());
if (!ok) {
  process.exit(1);
}
console.log("Dictionary verification passed.");
