// Test the markup, validation and types that consumers get from a component contract.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { render, renderTree } from "../lib/render.mjs";
import { checkDoc } from "../../a2ui/src/kernel.js";

const contract = id => JSON.parse(readFileSync(new URL(`../components/${id}.json`, import.meta.url), "utf8"));

test("Image requires alt in the source contract and generated types", () => {
  const { alt } = contract("image").props;
  assert.equal(alt.required, true);
  assert.equal(alt.default, undefined);
  const types = readFileSync(new URL("../dist/types.d.ts", import.meta.url), "utf8");
  assert.match(types, /interface ImageProps \{[^}]*\balt: string;/);
  assert.match(types, /type ImageNode = \{[^}]*\balt: DynamicString;/);
});

test("Image validation rejects missing alt but accepts decorative, descriptive and bound alternatives", () => {
  const catalog = JSON.parse(readFileSync(new URL("../../catalogs/dist/nowind.catalog.runtime.json", import.meta.url), "utf8"));
  const validate = props => checkDoc({ components: [{ id: "root", component: "Image", url: "/photo.jpg", ...props }] }, catalog);
  assert.deepEqual(validate({}), ["#root: needs alt."]);
  for (const alt of ["", "Ada & Kim", { path: "/caption" }]) assert.deepEqual(validate({ alt }), []);
});

test("the raw renderer preserves alt for older callers, decorative images and bound descriptions", () => {
  const alt = (props) => / alt="([^"]*)"/.exec(render(contract("image"), { url: "/photo.jpg", ...props }))?.[1];
  assert.deepEqual([alt({}), alt({ alt: "" }), alt({ alt: "Ada & Kim" }), alt({ alt: "none" })], ["", "", "Ada &amp; Kim", "none"]);
  const bound = data => renderTree([{ id: "root", component: "image", url: "/photo.jpg", alt: { path: "/caption" } }], { image: contract("image") }, { data });
  assert.match(bound({}), / alt=""/);
  assert.match(bound({ caption: "Ada & Kim" }), / alt="Ada &amp; Kim"/);
  assert.match(render(contract("attachment"), { name: "Photo", image: "/photo.jpg" }), /<img[^>]* alt=""/);
});

test("a checked chip leaves the border for keyboard focus", () => {
  const chips = render(contract("choice-group"), { id: "plan", label: "Plan", display: "chips", options: ["Monthly", "Yearly"], value: "Monthly" });
  const label = /<label class="([^"]+)"><input[^>]* checked=/.exec(chips)?.[1];
  assert.deepEqual(label?.split(" ").filter(c => c.includes("border-")), ["border-neutral-6", "focus-within:border-accent-1-8"]);
});

test("controls reserve cap padding for exposed text edges", () => {
  const padding = tag => tag.match(/\bp[xse]-(?:0|cap)\b/g)?.sort();
  for (const size of ["sm", "md", "lg"]) {
    const props = { id: "field", label: "Find", size };
    for (const name of ["button", "text-field"]) {
      assert.deepEqual(padding(render(contract(name), props)), ["px-cap"]);
      assert.deepEqual(padding(render(contract(name), { ...props, icon: "plus" })), ["pe-cap", "ps-0"]);
    }
    assert.deepEqual(padding(render(contract("select"), { ...props, options: [{ label: "File" }] })), ["pe-0", "ps-cap"]);
  }
  const items = [{ label: "Open", kind: "option" }, { label: "New", icon: "plus" }];
  const list = render(contract("command-palette"), { id: "find", label: "Find", items });
  assert.deepEqual(list.match(/<li\b[^>]+>/g).map(padding), [["pe-0", "ps-cap"], ["pe-0", "ps-0"]]);
});
