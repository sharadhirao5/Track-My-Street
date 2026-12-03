
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import {
  FaCheckCircle,
  FaClock,
  FaRobot,
  FaTools,
  FaBell,
  FaSyncAlt,
  FaExclamationCircle,
  FaArrowRight,
  FaClipboardList,
  FaEnvelopeOpen,
} from "react-icons/fa";

import { API_ROOT } from "../config/api";
import "../styles/pageButtons.css";
import "../styles/notifications.css";
import "../styles/navbar.css";

const API_URL = API_ROOT;

async function readApiResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  let data = {};

  if (contentType.includes("application/json")) {
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error("The server returned invalid JSON.");
    }
  } else {
    const error = new Error(
      `Unexpected server response (${response.status}).`
    );
    error.status = response.status;
    throw error;
  }

  if (response.status === 401 || response.status === 403) {
    const error = new Error(
      data.message ||
        (response.status === 401
          ? "Your session has expired. Please log in again."
          : "You do not have permission to perform this action.")
    );
    error.status = response.status;
    throw error;
  }

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed (${response.status}).`
    );
  }

  return data;
}

function Notifications() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const handleRequestError = useCallback(
    (err) => {
      console.error("Notifications API error:", err);

      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/login", {
          state: { from: "/notifications" },
          replace: true,
        });
        return;
      }

      setError(err.message || "Unable to complete the request.");
    },
    [navigate]
  );

  const fetchNotifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          setNotifications([]);
          setError("Please log in to view your notifications.");
          return;
        }

        const response = await fetch(`${API_URL}/notifications`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });

        const data = await readApiResponse(response);

        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.notifications)
            ? data.notifications
            : Array.isArray(data.data)
              ? data.data
              : [];

        setNotifications(list);
      } catch (err) {
        handleRequestError(err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [handleRequestError]
  );

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (notification) => {
    const id = notification._id || notification.id;

    if (!id || notification.isRead || actionLoading) return;

    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login", {
        state: { from: "/notifications" },
      });
      return;
    }

    setActionLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/notifications/${encodeURIComponent(id)}/read`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      await readApiResponse(response);

      setNotifications((previous) =>
        previous.map((item) =>
          (item._id || item.id) === id
            ? { ...item, isRead: true }
            : item
        )
      );
    } catch (err) {
      handleRequestError(err);
    } finally {
      setActionLoading(false);
    }
  };

  const markAllAsRead = async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login", {
        state: { from: "/notifications" },
      });
      return;
    }

    if (
      actionLoading ||
      !notifications.some((item) => !item.isRead)
    ) {
      return;
    }

    setActionLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/notifications/read-all`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      await readApiResponse(response);

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, isRead: true }))
      );
    } catch (err) {
      handleRequestError(err);
    } finally {
      setActionLoading(false);
    }
  };

  const getNotificationIcon = (notification) => {
    const type = String(
      notification.type ||
        notification.title ||
        notification.message ||
        ""
    ).toLowerCase();

    if (type.includes("ai") || type.includes("detect")) {
      return <FaRobot />;
    }

    if (
      type.includes("resolv") ||
      type.includes("success") ||
      type.includes("complete")
    ) {
      return <FaCheckCircle />;
    }

    if (
      type.includes("assign") ||
      type.includes("authority") ||
      type.includes("progress")
    ) {
      return <FaTools />;
    }

    if (type.includes("pending") || type.includes("clock")) {
      return <FaClock />;
    }

    return <FaBell />;
  };

  const getNotificationCategory = (notification) => {
    const type = String(
      notification.type ||
        notification.title ||
        notification.message ||
        ""
    ).toLowerCase();

    if (type.includes("ai") || type.includes("detect")) return "AI assessment";
    if (type.includes("resolv") || type.includes("complete")) return "Resolution";
    if (type.includes("assign") || type.includes("authority")) return "Authority update";
    if (type.includes("progress")) return "Progress update";

    return "Complaint update";
  };

  const getNotificationTitle = (notification) =>
    notification.title || notification.type || "Complaint Update";

  const getNotificationMessage = (notification) =>
    notification.message ||
    notification.description ||
    "There is an update regarding your complaint.";

  const formatDate = (date) => {
    if (!date) return "Time unavailable";

    const parsedDate = new Date(date);

    return Number.isNaN(parsedDate.getTime())
      ? String(date)
      : parsedDate.toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
  };

  const getComplaintId = (notification) => {
    const value =
      notification.complaintId ||
      notification.complaint?._id ||
      notification.complaint?.id;

    if (value && typeof value === "object") {
      return value._id || value.id || null;
    }

    return value || null;
  };

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const readCount = notifications.length - unreadCount;

  return (
    <>
      <Navbar />

      <div className="back-button-wrapper">
        <button
          type="button"
          className="back-button"
          onClick={() => navigate("/dashboard")}
        >
          ← Back to Dashboard
        </button>
      </div>

      <main className="notifications-page">
        <section className="notifications-header">
          <div className="notifications-hero-content">
            <p className="complaints-label">
              TRACK MY STREET / CITIZEN PORTAL
            </p>

            <h1>Notifications</h1>

            <p className="notifications-hero-description">
              Stay informed about your reported road damage, AI assessments,
              and complaint progress.
            </p>

            <div className="notifications-hero-count">
              <FaBell />
              <span>
                {loading
                  ? "Loading updates..."
                  : `${notifications.length} notifications received`}
              </span>
            </div>
          </div>

          <div className="notification-actions">
            <button
              type="button"
              className="notification-refresh-button"
              onClick={() => fetchNotifications(true)}
              disabled={loading || refreshing}
            >
              <FaSyncAlt className={refreshing ? "notification-spinning" : ""} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            <button
              type="button"
              className="notification-mark-all-button"
              onClick={markAllAsRead}
              disabled={
                loading || unreadCount === 0 || actionLoading
              }
            >
              <FaEnvelopeOpen />
              {actionLoading ? "Updating..." : "Mark all as read"}
            </button>
          </div>
        </section>

        <section className="notification-stats">
          <article className="notification-stat-card">
            <div className="notification-stat-icon stat-total">
              <FaClipboardList />
            </div>
            <div>
              <p>Total notifications</p>
              <h2>{loading ? "—" : notifications.length}</h2>
              <span>All complaint updates</span>
            </div>
          </article>

          <article className="notification-stat-card">
            <div className="notification-stat-icon stat-unread">
              <FaBell />
            </div>
            <div>
              <p>Unread</p>
              <h2>{loading ? "—" : unreadCount}</h2>
              <span>Require your attention</span>
            </div>
          </article>

          <article className="notification-stat-card">
            <div className="notification-stat-icon stat-read">
              <FaCheckCircle />
            </div>
            <div>
              <p>Read</p>
              <h2>{loading ? "—" : readCount}</h2>
              <span>Already reviewed</span>
            </div>
          </article>
        </section>

        <section className="notifications-feed">
          <div className="notifications-feed-heading">
            <div>
              <h2>Recent updates</h2>
              <p>Latest notifications associated with your reports.</p>
            </div>

            {!loading && !error && (
              <span className="notifications-feed-count">
                {unreadCount} unread
              </span>
            )}
          </div>

          {error && (
            <div
              className="notification-message notification-error"
              role="alert"
            >
              <FaExclamationCircle />
              <span>{error}</span>

              {!localStorage.getItem("token") && (
                <Link to="/login">Log in</Link>
              )}

              <button
                type="button"
                onClick={() => fetchNotifications()}
                disabled={loading}
              >
                Try again
              </button>
            </div>
          )}

          {loading && (
            <div className="notification-message" role="status">
              <FaSyncAlt className="notification-spinning" />
              Loading your notifications...
            </div>
          )}

          {!loading && !error && notifications.length === 0 && (
            <div className="notification-empty">
              <div className="notification-empty-icon">
                <FaBell />
              </div>
              <h2>You're all caught up!</h2>
              <p>
                New complaint updates will appear here when they are
                available.
              </p>
              <Link to="/complaints" className="notification-empty-link">
                View my complaints <FaArrowRight />
              </Link>
            </div>
          )}

          {!loading && notifications.length > 0 && (
            <section className="notifications-list">
              {notifications.map((notification, index) => {
                const id = notification._id || notification.id || index;
                const isRead = Boolean(notification.isRead);
                const complaintId = getComplaintId(notification);

                return (
                  <article
                    key={id}
                    className={`notification-card ${
                      isRead ? "read" : "unread"
                    }`}
                  >
                    <div className="notification-icon">
                      {getNotificationIcon(notification)}
                    </div>

                    <div className="notification-content">
                      <div className="notification-card-heading">
                        <span className="notification-category">
                          {getNotificationCategory(notification)}
                        </span>

                        {!isRead && (
                          <span className="notification-unread-label">
                            <span />
                            New
                          </span>
                        )}
                      </div>

                      <h3>{getNotificationTitle(notification)}</h3>

                      <p className="notification-message-text">
                        {getNotificationMessage(notification)}
                      </p>

                      <div className="notification-card-footer">
                        <span className="notification-time">
                          <FaClock />
                          {formatDate(
                            notification.createdAt ||
                              notification.timestamp ||
                              notification.time
                          )}
                        </span>

                        <div className="notification-card-actions">
                          {!isRead &&
                            (notification._id || notification.id) && (
                              <button
                                type="button"
                                className="notification-read-button"
                                onClick={() => markAsRead(notification)}
                                disabled={actionLoading}
                              >
                                Mark as read
                              </button>
                            )}

                          {complaintId && (
                            <Link
                              to={`/complaint-tracking/${complaintId}`}
                              className="notification-details-link"
                              onClick={() => {
                                if (!isRead) markAsRead(notification);
                              }}
                            >
                              View complaint <FaArrowRight />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </section>

        <div className="notifications-footer-note">
          <FaShieldAltFallback />
          <p>
            Notifications reflect updates available from the Track My Street
            system.
          </p>
        </div>
      </main>
    </>
  );
}

function FaShieldAltFallback() {
  return <FaCheckCircle aria-hidden="true" />;
}

export default Notifications;
