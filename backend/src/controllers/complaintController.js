
const Complaint = require("../models/Complaint");
const ComplaintHistory = require("../models/ComplaintHistory");
const Notification = require("../models/Notification");

// Safely parse JSON values sent through multipart/form-data.
const parseJSON = (value) => {
  if (!value) return null;
  if (typeof value === "object") return value;

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

// Validate GPS coordinates.
const parseCoordinate = (value, min, max) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < min || number > max) {
    return null;
  }

  return number;
};

// Save a history record without undoing a successful complaint operation
// if history saving fails.
const saveComplaintHistory = async ({
  complaint,
  previousStatus,
  newStatus,
  changedBy,
  remark,
}) => {
  try {
    await ComplaintHistory.create({
      complaint: complaint._id,
      previousStatus,
      newStatus,
      changedBy,
      remark,
    });
  } catch (error) {
    console.error("Could not save complaint history:", error);
  }
};

// CREATE COMPLAINT
const createComplaint = async (req, res) => {
  try {
    const {
      title,
      description,
      damageType,
      severity,
      location,
      latitude,
      longitude,
      aiDetection: aiDetectionInput,
    } = req.body;

    if (!title || !description || !damageType || !severity) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required complaint details.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a road damage image.",
      });
    }

    const lat = parseCoordinate(latitude, -90, 90);
    const lng = parseCoordinate(longitude, -180, 180);

    if (lat === null || lng === null) {
      return res.status(400).json({
        success: false,
        message: "Valid GPS latitude and longitude are required.",
      });
    }

    const aiDetection = parseJSON(aiDetectionInput);

    if (
      !aiDetection ||
      typeof aiDetection !== "object" ||
      aiDetection.damage_detected !== true
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid AI damage detection results are required.",
      });
    }

    const validSeverities = ["Low", "Medium", "High", "Critical"];

    const normalizedSeverity = validSeverities.find(
      (item) =>
        item.toLowerCase() === String(severity).trim().toLowerCase()
    );

    if (!normalizedSeverity) {
      return res.status(400).json({
        success: false,
        message: "Invalid damage severity.",
      });
    }

    const imagePath = `/uploads/${req.file.filename}`;

    const complaint = await Complaint.create({
      user: req.user.id,
      title: title.trim(),
      description: description.trim(),
      image: imagePath,
      damageType,
      severity: normalizedSeverity,
      status: "Pending",
      latitude: lat,
      longitude: lng,
      location:
        location || `Latitude: ${lat}, Longitude: ${lng}`,
      aiDetection,
    });

    // Save the initial status in the history collection.
    await saveComplaintHistory({
      complaint,
      previousStatus: "",
      newStatus: "Pending",
      changedBy: req.user.id,
      remark: "Complaint submitted",
    });

    // Notify the citizen.
    try {
      await Notification.create({
        user: complaint.user,
        complaint: complaint._id,
        title: "Complaint Submitted",
        message: `Your complaint "${complaint.title}" was submitted successfully and is pending review.`,
        type: "Complaint Created",
      });
    } catch (notificationError) {
      console.error(
        "Complaint created, but notification could not be saved:",
        notificationError
      );
    }

    return res.status(201).json({
      success: true,
      message: "Complaint submitted successfully.",
      complaint,
    });
  } catch (error) {
    console.error("Create complaint error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create complaint.",
    });
  }
};

// GET THE LOGGED-IN CITIZEN'S COMPLAINTS
const getComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find({
      user: req.user.id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      complaints,
    });
  } catch (error) {
    console.error("Get complaints error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch complaints.",
    });
  }
};

// GET ONE COMPLAINT
const getComplaintById = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const isOwner =
      String(complaint.user) === String(req.user.id);
    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this complaint.",
      });
    }

    return res.status(200).json({
      success: true,
      complaint,
    });
  } catch (error) {
    console.error("Get complaint by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch complaint.",
    });
  }
};

// GET ALL COMPLAINTS FOR THE ADMIN DASHBOARD
const getAdminComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      complaints,
    });
  } catch (error) {
    console.error("Get admin complaints error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin complaints.",
    });
  }
};

// UPDATE COMPLAINT STATUS
const updateComplaintStatus = async (req, res) => {
  try {
    const { status, remark } = req.body;

    const allowedStatuses = [
      "Pending",
      "In Progress",
      "Resolved",
      "Rejected",
    ];

    const normalizedStatus = allowedStatuses.find(
      (item) =>
        item.toLowerCase() ===
        String(status || "").trim().toLowerCase()
    );

    if (!normalizedStatus) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint status.",
      });
    }

    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const previousStatus = complaint.status;

    // Update the complaint.
    complaint.status = normalizedStatus;
    await complaint.save();

    // Record the status change only if the status changed.
    if (previousStatus !== normalizedStatus) {
      await saveComplaintHistory({
        complaint,
        previousStatus,
        newStatus: normalizedStatus,
        changedBy: req.user.id,
        remark:
          typeof remark === "string" && remark.trim()
            ? remark.trim()
            : `Status changed from ${previousStatus} to ${normalizedStatus}`,
      });

      // Notify the citizen.
      try {
        const isResolved = normalizedStatus === "Resolved";

        await Notification.create({
          user: complaint.user,
          complaint: complaint._id,
          title: isResolved
            ? "Complaint Resolved"
            : "Complaint Status Updated",
          message: `The status of your complaint "${complaint.title}" changed from "${previousStatus}" to "${normalizedStatus}".`,
          type: isResolved
            ? "Complaint Resolved"
            : "Status Updated",
        });
      } catch (notificationError) {
        console.error(
          "Status updated, but notification could not be saved:",
          notificationError
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Complaint status updated.",
      complaint,
    });
  } catch (error) {
    console.error("Update complaint status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update complaint status.",
    });
  }
};

// GET COMPLAINT HISTORY
const getComplaintHistory = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const isOwner =
      String(complaint.user) === String(req.user.id);
    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this complaint.",
      });
    }

    // Fetch actual history entries, oldest first.
    const history = await ComplaintHistory.find({
      complaint: complaint._id,
    }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      history,
    });
  } catch (error) {
    console.error("Get complaint history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch complaint history.",
    });
  }
};

module.exports = {
  createComplaint,
  getComplaints,
  getComplaintById,
  getAdminComplaints,
  updateComplaintStatus,
  getComplaintHistory,
};
