
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const fs = require("fs");

dotenv.config({ path: path.join(__dirname, "../.env") });

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const Complaint = require("./models/Complaint");
const protect = require("./middleware/authMiddleware");
const adminOnly = require("./middleware/adminMiddleware");

const app = express();

// CORS configuration
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5174",
    ],
    credentials: true,
  })
);

// Request body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Serve uploaded images
const rootUploads = path.join(__dirname, "../uploads");
const srcUploads = path.join(__dirname, "uploads");

const uploadsPath = fs.existsSync(rootUploads)
  ? rootUploads
  : srcUploads;

app.use("/uploads", express.static(uploadsPath));

// Health checks
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Track My Street backend is running",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "API is working",
  });
});

// Existing API routes
app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/notifications", notificationRoutes);

// =====================================================
// ADMIN DASHBOARD STATISTICS
// GET /api/dashboard/statistics
// =====================================================
app.get(
  "/api/dashboard/statistics",
  protect,
  adminOnly,
  async (req, res, next) => {
    try {
      const [
        total,
        pending,
        inProgress,
        resolved,
        highSeverity,
        byDamageType,
      ] = await Promise.all([
        Complaint.countDocuments(),

        Complaint.countDocuments({
          status: "Pending",
        }),

        Complaint.countDocuments({
          status: "In Progress",
        }),

        Complaint.countDocuments({
          status: "Resolved",
        }),

        Complaint.countDocuments({
          severity: { $in: ["High", "Critical"] },
        }),

        Complaint.aggregate([
          {
            $group: {
              _id: {
                $ifNull: ["$damageType", "other"],
              },
              count: { $sum: 1 },
            },
          },
          {
            $sort: { count: -1 },
          },
        ]),
      ]);

      res.json({
        total,
        pending,
        inProgress,
        resolved,
        highSeverity,
        byDamageType,
      });
    } catch (error) {
      next(error);
    }
  }
);

// =====================================================
// ADMIN ROAD DAMAGE MAP
// GET /api/map/complaints
// =====================================================
app.get(
  "/api/map/complaints",
  protect,
  adminOnly,
  async (req, res, next) => {
    try {
      const complaints = await Complaint.find({})
        .select(
          "title description damageType severity status latitude longitude location image createdAt"
        )
        .sort({ createdAt: -1 })
        .lean();

      res.json({
        count: complaints.length,
        complaints,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error("Backend error:", err);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;

// Start server after database connection
async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(
        `Track My Street backend running at http://localhost:${PORT}`
      );
      console.log("MongoDB connected successfully");
      console.log(`Serving uploads from: ${uploadsPath}`);
      console.log("Dashboard statistics route registered");
      console.log("Map complaints route registered");
    });
  } catch (error) {
    console.error("Failed to start backend:", error.message);
    process.exit(1);
  }
}

startServer();
