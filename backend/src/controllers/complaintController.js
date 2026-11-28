
const mongoose = require("mongoose");

const Complaint = require("../models/Complaint");
const ComplaintHistory = require("../models/ComplaintHistory");
const Notification = require("../models/Notification");
const Authority = require("../models/Authority");

// Resolve the authenticated user's MongoDB ID.
const getUserId = (req) => req.user?._id || req.user?.id;

// Parse JSON values received through multipart/form-data.
const parseJSON = (value) => {
  if (!value) return null;

  if (typeof value === "object") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

// Validate and convert GPS coordinates.
const parseCoordinate = (value, min, max) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < min ||
    number > max
  ) {
    return null;
  }

  return number;
};

// Save a notification without undoing a successful main operation.
const createNotificationSafely = async (data) => {
  try {
    if (!data.user || !data.complaint) {
      console.warn(
        "Notification skipped: user or complaint ID is missing."
      );
      return;
    }

    await Notification.create(data);
  } catch (error) {
    console.error(
      "Could not save notification:",
      error.message
    );
  }
};

// Save complaint history without undoing a successful main operation.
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
    console.error(
      "Could not save complaint history:",
      error.message
    );
  }
};

// Find an active authority whose verified boundary contains the GPS point.
// GeoJSON coordinates must be [longitude, latitude].
const findAuthorityForCoordinates = async (
  latitude,
  longitude
) => {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const point = {
    type: "Point",
    coordinates: [longitude, latitude],
  };

  return Authority.findOne({
    isActive: true,
    boundary: {
      $geoIntersects: {
        $geometry: point,
      },
    },
  });
};

// Check whether the logged-in user is the authority assigned to a complaint.
const isAssignedAuthority = async (complaint, userId) => {
  if (!userId || !complaint.assignedAuthority) {
    return false;
  }

  const authorityId = complaint.assignedAuthority._id
    ? complaint.assignedAuthority._id
    : complaint.assignedAuthority;

  const authority = await Authority.findOne({
    _id: authorityId,
    user: userId,
    isActive: true,
  }).select("_id");

  return Boolean(authority);
};

// CREATE COMPLAINT
const createComplaint = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Please log in to submit a complaint.",
      });
    }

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

    // Validate required complaint details.
    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof damageType !== "string" ||
      !damageType.trim() ||
      typeof severity !== "string" ||
      !severity.trim()
    ) {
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

    // GPS coordinates are required for jurisdiction assignment.
    const lat = parseCoordinate(latitude, -90, 90);
    const lng = parseCoordinate(longitude, -180, 180);

    if (lat === null || lng === null) {
      return res.status(400).json({
        success: false,
        message: "Valid GPS latitude and longitude are required.",
      });
    }

    // Validate the AI detection response.
    const aiDetection = parseJSON(aiDetectionInput);

    if (
      !aiDetection ||
      typeof aiDetection !== "object" ||
      Array.isArray(aiDetection) ||
      aiDetection.damage_detected !== true
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid AI damage detection results are required.",
      });
    }

    const validSeverities = [
      "Low",
      "Medium",
      "High",
      "Critical",
    ];

    const normalizedSeverity = validSeverities.find(
      (item) =>
        item.toLowerCase() === severity.trim().toLowerCase()
    );

    if (!normalizedSeverity) {
      return res.status(400).json({
        success: false,
        message: "Invalid damage severity.",
      });
    }

    const imagePath = `/uploads/${req.file.filename}`;

    // Save the complaint before attempting authority assignment.
    // An assignment failure must not discard the citizen's complaint.
    const complaint = await Complaint.create({
      user: userId,
      title: title.trim(),
      description: description.trim(),
      image: imagePath,
      damageType: damageType.trim(),
      severity: normalizedSeverity,
      status: "Pending",
      latitude: lat,
      longitude: lng,
      location:
        typeof location === "string" && location.trim()
          ? location.trim()
          : `Latitude: ${lat}, Longitude: ${lng}`,
      aiDetection,
      assignmentStatus: "pending_verification",
    });

    // Attempt automatic assignment using verified boundaries.
    try {
      const authority = await findAuthorityForCoordinates(
        lat,
        lng
      );

      if (authority) {
        complaint.assignedAuthority = authority._id;
        complaint.assignmentStatus = "assigned";

        complaint.jurisdiction = {
          state: authority.state || "",
          district: authority.district || "",
          taluk: authority.taluk || "",
          authorityName: authority.name || "",
          jurisdictionType:
            authority.jurisdictionType || "Other",
          wardNumber: authority.wardNumber || "",
        };

        await complaint.save();

        // Notify the authority's linked user account.
        if (authority.user) {
          await createNotificationSafely({
            user: authority.user,
            complaint: complaint._id,
            title: "New Road Damage Complaint",
            message:
              `Complaint "${complaint.title}" has been assigned ` +
              "to your jurisdiction.",
            type: "Authority Assignment",
          });
        }
      } else {
        console.info(
          `No active authority boundary matched complaint ${complaint._id}.`
        );
      }
    } catch (assignmentError) {
      console.error(
        "Authority assignment failed; complaint remains saved:",
        assignmentError.message
      );
    }

    // Record the initial complaint event.
    await saveComplaintHistory({
      complaint,
      previousStatus: "Not Created",
      newStatus: "Pending",
      changedBy: userId,
      remark: "Complaint submitted",
    });

    // Notify the citizen.
    await createNotificationSafely({
      user: userId,
      complaint: complaint._id,
      title: "Complaint Submitted",
      message:
        `Your complaint "${complaint.title}" was submitted successfully ` +
        "and is pending review.",
      type: "Complaint Created",
    });

    // Return the latest complaint, including assigned authority details.
    const savedComplaint = await Complaint.findById(complaint._id)
      .populate(
        "assignedAuthority",
        "name department area email jurisdictionType wardNumber"
      );

    return res.status(201).json({
      success: true,
      message: "Complaint submitted successfully.",
      complaint: savedComplaint || complaint,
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
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const complaints = await Complaint.find({
      user: userId,
    })
      .populate(
        "assignedAuthority",
        "name department area jurisdictionType wardNumber"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: complaints.length,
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
    const userId = getUserId(req);

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID.",
      });
    }

    const complaint = await Complaint.findById(req.params.id)
      .populate(
        "assignedAuthority",
        "name department area email jurisdictionType wardNumber"
      );

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const isOwner =
      String(complaint.user) === String(userId);

    const isAdmin = req.user?.role === "admin";

    const isAuthority = await isAssignedAuthority(
      complaint,
      userId
    );

    if (!isOwner && !isAdmin && !isAuthority) {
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
      .populate(
        "assignedAuthority",
        "name department area email jurisdictionType wardNumber"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: complaints.length,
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
    const userId = getUserId(req);

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID.",
      });
    }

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

    if (previousStatus === normalizedStatus) {
      return res.status(200).json({
        success: true,
        message: "Complaint status is unchanged.",
        complaint,
      });
    }

    complaint.status = normalizedStatus;
    await complaint.save();

    await saveComplaintHistory({
      complaint,
      previousStatus,
      newStatus: normalizedStatus,
      changedBy: userId,
      remark:
        typeof remark === "string" && remark.trim()
          ? remark.trim()
          : `Status changed from ${previousStatus} to ${normalizedStatus}`,
    });

    // Notify the citizen about the status change.
    await createNotificationSafely({
      user: complaint.user,
      complaint: complaint._id,
      title:
        normalizedStatus === "Resolved"
          ? "Complaint Resolved"
          : "Complaint Status Updated",
      message:
        `The status of your complaint "${complaint.title}" ` +
        `changed from "${previousStatus}" to "${normalizedStatus}".`,
      type:
        normalizedStatus === "Resolved"
          ? "Complaint Resolved"
          : "Status Updated",
    });

    return res.status(200).json({
      success: true,
      message: "Complaint status updated successfully.",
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
    const userId = getUserId(req);

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID.",
      });
    }

    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const isOwner =
      String(complaint.user) === String(userId);

    const isAdmin = req.user?.role === "admin";

    const isAuthority = await isAssignedAuthority(
      complaint,
      userId
    );

    if (!isOwner && !isAdmin && !isAuthority) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this history.",
      });
    }

    const history = await ComplaintHistory.find({
      complaint: complaint._id,
    })
      .populate("changedBy", "name email role")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: history.length,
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
