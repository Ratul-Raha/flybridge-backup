import assert from "node:assert/strict";
import { test } from "node:test";

import { courseLookup } from "./courses/lookup.ts";

test("a Mongo id resolves as an id and is not treated as a slug", () => {
  const lookup = courseLookup("6b245746e1cd721156aa4737");
  assert.equal(lookup.id, "6b245746e1cd721156aa4737");
  assert.equal(lookup.slug, "6b245746e1cd721156aa4737");
});

test("a slug resolves as a lowercase slug with no id", () => {
  const lookup = courseLookup("French-For-Beginners-A1");
  assert.equal(lookup.id, null);
  assert.equal(lookup.slug, "french-for-beginners-a1");
});

test("surrounding whitespace is ignored", () => {
  assert.deepEqual(courseLookup("  french-a1  "), {
    id: null,
    slug: "french-a1",
  });
});

test("a 24-character non-hex string is a slug, not an id", () => {
  const lookup = courseLookup("z".repeat(24));
  assert.equal(lookup.id, null);
  assert.equal(lookup.slug, "z".repeat(24));
});

test("an empty identifier never produces an id", () => {
  assert.deepEqual(courseLookup(""), { id: null, slug: "" });
  assert.deepEqual(courseLookup(null), { id: null, slug: "" });
  assert.deepEqual(courseLookup(undefined), { id: null, slug: "" });
});
