const express = require("express");

jest.mock("../models/Job", () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
}));
jest.mock("../models/Application", () => ({ find: jest.fn() }));
jest.mock("../models/SavedJob", () => ({
  create: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndDelete: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock("../models/User", () => ({ findById: jest.fn() }));
jest.mock("../middleware/auth", () => ({
  auth: (req, _res, next) => {
    req.user = { id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439011" };
    next();
  },
  optionalAuth: (_req, _res, next) => next(),
  requireUserType: () => (_req, _res, next) => next(),
}));

const jobsRouter = require("../routes/jobs");
const Application = require("../models/Application");
const Job = require("../models/Job");
const SavedJob = require("../models/SavedJob");
const User = require("../models/User");

function leanQuery(value) {
  return {
    populate: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue(value),
  };
}

describe("job routes", () => {
  let server;
  let baseUrl;

  beforeAll((done) => {
    const app = express();
    app.use(express.json());
    app.use("/api/jobs", jobsRouter);
    server = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      done();
    });
  });

  afterAll((done) => {
    server.close(() => done());
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("rejects a non-positive personalized-feed page", async () => {
    const response = await fetch(`${baseUrl}/api/jobs/recommended?page=0`);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      message: "Validation failed",
    });
  });

  test("rejects a malformed job ID before querying MongoDB", async () => {
    const response = await fetch(`${baseUrl}/api/jobs/not-a-valid-id`);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      success: false,
      message: "Invalid job ID",
    });
  });

  test("does not return jobs the jobseeker applied to or dismissed", async () => {
    const allowedJob = {
      _id: "allowed",
      status: "active",
      category: "technology",
      skills: ["react"],
      createdAt: "2026-08-30T00:00:00.000Z",
    };
    const appliedJob = { _id: "applied", status: "active", createdAt: "2026-08-31T00:00:00.000Z" };
    const savedAppliedJob = { _id: "saved-applied", status: "active", createdAt: "2026-08-31T00:00:00.000Z" };
    const dismissedJob = { _id: "dismissed", status: "active", createdAt: "2026-08-31T00:00:00.000Z" };
    User.findById.mockReturnValue(leanQuery({
      jobSeekerProfile: { skills: ["React"], jobPreferences: { categories: ["technology"] } },
    }));
    SavedJob.find.mockReturnValue(leanQuery([
      { status: "not_interested", job: dismissedJob },
      { status: "applied", job: savedAppliedJob },
    ]));
    Application.find.mockReturnValue(leanQuery([{ job: appliedJob }]));
    Job.find.mockImplementation((filter) => {
      const excludedIds = new Set(filter._id?.$nin?.map(String));
      return leanQuery([allowedJob, appliedJob, savedAppliedJob, dismissedJob].filter((job) => !excludedIds.has(job._id)));
    });

    const response = await fetch(`${baseUrl}/api/jobs/recommended`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.jobs).toEqual([
      expect.objectContaining({ _id: "allowed", recommendationReason: "Matches your React skills" }),
    ]);
  });

  test("clamps a feed request beyond the final available page", async () => {
    const job = {
      _id: "allowed",
      status: "active",
      category: "technology",
      skills: ["react"],
      createdAt: "2026-08-30T00:00:00.000Z",
    };
    User.findById.mockReturnValue(leanQuery({ jobSeekerProfile: {} }));
    SavedJob.find.mockReturnValue(leanQuery([]));
    Application.find.mockReturnValue(leanQuery([]));
    Job.find.mockReturnValue(leanQuery([job]));

    const response = await fetch(`${baseUrl}/api/jobs/recommended?page=3&limit=1`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.pagination).toMatchObject({
      currentPage: 1,
      totalPages: 1,
    });
    expect(payload.data.jobs).toEqual([
      expect.objectContaining({ _id: "allowed" }),
    ]);
  });

  test("returns a not-found response when dismissing an unknown job", async () => {
    Job.findOne.mockResolvedValue(null);

    const response = await fetch(
      `${baseUrl}/api/jobs/507f1f77bcf86cd799439011/not-interested`,
      { method: "POST" },
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      success: false,
      message: "Job not found",
    });
  });

  test("treats repeated restore requests as successful", async () => {
    Job.findOne.mockResolvedValue({ _id: "507f1f77bcf86cd799439011" });
    SavedJob.findOneAndDelete.mockResolvedValue(null);

    const response = await fetch(
      `${baseUrl}/api/jobs/507f1f77bcf86cd799439011/not-interested`,
      { method: "DELETE" },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      message: "Job restored to recommendations",
    });
  });

  test("treats a duplicate-key dismissal race as an already-hidden job", async () => {
    Job.findOne.mockResolvedValue({ _id: "507f1f77bcf86cd799439011" });
    SavedJob.findOneAndUpdate.mockRejectedValue({ code: 11000 });
    SavedJob.findOne.mockResolvedValue({ status: "not_interested" });

    const response = await fetch(
      `${baseUrl}/api/jobs/507f1f77bcf86cd799439011/not-interested`,
      { method: "POST" },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      message: "Job hidden from recommendations",
    });
  });
});
