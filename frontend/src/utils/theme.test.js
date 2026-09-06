import test from "node:test";
import assert from "node:assert/strict";

import { nextTheme, resolveTheme } from "./theme.js";

test("resolveTheme defaults to light and respects a saved preference", () => {
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme(null, true), "light");
  assert.equal(resolveTheme(null, false), "light");
});

test("nextTheme alternates between light and dark", () => {
  assert.equal(nextTheme("light"), "dark");
  assert.equal(nextTheme("dark"), "light");
});
