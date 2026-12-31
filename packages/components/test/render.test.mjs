// Test the markup that consumers get directly from a component contract.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { render } from "../lib/render.mjs";

const contract = id => JSON.parse(readFileSync(new URL(`../components/${id}.json`, import.meta.url), "utf8"));

test("an image keeps explicit empty alt text and omits only missing alt text", () => {
  const alt = (props) => / alt="([^"]*)"/.exec(render(contract("image"), { url: "/photo.jpg", ...props }))?.[1];
  assert.deepEqual([alt({}), alt({ alt: "" }), alt({ alt: "Ada & Kim" }), alt({ alt: "none" })], [undefined, "", "Ada &amp; Kim", "none"]);
  assert.match(render(contract("attachment"), { name: "Photo", image: "/photo.jpg" }), /<img[^>]* alt=""/);
});

test("a checked chip leaves the border for keyboard focus", () => {
  const chips = render(contract("choice-group"), { id: "plan", label: "Plan", display: "chips", options: ["Monthly", "Yearly"], value: "Monthly" });
  const label = /<label class="([^"]+)"><input[^>]* checked=/.exec(chips)?.[1];
  assert.deepEqual(label?.split(" ").filter(c => c.includes("border-")), ["border-neutral-6", "focus-within:border-accent-1-8"]);
});
