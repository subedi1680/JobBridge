# Jobseeker Personalized Feed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a transparent, balanced personalized job feed for jobseekers, including a reversible “Not interested” action.

**Architecture:** Keep recommendations inside the existing jobs router. A small pure ranking module scores active jobs using the existing jobseeker profile plus saved/application attributes; the existing `SavedJob.status = "not_interested"` is reused as the exclusion signal. The dashboard consumes the existing recommendation area and adds reason labels, dismissal, Undo, and pagination without changing other roles or public search.

**Tech Stack:** Node.js, Express, Mongoose, Jest, React 18, Vite, Tailwind CSS, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-08-31-jobseeker-personalized-feed-design.md`

## Global Constraints

- The feature is for authenticated jobseekers on the dashboard only.
- Do not add a database table/model, ML dependency, background worker, cache, or recommendation service.
- Reuse `SavedJob.status = "not_interested"`; never add a duplicate exclusion field to `User`.
- Never return inactive, applied, or dismissed jobs; never expose an internal score.
- Return exactly one concise `recommendationReason`; use `Recently posted` when no direct match exists.
- Do not offer dismissal for a job saved by that user, preserving the saved state.
- Keep numeric `limit` in the inclusive range 1–50 and `page >= 1`.

---

## File structure

- Create: `backend/utils/jobRecommendations.js` — pure normalization, behavioral-profile, scoring, reason, and sorting functions; no database calls.
- Create: `backend/tests/jobRecommendations.test.js` — deterministic unit tests for ranking and explanations.
- Modify: `backend/routes/jobs.js` — compose model queries, paginate ranked candidates, and expose dismissal/Undo endpoints.
- Modify: `backend/tests/jobs.test.js` — route-level validation and access regression coverage using the existing Express/Jest pattern.
- Create: `frontend/src/utils/recommendedFeed.js` — pure immutable helpers for optimistic remove/restore behavior.
- Create: `frontend/src/utils/recommendedFeed.test.js` — Node built-in tests for those state transitions.
- Modify: `frontend/src/pages/JobSeekerDashboard.jsx` — fetch feed metadata, render reasons, support pagination and feedback mutations.

### Task 1: Build and test the pure ranking module

**Files:**
- Create: `backend/utils/jobRecommendations.js`
- Create: `backend/tests/jobRecommendations.test.js`

**Interfaces:**
- Produces: `rankRecommendedJobs({ jobs, profile, savedJobs, appliedJobs, now }) => Array<{ job, recommendationReason }>`.
- Produces: `getJobIds(records) => Set<string>` for application/saved filtering in the route.
- Consumes: plain job objects with `skills`, `category`, `jobType`, `workMode`, `experienceLevel`, and `createdAt`.
- Consumes: the existing `jobSeekerProfile` and populated `SavedJob`/`Application` job records.

- [ ] **Step 1: Write failing deterministic ranking tests**

```js
const { rankRecommendedJobs } = require("../utils/jobRecommendations");

const profile = {
  skills: ["React", "JavaScript"],
  experienceLevel: "mid",
  jobPreferences: {
    categories: ["technology"],
    jobTypes: ["full-time"],
    workModes: ["remote"],
  },
};

test("places direct skill and preference matches ahead of a newer weak match", () => {
  const ranked = rankRecommendedJobs({
    profile,
    savedJobs: [],
    appliedJobs: [],
    now: new Date("2026-08-31T00:00:00.000Z"),
    jobs: [
      { _id: "weak", skills: [], category: "sales", jobType: "contract", workMode: "onsite", experienceLevel: "entry", createdAt: "2026-08-30T00:00:00.000Z" },
      { _id: "match", skills: ["react"], category: "technology", jobType: "full-time", workMode: "remote", experienceLevel: "mid", createdAt: "2026-08-20T00:00:00.000Z" },
    ],
  });

  expect(ranked.map(({ job }) => job._id)).toEqual(["match", "weak"]);
  expect(ranked[0].recommendationReason).toBe("Matches your React skills");
});

test("uses Recently posted when profile and behavior supply no match", () => {
  const [result] = rankRecommendedJobs({
    profile: { skills: [], jobPreferences: {} },
    savedJobs: [], appliedJobs: [],
    now: new Date("2026-08-31T00:00:00.000Z"),
    jobs: [{ _id: "new", skills: [], createdAt: "2026-08-30T00:00:00.000Z" }],
  });

  expect(result.recommendationReason).toBe("Recently posted");
});
```

- [ ] **Step 2: Run the ranking tests to verify they fail**

Run: `npm test -- --runInBand tests/jobRecommendations.test.js`

Expected: FAIL because `../utils/jobRecommendations` does not exist.

- [ ] **Step 3: Implement the smallest deterministic scorer**

```js
function rankRecommendedJobs({ jobs, profile = {}, savedJobs = [], appliedJobs = [], now = new Date() }) {
  const preferences = profile.jobPreferences || {};
  const behavior = collectJobSignals([...savedJobs, ...appliedJobs]);

  return jobs
    .map((job) => ({ job, ...scoreJob(job, profile, preferences, behavior, now) }))
    .sort((a, b) => b.score - a.score || new Date(b.job.createdAt) - new Date(a.job.createdAt))
    .map(({ job, recommendationReason }) => ({ job, recommendationReason }));
}
```

Implement `collectJobSignals` with lower-cased sets of `category`, `jobType`, `workMode`, and skills from populated historical jobs. Implement `scoreJob` with fixed direct-match weights: skills up to 30, category 20, work mode 12, job type 12, experience 10; cap all behavior boosts at 10 and freshness at 8. Direct-match reasons take precedence in this order: skill, category, work mode, job type, experience; otherwise return `Recently posted`. Normalize strings before all comparisons; missing fields add zero points.

- [ ] **Step 4: Add remaining scorer tests and verify all pass**

```js
test("uses a small saved-job similarity boost without outranking a direct match", () => {
  const ranked = rankRecommendedJobs({
    profile: { skills: [], jobPreferences: {} },
    savedJobs: [{ job: { category: "technology" } }],
    appliedJobs: [],
    now: new Date("2026-08-31T00:00:00.000Z"),
    jobs: [
      { _id: "related", category: "technology", createdAt: "2026-08-10T00:00:00.000Z" },
      { _id: "unrelated", category: "sales", createdAt: "2026-08-10T00:00:00.000Z" },
    ],
  });

  expect(ranked.map(({ job }) => job._id)).toEqual(["related", "unrelated"]);
});
```

Run: `npm test -- --runInBand tests/jobRecommendations.test.js`

Expected: PASS.

- [ ] **Step 5: Commit the ranking module**

```bash
git add backend/utils/jobRecommendations.js backend/tests/jobRecommendations.test.js
git commit -m "feat: add deterministic job recommendation ranking"
```

### Task 2: Serve the personalized feed and feedback endpoints

**Files:**
- Modify: `backend/routes/jobs.js`
- Modify: `backend/tests/jobs.test.js`

**Interfaces:**
- Consumes: `rankRecommendedJobs` and existing `Job`, `Application`, `SavedJob`, `User`, auth middleware.
- Produces: `GET /api/jobs/recommended?page=1&limit=10` with `{ jobs, pagination }`; each job includes `recommendationReason` and `isSaved`.
- Produces: `POST /api/jobs/:id/not-interested` and `DELETE /api/jobs/:id/not-interested`.

- [ ] **Step 1: Expand the route test harness with mocks and failing endpoint cases**

```js
jest.mock("../models/SavedJob", () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndDelete: jest.fn(),
  create: jest.fn(),
}));

test("rejects an invalid recommendation page", async () => {
  const response = await fetch(`${baseUrl}/api/jobs/recommended?page=0`, { headers: authHeaders });
  expect(response.status).toBe(400);
});

test("rejects dismissal of a missing job", async () => {
  Job.findById.mockResolvedValueOnce(null);
  const response = await fetch(`${baseUrl}/api/jobs/507f1f77bcf86cd799439011/not-interested`, {
    method: "POST", headers: authHeaders,
  });
  expect(response.status).toBe(404);
});
```

Update the auth mock so it assigns `req.user = { id: userId, userId }` and retain a separate test that `requireUserType("jobseeker")` rejects non-jobseeker use. Mock `User.findById`, `Application.find`, `SavedJob.find`, and `Job.find` with chainable `populate`/`lean` behavior rather than opening a database connection.

- [ ] **Step 2: Run route tests to verify the new cases fail**

Run: `npm test -- --runInBand tests/jobs.test.js`

Expected: FAIL because page validation and feedback endpoints do not exist.

- [ ] **Step 3: Implement GET feed query composition and pagination**

```js
router.get(
  "/recommended",
  [auth, requireUserType("jobseeker"), query("page").optional().isInt({ min: 1 }), query("limit").optional().isInt({ min: 1, max: 50 })],
  async (req, res) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const user = await User.findById(req.user.id).lean();
    const [savedRecords, applications] = await Promise.all([/* populated jobs */, /* populated jobs */]);
    const dismissedIds = getJobIds(savedRecords.filter(({ status }) => status === "not_interested"));
    const appliedIds = getJobIds(applications);
    const candidates = await Job.find({ status: "active", _id: { $nin: [...dismissedIds, ...appliedIds] } }).populate(companyFields).lean();
    const ranked = rankRecommendedJobs({ jobs: candidates, profile: user.jobSeekerProfile, savedJobs: savedRecords.filter(({ status }) => status === "saved"), appliedJobs: applications });
    const jobs = ranked.slice((page - 1) * limit, page * limit).map(({ job, recommendationReason }) => ({ ...job, recommendationReason, isSaved: savedIds.has(String(job._id)) }));
    res.json({ success: true, data: { jobs, pagination: { currentPage: page, totalPages: Math.ceil(ranked.length / limit), totalJobs: ranked.length, hasNext: page * limit < ranked.length, hasPrev: page > 1 } } });
  },
);
```

Import `SavedJob` and `User` at the top of the router. Select only job fields used by ranking plus existing card rendering fields when populating saved/application records. Return a 404 when the current user no longer exists. Do not include `recommendationBasis` or `userPreferences`; the dashboard now uses per-job reasons.

- [ ] **Step 4: Implement idempotent feedback mutations**

```js
router.post("/:id/not-interested", [auth, requireUserType("jobseeker")], async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, status: "active" });
  if (!job) return res.status(404).json({ success: false, message: "Job not found" });
  const record = await SavedJob.findOne({ user: req.user.id, job: job._id });
  if (record?.status === "saved") return res.status(409).json({ success: false, message: "Saved jobs cannot be dismissed" });
  if (record) { record.status = "not_interested"; await record.save(); }
  else await SavedJob.create({ user: req.user.id, job: job._id, status: "not_interested" });
  res.json({ success: true, message: "Job hidden from recommendations" });
});
```

For `DELETE /:id/not-interested`, find only `{ user: req.user.id, job: req.params.id, status: "not_interested" }`, delete it when present, and return the same success response when absent. Keep the router’s existing `router.param("id")` guard as the malformed-ID boundary.

- [ ] **Step 5: Complete route-level tests and verify**

```js
test("does not return applied or not-interested jobs", async () => {
  // Set mock application and SavedJob records for two candidate IDs.
  // Assert the response jobs contain only the remaining active job and its reason.
});

test("dismissal is idempotent and Undo removes only not-interested feedback", async () => {
  // Assert a first POST creates/updates the feedback record, a second POST succeeds,
  // and DELETE succeeds whether or not the feedback record exists.
});
```

Run: `npm test -- --runInBand tests/jobs.test.js tests/jobRecommendations.test.js`

Expected: PASS.

- [ ] **Step 6: Commit the API work**

```bash
git add backend/routes/jobs.js backend/tests/jobs.test.js backend/tests/jobRecommendations.test.js
git commit -m "feat: personalize jobseeker recommendations"
```

### Task 3: Add tested optimistic-feed state helpers

**Files:**
- Create: `frontend/src/utils/recommendedFeed.js`
- Create: `frontend/src/utils/recommendedFeed.test.js`

**Interfaces:**
- Produces: `removeRecommendedJob(jobs, jobId) => { jobs, removedJob, index }`.
- Produces: `restoreRecommendedJob(jobs, removedJob, index) => jobs`.
- Consumes: the `jobs` array returned by `GET /api/jobs/recommended`.

- [ ] **Step 1: Write failing Node test-runner coverage**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { removeRecommendedJob, restoreRecommendedJob } from "./recommendedFeed.js";

test("removes the requested card without mutating the feed", () => {
  const feed = [{ _id: "a" }, { _id: "b" }];
  const result = removeRecommendedJob(feed, "b");
  assert.deepEqual(result.jobs, [{ _id: "a" }]);
  assert.equal(result.removedJob._id, "b");
  assert.deepEqual(feed, [{ _id: "a" }, { _id: "b" }]);
});

test("restores a failed dismissal at its original index", () => {
  assert.deepEqual(restoreRecommendedJob([{ _id: "a" }], { _id: "b" }, 1), [{ _id: "a" }, { _id: "b" }]);
});
```

- [ ] **Step 2: Run the helper tests to verify they fail**

Run: `node --test src/utils/recommendedFeed.test.js`

Expected: FAIL because `recommendedFeed.js` does not exist.

- [ ] **Step 3: Implement immutable helpers and rerun tests**

```js
export function removeRecommendedJob(jobs, jobId) {
  const index = jobs.findIndex((job) => job._id === jobId);
  return index === -1
    ? { jobs, removedJob: null, index: -1 }
    : { jobs: jobs.filter((job) => job._id !== jobId), removedJob: jobs[index], index };
}

export function restoreRecommendedJob(jobs, removedJob, index) {
  if (!removedJob || jobs.some((job) => job._id === removedJob._id)) return jobs;
  return [...jobs.slice(0, index), removedJob, ...jobs.slice(index)];
}
```

Run: `node --test src/utils/recommendedFeed.test.js`

Expected: PASS.

- [ ] **Step 4: Commit the UI state utility**

```bash
git add frontend/src/utils/recommendedFeed.js frontend/src/utils/recommendedFeed.test.js
git commit -m "feat: add recommendation feed state helpers"
```

### Task 4: Wire the dashboard feed, dismissal, and Undo

**Files:**
- Modify: `frontend/src/pages/JobSeekerDashboard.jsx`
- Modify: `frontend/src/utils/recommendedFeed.js`
- Test: `frontend/src/utils/recommendedFeed.test.js`

**Interfaces:**
- Consumes: `GET /api/jobs/recommended?page=${page}&limit=3`, `POST /api/jobs/:id/not-interested`, and `DELETE /api/jobs/:id/not-interested`.
- Consumes: `removeRecommendedJob` and `restoreRecommendedJob`.
- Produces: a jobseeker-only recommendation panel with reasons, page controls, failure recovery, and Undo.

- [ ] **Step 1: Add explicit dashboard state and load feed metadata**

```jsx
const [recommendedJobs, setRecommendedJobs] = useState([]);
const [feedPagination, setFeedPagination] = useState(null);
const [feedPage, setFeedPage] = useState(1);
const [dismissedJob, setDismissedJob] = useState(null);
const [feedError, setFeedError] = useState(null);

const loadRecommendedJobs = async (page = feedPage) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/jobs/recommended?page=${page}&limit=3`, { headers });
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to load recommendations");
  setRecommendedJobs(payload.data.jobs);
  setFeedPagination(payload.data.pagination);
  setFeedPage(page);
};
```

Replace `recommendationBasis` with `feedPagination`, `feedPage`, and `feedError`. Invoke `loadRecommendedJobs(1)` from the existing dashboard loader, but keep a failed feed request from discarding already-loaded dashboard statistics and applications.

- [ ] **Step 2: Add failure-safe dismissal and Undo handlers**

```jsx
const dismissRecommendedJob = async (jobId) => {
  const removed = removeRecommendedJob(recommendedJobs, jobId);
  if (!removed.removedJob) return;
  setRecommendedJobs(removed.jobs);
  setDismissedJob(removed);
  try {
    const response = await fetch(`${import.meta.env.VITE_API_URL}/jobs/${jobId}/not-interested`, { method: "POST", headers });
    if (!response.ok) throw new Error("Unable to hide this job");
  } catch (error) {
    setRecommendedJobs((jobs) => restoreRecommendedJob(jobs, removed.removedJob, removed.index));
    setDismissedJob(null);
    setFeedError(error.message);
  }
};
```

Implement `undoDismissal` with `DELETE`, restoring only after a successful response; on failure leave the job hidden and display `feedError`. Clear an existing Undo state before a new dismissal. Use the same authenticated header construction already used in the component.

- [ ] **Step 3: Render reason, feedback controls, and recovery states**

```jsx
<p className="text-xs font-medium text-primary-300 mt-2">{job.recommendationReason}</p>
{!job.isSaved && (
  <button type="button" onClick={() => dismissRecommendedJob(job._id)} className="text-xs text-slate-400 hover:text-slate-200">
    Not interested
  </button>
)}
{dismissedJob && (
  <div role="status" className="mt-4 text-sm text-slate-300">
    Job hidden. <button type="button" onClick={undoDismissal} className="text-primary-400 underline">Undo</button>
  </div>
)}
```

Use `feedError` with `role="alert"` and a retry button that calls `loadRecommendedJobs(feedPage)`. Change the empty-state copy to `You’re all caught up—check back soon for new opportunities.` Preserve the existing Browse All Jobs action. Add previous/next controls only when the corresponding `feedPagination.hasPrev`/`hasNext` is true; disable while a request is in flight and give each control an `aria-label`.

- [ ] **Step 4: Extend helper tests for duplicate restore and run them**

```js
test("does not add a duplicate when Undo is triggered twice", () => {
  assert.deepEqual(restoreRecommendedJob([{ _id: "a" }], { _id: "a" }, 0), [{ _id: "a" }]);
});
```

Run: `node --test src/utils/recommendedFeed.test.js`

Expected: PASS.

- [ ] **Step 5: Verify dashboard behavior manually with an authenticated jobseeker**

Run backend and frontend locally, then verify:

1. a skill/category match appears above a newer weak match and shows its reason;
2. a dismissed card disappears and is absent after reloading;
3. Undo restores the card; a second Undo attempt cannot duplicate it;
4. an applied job is absent; a saved job has no Not interested control;
5. an incomplete profile displays recently posted jobs and the neutral reason;
6. a feed API failure leaves the dashboard usable and supplies retry.

- [ ] **Step 6: Commit the dashboard work**

```bash
git add frontend/src/pages/JobSeekerDashboard.jsx frontend/src/utils/recommendedFeed.js frontend/src/utils/recommendedFeed.test.js
git commit -m "feat: add jobseeker personalized feed UI"
```

### Task 5: Run focused and production verification

**Files:**
- Verify only; do not create files unless a failing check reveals a product bug.

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: evidence that recommendation behavior and existing build tooling work.

- [ ] **Step 1: Run all backend recommendation tests**

Run: `npm test -- --runInBand tests/jobs.test.js tests/jobRecommendations.test.js`

Expected: PASS with tests covering ranking, explanation, pagination validation, role enforcement, exclusion, idempotent feedback, and Undo.

- [ ] **Step 2: Run frontend pure behavior tests**

Run: `node --test src/utils/recommendedFeed.test.js src/utils/theme.test.js`

Expected: PASS.

- [ ] **Step 3: Lint touched frontend files and build production assets**

Run: `npx eslint src/pages/JobSeekerDashboard.jsx src/utils/recommendedFeed.js src/utils/recommendedFeed.test.js`

Expected: PASS with no new lint errors.

Run: `npm run build`

Expected: Vite production build succeeds.

- [ ] **Step 4: Review the working tree and commit any necessary test correction**

Run: `git diff --check`

Expected: no whitespace errors.

If a failure identified a product defect, add the minimal regression test and fix, then commit with a precise `fix:` message. Do not modify unrelated pre-existing changes.
