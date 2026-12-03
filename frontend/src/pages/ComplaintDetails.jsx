
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import "../styles/complaintDetails.css";
import {
  FaArrowLeft,
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaShieldAlt,
  FaCamera,
  FaCheckCircle,
  FaClock,
  FaExternalLinkAlt,
  FaExclamationCircle,
  FaSyncAlt,
  FaClipboardList,
} from "react-icons/fa";
import { API_ROOT, API_BASE_URL } from "../config/api";

const API_URL = API_BASE_URL;

function ComplaintDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchComplaint = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await fetch(
        `${API_ROOT}/complaints/${encodeURIComponent(id)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to load complaint details.");
      }

      const item = data.complaint || data.data || data;

      if (!item || !(item._id || item.id)) {
        throw new Error("The complaint record could not be found.");
      }

      setComplaint(item);
    } catch (err) {
      console.error("Complaint details error:", err);
      setError(err.message || "Unable to load complaint details.");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchComplaint();
  }, [fetchComplaint]);

  const getStatus = (value) => {
    const status = String(value || "Pending")
      .toLowerCase()
      .replace(/[_-]/g, " ");

    if (status.includes("resolv") || status.includes("clos")) {
      return "Resolved";
    }

    if (
      status.includes("progress") ||
      status.includes("assigned") ||
      status.includes("investigat")
    ) {
      return "In Progress";
    }

    return "Pending";
  };

  const getCoordinates = (item) => {
    const latitude =
      item.latitude ??
      item.coordinates?.latitude ??
      item.coordinates?.lat ??
      item.location?.latitude ??
      item.location?.lat;

    const longitude =
      item.longitude ??
      item.coordinates?.longitude ??
      item.coordinates?.lng ??
      item.location?.longitude ??
      item.location?.lng;

    if (
      latitude === null ||
      latitude === undefined ||
      latitude === "" ||
      longitude === null ||
      longitude === undefined ||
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

  const getLocationText = (item) => {
    const coords = getCoordinates(item);

    if (coords) {
      return `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
    }

    if (typeof item.location === "string" && item.location.trim()) {
      return item.location;
    }

    if (item.location && typeof item.location === "object") {
      return (
        item.location.address ||
        item.location.name ||
        item.location.formattedAddress ||
        item.address ||
        "Location not available"
      );
    }

    return item.address || item.roadName || "Location not available";
  };

  const getMapUrl = (item) => {
    const coords = getCoordinates(item);

    if (coords) {
      return `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`;
    }

    const address =
      (typeof item.location === "string" ? item.location : "") ||
      item.location?.address ||
      item.location?.name ||
      item.address ||
      item.roadName;

    if (!address) return null;

    const match =
      typeof address === "string" &&
      address.match(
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

    if (address.startsWith("Latitude:")) return null;

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  };

  const getImageUrl = (path) => {
    if (!path || typeof path !== "string") return "";

    if (/^https?:\/\//i.test(path)) return path;

    return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
  };

  const getAiResult = (item) => {
    const raw =
      item.aiDetection ??
      item.aiResult ??
      item.detectionResult ??
      null;

    if (!raw) return null;

    if (typeof raw === "object") return raw;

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
      return "Not available";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) return "Not available";

    return `${(number <= 1 ? number * 100 : number).toFixed(1)}%`;
  };

  const formatDate = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not available";

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="cdt-page">
          <div className="cdt-message" role="status">
            <FaSyncAlt className="cdt-spin" />
            <h2>Loading complaint details...</h2>
            <p>Please wait while we retrieve your report.</p>
          </div>
        </main>
      </>
    );
  }

  if (error || !complaint) {
    return (
      <>
        <Navbar />
        <main className="cdt-page">
          <div className="cdt-message cdt-error">
            <FaExclamationCircle />
            <h2>Unable to open complaint</h2>
            <p>{error || "Complaint not found."}</p>
            <div className="cdt-error-actions">
              <button
                type="button"
                className="cdt-button cdt-primary"
                onClick={fetchComplaint}
              >
                Try again
              </button>
              <Link to="/complaints" className="cdt-button cdt-secondary">
                Back to My Complaints
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const status = getStatus(complaint.status || complaint.complaintStatus);
  const ai = getAiResult(complaint);
  const coordinates = getCoordinates(complaint);
  const mapUrl = getMapUrl(complaint);
  const locationText = getLocationText(complaint);
  const imageUrl = getImageUrl(
    complaint.image || complaint.imageUrl || complaint.photo
  );
  const detections = Array.isArray(ai?.detections) ? ai.detections : [];

  const severity =
    ai?.estimated_severity || ai?.severity || complaint.severity || "Not assessed";

  return (
    <>
      <Navbar />

      <main className="cdt-page">
        <div className="cdt-shell">
          <button
            type="button"
            className="cdt-back"
            onClick={() => navigate("/complaints")}
          >
            <FaArrowLeft /> Back to My Complaints
          </button>

          <header className="cdt-hero">
            <div>
              <span className="cdt-eyebrow">
                TRACK MY STREET / CITIZEN PORTAL
              </span>
              <h1>Complaint Details</h1>
              <p>
                Review your road damage report, AI assessment, and current
                progress.
              </p>
            </div>

            <span
              className={`cdt-status cdt-status-${status
                .toLowerCase()
                .replace(/\s+/g, "-")}`}
            >
              <span className="cdt-status-dot" />
              {status}
            </span>
          </header>

          <section className="cdt-summary">
            <div className="cdt-summary-icon">
              <FaMapMarkerAlt />
            </div>
            <div className="cdt-summary-copy">
              <span>Reported issue</span>
              <h2>
                {complaint.damageType ||
                  complaint.type ||
                  complaint.title ||
                  "Road Damage"}
              </h2>
              <p>Complaint ID: {complaint._id || complaint.id}</p>
            </div>
            <div className="cdt-summary-date">
              <FaCalendarAlt />
              <div>
                <span>Reported on</span>
                <strong>
                  {formatDate(
                    complaint.createdAt ||
                      complaint.reportedAt ||
                      complaint.date
                  )}
                </strong>
              </div>
            </div>
          </section>

          <div className="cdt-grid">
            <div className="cdt-main-column">
              <section className="cdt-card">
                <div className="cdt-card-heading">
                  <div className="cdt-heading-icon">
                    <FaCamera />
                  </div>
                  <div>
                    <h3>Reported road damage</h3>
                    <p>Photo submitted with your complaint.</p>
                  </div>
                </div>

                {imageUrl ? (
                  <img
                    className="cdt-road-image"
                    src={imageUrl}
                    alt="Reported road damage"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="cdt-image-empty">
                    <FaCamera />
                    <span>No complaint photo is available.</span>
                  </div>
                )}

                {complaint.description && (
                  <div className="cdt-description">
                    <span>Description</span>
                    <p>{complaint.description}</p>
                  </div>
                )}
              </section>

              <section className="cdt-card">
                <div className="cdt-card-heading">
                  <div className="cdt-heading-icon">
                    <FaShieldAlt />
                  </div>
                  <div>
                    <h3>AI damage assessment</h3>
                    <p>Analysis saved with this complaint.</p>
                  </div>
                  <span className={`cdt-ai-tag ${ai ? "is-ready" : ""}`}>
                    {ai ? "Available" : "Not saved"}
                  </span>
                </div>

                {!ai ? (
                  <div className="cdt-ai-empty">
                    <FaExclamationCircle />
                    <p>
                      No AI detection results were saved with this complaint.
                      New reports should be submitted after a successful AI
                      assessment.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="cdt-ai-stats">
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
                          {ai.total_detections ?? detections.length}
                        </strong>
                      </div>

                      <div>
                        <span>Estimated severity</span>
                        <strong className="cdt-severity">
                          {severity}
                        </strong>
                      </div>

                      {ai.confidence !== undefined && (
                        <div>
                          <span>Confidence</span>
                          <strong>{formatConfidence(ai.confidence)}</strong>
                        </div>
                      )}
                    </div>

                    {detections.length > 0 && (
                      <div className="cdt-detections">
                        <h4>Detected objects</h4>
                        {detections.map((detection, index) => (
                          <div
                            className="cdt-detection"
                            key={`${detection.class || "object"}-${index}`}
                          >
                            <span className="cdt-detection-dot" />
                            <strong>
                              {detection.class || "Road damage"}
                            </strong>
                            <span>
                              {formatConfidence(detection.confidence)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {ai.annotated_image && (
                      <div className="cdt-annotated">
                        <h4>AI-annotated image</h4>
                        <img
                          src={getImageUrl(ai.annotated_image)}
                          alt="AI annotated road damage"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      </div>
                    )}

                    <p className="cdt-disclaimer">
                      AI assessments are automated estimates and should be
                      reviewed alongside actual road conditions.
                    </p>
                  </>
                )}
              </section>

              <section className="cdt-card">
                <div className="cdt-card-heading">
                  <div className="cdt-heading-icon">
                    <FaMapMarkerAlt />
                  </div>
                  <div>
                    <h3>Reported location</h3>
                    <p>GPS coordinates and map access.</p>
                  </div>
                </div>

                <div className="cdt-location-box">
                  <div>
                    <strong>{locationText}</strong>
                    {coordinates && (
                      <p>
                        Latitude: {coordinates.latitude.toFixed(6)}
                        <br />
                        Longitude: {coordinates.longitude.toFixed(6)}
                      </p>
                    )}
                  </div>

                  {mapUrl && (
                    <a
                      className="cdt-map-button"
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open in Maps <FaExternalLinkAlt />
                    </a>
                  )}
                </div>
              </section>
            </div>

            <aside className="cdt-side-column">
              <section className="cdt-card cdt-status-card">
                <div className="cdt-card-heading">
                  <div className="cdt-heading-icon">
                    <FaClipboardList />
                  </div>
                  <div>
                    <h3>Complaint status</h3>
                    <p>Latest reported progress.</p>
                  </div>
                </div>

                <div className="cdt-status-detail">
                  {status === "Resolved" ? (
                    <FaCheckCircle />
                  ) : (
                    <FaClock />
                  )}
                  <div>
                    <strong>{status}</strong>
                    <p>
                      {status === "Resolved"
                        ? "This complaint has been marked as resolved."
                        : status === "In Progress"
                          ? "This complaint is currently being addressed."
                          : "This complaint is awaiting further action."}
                    </p>
                  </div>
                </div>

                <div className="cdt-status-timeline">
                  <div className="cdt-timeline-item is-active">
                    <span />
                    <div>
                      <strong>Report submitted</strong>
                      <p>
                        {formatDate(
                          complaint.createdAt ||
                            complaint.reportedAt ||
                            complaint.date
                        )}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`cdt-timeline-item ${
                      status !== "Pending" ? "is-active" : ""
                    }`}
                  >
                    <span />
                    <div>
                      <strong>Under review</strong>
                      <p>
                        {status === "Pending"
                          ? "Awaiting further action"
                          : "Status indicates further processing"}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`cdt-timeline-item ${
                      status === "Resolved" ? "is-active" : ""
                    }`}
                  >
                    <span />
                    <div>
                      <strong>Resolved</strong>
                      <p>
                        {status === "Resolved"
                          ? "Complaint marked resolved"
                          : "Not yet resolved"}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="cdt-card cdt-help-card">
                <FaShieldAlt />
                <h3>Thank you for reporting</h3>
                <p>
                  Your report helps authorities identify road hazards and
                  improve street safety in your community.
                </p>
              </section>
            </aside>
          </div>

          <div className="cdt-bottom-actions">
            <Link to="/complaints" className="cdt-button cdt-secondary">
              <FaArrowLeft /> Back to My Complaints
            </Link>
            <Link to="/report" className="cdt-button cdt-primary">
              Report another issue
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

export default ComplaintDetails;
