import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  loadGeneratedReleaseFacts,
  renderGeneratedReleaseBlock,
  syncGeneratedDocs,
} from "../../tools/docs-sync.js";

describe("docs:sync", () => {
  it("renders deterministic generated release facts", () => {
    const facts = loadGeneratedReleaseFacts();
    const first = renderGeneratedReleaseBlock(facts);
    const second = renderGeneratedReleaseBlock(loadGeneratedReleaseFacts());
    assert.equal(first, second);
    assert.match(first, /GENERATED:CURRENT_RELEASE:START/);
    assert.match(first, /`dictionaryVersion` \| 1\.2\.0/);
    assert.match(first, /displaySensitivity/);
  });

  it("leaves already synchronized docs unchanged", () => {
    syncGeneratedDocs();
    const updated = syncGeneratedDocs();
    assert.deepEqual(updated, []);
  });
});
