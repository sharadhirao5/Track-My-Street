
const mongoose = require("mongoose");

// =====================================================
// AUTHORITY SCHEMA
// =====================================================

const authoritySchema = new mongoose.Schema(
  {
    // -------------------------------------------------
    // LINK TO USER ACCOUNT
    // -------------------------------------------------

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // -------------------------------------------------
    // AUTHORITY NAME
    // -------------------------------------------------

    name: {
      type: String,
      required: true,
      trim: true,
    },

    // -------------------------------------------------
    // DEPARTMENT
    // -------------------------------------------------

    department: {
      type: String,
      required: true,
      trim: true,
    },

    // -------------------------------------------------
    // OFFICIAL EMAIL
    // -------------------------------------------------

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // -------------------------------------------------
    // JURISDICTION / AREA
    // -------------------------------------------------

    area: {
      type: String,
      required: true,
      trim: true,
    },

    jurisdictionType: {
      type: String,
      enum: [
        "Ward",
        "Gram Panchayat",
        "Municipality",
        "Other",
      ],
      default: "Other",
    },

    wardNumber: {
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

    state: {
      type: String,
      default: "",
      trim: true,
    },

    // -------------------------------------------------
    // CONTACT NUMBER
    // -------------------------------------------------

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    // -------------------------------------------------
    // GEOJSON JURISDICTION BOUNDARY
    // Supports Polygon and MultiPolygon.
    // Coordinates must be [longitude, latitude].
    // -------------------------------------------------

    boundary: {
      type: {
        type: String,
        enum: ["Polygon", "MultiPolygon"],
      },

      coordinates: {
        type: mongoose.Schema.Types.Mixed,
      },
    },

    // -------------------------------------------------
    // AUTHORITY ACTIVE STATUS
    // -------------------------------------------------

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// =====================================================
// GEO-SPATIAL INDEX
// Used for automatic jurisdiction matching.
// =====================================================

authoritySchema.index({ boundary: "2dsphere" });

// =====================================================
// EXPORT MODEL
// =====================================================

module.exports =
  mongoose.models.Authority ||
  mongoose.model("Authority", authoritySchema);
