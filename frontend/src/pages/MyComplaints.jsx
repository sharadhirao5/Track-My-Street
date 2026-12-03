
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import {
  FaMapMarkerAlt,
  FaClock,
  FaCheckCircle,
  FaArrowRight,
  FaSyncAlt,
  FaExclamationCircle,
  FaClipboardList,
  FaExternalLinkAlt,
  FaCamera,
  FaShieldAlt,
  FaSearch,
} from "react-icons/fa";
import "../styles/myComplaints.css";
import { API_ROOT, API_BASE_URL } from "../config/api";

const API_URL = API_BASE_URL;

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
    const err = new Error(
      `The server returned an unexpected response (${response.status}).`
    );
    err.status = response.status;
    throw err;
  }

  if (response.status === 401 || response.status === 403) {
    const err = new Error(
      data.message ||
        (response.status === 401
          ? "Your session has expired. Please log in again."
          : "You do not have permission to view these complaints.")
    );
    err.status = response.status;
    throw err;
  }

  if (!response.ok) {
    throw new Error(
      data.message || `Unable to load complaints (${response.status}).`
    );
  }

  return data;
}

function MyComplaints() {
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const handleRequestError = useCallback(
    (err) => {
      console.error("Error fetching complaints:", err);

      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/login", {
          state: { from: "/complaints" },
          replace: true,
        });
        return;
      }

      setError(err.message || "Unable to load complaints.");
    },
    [navigate]
  );

  const fetchComplaints = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          setComplaints([]);
          setError("Please log in to view your complaints.");
          return;
        }

        const response = await fetch(`${API_ROOT}/complaints`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });

        const data = await readApiResponse(response);

        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.complaints)
            ? data.complaints
            : Array.isArray(data.data)
              ? data.data
              : [];

        setComplaints(list);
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
    fetchComplaints();
  }, [fetchComplaints]);

  const getStatus = (value) => {
    const normalized = String(value || "Pending")
      .toLowerCase()
      .replace(/[_-]/g, " ");

    if (
      normalized.includes("resolv") ||
      normalized.includes("clos")
    ) {
      return "Resolved";
    }

    if (
      normalized.includes("progress") ||
      normalized.includes("assigned") ||
      normalized.includes("investigat")
    ) {
      return "In Progress";
    }

    return "Pending";
  };

  const getComplaintType = (complaint) =>
    complaint.damageType ||
    complaint.type ||
    complaint.title ||
    complaint.category ||
    "Road Damage";

  const getComplaintId = (complaint) =>
    complaint._id || complaint.id || complaint.complaintId || "N/A";

  const getDate = (value) => {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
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

  const getLocationLabel = (complaint) => {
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
        "Location unavailable"
      );
    }

    return complaint.address || complaint.roadName || "Location unavailable";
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
        const lat = Number(match[1]);
        const lng = Number(match[2]);

        if (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          lat >= -90 &&
          lat <= 90 &&
          lng >= -180 &&
          lng <= 180
        ) {
          return `https://www.google.com/maps?q=${lat},${lng}`;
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

    return address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : null;
  };

  const getImageUrl = (image) => {
    if (!image || typeof image !== "string") return "";

    if (/^https?:\/\//i.test(image)) return image;

    return `${API_URL}${image.startsWith("/") ? "" : "/"}${image}`;
  };

  const getAiResult = (complaint) => {
    const raw =
      complaint.aiDetection ??
      complaint.aiResult ??
      complaint.detectionResult ??
      null;

    if (!raw) return null;

    if (typeof raw === "object") {
      return raw;
    }

    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }

    return null;
  };

  const formatConfidence = (value) => {
    if (value === null || value === undefined || value === "") {
      return "N/A";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) return "N/A";

    return `${(number <= 1 ? number * 100 : number).toFixed(1)}%`;
  };

  const getSeverity = (complaint, ai) =>
    ai?.estimated_severity ||
    ai?.severity ||
    complaint.severity ||
    "Not assessed";

  const normalizedSearch = search.trim().toLowerCase();

  const filteredComplaints = complaints.filter((complaint) => {
    const status = getStatus(
      complaint.status || complaint.complaintStatus
    );

    const matchesStatus =
      statusFilter === "All" || status === statusFilter;

    const matchesSearch =
      !normalizedSearch ||
      [
        getComplaintType(complaint),
        getComplaintId(complaint),
        getLocationLabel(complaint),
        complaint.description,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(normalizedSearch)
        );

    return matchesStatus && matchesSearch;
  });

  const resolvedCount = complaints.filter(
    (item) =>
      getStatus(item.status || item.complaintStatus) === "Resolved"
  ).length;

  const inProgressCount = complaints.filter(
    (item) =>
      getStatus(item.status || item.complaintStatus) === "In Progress"
  ).length;

  const pendingCount = complaints.filter(
    (item) =>
      getStatus(item.status || item.complaintStatus) === "Pending"
  ).length;

  return (
    <>
      <Navbar />

      <main className="mc-page">
        <div className="mc-shell">
          <button
            type="button"
            className="mc-back"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to Dashboard
          </button>

          <header className="mc-hero">
            <div className="mc-hero-content">
              <span className="mc-eyebrow">
                TRACK MY STREET / CITIZEN PORTAL
              </span>

              <h1>My Complaints</h1>

              <p>
                Track reported road issues, review AI assessments, and
                monitor progress toward safer streets.
              </p>

              {!loading && !error && (
                <div className="mc-total">
                  <FaClipboardList />
                  <span>
                    {complaints.length}{" "}
                    {complaints.length === 1 ? "report" : "reports"} submitted
                  </span>
                </div>
              )}
            </div>

            <div className="mc-header-actions">
              <button
                type="button"
                className="mc-btn mc-btn-light"
                onClick={() => fetchComplaints(true)}
                disabled={refreshing || loading}
              >
                <FaSyncAlt className={refreshing ? "mc-spin" : ""} />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>

              <Link to="/report" className="mc-btn mc-btn-primary">
                + Report Damage
              </Link>
            </div>
          </header>

          {!loading && !error && (
            <section className="mc-stats">
              <div className="mc-stat-card">
                <div className="mc-stat-icon mc-stat-blue">
                  <FaClipboardList />
                </div>
                <div>
                  <span>Total reports</span>
                  <strong>{complaints.length}</strong>
                </div>
              </div>

              <div className="mc-stat-card">
                <div className="mc-stat-icon mc-stat-amber">
                  <FaClock />
                </div>
                <div>
                  <span>Pending</span>
                  <strong>{pendingCount}</strong>
                </div>
              </div>

              <div className="mc-stat-card">
                <div className="mc-stat-icon mc-stat-purple">
                  <FaSyncAlt />
                </div>
                <div>
                  <span>In progress</span>
                  <strong>{inProgressCount}</strong>
                </div>
              </div>

              <div className="mc-stat-card">
                <div className="mc-stat-icon mc-stat-green">
                  <FaCheckCircle />
                </div>
                <div>
                  <span>Resolved</span>
                  <strong>{resolvedCount}</strong>
                </div>
              </div>
            </section>
          )}

          {loading && (
            <section className="mc-message" role="status">
              <FaSyncAlt className="mc-spin" />
              <h2>Loading your reports</h2>
              <p>Please wait while we retrieve your complaint records.</p>
            </section>
          )}

          {!loading && error && (
            <section
              className="mc-message mc-error"
              role="alert"
            >
              <FaExclamationCircle />
              <h2>Unable to load complaints</h2>
              <p>{error}</p>

              <button
                type="button"
                className="mc-btn mc-btn-primary"
                onClick={() => fetchComplaints()}
              >
                Try again
              </button>
            </section>
          )}

          {!loading && !error && complaints.length === 0 && (
            <section className="mc-message mc-empty">
              <div className="mc-empty-icon">
                <FaMapMarkerAlt />
              </div>
              <h2>No reports yet</h2>
              <p>
                Your submitted road damage reports will appear here. Help
                improve your community by reporting a road issue.
              </p>
              <Link to="/report" className="mc-btn mc-btn-primary">
                + Report Road Damage
              </Link>
            </section>
          )}

          {!loading && !error && complaints.length > 0 && (
            <>
              <section className="mc-toolbar">
                <div>
                  <h2>Submitted reports</h2>
                  <p>
                    Review each report and its latest available information.
                  </p>
                </div>

                <div className="mc-filters">
                  <div className="mc-search">
                    <FaSearch />
                    <input
                      type="search"
                      placeholder="Search reports..."
                      aria-label="Search reports"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter reports by status"
                    className="mc-status-filter"
                  >
                    <option value="All">All statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
              </section>

              {filteredComplaints.length === 0 ? (
                <section className="mc-message mc-empty">
                  <FaSearch />
                  <h2>No matching reports</h2>
                  <p>Try a different search term or status filter.</p>
                  <button
                    type="button"
                    className="mc-btn mc-btn-light"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("All");
                    }}
                  >
                    Clear filters
                  </button>
                </section>
              ) : (
                <section className="mc-list">
                  {filteredComplaints.map((complaint, index) => {
                    const status = getStatus(
                      complaint.status || complaint.complaintStatus
                    );
                    const id = getComplaintId(complaint);
                    const imageUrl = getImageUrl(
                      complaint.image ||
                        complaint.imageUrl ||
                        complaint.photo
                    );
                    const ai = getAiResult(complaint);
                    const mapUrl = getMapUrl(complaint);
                    const locationLabel = getLocationLabel(complaint);
                    const severity = getSeverity(complaint, ai);
                    const detections = Array.isArray(ai?.detections)
                      ? ai.detections
                      : [];

                    return (
                      <article
                        className="mc-card"
                        key={id === "N/A" ? index : id}
                      >
                        <div className="mc-card-head">
                          <div className="mc-card-title">
                            <div className="mc-complaint-icon">
                              <FaMapMarkerAlt />
                            </div>

                            <div className="mc-title-copy">
                              <h3>{getComplaintType(complaint)}</h3>
                              <p>Report ID: {id}</p>
                            </div>
                          </div>

                          <span
                            className={`mc-status mc-status-${status
                              .toLowerCase()
                              .replace(/\s+/g, "-")}`}
                          >
                            <span className="mc-status-dot" />
                            {status}
                          </span>
                        </div>

                        <div className="mc-meta">
                          <div className="mc-meta-item">
                            <FaClock />
                            <div>
                              <span>Reported on</span>
                              <strong>
                                {getDate(
                                  complaint.createdAt ||
                                    complaint.reportedAt ||
                                    complaint.date
                                )}
                              </strong>
                            </div>
                          </div>

                          <div className="mc-meta-item">
                            <FaMapMarkerAlt />
                            <div>
                              <span>Location</span>
                              {mapUrl ? (
                                <a
                                  href={mapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mc-location-link"
                                >
                                  {locationLabel}
                                  <FaExternalLinkAlt />
                                </a>
                              ) : (
                                <strong>{locationLabel}</strong>
                              )}
                            </div>
                          </div>

                          <div className="mc-meta-item">
                            <FaShieldAlt />
                            <div>
                              <span>Severity</span>
                              <strong
                                className={`mc-severity mc-severity-${String(
                                  severity
                                )
                                  .toLowerCase()
                                  .replace(/\s+/g, "-")}`}
                              >
                                {severity}
                              </strong>
                            </div>
                          </div>
                        </div>

                        {complaint.description && (
                          <p className="mc-description">
                            {complaint.description}
                          </p>
                        )}

                        {imageUrl && (
                          <div className="mc-image-section">
                            <div className="mc-section-label">
                              <FaCamera />
                              <span>Reported road damage</span>
                            </div>
                            <img
                              src={imageUrl}
                              alt="Photograph of reported road damage"
                              className="mc-road-image"
                              loading="lazy"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                            />
                          </div>
                        )}

                        <section className="mc-ai-panel">
                          <div className="mc-ai-header">
                            <div className="mc-ai-icon">
                              <FaShieldAlt />
                            </div>
                            <div>
                              <h4>AI damage assessment</h4>
                              <p>
                                Model-generated analysis for this report
                              </p>
                            </div>
                            <span
                              className={`mc-ai-tag ${
                                ai ? "mc-ai-tag-ready" : ""
                              }`}
                            >
                              {ai ? "Available" : "Not saved"}
                            </span>
                          </div>

                          {!ai ? (
                            <p className="mc-ai-empty">
                              AI detection results were not saved with this
                              complaint.
                            </p>
                          ) : (
                            <>
                              <div className="mc-ai-summary">
                                <div>
                                  <span>Damage detected</span>
                                  <strong>
                                    {ai.damage_detected === true
                                      ? "Yes"
                                      : ai.damage_detected === false
                                        ? "No"
                                        : "Not recorded"}
                                  </strong>
                                </div>

                                <div>
                                  <span>Objects detected</span>
                                  <strong>
                                    {ai.total_detections ??
                                      detections.length}
                                  </strong>
                                </div>

                                <div>
                                  <span>Estimated severity</span>
                                  <strong>{severity}</strong>
                                </div>
                              </div>

                              {detections.length > 0 && (
                                <div className="mc-detections">
                                  <h5>Detected objects</h5>
                                  <div className="mc-detection-list">
                                    {detections.map((detection, i) => (
                                      <div
                                        className="mc-detection-item"
                                        key={`${detection.class || "object"}-${i}`}
                                      >
                                        <span className="mc-detection-dot" />
                                        <strong>
                                          {detection.class || "Road damage"}
                                        </strong>
                                        <span>
                                          {formatConfidence(
                                            detection.confidence
                                          )}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {ai.annotated_image && (
                                <div className="mc-image-section mc-annotated">
                                  <div className="mc-section-label">
                                    <FaShieldAlt />
                                    <span>AI-annotated image</span>
                                  </div>
                                  <img
                                    src={getImageUrl(ai.annotated_image)}
                                    alt="Road damage image annotated by AI"
                                    className="mc-road-image"
                                    loading="lazy"
                                    onError={(event) => {
                                      event.currentTarget.style.display = "none";
                                    }}
                                  />
                                </div>
                              )}

                              <p className="mc-ai-disclaimer">
                                AI results are automated estimates and should
                                be reviewed alongside actual road conditions.
                              </p>
                            </>
                          )}
                        </section>

                        {(complaint.latitude != null ||
                          complaint.longitude != null) && (
                          <div className="mc-coordinates">
                            <FaMapMarkerAlt />
                            <div>
                              <strong>GPS coordinates</strong>
                              <p>
                                {complaint.latitude ?? "N/A"},{" "}
                                {complaint.longitude ?? "N/A"}
                              </p>
                            </div>
                          </div>
                        )}

                        <footer className="mc-card-footer">
                          <div className="mc-footer-status">
                            {status === "Resolved" ? (
                              <>
                                <FaCheckCircle />
                                <span>This complaint is resolved</span>
                              </>
                            ) : (
                              <>
                                <FaClock />
                                <span>Awaiting further action</span>
                              </>
                            )}
                          </div>

                          <Link
                            to={`/complaint-tracking/${id}`}
                            className="mc-details-btn"
                          >
                            View Details <FaArrowRight />
                          </Link>
                        </footer>
                      </article>
                    );
                  })}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

export default MyComplaints;
