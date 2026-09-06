import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobFilters, writeJobFilters } from "./jobFilters.js";
test("search URL round trips unicode, filters, and pagination without extra query keys", () => {
 const filters = readJobFilters(new URLSearchParams("search=R%26D+नेपाल&page=3&salaryCurrency=NPR&postedWithin=7&junk=1"));
 assert.equal(filters.search, "R&D नेपाल");
 assert.equal(filters.page, 3);
 assert.deepEqual(readJobFilters(writeJobFilters(filters)), filters);
 assert.equal(writeJobFilters(filters).has("junk"), false);
 for (const page of ["-1", "0", "1.5", "NaN", "Infinity"]) assert.equal(readJobFilters(new URLSearchParams({page})).page, 1);
});
