
const mongoose = require("mongoose");

// =====================================================
// COMPLAINT STATUS HISTORY SCHEMA
// =====================================================

const complaintHistorySchema = new mongoose.Schema(
  {
    // -------------------------------------------------
    // RELATED COMPLAINT
    // -------------------------------------------------

    complaint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Complaint",
      required: true,
      index: true,
    },

    // -------------------------------------------------
    // PREVIOUS STATUS
    // "Not Created" represents the initial submission.
    // -------------------------------------------------

    previousStatus: {
      type: String,
      enum: [
        "Not Created",
        "Pending",
        "In Progress",
        "Resolved",
        "Rejected",
      ],
      default: "Not Created",
    },

    // -------------------------------------------------
    // NEW STATUS
    // -------------------------------------------------

    newStatus: {
      type: String,
      enum: [
        "Pending",
        "In Progress",
        "Resolved",
        "Rejected",
      ],
      required: true,
    },

    // -------------------------------------------------
    // USER WHO MADE THE CHANGE
    // -------------------------------------------------

    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // -------------------------------------------------
    // OPTIONAL REMARK
    // -------------------------------------------------

    remark: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// =====================================================
// INDEXES
// =====================================================

// Retrieve the history of a complaint in chronological order.
complaintHistorySchema.index({
  complaint: 1,
  createdAt: 1,
});

// =====================================================
// EXPORT MODEL
// =====================================================

module.exports =
  mongoose.models.ComplaintHistory ||
  mongoose.model("ComplaintHistory", complaintHistorySchema);
