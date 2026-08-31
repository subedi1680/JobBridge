function normalize(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function valuesSet(values = []) {
  return new Set(values.map(normalize).filter(Boolean));
}

function jobFromRecord(record) {
  return record?.job || record;
}

function getJobIds(records = []) {
  return new Set(
    records
      .map(jobFromRecord)
      .map((job) => job?._id || job)
      .filter(Boolean)
      .map(String),
  );
}

function collectJobSignals(records = []) {
  const signals = {
    categories: new Set(),
    jobTypes: new Set(),
    workModes: new Set(),
    skills: new Set(),
  };

  records.map(jobFromRecord).filter(Boolean).forEach((job) => {
    [
      [signals.categories, job.category],
      [signals.jobTypes, job.jobType],
      [signals.workModes, job.workMode],
    ].forEach(([target, value]) => {
      const normalized = normalize(value);
      if (normalized) target.add(normalized);
    });
    valuesSet(job.skills).forEach((skill) => signals.skills.add(skill));
  });

  return signals;
}

function scoreJob(job, profile, preferences, behavior, now) {
  const jobSkills = valuesSet(job.skills);
  const profileSkills = valuesSet(profile.skills);
  const matchedSkill = profile.skills?.find((skill) => jobSkills.has(normalize(skill)));
  const category = normalize(job.category);
  const jobType = normalize(job.jobType);
  const workMode = normalize(job.workMode);
  const experience = normalize(job.experienceLevel);
  let score = 0;
  let recommendationReason = "Recently posted";

  if (matchedSkill) {
    score += Math.min(30, [...profileSkills].filter((skill) => jobSkills.has(skill)).length * 10);
    recommendationReason = `Matches your ${matchedSkill} skills`;
  }
  if (valuesSet(preferences.categories).has(category)) {
    score += 20;
    if (!matchedSkill) recommendationReason = "Matches your preferred category";
  }
  if (valuesSet(preferences.workModes).has(workMode)) {
    score += 12;
    if (!matchedSkill && recommendationReason === "Recently posted") recommendationReason = "Matches your preferred work mode";
  }
  if (valuesSet(preferences.jobTypes).has(jobType)) {
    score += 12;
    if (!matchedSkill && recommendationReason === "Recently posted") recommendationReason = "Matches your preferred job type";
  }
  if (normalize(profile.experienceLevel || profile.experience) === experience && experience) {
    score += 10;
    if (!matchedSkill && recommendationReason === "Recently posted") recommendationReason = "Matches your experience level";
  }

  let behaviorScore = 0;
  if (behavior.categories.has(category)) behaviorScore += 4;
  if (behavior.jobTypes.has(jobType)) behaviorScore += 3;
  if (behavior.workModes.has(workMode)) behaviorScore += 3;
  score += Math.min(10, behaviorScore);

  const ageInDays = (new Date(now) - new Date(job.createdAt)) / 86400000;
  if (ageInDays >= 0 && ageInDays <= 7) score += 8;
  else if (ageInDays >= 0 && ageInDays <= 30) score += 4;

  return { score, recommendationReason };
}

function rankRecommendedJobs({ jobs = [], profile = {}, savedJobs = [], appliedJobs = [], now = new Date() }) {
  const preferences = profile.jobPreferences || {};
  const behavior = collectJobSignals([...savedJobs, ...appliedJobs]);

  return jobs
    .map((job) => ({ job, ...scoreJob(job, profile, preferences, behavior, now) }))
    .sort(
      (left, right) =>
        right.score - left.score ||
        new Date(right.job.createdAt) - new Date(left.job.createdAt) ||
        String(left.job._id).localeCompare(String(right.job._id)),
    )
    .map(({ job, recommendationReason }) => ({ job, recommendationReason }));
}

module.exports = { getJobIds, rankRecommendedJobs };
