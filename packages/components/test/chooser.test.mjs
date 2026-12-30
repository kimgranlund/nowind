import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGE_KINDS, kindOf } from "../../../tooling/build/chooser.mjs";

test("the chooser routes account, data and glanceable groups to their own pages", () => {
  assert.equal(kindOf("Account"), "form");
  assert.equal(kindOf("Data"), "report");
  for (const group of ["Everyday", "Shopping and travel", "Deciding"]) {
    assert.equal(kindOf(group), "glance", group);
  }
  assert.equal(kindOf("Forms"), "form");
  assert.equal(kindOf("Unlisted"), "layout");
});

test("a Docs group belongs to only one chooser page", () => {
  for (const [page, { groups }] of Object.entries(PAGE_KINDS)) {
    for (const group of groups) assert.equal(kindOf(group), page, group);
  }
});
