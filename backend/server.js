const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const { validateEnvironment } = require('./config/environment');

const guest = process.env.PORTFOLIO_GUEST === "true";
if (!guest) dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Cache-Control': 'no-store' });
  if (process.env.NODE_ENV === 'production') res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.use(
  cors({
    origin: guest ? process.env.FRONTEND_URL :
      process.env.NODE_ENV === "production"
        ? process.env.FRONTEND_URL
        : [process.env.FRONTEND_URL || 'http://localhost:5173', "http://localhost:5174", 'http://127.0.0.1:5173'],
    credentials: true,
  }),
);
app.use(express.json({ limit: guest ? "2kb" : "100kb" }));
app.use(express.urlencoded({ extended: true, limit: guest ? "2kb" : "100kb", parameterLimit: 100 }));

if (guest) require('./guest')(app);

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/jobs", require("./routes/jobs"));
app.use("/api/applications", require("./routes/applications"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/saved-jobs", require("./routes/savedJobs"));
app.use("/api/profile-views", require("./routes/profileViews"));
app.use("/api/location", require("./routes/location"));
app.use("/api/ai-matching", require("./routes/ai-matching/ranking"));
app.use("/api/messaging", require("./routes/messaging")); // Merged messaging routes (conversations, messages, attachments)
app.use("/api/admin", require("./routes/admin")); // Admin routes
app.use("/api/job-reports", require("./routes/jobReports")); // Job reports

// Health check route
app.get("/api/health", (req, res) => {
  res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
    message: "JobBridge API is running!",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.name === 'MulterError') return res.status(400).json({ success: false, message: 'Invalid upload or file too large.' });
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ success: false, message: 'Invalid request data.' });
  if (err.statusCode && err.statusCode < 500) return res.status(err.statusCode).json({ success: false, message: err.message });
  if (err.status === 413 || err.type === 'entity.parse.failed') return res.status(err.status || 400).json({ success: false, message: 'Invalid request body.' });
  console.error(err.stack);
  res.status(500).json({
    message: "Something went wrong!",
    error:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Internal server error",
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Connect to MongoDB
if (require.main === module) {
validateEnvironment();
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");

    // Initialize GridFS for file storage
    const { initializeGridFS } = require("./utils/gridfs");
    try {
      initializeGridFS();
    } catch (error) {
      console.error("⚠️  GridFS initialization failed:", error.message);
    }

    // Initialize AI service (preload models)
    if (!guest) require("./ai-service")
      .initialize()
      .then(() => {
        console.log("🤖 AI service initialized");
      })
      .catch((error) => {
        console.error("⚠️  AI service initialization failed:", error.message);
        console.log("   AI features will be initialized on first use");
      });

    // Start server
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, process.env.BIND_HOST || "0.0.0.0", () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📍 API URL: http://localhost:${PORT}/api`);
      console.log(`🏥 Health check: http://localhost:${PORT}/api/health`);
    });
  })
  .catch((error) => {
    console.error("❌ MongoDB connection error:", error);
    process.exit(1);
  });

// Handle unhandled promise rejections
process.on("unhandledRejection", (err, promise) => {
  console.log("❌ Unhandled Promise Rejection:", err.message);
  process.exit(1);
});
}

module.exports = app;
