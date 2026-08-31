import test from "node:test";
import assert from "node:assert/strict";

import { removeRecommendedJob, restoreRecommendedJob } from "./recommendedFeed.js";

test("removes the requested card without mutating the feed", () => {
  const feed = [{ _id: "a" }, { _id: "b" }];

  const result = removeRecommendedJob(feed, "b");

  assert.deepEqual(result.jobs, [{ _id: "a" }]);
  assert.equal(result.removedJob._id, "b");
  assert.equal(result.index, 1);
  assert.deepEqual(feed, [{ _id: "a" }, { _id: "b" }]);
});

test("restores a failed dismissal at its original index", () => {
  assert.deepEqual(
    restoreRecommendedJob([{ _id: "a" }], { _id: "b" }, 1),
    [{ _id: "a" }, { _id: "b" }],
  );
});
