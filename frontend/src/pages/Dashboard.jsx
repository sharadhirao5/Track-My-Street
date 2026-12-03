
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import "../styles/dashboard.css";
import {
  FaCamera,
  FaClipboardList,
  FaClock,
  FaCheckCircle,
  FaPlus,
  FaMapMarkerAlt,
  FaBell,
  FaUserCircle,
  FaArrowRight,
  FaExternalLinkAlt,
  FaExclamationCircle,
  FaSyncAlt,
  FaRoad,
  FaShieldAlt,
} from "react-icons/fa";
import { API_ROOT } from "../config/api";

const API_URL = API_ROOT;

function Dashboard() {
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchComplaints = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        setComplaints([]);
        setError("Please log in to view your dashboard.");
        return;
      }

      const response = await fetch(`${API_URL}/complaints`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to load complaints.");
      }

      const items = Array.isArray(data)
        ? data
        : Array.isArray(data.complaints)
          ? data.complaints
          : Array.isArray(data.data)
            ? data.data
            : [];

      setComplaints(items);
    } catch (err) {
      console.error("Dashboard complaint fetch failed:", err);
      setError(err.message || "Unable to load complaints.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const getComplaintId = (complaint) =>
    complaint._id || complaint.id || complaint.complaintId || "N/A";

  const getComplaintType = (complaint) =>
    complaint.damageType ||
    complaint.type ||
    complaint.title ||
    complaint.category ||
    "Road Damage";

  const getStatus = (complaint) => {
    const value = String(
      complaint.status || complaint.complaintStatus || "Pending"
    )
      .toLowerCase()
      .replace(/[_-]/g, " ")
      .trim();

    if (value.includes("resolv") || value.includes("clos")) {
      return "Resolved";
    }

    if (
      value.includes("progress") ||
      value.includes("assigned") ||
      value.includes("investigat")
    ) {
      return "In Progress";
    }

    return "Pending";
  };

  const getCoordinates = (complaint) => {
    const latitude =
      complaint.latitude ??
      complaint.coordinates?.latitude ??
      complaint.coordinates?.lat ??
      complaint.location?.latitude ??
      complaint.location?.lat;

    const longitude =
      complaint.longitude ??
      complaint.coordinates?.longitude ??
      complaint.coordinates?.lng ??
      complaint.location?.longitude ??
      complaint.location?.lng;

    if (
      latitude === null ||
      latitude === undefined ||
      longitude === null ||
      longitude === undefined ||
      latitude === "" ||
      longitude === ""
    ) {
      return null;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return null;
    }

    return { latitude: lat, longitude: lng };
  };

  const getLocation = (complaint) => {
    const coords = getCoordinates(complaint);

    if (coords) {
      return `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
    }

    const location = complaint.location;

    if (typeof location === "string" && location.trim()) {
      const match = location.match(
        /Latitude:\s*(-?\d+(?:\.\d+)?)[,\s]+Longitude:\s*(-?\d+(?:\.\d+)?)/i
      );

      if (match) {
        return `${Number(match[1]).toFixed(5)}, ${Number(match[2]).toFixed(5)}`;
      }

      return location;
    }

    if (location && typeof location === "object") {
      return (
        location.address ||
        location.name ||
        location.formattedAddress ||
        complaint.address ||
        "Location not available"
      );
    }

    return complaint.address || complaint.roadName || "Location not available";
  };

  const getMapUrl = (complaint) => {
    const coords = getCoordinates(complaint);

    if (coords) {
      return `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`;
    }

    const location = complaint.location;

    if (typeof location === "string") {
      const match = location.match(
        /Latitude:\s*(-?\d+(?:\.\d+)?)[,\s]+Longitude:\s*(-?\d+(?:\.\d+)?)/i
      );

      if (match) {
        const latitude = Number(match[1]);
        const longitude = Number(match[2]);

        if (
          Number.isFinite(latitude) &&
          Number.isFinite(longitude) &&
          latitude >= -90 &&
          latitude <= 90 &&
          longitude >= -180 &&
          longitude <= 180
        ) {
          return `https://www.google.com/maps?q=${latitude},${longitude}`;
        }
      }
    }

    const address =
      (typeof location === "string" ? location : "") ||
      location?.address ||
      location?.name ||
      location?.formattedAddress ||
      complaint.address ||
      complaint.roadName;

    if (!address || address === "Location not available") return null;

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  };

  const getDate = (complaint) => {
    const value =
      complaint.createdAt ||
      complaint.date ||
      complaint.created_at;

    if (!value) return "Date unavailable";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
  };

  const totalReports = complaints.length;

  const pendingReports = complaints.filter(
    (complaint) => getStatus(complaint) === "Pending"
  ).length;

  const inProgressReports = complaints.filter(
    (complaint) => getStatus(complaint) === "In Progress"
  ).length;

  const resolvedReports = complaints.filter(
    (complaint) => getStatus(complaint) === "Resolved"
  ).length;

  const quickActions = [
    {
      title: "Report Damage",
      description: "Submit a road issue with a photo and GPS location.",
      icon: FaCamera,
      path: "/report",
      color: "blue",
    },
    {
      title: "My Complaints",
      description: "Review your reports, locations, and AI results.",
      icon: FaClipboardList,
      path: "/complaints",
      color: "purple",
    },
    {
      title: "Notifications",
      description: "Check updates on your reported road issues.",
      icon: FaBell,
      path: "/notifications",
      color: "amber",
    },
    {
      title: "My Profile",
      description: "View and manage your account information.",
      icon: FaUserCircle,
      path: "/profile",
      color: "green",
    },
  ];

  return (
    <>
      <Navbar />

      <main className="cd-page">
        <div className="cd-shell">
          <header className="cd-hero">
            <div className="cd-hero-content">
              <span className="cd-eyebrow">
                TRACK MY STREET / CITIZEN PORTAL
              </span>

              <h1>Welcome Back!</h1>

              <p>
                Together, we can make our streets safer. Report road damage,
                track your complaints, and stay informed about progress.
              </p>

              {!loading && !error && (
                <div className="cd-hero-count">
                  <FaClipboardList />
                  <span>
                    {totalReports}{" "}
                    {totalReports === 1 ? "report" : "reports"} submitted
                  </span>
                </div>
              )}
            </div>

            <div className="cd-hero-actions">
              <button
                type="button"
                className="cd-btn cd-btn-refresh"
                onClick={() => fetchComplaints(true)}
                disabled={loading || refreshing}
              >
                <FaSyncAlt className={refreshing ? "cd-spin" : ""} />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>

              <Link to="/report" className="cd-btn cd-btn-white">
                <FaPlus /> Report Damage
              </Link>
            </div>
          </header>

          <section className="cd-stats">
            <article className="cd-stat-card">
              <div className="cd-stat-icon cd-blue">
                <FaClipboardList />
              </div>
              <div className="cd-stat-content">
                <span>Total reports</span>
                <strong>{loading ? "—" : totalReports}</strong>
                <small>All submitted complaints</small>
              </div>
            </article>

            <article className="cd-stat-card">
              <div className="cd-stat-icon cd-amber">
                <FaClock />
              </div>
              <div className="cd-stat-content">
                <span>Pending</span>
                <strong>{loading ? "—" : pendingReports}</strong>
                <small>Awaiting further action</small>
              </div>
            </article>

            <article className="cd-stat-card">
              <div className="cd-stat-icon cd-purple">
                <FaRoad />
              </div>
              <div className="cd-stat-content">
                <span>In progress</span>
                <strong>{loading ? "—" : inProgressReports}</strong>
                <small>Under review or action</small>
              </div>
            </article>

            <article className="cd-stat-card">
              <div className="cd-stat-icon cd-green">
                <FaCheckCircle />
              </div>
              <div className="cd-stat-content">
                <span>Resolved</span>
                <strong>{loading ? "—" : resolvedReports}</strong>
                <small>Marked as resolved</small>
              </div>
            </article>
          </section>

          <section className="cd-section">
            <div className="cd-section-heading">
              <div>
                <span className="cd-section-eyebrow">GET STARTED</span>
                <h2>Quick actions</h2>
                <p>Everything you need to manage your road reports.</p>
              </div>
            </div>

            <div className="cd-actions-grid">
              {quickActions.map((action) => {
                const Icon = action.icon;

                return (
                  <button
                    type="button"
                    className="cd-action-card"
                    key={action.title}
                    onClick={() => navigate(action.path)}
                  >
                    <div className={`cd-action-icon ${action.color}`}>
                      <Icon />
                    </div>

                    <h3>{action.title}</h3>
                    <p>{action.description}</p>

                    <span className="cd-action-link">
                      Open <FaArrowRight />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="cd-section cd-recent-section">
            <div className="cd-section-heading cd-recent-heading">
              <div>
                <span className="cd-section-eyebrow">YOUR ACTIVITY</span>
                <h2>Recent Complaints</h2>
                <p>
                  Review your latest road damage reports and their status.
                </p>
              </div>

              <Link to="/complaints" className="cd-view-all">
                View all complaints <FaArrowRight />
              </Link>
            </div>

            {error && (
              <div className="cd-message cd-message-error" role="alert">
                <FaExclamationCircle />
                <div>
                  <strong>Unable to load complaints</strong>
                  <p>{error}</p>
                </div>
                <button
                  type="button"
                  className="cd-btn cd-btn-outline"
                  onClick={() => fetchComplaints()}
                >
                  Try again
                </button>
              </div>
            )}

            {loading && (
              <div className="cd-message" role="status">
                <FaSyncAlt className="cd-spin" />
                <span>Loading your recent complaints...</span>
              </div>
            )}

            {!loading && !error && complaints.length === 0 && (
              <div className="cd-empty">
                <div className="cd-empty-icon">
                  <FaMapMarkerAlt />
                </div>
                <h3>No complaints yet</h3>
                <p>
                  Your submitted road damage reports will appear here. Start
                  by reporting a road issue in your community.
                </p>
                <Link to="/report" className="cd-btn cd-btn-primary">
                  <FaPlus /> Report your first issue
                </Link>
              </div>
            )}

            {!loading && !error && complaints.length > 0 && (
              <div className="cd-complaints">
                <div className="cd-table-header">
                  <span>Complaint</span>
                  <span>Location</span>
                  <span>Reported date</span>
                  <span>Status</span>
                </div>

                {complaints.slice(0, 5).map((complaint, index) => {
                  const status = getStatus(complaint);
                  const locationText = getLocation(complaint);
                  const mapUrl = getMapUrl(complaint);
                  const id = getComplaintId(complaint);

                  return (
                    <article
                      className="cd-complaint-row"
                      key={id === "N/A" ? `complaint-${index}` : id}
                    >
                      <div className="cd-complaint-name">
                        <div className="cd-complaint-icon">
                          <FaMapMarkerAlt />
                        </div>

                        <div className="cd-complaint-copy">
                          <strong>{getComplaintType(complaint)}</strong>
                          <span>Report ID: {id}</span>
                        </div>
                      </div>

                      <div className="cd-complaint-location">
                        {mapUrl ? (
                          <a
                            href={mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open complaint location in Google Maps"
                          >
                            <FaMapMarkerAlt />
                            <span>{locationText}</span>
                            <FaExternalLinkAlt className="cd-external-icon" />
                          </a>
                        ) : (
                          <span className="cd-no-location">
                            <FaMapMarkerAlt />
                            {locationText}
                          </span>
                        )}
                      </div>

                      <div className="cd-complaint-date">
                        {getDate(complaint)}
                      </div>

                      <div>
                        <span
                          className={`cd-status cd-status-${status
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`}
                        >
                          <span className="cd-status-dot" />
                          {status}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <footer className="cd-footer">
            <FaShieldAlt />
            <span>
              Track My Street — Working together for safer, better roads.
            </span>
          </footer>
        </div>
      </main>
    </>
  );
}

export default Dashboard;
