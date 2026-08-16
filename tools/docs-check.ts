import { checkGeneratedDocs } from "./docs-sync.js";

const result = checkGeneratedDocs();
if (!result.ok) {
  console.error("Documentation sync check failed:");
  for (const issue of result.issues) {
    console.error(`  - ${issue}`);
  }
  console.error("Run: npm run docs:sync");
  process.exit(1);
}

console.log("Documentation sync check passed.");
