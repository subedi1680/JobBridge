const mongoose = require("mongoose");
const User = require("../models/User");
const Job = require("../models/Job");

function validateDemoTarget(env) {
  if (env.NODE_ENV === "production" || env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("Demo seed requires ALLOW_DEMO_SEED=true outside production");
  }
  // Deliberately exclude credentials, remote hosts, query options and replica sets.
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d{1,5}\/jobbridge_demo_[a-z0-9_]+$/.test(env.DEMO_MONGODB_URI || "")) {
    throw new Error("Use a dedicated localhost jobbridge_demo_* database URI");
  }
  if (!env.DEMO_PASSWORD || env.DEMO_PASSWORD.length < 16) {
    throw new Error("Supply a DEMO_PASSWORD of at least 16 characters");
  }
  return env.DEMO_MONGODB_URI;
}

async function seed(env = process.env) {
  const uri = validateDemoTarget(env);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false });
  try {
    if ((await mongoose.connection.db.listCollections().toArray()).length) {
      throw new Error("Refusing to seed a nonempty database; choose a fresh demo name");
    }
    await User.createIndexes();
    await Job.createIndexes();
    const employer = await User.create({
      firstName: "Demo", lastName: "Employer", email: "employer@example.com",
      password: env.DEMO_PASSWORD, userType: "employer", isEmailVerified: true,
      employerProfile: { companyName: "Synthetic Studio", companySize: "11-50", industry: "Technology", companyLocation: "Kathmandu", companyDescription: "Fictional organization for local demonstrations." },
    });
    await User.create({
      firstName: "Demo", lastName: "Candidate", email: "candidate@example.com",
      password: env.DEMO_PASSWORD, userType: "jobseeker", isEmailVerified: true,
      profile: { location: "Kathmandu", bio: "Synthetic candidate, not a real person." },
      jobSeekerProfile: { headline: "Frontend developer", skills: ["JavaScript", "React", "CSS"], experience: "entry", experienceLevel: "entry" },
    });
    const titles = ["Frontend Developer", "Backend Developer", "Product Designer", "QA Engineer", "Marketing Associate", "Data Analyst"];
    const teams = ["Phewa Studio", "Seti Digital", "Sajha Labs", "Himal Systems", "Taal Creative", "Bheri Analytics"];
    const descriptions = [
      "Build accessible React components for a travel planner. Pair with designers to improve the booking experience on slower connections.",
      "Design a Node.js API for a logistics dashboard. Work on data models, automated tests and performance monitoring.",
      "Interview shop owners and prototype the inventory tools they use every day. Test your designs with a small research team.",
      "Plan release checks for a mobile commerce platform and write browser tests for the most important checkout flows.",
      "Work with a mentor to plan a campaign for a new illustration studio. Track the results and share the lessons with the team.",
      "Turn monthly sales reports into useful dashboards. Help regional teams understand trends and spot data quality issues."
    ];
    await Job.create(titles.map((title, index) => ({
      title, company: employer._id, companyName: teams[index], location: index % 2 ? "Remote" : index === 2 ? "Kathmandu" : "Pokhara",
      description: descriptions[index],
      jobType: index === 4 ? "internship" : "full-time", workMode: index % 2 ? "remote" : "hybrid",
      experienceLevel: index < 2 ? "entry" : "mid", category: index === 4 ? "marketing" : index === 2 ? "design" : "technology",
      skills: [["React", "JavaScript", "CSS"], ["Node.js", "MongoDB"], ["Figma","UX research"], ["Testing","Playwright"], ["Copywriting","Analytics"], ["SQL","Python"]][index],
      salary: { min: 30000 + index * 5000, max: 50000 + index * 5000, currency: "NPR", period: "monthly" },
      applicationDeadline: new Date(Date.now() + 30 * 86400000), status: "active",
    })));
    console.log("Created 2 synthetic accounts and 6 jobs. Login: employer@example.com or candidate@example.com with your supplied DEMO_PASSWORD.");
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  require("dotenv").config();
  seed().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { validateDemoTarget, seed };
