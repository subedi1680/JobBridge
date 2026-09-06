# Engineering notes

## Case study: duplicate applications

The original endpoint checked whether an application existed before inserting it. Two requests could both observe no record and both insert. The fix is a unique MongoDB partial index on `(job, applicant)` covering all non-withdrawn statuses. A duplicate-key conflict becomes an understandable client error. Withdrawal releases the constraint, allowing a new application while retaining history.

The integration suite submits two HTTP requests concurrently, asserts exactly one succeeds and one record exists, changes status through the employer API, verifies the candidate sees the change, then checks withdrawal/reapplication. Separate ownership assertions deny another employer's application, CV and candidate-profile requests. This demonstrates a business rule enforced at the data boundary rather than relying on a disabled button.

## Matching

Skill comparison normalizes case/whitespace and documented aliases (JS/JavaScript, Node.js/nodejs, React.js/React and others). It deliberately distinguishes Java from JavaScript and React from React Native. Run `node scripts/evaluateMatching.js` for labelled synthetic regressions. These examples test correctness of normalization, not hiring accuracy or demographic fairness.

The overall candidate score is a heuristic: semantic similarity 40%, skill coverage 35%, experience 15%, education 10%. Experience thresholds and degree mappings are hand-defined. Embeddings use a locally executed MiniLM model that downloads on first use; the pipeline is cached and failed loads can be retried. Scores are advisory, not eligibility decisions. Human reviewers should inspect the CV and explanations; missing/unparseable data should not be interpreted as proof of poor capability.

The personalized feed considers a bounded recent pool (see `backend/routes/jobs.js`) before in-memory ranking. This protects request memory but may omit older relevant jobs. Measure latency and relevance on labelled data before replacing it with database/search-engine retrieval. Salary filtering compares explicit currency and period; it does not silently convert currencies.

## UI and performance

Search filters/page are encoded in the URL and requests are cancellable. Mobile secondary filters collapse behind a labelled toggle. Forms use native dialogs for keyboard focus containment, Escape and focus restoration; reduced motion, theme support, visible labels and larger controls are retained. These improvements still require screen-reader and full WCAG audits on the deployed product.

The original 1.94 MB homepage PNG has responsive WebP variants: approximately 59 KB at 1280px, 41 KB at 960px and 25 KB at 640px. The original reference remains on disk. Route-level code splitting is retained. Measure LCP, INP and CLS on deployed representative pages; local build size does not establish Core Web Vitals compliance.

## Portfolio presentation

Show one complete seeker/employer journey with synthetic data, this architecture, a passing CI run, the concurrency/security tests and the reasoning behind tradeoffs. Record a short walkthrough after configuring the demo. Include measured results rather than invented usage statistics or accuracy claims. External deployment, credential rotation and a recorded video require the actual hosting/account environment and remain operational steps.
