
const mongoose = require("mongoose");

// =====================================================
// COMPLAINT SCHEMA
// =====================================================

const complaintSchema = new mongoose.Schema(
  {
    // CITIZEN
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // COMPLAINT DETAILS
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

    // IMAGE
    image: {
      type: String,
      default: "",
      trim: true,
    },

    // DAMAGE CLASSIFICATION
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

    // COMPLAINT STATUS
    status: {
      type: String,
      enum: ["Pending", "In Progress", "Resolved", "Rejected"],
      default: "Pending",
      trim: true,
      index: true,
    },

    // GPS LOCATION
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

    // AI DETECTION RESULT
    aiDetection: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // MANUALLY ASSIGNED DEPARTMENT
    assignedAuthority: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Authority",
      default: null,
      index: true,
    },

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
  },
  {
    timestamps: true,
  }
);

// =====================================================
// INDEXES
// =====================================================

complaintSchema.index({
  user: 1,
  createdAt: -1,
});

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
