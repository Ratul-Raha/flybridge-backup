import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_CURRENCY, formatMoney, resolveCurrency } from "./pricing.ts";

test("the platform currency is BDT, so revenue is not labelled USD", () => {
  assert.equal(DEFAULT_CURRENCY, "BDT");
});

test("a missing or unsupported currency falls back to BDT", () => {
  assert.equal(resolveCurrency(null), "BDT");
  assert.equal(resolveCurrency(undefined), "BDT");
  assert.equal(resolveCurrency(""), "BDT");
  assert.equal(resolveCurrency("EUR"), "BDT");
});

test("an explicit currency is honoured, case-insensitively", () => {
  assert.equal(resolveCurrency("USD"), "USD");
  assert.equal(resolveCurrency("usd"), "USD");
  assert.equal(resolveCurrency(" bdt "), "BDT");
});

test("a BDT amount is formatted with the taka sign", () => {
  assert.equal(formatMoney(27991, resolveCurrency(null)), "৳27,991");
  assert.equal(formatMoney(27991, "USD"), "$27,991");
});
