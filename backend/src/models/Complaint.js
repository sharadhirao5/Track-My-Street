
const mongoose = require("mongoose");

// =====================================================
// COMPLAINT SCHEMA
// =====================================================

const complaintSchema = new mongoose.Schema(
  {
    // -------------------------------------------------
    // CITIZEN WHO SUBMITTED THE COMPLAINT
    // -------------------------------------------------

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // -------------------------------------------------
    // COMPLAINT DETAILS
    // -------------------------------------------------

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    // -------------------------------------------------
    // ROAD DAMAGE IMAGE
    // -------------------------------------------------

    image: {
      type: String,
      default: "",
      trim: true,
    },

    // -------------------------------------------------
    // DAMAGE CLASSIFICATION
    // -------------------------------------------------

    damageType: {
      type: String,
      default: "other",
      trim: true,
    },

    severity: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium",
    },

    // -------------------------------------------------
    // COMPLAINT STATUS
    // -------------------------------------------------

    status: {
      type: String,
      enum: ["Pending", "In Progress", "Resolved", "Rejected"],
      default: "Pending",
      trim: true,
      index: true,
    },

    // -------------------------------------------------
    // COMPLAINT LOCATION
    // -------------------------------------------------

    location: {
      type: mongoose.Schema.Types.Mixed,
      default: "",
    },

    latitude: {
      type: Number,
      default: null,
      min: -90,
      max: 90,
    },

    longitude: {
      type: Number,
      default: null,
      min: -180,
      max: 180,
    },

    // -------------------------------------------------
    // AI ROAD DAMAGE DETECTION RESULT
    // Stores the response from the AI detection service.
    // -------------------------------------------------

    aiDetection: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // -------------------------------------------------
    // ASSIGNED AUTHORITY
    // -------------------------------------------------

    assignedAuthority: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Authority",
      default: null,
      index: true,
    },

    // -------------------------------------------------
    // AUTHORITY ASSIGNMENT STATUS
    // -------------------------------------------------

    assignmentStatus: {
      type: String,
      enum: [
        "pending_verification",
        "assigned",
        "manually_assigned",
      ],
      default: "pending_verification",
      index: true,
    },

    // -------------------------------------------------
    // JURISDICTION INFORMATION
    // Saved when an authority is assigned.
    // -------------------------------------------------

    jurisdiction: {
      state: {
        type: String,
        default: "",
        trim: true,
      },

      district: {
        type: String,
        default: "",
        trim: true,
      },

      taluk: {
        type: String,
        default: "",
        trim: true,
      },

      authorityName: {
        type: String,
        default: "",
        trim: true,
      },

      jurisdictionType: {
        type: String,
        default: "",
        trim: true,
      },

      wardNumber: {
        type: String,
        default: "",
        trim: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

// =====================================================
// INDEXES
// =====================================================

// Retrieve a citizen's complaints, newest first.
complaintSchema.index({
  user: 1,
  createdAt: -1,
});

// Retrieve complaints assigned to an authority by status.
complaintSchema.index({
  assignedAuthority: 1,
  status: 1,
});

// =====================================================
// EXPORT MODEL
// =====================================================

module.exports =
  mongoose.models.Complaint ||
  mongoose.model("Complaint", complaintSchema);
