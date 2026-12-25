import assert from "node:assert/strict";
import test from "node:test";
import { discoveryNamePattern } from "../src/lib/discovery-search.ts";

test("product name searches match substrings literally, including regex characters", () => {
  assert.match("오늘의 SideDock 제품", new RegExp(discoveryNamePattern("sidedock"), "i"));
  assert.match("제품 A.* (베타)", new RegExp(discoveryNamePattern("A.* (베타)"), "i"));
  assert.doesNotMatch("제품 Alpha (베타)", new RegExp(discoveryNamePattern("A.* (베타)"), "i"));
  assert.match("제품 [x] \\ 테스트", new RegExp(discoveryNamePattern("[x] \\"), "i"));
});
