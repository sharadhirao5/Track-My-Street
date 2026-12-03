
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ComplaintMap from "../components/ComplaintMap";
import {
  API_ROOT,
  API_BASE_URL,
  AI_BASE_URL,
} from "../config/api";
import "../styles/adminDashboard.css";

const API = API_ROOT;

const STATUSES = [
  "Pending",
  "In Progress",
  "Resolved",
  "Rejected",
];

// =====================================================
// API RESPONSE HANDLER
// =====================================================

async function readApiResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  const body = await response.text();
  let data = {};

  if (contentType.includes("application/json")) {
    try {
      data = body ? JSON.parse(body) : {};
    } catch {
      throw new Error("The API returned invalid JSON.");
    }
  } else {
    const error = new Error(
      `API returned non-JSON data. Status: ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  if (response.status === 401 || response.status === 403) {
    const error = new Error(
      data.message || "Your session has expired or access is denied."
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

// =====================================================
// FORMAT HELPERS
// =====================================================

function formatDamageType(value) {
  return String(value || "Unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString();
}

function getConfidencePercent(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return `${(number <= 1 ? number * 100 : number).toFixed(1)}%`;
}

function getImageUrl(imagePath, baseUrl) {
  if (!imagePath) return "";

  const value = String(imagePath);

  if (/^https?:\/\//i.test(value)) return value;

  return `${baseUrl}${value.startsWith("/") ? "" : "/"}${value}`;
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

// =====================================================
// AI DETECTION RESULTS
// =====================================================

function AIResults({ ai }) {
  if (!ai) {
    return (
      <span className="admin-muted">
        No AI results saved
      </span>
    );
  }

  const detections = Array.isArray(ai.detections)
    ? ai.detections
    : [];

  const detected = Boolean(ai.damage_detected);

  const total = Number(
    ai.total_detections ?? detections.length
  );

  return (
    <div className="admin-ai-box">
      <div
        className={`admin-ai-title ${
          detected ? "admin-ai-detected" : "admin-ai-clear"
        }`}
      >
        {detected
          ? "Road damage detected"
          : "No damage detected"}
      </div>

      <div className="admin-ai-total">
        Total detections: {Number.isFinite(total) ? total : 0}
      </div>

      {detections.length > 0 ? (
        <ul className="admin-ai-list">
          {detections.map((item, index) => (
            <li key={`${item.class || "damage"}-${index}`}>
              <strong>
                {formatDamageType(item.class)}
              </strong>

              <div className="admin-ai-confidence">
                Confidence: {getConfidencePercent(item.confidence)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="admin-muted admin-ai-empty">
          No individual detections available.
        </div>
      )}

      {ai.annotated_image && (
        <div className="admin-ai-image-wrap">
          <p>Annotated detection image</p>

          <img
            src={getImageUrl(
              ai.annotated_image,
              AI_BASE_URL
            )}
            alt="AI-detected road damage"
            className="admin-ai-image"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        </div>
      )}
    </div>
  );
}

// =====================================================
// ADMIN DASHBOARD
// =====================================================

function AdminDashboard() {
  const navigate = useNavigate();

  const [statistics, setStatistics] = useState(null);
  const [complaints, setComplaints] = useState([]);

  const [selectedStatuses, setSelectedStatuses] = useState({});

  const [statusFilter, setStatusFilter] = useState("All");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ===================================================
  // LOGOUT
  // ===================================================

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/admin/login", {
      replace: true,
    });
  }, [navigate]);

  // ===================================================
  // AUTHORIZATION HEADERS
  // ===================================================

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
    Accept: "application/json",
  });

  // ===================================================
  // LOAD DASHBOARD DATA
  // ===================================================

  const loadData = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      logout();
      return;
    }

    setLoading(true);
    setError("");

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };

      const [
        statsResponse,
        complaintsResponse,
      ] = await Promise.all([
        fetch(`${API}/dashboard/statistics`, {
          headers,
        }),

        fetch(`${API}/complaints/admin`, {
          headers,
        }),
      ]);

      const [
        statsData,
        complaintsData,
      ] = await Promise.all([
        readApiResponse(statsResponse),
        readApiResponse(complaintsResponse),
      ]);

      const complaintList = Array.isArray(complaintsData)
        ? complaintsData
        : Array.isArray(complaintsData.complaints)
          ? complaintsData.complaints
          : Array.isArray(complaintsData.data)
            ? complaintsData.data
            : [];

      setStatistics(statsData);
      setComplaints(complaintList);

      setSelectedStatuses((previous) => {
        const next = { ...previous };

        complaintList.forEach((complaint) => {
          if (complaint._id && !(complaint._id in next)) {
            next[complaint._id] =
              complaint.status || "Pending";
          }
        });

        return next;
      });

    } catch (err) {
      console.error(
        "Admin dashboard loading failed:",
        err
      );

      if (err.status === 401 || err.status === 403) {
        logout();
        return;
      }

      setError(
        err.message || "Unable to load the admin dashboard."
      );

    } finally {
      setLoading(false);
    }
  }, [logout]);

  // ===================================================
  // VERIFY ADMIN SESSION
  // ===================================================

  useEffect(() => {
    const user = getStoredUser();

    if (
      !localStorage.getItem("token") ||
      user?.role !== "admin"
    ) {
      navigate("/admin/login", {
        replace: true,
      });

      return;
    }

    loadData();
  }, [loadData, navigate]);

  // ===================================================
  // UPDATE COMPLAINT STATUS
  // ===================================================

  const updateStatus = async (complaint) => {
    const newStatus = selectedStatuses[complaint._id];

    if (!newStatus || newStatus === complaint.status) {
      setMessage("Choose a different complaint status.");
      return;
    }

    setUpdatingId(complaint._id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/complaints/${encodeURIComponent(
          complaint._id
        )}/status`,
        {
          method: "PUT",

          headers: {
            ...getHeaders(),
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            status: newStatus,
            remark: "Status updated by administrator.",
          }),
        }
      );

      await readApiResponse(response);

      setMessage(
        `Complaint status updated to ${newStatus}.`
      );

      await loadData();

    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logout();
        return;
      }

      setError(
        err.message || "Unable to update complaint status."
      );

    } finally {
      setUpdatingId("");
    }
  };

  // ===================================================
  // FILTER COMPLAINTS
  // ===================================================

  const filteredComplaints = complaints.filter(
    (complaint) => {
      const matchesStatus =
        statusFilter === "All" ||
        complaint.status === statusFilter;

      const matchesSeverity =
        severityFilter === "All" ||
        complaint.severity === severityFilter;

      const query = search.trim().toLowerCase();

      const matchesSearch =
        !query ||
        [
          complaint.title,
          complaint.description,
          complaint.damageType,
          complaint.user?.name,
          complaint.user?.email,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(query)
          );

      return (
        matchesStatus &&
        matchesSeverity &&
        matchesSearch
      );
    }
  );

  // ===================================================
  // DASHBOARD STATISTICS CARDS
  // ===================================================

  const statCards = [
    {
      label: "Total Complaints",
      value: statistics?.total ?? "—",
      className: "admin-stat-total",
    },
    {
      label: "Pending",
      value: statistics?.pending ?? "—",
      className: "admin-stat-pending",
    },
    {
      label: "In Progress",
      value: statistics?.inProgress ?? "—",
      className: "admin-stat-progress",
    },
    {
      label: "Resolved",
      value: statistics?.resolved ?? "—",
      className: "admin-stat-resolved",
    },
    {
      label: "High / Critical",
      value: statistics?.highSeverity ?? "—",
      className: "admin-stat-severity",
    },
  ];

  // ===================================================
  // DASHBOARD UI
  // ===================================================

  return (
    <div className="admin-page">

      {/* HEADER */}
      <header className="admin-header">
        <div>
          <h1>🚧 Track My Street</h1>
          <p>Admin Dashboard</p>
        </div>

        <div className="admin-header-actions">
          <button
            className="admin-button admin-button-light"
            onClick={loadData}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>

          <button
            className="admin-button admin-button-danger"
            onClick={logout}
          >
            Logout
          </button>
        </div>
      </header>

      <main className="admin-main">

        {/* OVERVIEW */}
        <div className="admin-heading">
          <div>
            <h2>Overview</h2>

            <p>
              Review road reports, AI results and manage complaint progress.
            </p>
          </div>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div
            className="admin-alert admin-alert-error"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}
        {message && (
          <div
            className="admin-alert admin-alert-success"
            role="status"
          >
            {message}
          </div>
        )}

        {/* STATISTICS */}
        <section className="admin-stats">
          {statCards.map((item) => (
            <article
              key={item.label}
              className={`admin-stat-card ${item.className}`}
            >
              <p>{item.label}</p>
              <h2>{item.value}</h2>
            </article>
          ))}
        </section>

        {/* ROAD DAMAGE MAP */}
        <ComplaintMap />

        {/* =================================================
            COMPLAINT MANAGEMENT
        ================================================= */}

        <section className="admin-panel">

          <div className="admin-panel-heading-row">
            <h2 className="admin-panel-heading">
              Complaint Management
            </h2>

            <span className="admin-result-count">
              {filteredComplaints.length} complaints
            </span>
          </div>

          {/* SEARCH AND FILTERS */}
          <div className="admin-filters">

            <input
              className="admin-input"
              type="search"
              placeholder="Search complaints or citizens"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

            <select
              className="admin-input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              aria-label="Filter by status"
            >
              <option value="All">All statuses</option>

              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              className="admin-input"
              value={severityFilter}
              onChange={(event) =>
                setSeverityFilter(event.target.value)
              }
              aria-label="Filter by severity"
            >
              <option value="All">All severities</option>

              {["Low", "Medium", "High", "Critical"].map(
                (severity) => (
                  <option key={severity} value={severity}>
                    {severity}
                  </option>
                )
              )}
            </select>

          </div>

          {/* COMPLAINT DATA */}
          {loading ? (
            <p className="admin-empty">
              Loading complaints...
            </p>
          ) : filteredComplaints.length === 0 ? (
            <p className="admin-empty">
              No complaints match your filters.
            </p>
          ) : (
            <div className="admin-table-wrap">

              <table className="admin-table">

                <thead>
                  <tr>
                    {[
                      "Complaint",
                      "Citizen",
                      "Damage",
                      "Severity",
                      "Location",
                      "AI Detection",
                      "Submitted",
                      "Status",
                      "Action",
                    ].map((heading) => (
                      <th key={heading}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filteredComplaints.map((complaint) => (
                    <tr key={complaint._id}>

                      {/* COMPLAINT DETAILS */}
                      <td>
                        <strong>
                          {complaint.title || "Untitled"}
                        </strong>

                        <p className="admin-complaint-description">
                          {complaint.description || ""}
                        </p>

                        {complaint.image && (
                          <a
                            href={getImageUrl(
                              complaint.image,
                              API_BASE_URL
                            )}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View image
                          </a>
                        )}
                      </td>

                      {/* CITIZEN DETAILS */}
                      <td>
                        {complaint.user?.name || "Unknown"}
                        <br />

                        <small>
                          {complaint.user?.email || ""}
                        </small>
                      </td>

                      {/* DAMAGE TYPE */}
                      <td>
                        {formatDamageType(
                          complaint.damageType
                        )}
                      </td>

                      {/* SEVERITY */}
                      <td>
                        <span
                          className={`admin-severity admin-severity-${String(
                            complaint.severity || "unknown"
                          ).toLowerCase()}`}
                        >
                          {complaint.severity || "—"}
                        </span>
                      </td>

                      {/* LOCATION */}
                      <td>
                        {complaint.latitude ?? "—"},{" "}
                        {complaint.longitude ?? "—"}
                      </td>

                      {/* AI DETECTION */}
                      <td>
                        <AIResults
                          ai={complaint.aiDetection}
                        />
                      </td>

                      {/* SUBMITTED DATE */}
                      <td>
                        {formatDate(complaint.createdAt)}
                      </td>

                      {/* STATUS */}
                      <td>
                        <select
                          className="admin-status-select"
                          value={
                            selectedStatuses[complaint._id] ??
                            complaint.status ??
                            "Pending"
                          }
                          onChange={(event) =>
                            setSelectedStatuses((previous) => ({
                              ...previous,
                              [complaint._id]: event.target.value,
                            }))
                          }
                          aria-label={`Status for ${complaint.title}`}
                        >
                          {STATUSES.map((status) => (
                            <option
                              key={status}
                              value={status}
                            >
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* UPDATE STATUS */}
                      <td>
                        <button
                          className="admin-button admin-button-primary admin-update-button"
                          disabled={
                            updatingId === complaint._id ||
                            (
                              selectedStatuses[complaint._id] ??
                              complaint.status
                            ) === complaint.status
                          }
                          onClick={() => updateStatus(complaint)}
                        >
                          {updatingId === complaint._id
                            ? "Saving..."
                            : "Update"}
                        </button>
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          )}
        </section>

        {/* =================================================
            DAMAGE TYPE SUMMARY
        ================================================= */}

        <section className="admin-panel">

          <h2 className="admin-panel-heading">
            Complaints by Damage Type
          </h2>

          {!statistics?.byDamageType?.length ? (
            <p className="admin-empty">
              No damage-type statistics available.
            </p>
          ) : (
            <ul className="admin-damage-list">
              {statistics.byDamageType.map((item, index) => (
                <li key={item._id || `unknown-${index}`}>
                  <span>
                    {formatDamageType(item._id)}
                  </span>

                  <strong>{item.count}</strong>
                </li>
              ))}
            </ul>
          )}

        </section>

      </main>
    </div>
  );
}

export default AdminDashboard;
