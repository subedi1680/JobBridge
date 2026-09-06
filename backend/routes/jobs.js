const express = require("express");
const { body, validationResult, param, query } = require("express-validator");
const mongoose = require("mongoose");
const Job = require("../models/Job");
const Application = require("../models/Application");
const SavedJob = require("../models/SavedJob");
const User = require("../models/User");
const { auth, optionalAuth, requireUserType } = require("../middleware/auth");
const {
  getJobIds,
  rankRecommendedJobs,
} = require("../utils/jobRecommendations");

const { buildJobFilters } = require("../utils/jobFilters");
const router = express.Router();

router.param("id", (req, res, next, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: "Invalid job ID" });
  }
  next();
});

// @route   GET /api/jobs
// @desc    Get all active jobs with filtering and pagination
// @access  Public
router.get(
  "/",
  [
    query("sortBy").optional().isIn(["createdAt", "title", "salary.min", "salary.max"]),
    query("sortOrder").optional().isIn(["asc", "desc"]),
    query("minSalary").optional().isFloat({ min: 0, max: 1e12 }),
    query("maxSalary").optional().isFloat({ min: 0, max: 1e12 }).custom((value, { req }) => req.query.minSalary === undefined || Number(value) >= Number(req.query.minSalary)),
    query("salaryCurrency").optional().isString().matches(/^[A-Z]{3}$/),
    query("salaryPeriod").optional().isIn(["hourly", "monthly", "yearly"]),
    query("postedWithin").optional().isIn(["1", "7", "30"]),
    query("minSalary").custom((_value, { req }) => (req.query.minSalary === undefined && req.query.maxSalary === undefined) || (!!req.query.salaryCurrency && !!req.query.salaryPeriod)).withMessage("Salary filters require currency and period"),
    query("page")
      .optional()
      .isInt({ min: 1 })
      .withMessage("Page must be a positive integer"),
    query("limit")
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage("Limit must be between 1 and 50"),
    query("search")
      .optional()
      .isString()
      .isLength({ max: 100 })
      .withMessage("Search term too long"),
    query("location")
      .optional()
      .isString()
      .isLength({ max: 100 })
      .withMessage("Location filter too long"),
    query("jobType")
      .optional()
      .isIn(["full-time", "part-time", "contract", "internship", "freelance"]),
    query("workMode").optional().isIn(["remote", "onsite", "hybrid"]),
    query("experienceLevel")
      .optional()
      .isIn(["entry", "mid", "senior", "executive"]),
    query("category")
      .optional()
      .isIn([
        "technology",
        "marketing",
        "sales",
        "design",
        "finance",
        "hr",
        "operations",
        "customer-service",
        "healthcare",
        "education",
        "legal",
        "other",
      ]),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const {
        page = 1,
        limit = 10,
        search,
        location,
        jobType,
        workMode,
        experienceLevel,
        category,
        sortBy = "createdAt",
        sortOrder = "desc",
      } = req.query;

      const filters = buildJobFilters(req.query);
      const countFilters = filters;
      let query = Job.findActiveJobs(filters);

      // Apply sorting
      const sortOptions = {};
      sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;
      query = query.sort(sortOptions);

      // Apply pagination
      const skip = (page - 1) * limit;
      query = query.skip(skip).limit(parseInt(limit));

      const jobs = await query;
      const total = await Job.countDocuments(countFilters);

      res.json({
        success: true,
        data: {
          jobs,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalJobs: total,
            hasNext: page * limit < total,
            hasPrev: page > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get jobs error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   GET /api/jobs/categories
// @desc    Get all available job categories with search functionality
// @access  Public
router.get("/categories", async (req, res) => {
  try {
    const { search } = req.query;

    // All available categories from the Job model enum
    const allCategories = [
      "technology",
      "marketing",
      "sales",
      "design",
      "finance",
      "hr",
      "operations",
      "customer-service",
      "healthcare",
      "education",
      "legal",
      "other",
    ];

    // Create category objects with display names and job counts
    let categories = await Promise.all(
      allCategories.map(async (category) => {
        const jobCount = await Job.countDocuments({
          status: "active",
          category: category,
        });

        return {
          value: category,
          label: category
            .split("-")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" "),
          jobCount: jobCount,
        };
      }),
    );

    // Filter by search term if provided
    if (search) {
      const searchTerm = search.toLowerCase();
      categories = categories.filter(
        (category) =>
          category.label.toLowerCase().includes(searchTerm) ||
          category.value.toLowerCase().includes(searchTerm),
      );
    }

    // Sort by job count (descending) then by label
    categories.sort((a, b) => {
      if (b.jobCount !== a.jobCount) {
        return b.jobCount - a.jobCount;
      }
      return a.label.localeCompare(b.label);
    });

    res.json({
      success: true,
      data: { categories },
    });
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// @route   GET /api/jobs/recommended
// @desc    Get recommended jobs for job seeker based on their preferences
// @access  Private (Job seekers only)
router.get(
  "/recommended",
  [
    auth,
    requireUserType("jobseeker"),
    query("page")
      .optional()
      .isInt({ min: 1 })
      .withMessage("Page must be a positive integer"),
    query("limit")
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage("Limit must be between 1 and 50"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const page = Number(req.query.page || 1);
      const limit = Number(req.query.limit || 10);
      const user = await User.findById(req.user.id).lean();
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const rankingFields =
        "skills category jobType workMode experienceLevel createdAt";
      const [savedRecords, applications] = await Promise.all([
        SavedJob.find({ user: req.user.id }).populate("job", rankingFields).lean(),
        Application.find({ applicant: req.user.id })
          .populate("job", rankingFields)
          .lean(),
      ]);
      const dismissedIds = getJobIds(
        savedRecords.filter((record) => record.status === "not_interested"),
      );
      const appliedIds = new Set([
        ...getJobIds(applications),
        ...getJobIds(
          savedRecords.filter((record) => record.status === "applied"),
        ),
      ]);
      const savedIds = getJobIds(
        savedRecords.filter((record) => record.status === "saved"),
      );
      // ponytail: rank newest 500 eligible jobs; use indexed retrieval when catalog recall needs grow.
      const candidateJobs = await Job.find({
        status: "active",
        $or: [{ applicationDeadline: null }, { applicationDeadline: { $gt: new Date() } }],
        _id: { $nin: [...dismissedIds, ...appliedIds] },
      })
        .populate(
          "company",
          "firstName lastName employerProfile.companyName employerProfile.companySize",
        )
        .sort({ createdAt: -1, _id: -1 })
        .limit(500)
        .lean();
      const rankedJobs = rankRecommendedJobs({
        jobs: candidateJobs,
        profile: user.jobSeekerProfile,
        savedJobs: savedRecords.filter((record) => record.status === "saved"),
        appliedJobs: applications,
      });
      const totalJobs = rankedJobs.length;
      const totalPages = Math.ceil(totalJobs / limit);
      const currentPage = totalPages ? Math.min(page, totalPages) : 1;
      const jobs = rankedJobs
        .slice((currentPage - 1) * limit, currentPage * limit)
        .map(({ job, recommendationReason }) => ({
          ...job,
          recommendationReason,
          isSaved: savedIds.has(String(job._id)),
        }));

      res.json({
        success: true,
        data: {
          jobs,
          pagination: {
            currentPage,
            totalPages,
            totalJobs,
            hasNext: currentPage * limit < totalJobs,
            hasPrev: currentPage > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get recommended jobs error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   POST /api/jobs/:id/not-interested
// @desc    Hide a job from the current jobseeker's recommendations
// @access  Private (Job seekers only)
router.post(
  "/:id/not-interested",
  [
    auth,
    requireUserType("jobseeker"),
    param("id").isMongoId().withMessage("Invalid job ID"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const job = await Job.findOne({ _id: req.params.id, status: "active" });
      if (!job) {
        return res.status(404).json({ success: false, message: "Job not found" });
      }

      try {
        await SavedJob.findOneAndUpdate(
          {
            user: req.user.id,
            job: job._id,
            status: { $nin: ["saved", "applied"] },
          },
          {
            $set: { status: "not_interested" },
            $setOnInsert: {
              user: req.user.id,
              job: job._id,
            },
          },
          { new: true, upsert: true },
        );
      } catch (writeError) {
        if (writeError.code !== 11000) throw writeError;

        const savedRecord = await SavedJob.findOne({
          user: req.user.id,
          job: job._id,
        });
        if (savedRecord?.status === "saved" || savedRecord?.status === "applied") {
          return res.status(409).json({
            success: false,
            message: "Saved or applied jobs cannot be dismissed",
          });
        }
      }

      res.json({ success: true, message: "Job hidden from recommendations" });
    } catch (error) {
      console.error("Hide recommended job error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   DELETE /api/jobs/:id/not-interested
// @desc    Restore a job to the current jobseeker's recommendations
// @access  Private (Job seekers only)
router.delete(
  "/:id/not-interested",
  [
    auth,
    requireUserType("jobseeker"),
    param("id").isMongoId().withMessage("Invalid job ID"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const job = await Job.findOne({ _id: req.params.id, status: "active" });
      if (!job) {
        return res.status(404).json({ success: false, message: "Job not found" });
      }

      await SavedJob.findOneAndDelete({
        user: req.user.id,
        job: job._id,
        status: "not_interested",
      });
      res.json({ success: true, message: "Job restored to recommendations" });
    } catch (error) {
      console.error("Restore recommended job error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   GET /api/jobs/:id
// @desc    Get single job by ID
// @access  Public (with optional auth to check application status)
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate(
      "company",
      "firstName lastName employerProfile.companyName employerProfile.companySize employerProfile.companyDescription employerProfile.companyWebsite",
    );

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    // Increment view count
    await job.incrementViewCount();

    // Check if user has applied (if authenticated)
    let hasApplied = false;
    let applicationStatus = null;

    if (req.user && req.user.userId) {
      const existingApplication = await Application.findOne({
        job: req.params.id,
        applicant: req.user.userId,
        status: { $ne: "withdrawn" },
      });

      if (existingApplication) {
        hasApplied = true;
        applicationStatus = existingApplication.status;
      }
    }

    res.json({
      success: true,
      data: {
        job,
        hasApplied,
        applicationStatus,
      },
    });
  } catch (error) {
    console.error("Get job error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// @route   POST /api/jobs
// @desc    Create a new job posting
// @access  Private (Employers only)
router.post(
  "/",
  [
    auth,
    requireUserType("employer"),
    body("title")
      .trim()
      .isLength({ min: 5, max: 100 })
      .withMessage("Title must be between 5 and 100 characters"),
    body("description")
      .trim()
      .isLength({ min: 50, max: 5000 })
      .withMessage("Description must be between 50 and 5000 characters"),
    body("location")
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Location must be between 2 and 100 characters"),
    body("jobType")
      .isIn(["full-time", "part-time", "contract", "internship", "freelance"])
      .withMessage("Invalid job type"),
    body("workMode")
      .isIn(["remote", "onsite", "hybrid"])
      .withMessage("Invalid work mode"),
    body("experienceLevel")
      .isIn(["entry", "mid", "senior", "executive"])
      .withMessage("Invalid experience level"),
    body("category")
      .isIn([
        "technology",
        "marketing",
        "sales",
        "design",
        "finance",
        "hr",
        "operations",
        "customer-service",
        "healthcare",
        "education",
        "legal",
        "other",
      ])
      .withMessage("Invalid category"),
    body("skills").optional().isArray().withMessage("Skills must be an array"),
    body("requirements")
      .optional()
      .isArray()
      .withMessage("Requirements must be an array"),
    body("responsibilities")
      .optional()
      .isArray()
      .withMessage("Responsibilities must be an array"),
    body("benefits")
      .optional()
      .isArray()
      .withMessage("Benefits must be an array"),
    body("salary.min")
      .optional()
      .isNumeric()
      .withMessage("Minimum salary must be a number"),
    body("salary.max")
      .optional()
      .isNumeric()
      .withMessage("Maximum salary must be a number"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      // Fetch complete user data to get company name
      const user = await require("../models/User").findById(req.user.userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      // Determine company name based on user type
      let companyName;
      if (user.userType === "employer" && user.employerProfile?.companyName) {
        companyName = user.employerProfile.companyName;
      } else {
        companyName = `${user.firstName} ${user.lastName}`;
      }

      const jobData = {
        ...req.body,
        company: req.user.userId,
        companyName: companyName,
      };

      const job = new Job(jobData);
      await job.save();

      await job.populate(
        "company",
        "firstName lastName employerProfile.companyName employerProfile.companySize",
      );

      res.status(201).json({
        success: true,
        message: "Job posted successfully",
        data: { job },
      });
    } catch (error) {
      console.error("Create job error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   PUT /api/jobs/:id
// @desc    Update job posting
// @access  Private (Job owner only)
router.put(
  "/:id",
  [
    auth,
    requireUserType("employer"),
    body("title")
      .optional()
      .trim()
      .isLength({ min: 5, max: 100 })
      .withMessage("Title must be between 5 and 100 characters"),
    body("description")
      .optional()
      .trim()
      .isLength({ min: 50, max: 5000 })
      .withMessage("Description must be between 50 and 5000 characters"),
    body("location")
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Location must be between 2 and 100 characters"),
    body("jobType")
      .optional()
      .isIn(["full-time", "part-time", "contract", "internship", "freelance"])
      .withMessage("Invalid job type"),
    body("workMode")
      .optional()
      .isIn(["remote", "onsite", "hybrid"])
      .withMessage("Invalid work mode"),
    body("experienceLevel")
      .optional()
      .isIn(["entry", "mid", "senior", "executive"])
      .withMessage("Invalid experience level"),
    body("status")
      .optional()
      .isIn(["draft", "active", "paused", "closed"])
      .withMessage("Invalid status"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const job = await Job.findById(req.params.id);

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Job not found",
        });
      }

      // Check if user owns this job
      if (job.company.toString() !== req.user.userId) {
        return res.status(403).json({
          success: false,
          message: "Access denied. You can only edit your own job postings.",
        });
      }

      // Update job
      Object.assign(job, req.body);
      await job.save();

      await job.populate(
        "company",
        "firstName lastName employerProfile.companyName employerProfile.companySize",
      );

      res.json({
        success: true,
        message: "Job updated successfully",
        data: { job },
      });
    } catch (error) {
      console.error("Update job error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   DELETE /api/jobs/:id
// @desc    Delete job posting
// @access  Private (Job owner only)
router.delete("/:id", [auth, requireUserType("employer")], async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    // Check if user owns this job
    if (job.company.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You can only delete your own job postings.",
      });
    }

    await Job.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: "Job deleted successfully",
    });
  } catch (error) {
    console.error("Delete job error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// @route   GET /api/jobs/employer/my-jobs
// @desc    Get employer's job postings
// @access  Private (Employers only)
router.get(
  "/employer/my-jobs",
  [auth, requireUserType("employer")],
  async (req, res) => {
    try {
      const { status, page = 1, limit = 10 } = req.query;

      const filters = { company: req.user.userId };
      if (status) filters.status = status;

      const skip = (page - 1) * limit;

      const jobs = await Job.find(filters)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate("company", "firstName lastName employerProfile.companyName");

      const total = await Job.countDocuments(filters);

      res.json({
        success: true,
        data: {
          jobs,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalJobs: total,
            hasNext: page * limit < total,
            hasPrev: page > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get employer jobs error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  },
);

// @route   GET /api/jobs/stats/categories
// @desc    Get job statistics by category
// @access  Public
router.get("/stats/categories", async (req, res) => {
  try {
    const stats = await Job.aggregate([
      { $match: { status: "active" } },
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    res.json({
      success: true,
      data: { stats },
    });
  } catch (error) {
    console.error("Get category stats error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

module.exports = router;
