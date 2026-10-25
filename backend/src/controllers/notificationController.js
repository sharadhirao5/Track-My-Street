
const mongoose = require("mongoose");
const Notification = require("../models/Notification");

const getUserId = (req) => req.user?._id || req.user?.id;

// GET ALL NOTIFICATIONS FOR THE LOGGED-IN USER
const getNotifications = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required."
      });
    }

    const notifications = await Notification.find({
      user: userId
    })
      .populate("complaint", "title status severity")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: notifications.length,
      unreadCount: notifications.filter(
        (notification) => !notification.isRead
      ).length,
      notifications
    });
  } catch (error) {
    console.error("Get notifications error:", error);

    return res.status(500).json({
      message: "Unable to fetch notifications."
    });
  }
};

// MARK ONE NOTIFICATION AS READ
const markAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOne({
      _id: id,
      user: userId
    });

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found."
      });
    }

    notification.isRead = true;
    await notification.save();

    return res.status(200).json({
      message: "Notification marked as read.",
      notification
    });
  } catch (error) {
    console.error("Mark notification as read error:", error);

    return res.status(500).json({
      message: "Unable to update notification."
    });
  }
};

// MARK ALL NOTIFICATIONS AS READ
const markAllAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required."
      });
    }

    await Notification.updateMany(
      {
        user: userId,
        isRead: false
      },
      {
        $set: { isRead: true }
      }
    );

    return res.status(200).json({
      message: "All notifications marked as read."
    });
  } catch (error) {
    console.error("Mark all notifications error:", error);

    return res.status(500).json({
      message: "Unable to update notifications."
    });
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead
};
