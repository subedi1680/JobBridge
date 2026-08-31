const { rankRecommendedJobs } = require("../utils/jobRecommendations");

describe("rankRecommendedJobs", () => {
  test("places a direct skill and preference match ahead of a newer weak match", () => {
    const ranked = rankRecommendedJobs({
      profile: {
        skills: ["React", "JavaScript"],
        experienceLevel: "mid",
        jobPreferences: {
          categories: ["technology"],
          jobTypes: ["full-time"],
          workModes: ["remote"],
        },
      },
      savedJobs: [],
      appliedJobs: [],
      now: new Date("2026-08-31T00:00:00.000Z"),
      jobs: [
        {
          _id: "weak",
          skills: [],
          category: "sales",
          jobType: "contract",
          workMode: "onsite",
          experienceLevel: "entry",
          createdAt: "2026-08-30T00:00:00.000Z",
        },
        {
          _id: "match",
          skills: ["react"],
          category: "technology",
          jobType: "full-time",
          workMode: "remote",
          experienceLevel: "mid",
          createdAt: "2026-08-20T00:00:00.000Z",
        },
      ],
    });

    expect(ranked.map(({ job }) => job._id)).toEqual(["match", "weak"]);
    expect(ranked[0].recommendationReason).toBe("Matches your React skills");
  });

  test("uses a small saved-job similarity boost without changing the neutral reason", () => {
    const ranked = rankRecommendedJobs({
      profile: { skills: [], jobPreferences: {} },
      savedJobs: [{ job: { category: "technology" } }],
      appliedJobs: [],
      now: new Date("2026-08-31T00:00:00.000Z"),
      jobs: [
        { _id: "unrelated", category: "sales", createdAt: "2026-08-10T00:00:00.000Z" },
        { _id: "related", category: "technology", createdAt: "2026-08-10T00:00:00.000Z" },
      ],
    });

    expect(ranked.map(({ job }) => job._id)).toEqual(["related", "unrelated"]);
    expect(ranked[0].recommendationReason).toBe("Recently posted");
  });

  test("uses the neutral reason when no profile or behavior match exists", () => {
    const [result] = rankRecommendedJobs({
      profile: { skills: [], jobPreferences: {} },
      savedJobs: [],
      appliedJobs: [],
      now: new Date("2026-08-31T00:00:00.000Z"),
      jobs: [{ _id: "new", skills: [], createdAt: "2026-08-30T00:00:00.000Z" }],
    });

    expect(result.recommendationReason).toBe("Recently posted");
  });

  test("orders an otherwise equal result by job ID for stable pagination", () => {
    const ranked = rankRecommendedJobs({
      profile: { skills: [], jobPreferences: {} },
      savedJobs: [],
      appliedJobs: [],
      now: new Date("2026-08-31T00:00:00.000Z"),
      jobs: [
        { _id: "b", skills: [], createdAt: "2026-08-01T00:00:00.000Z" },
        { _id: "a", skills: [], createdAt: "2026-08-01T00:00:00.000Z" },
      ],
    });

    expect(ranked.map(({ job }) => job._id)).toEqual(["a", "b"]);
  });
});
