
const mongoose = require("mongoose");

const Authority = require("../models/Authority");
const User = require("../models/User");
const Complaint = require("../models/Complaint");
const ComplaintHistory = require("../models/ComplaintHistory");
const Notification = require("../models/Notification");

// =====================================================
// HELPERS
// =====================================================

const getUserId = (req) => req.user?._id || req.user?.id;

const getActiveAuthority = async (userId) => {
  if (!userId || !mongoose.isValidObjectId(userId)) {
    return null;
  }

  return Authority.findOne({
    user: userId,
    isActive: true,
  });
};

const allowedStatuses = [
  "Pending",
  "In Progress",
  "Resolved",
  "Rejected",
];

const normalizeStatus = (status) =>
  allowedStatuses.find(
    (item) =>
      item.toLowerCase() ===
      String(status || "").trim().toLowerCase()
  );

const saveHistorySafely = async (data) => {
  try {
    return await ComplaintHistory.create(data);
  } catch (error) {
    console.error("Complaint history error:", error.message);
    return null;
  }
};

const notifySafely = async (data) => {
  try {
    if (!data.user || !data.complaint) {
      return null;
    }

    return await Notification.create(data);
  } catch (error) {
    console.error("Notification error:", error.message);
    return null;
  }
};

const buildJurisdiction = (authority) => ({
  state: authority.state || "",
  district: authority.district || "",
  taluk: authority.taluk || "",
  authorityName: authority.name || "",
  jurisdictionType: authority.jurisdictionType || "Other",
  wardNumber: authority.wardNumber || "",
});

// =====================================================
// CREATE AUTHORITY PROFILE — ADMIN ONLY
// =====================================================

const createAuthority = async (req, res) => {
  try {
    const {
      userId,
      name,
      department,
      email,
      area,
      phone,
      jurisdictionType,
      wardNumber,
      district,
      taluk,
      state,
    } = req.body;

    if (
      !userId ||
      !mongoose.isValidObjectId(userId) ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof department !== "string" ||
      !department.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof area !== "string" ||
      !area.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Valid userId, name, department, email and area are required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // An authority account should use the project's supported
    // authority role, not an administrator account.
    if (!["authority", "admin"].includes(user.role)) {
      return res.status(400).json({
        success: false,
        message:
          "The selected user must have an authority-compatible role.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingAuthority = await Authority.findOne({
      $or: [
        { user: userId },
        { email: normalizedEmail },
      ],
    });

    if (existingAuthority) {
      return res.status(409).json({
        success: false,
        message:
          "An authority profile already exists for this user or email.",
      });
    }

    const validJurisdictionTypes = [
      "Ward",
      "Gram Panchayat",
      "Municipality",
      "Other",
    ];

    const normalizedJurisdictionType =
      validJurisdictionTypes.find(
        (item) =>
          item.toLowerCase() ===
          String(jurisdictionType || "Other").trim().toLowerCase()
      );

    if (!normalizedJurisdictionType) {
      return res.status(400).json({
        success: false,
        message: "Invalid jurisdiction type.",
      });
    }

    const authority = await Authority.create({
      user: userId,
      name: name.trim(),
      department: department.trim(),
      email: normalizedEmail,
      area: area.trim(),
      phone: typeof phone === "string" ? phone.trim() : "",
      jurisdictionType: normalizedJurisdictionType,
      wardNumber: wardNumber || "",
      district: district || "",
      taluk: taluk || "",
      state: state || "",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Authority profile created successfully.",
      authority,
    });
  } catch (error) {
    console.error("Create authority error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "The user or email is already registered as an authority.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create authority profile.",
    });
  }
};

// =====================================================
// GET ALL ACTIVE AUTHORITIES — ADMIN ONLY
// =====================================================

const getAuthorities = async (req, res) => {
  try {
    const authorities = await Authority.find({
      isActive: true,
    })
      .populate("user", "name email role")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: authorities.length,
      authorities,
    });
  } catch (error) {
    console.error("Get authorities error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch authorities.",
    });
  }
};

// =====================================================
// GET AUTHORITY BY ID — ADMIN ONLY
// =====================================================

const getAuthorityById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid authority ID.",
      });
    }

    const authority = await Authority.findById(req.params.id)
      .populate("user", "name email role");

    if (!authority) {
      return res.status(404).json({
        success: false,
        message: "Authority not found.",
      });
    }

    return res.status(200).json({
      success: true,
      authority,
    });
  } catch (error) {
    console.error("Get authority error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch authority.",
    });
  }
};

// =====================================================
// MANUALLY ASSIGN COMPLAINT — ADMIN ONLY
// =====================================================

const assignComplaint = async (req, res) => {
  try {
    const { authorityId, complaintId } = req.body;

    if (
      !mongoose.isValidObjectId(authorityId) ||
      !mongoose.isValidObjectId(complaintId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid authorityId and complaintId are required.",
      });
    }

    const authority = await Authority.findOne({
      _id: authorityId,
      isActive: true,
    });

    if (!authority) {
      return res.status(404).json({
        success: false,
        message: "Active authority not found.",
      });
    }

    const complaint = await Complaint.findById(complaintId);

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const previousAuthority = complaint.assignedAuthority;

    complaint.assignedAuthority = authority._id;
    complaint.assignmentStatus = "manually_assigned";
    complaint.jurisdiction = buildJurisdiction(authority);

    await complaint.save();

    await notifySafely({
      user: authority.user,
      complaint: complaint._id,
      title: "Complaint Assigned",
      message:
        `Complaint "${complaint.title}" has been assigned to your authority profile.`,
      type: "Authority Assignment",
    });

    const updatedComplaint = await Complaint.findById(complaint._id)
      .populate("user", "name email")
      .populate(
        "assignedAuthority",
        "name department email area jurisdictionType wardNumber"
      );

    return res.status(200).json({
      success: true,
      message: "Complaint assigned successfully.",
      previousAuthority,
      complaint: updatedComplaint || complaint,
    });
  } catch (error) {
    console.error("Assign complaint error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to assign complaint.",
    });
  }
};

// =====================================================
// GET LOGGED-IN AUTHORITY'S COMPLAINTS
// =====================================================

const getAssignedComplaints = async (req, res) => {
  try {
    const authority = await getActiveAuthority(getUserId(req));

    if (!authority) {
      return res.status(403).json({
        success: false,
        message: "No active authority profile is linked to your account.",
      });
    }

    const complaints = await Complaint.find({
      assignedAuthority: authority._id,
    })
      .populate("user", "name email")
      .populate(
        "assignedAuthority",
        "name department area jurisdictionType wardNumber"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: complaints.length,
      authority: {
        id: authority._id,
        name: authority.name,
        department: authority.department,
        area: authority.area,
        jurisdictionType: authority.jurisdictionType,
        wardNumber: authority.wardNumber,
      },
      complaints,
    });
  } catch (error) {
    console.error("Get assigned complaints error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch assigned complaints.",
    });
  }
};

// =====================================================
// UPDATE ASSIGNED COMPLAINT STATUS
// AUTHORITY ONLY
// =====================================================

const updateAssignedComplaintStatus = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { complaintId, status, remark } = req.body;

    if (!mongoose.isValidObjectId(complaintId)) {
      return res.status(400).json({
        success: false,
        message: "A valid complaintId is required.",
      });
    }

    const normalizedStatus = normalizeStatus(status);

    if (!normalizedStatus) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint status.",
        allowedStatuses,
      });
    }

    const authority = await getActiveAuthority(userId);

    if (!authority) {
      return res.status(403).json({
        success: false,
        message: "No active authority profile is linked to your account.",
      });
    }

    // Restrict updates to complaints assigned to this authority.
    const complaint = await Complaint.findOne({
      _id: complaintId,
      assignedAuthority: authority._id,
    });

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message:
          "Complaint not found or not assigned to your authority.",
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

    await saveHistorySafely({
      complaint: complaint._id,
      previousStatus,
      newStatus: normalizedStatus,
      changedBy: userId,
      remark:
        typeof remark === "string" && remark.trim()
          ? remark.trim()
          : `Status changed from ${previousStatus} to ${normalizedStatus}.`,
    });

    await notifySafely({
      user: complaint.user,
      complaint: complaint._id,
      title:
        normalizedStatus === "Resolved"
          ? "Complaint Resolved"
          : "Complaint Status Updated",
      message:
        `Your complaint "${complaint.title}" status changed ` +
        `from "${previousStatus}" to "${normalizedStatus}".`,
      type:
        normalizedStatus === "Resolved"
          ? "Complaint Resolved"
          : "Status Updated",
    });

    const updatedComplaint = await Complaint.findById(complaint._id)
      .populate("user", "name email")
      .populate(
        "assignedAuthority",
        "name department area jurisdictionType wardNumber"
      );

    return res.status(200).json({
      success: true,
      message: "Complaint status updated successfully.",
      complaint: updatedComplaint || complaint,
    });
  } catch (error) {
    console.error("Update assigned complaint status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update complaint status.",
    });
  }
};

// =====================================================
// EXPORT CONTROLLERS
// =====================================================

module.exports = {
  createAuthority,
  getAuthorities,
  getAuthorityById,
  assignComplaint,
  getAssignedComplaints,
  updateAssignedComplaintStatus,
};
