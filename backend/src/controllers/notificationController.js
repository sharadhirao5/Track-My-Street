
const mongoose = require("mongoose");
const Notification = require("../models/Notification");

// =====================================================
// HELPER: GET AUTHENTICATED USER ID
// =====================================================

const getUserId = (req) => req.user?._id || req.user?.id;

// =====================================================
// HELPER: VALIDATE USER ID
// =====================================================

const isValidUserId = (userId) =>
  Boolean(userId && mongoose.isValidObjectId(userId));

// =====================================================
// GET ALL NOTIFICATIONS FOR THE LOGGED-IN USER
// GET /api/notifications
// =====================================================

const getNotifications = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!isValidUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "User authentication required.",
      });
    }

    const notifications = await Notification.find({
      user: userId,
    })
      .populate("complaint", "title status severity createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const unreadCount = notifications.filter(
      (notification) => !notification.isRead
    ).length;

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error("Get notifications error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch notifications.",
    });
  }
};

// =====================================================
// MARK ONE NOTIFICATION AS READ
// PUT /api/notifications/:id/read
// =====================================================

const markAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!isValidUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "User authentication required.",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID.",
      });
    }

    // Restrict access to notifications belonging to this user.
    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        user: userId,
      },
      {
        $set: { isRead: true },
      },
      {
        new: true,
        runValidators: true,
      }
    ).populate("complaint", "title status severity createdAt");

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    console.error("Mark notification as read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notification.",
    });
  }
};

// =====================================================
// MARK ALL NOTIFICATIONS AS READ
// PUT /api/notifications/read-all
// =====================================================

const markAllAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!isValidUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "User authentication required.",
      });
    }

    const result = await Notification.updateMany(
      {
        user: userId,
        isRead: false,
      },
      {
        $set: { isRead: true },
      }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark all notifications error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notifications.",
    });
  }
};

// =====================================================
// EXPORT CONTROLLERS
// =====================================================

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
};
