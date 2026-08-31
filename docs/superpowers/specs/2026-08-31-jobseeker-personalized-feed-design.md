# Jobseeker personalized feed

## Goal

Replace the current category-first recommended-jobs list with a transparent,
rules-based feed for authenticated jobseekers. The feed balances strong matches
with newly posted opportunities and learns from explicit negative feedback.

## Scope

The feature applies only to jobseekers and the existing jobseeker dashboard.
It does not alter public search, employer/admin views, notifications, or add a
recommendation service, worker, cache, or ML model.

## Data model

Reuse the existing `SavedJob` record for feedback: its `not_interested` status
is the personal exclusion signal, not a global job rating. Do not add a
duplicate field to `User`.

Use existing data as positive signals:

- profile skills and experience level;
- preferred categories, job types, and work modes;
- jobs saved by the jobseeker;
- jobs to which the jobseeker has applied.

The feed must never show an inactive, dismissed, or already-applied job.

## API

Keep `GET /api/jobs/recommended` as the feed endpoint and add bounded
pagination (`page`, `limit`). Its response returns populated job cards, page
metadata, and one `recommendationReason` per job. The internal numeric score
is not exposed.

Add two authenticated, jobseeker-only endpoints around the existing
`SavedJob` model for an active job:

- `POST /api/jobs/:id/not-interested` adds the job to the exclusion list.
- `DELETE /api/jobs/:id/not-interested` removes it, enabling Undo.

Both mutations are idempotent. Dismissal creates or changes that user's
`SavedJob` record to `not_interested`; restoration deletes that feedback
record. The dashboard does not offer dismissal for a saved job, so a user's
saved state is never overwritten. Invalid IDs, missing jobs, inactive jobs,
and wrong-role requests receive existing-style JSON errors without modifying
data.

## Ranking

For the active candidate set, calculate a deterministic score from direct
profile compatibility, then add smaller boosts from prior saved/applied job
attributes and a capped recency bonus. A job's positive direct matches always
outweigh behavior and freshness alone.

Score only fields the user has supplied; an absent preference neither rewards
nor penalizes a job. Sort by score descending, then by `createdAt` descending.
When no direct match exists, return recent active jobs with the neutral reason
`Recently posted` so new or incomplete profiles still have a useful feed.

Choose the user-facing reason from the strongest direct contribution in this
order: matched skills, preferred category, preferred work mode, preferred job
type, experience level, then `Recently posted`. Reasons are concise and never
expose an internal score or other users' activity.

## Dashboard behavior

Replace the current three-item recommendation fetch with the paginated feed.
Each job card keeps its normal job-detail/save/apply actions and shows its
reason. A `Not interested` action removes the card optimistically; a temporary
Undo control calls the restore endpoint. On mutation failure, restore the card
and show the existing error feedback.

The dashboard uses a friendly empty state when every suitable job is already
applied to or dismissed. A feed fetch failure keeps the rest of the dashboard
available and shows its existing error state.

## Verification

Add focused backend coverage for role restrictions, invalid/inactive jobs,
idempotent dismissal and restore, applied/dismissed exclusion, score ordering,
freshness fallback, and explanation selection. Add frontend coverage for
reasons, dismissal, Undo, failure recovery, and empty/fallback states. Re-run
the established backend tests, frontend tests, lint for touched files, and the
production frontend build.
