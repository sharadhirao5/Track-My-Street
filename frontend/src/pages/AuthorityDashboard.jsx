
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";

const API = "http://localhost:5000/api";
const API_BASE = "http://localhost:5000";

function AuthorityDashboard() {
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState([]);
  const [remarks, setRemarks] = useState({});
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  const token = localStorage.getItem("token");

  // =====================================================
  // LOGOUT
  // =====================================================

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  // =====================================================
  // LOAD ASSIGNED COMPLAINTS
  // GET /api/authorities/my-complaints
  // =====================================================

  const loadComplaints = useCallback(async () => {
    if (!token) {
      setError("Your session has expired. Please log in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API}/authorities/my-complaints`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load assigned complaints."
        );
      }

      setComplaints(
        Array.isArray(data.complaints) ? data.complaints : []
      );
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  // =====================================================
  // UPDATE COMPLAINT STATUS
  // PUT /api/authorities/update-status
  // =====================================================

  const updateStatus = async (complaintId, status) => {
    setError("");
    setMessage("");
    setUpdatingId(complaintId);

    try {
      const response = await fetch(
        `${API}/authorities/update-status`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            complaintId,
            status,
            remark: remarks[complaintId] || "",
          }),
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update complaint status."
        );
      }

      setMessage("Complaint status updated successfully.");

      setRemarks((previous) => ({
        ...previous,
        [complaintId]: "",
      }));

      await loadComplaints();
    } catch (err) {
      setError(err.message || "Status update failed.");
    } finally {
      setUpdatingId("");
    }
  };

  // =====================================================
  // AUTHENTICATION CHECK
  // =====================================================

  if (!token || !user || user.role !== "authority") {
    return (
      <div style={styles.page}>
        <h2>Authority access required</h2>
        <p>Please log in with an authority account.</p>
        <button
          type="button"
          onClick={() => navigate("/login", { replace: true })}
          style={styles.primaryButton}
        >
          Go to Login
        </button>
      </div>
    );
  }

  // =====================================================
  // DASHBOARD STATISTICS
  // =====================================================

  const pendingCount = complaints.filter(
    (item) => item.status === "Pending"
  ).length;

  const progressCount = complaints.filter(
    (item) => item.status === "In Progress"
  ).length;

  const resolvedCount = complaints.filter(
    (item) => item.status === "Resolved"
  ).length;

  const rejectedCount = complaints.filter(
    (item) => item.status === "Rejected"
  ).length;

  // =====================================================
  // RENDER DASHBOARD
  // =====================================================

  return (
    <>
      <Navbar />

      <main style={styles.page}>
        <header style={styles.header}>
          <div>
            <h1 style={{ marginBottom: "6px" }}>
              Authority Dashboard
            </h1>

            <p style={{ margin: 0, color: "#6b7280" }}>
              Welcome, {user.name || "Authority"}
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            style={styles.logoutButton}
          >
            Logout
          </button>
        </header>

        {error && (
          <div role="alert" style={styles.errorAlert}>
            {error}
          </div>
        )}

        {message && (
          <div role="status" style={styles.successAlert}>
            {message}
          </div>
        )}

        {/* DASHBOARD STATISTICS */}

        <section style={styles.stats}>
          {[
            ["Total Assigned", complaints.length],
            ["Pending", pendingCount],
            ["In Progress", progressCount],
            ["Resolved", resolvedCount],
            ["Rejected", rejectedCount],
          ].map(([label, value]) => (
            <div key={label} style={styles.statCard}>
              <p style={styles.statLabel}>{label}</p>
              <h2 style={{ marginBottom: 0 }}>{value}</h2>
            </div>
          ))}
        </section>

        {/* COMPLAINT LIST HEADER */}

        <div style={styles.header}>
          <h2 style={{ margin: 0 }}>Assigned Complaints</h2>

          <button
            type="button"
            onClick={loadComplaints}
            disabled={loading}
            style={styles.refreshButton}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div style={styles.card}>
            <p>Loading assigned complaints...</p>
          </div>
        ) : complaints.length === 0 ? (
          <div style={styles.card}>
            <h3>No assigned complaints yet</h3>
            <p>
              Complaints assigned to your authority account will
              appear here.
            </p>
            <p style={{ color: "#6b7280", fontSize: "14px" }}>
              Complaints awaiting jurisdiction verification will
              not appear until they are assigned to your account.
            </p>
          </div>
        ) : (
          complaints.map((complaint) => {
            const isUpdating = updatingId === complaint._id;
            const isResolved =
              complaint.status === "Resolved";
            const isRejected =
              complaint.status === "Rejected";

            return (
              <article
                key={complaint._id}
                style={styles.card}
              >
                <div style={styles.complaintHeader}>
                  <div>
                    <h3 style={{ marginTop: 0 }}>
                      {complaint.title || "Road Damage Complaint"}
                    </h3>

                    <p>
                      {complaint.description ||
                        "No description provided."}
                    </p>
                  </div>

                  <span
                    style={getStatusStyle(complaint.status)}
                  >
                    {complaint.status || "Pending"}
                  </span>
                </div>

                <p>
                  <strong>Complaint ID:</strong>{" "}
                  {complaint._id}
                </p>

                <p>
                  <strong>Damage type:</strong>{" "}
                  {complaint.damageType || "Not specified"}
                </p>

                <p>
                  <strong>Severity:</strong>{" "}
                  {complaint.severity || "Not specified"}
                </p>

                <p>
                  <strong>Reported by:</strong>{" "}
                  {complaint.user?.name || "Citizen"}
                </p>

                {complaint.user?.email && (
                  <p>
                    <strong>Citizen email:</strong>{" "}
                    {complaint.user.email}
                  </p>
                )}

                {complaint.jurisdiction?.authorityName && (
                  <p>
                    <strong>Assigned authority:</strong>{" "}
                    {complaint.jurisdiction.authorityName}
                  </p>
                )}

                {complaint.jurisdiction?.wardNumber && (
                  <p>
                    <strong>Ward number:</strong>{" "}
                    {complaint.jurisdiction.wardNumber}
                  </p>
                )}

                {complaint.location && (
                  <p>
                    <strong>Location:</strong>{" "}
                    {typeof complaint.location === "string"
                      ? complaint.location
                      : JSON.stringify(complaint.location)}
                  </p>
                )}

                {complaint.latitude != null &&
                  complaint.longitude != null && (
                    <p>
                      <strong>GPS coordinates:</strong>{" "}
                      {complaint.latitude}, {complaint.longitude}
                    </p>
                  )}

                {complaint.latitude != null &&
                  complaint.longitude != null && (
                    <p>
                      <a
                        href={`https://www.google.com/maps?q=${complaint.latitude},${complaint.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View location on Google Maps
                      </a>
                    </p>
                  )}

                {complaint.image && (
                  <p>
                    <a
                      href={
                        complaint.image.startsWith("http")
                          ? complaint.image
                          : `${API_BASE}/${complaint.image.replace(/^\/+/, "")}`
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      View complaint image
                    </a>
                  </p>
                )}

                <p style={{ color: "#6b7280", fontSize: "14px" }}>
                  Reported on:{" "}
                  {complaint.createdAt
                    ? new Date(
                        complaint.createdAt
                      ).toLocaleString()
                    : "Date unavailable"}
                </p>

                {/* WORK REMARKS */}

                <label
                  htmlFor={`remark-${complaint._id}`}
                  style={{
                    display: "block",
                    marginTop: "16px",
                    fontWeight: "600",
                  }}
                >
                  Work remarks
                </label>

                <textarea
                  id={`remark-${complaint._id}`}
                  value={remarks[complaint._id] || ""}
                  onChange={(event) =>
                    setRemarks((previous) => ({
                      ...previous,
                      [complaint._id]: event.target.value,
                    }))
                  }
                  placeholder="Enter inspection details or work remarks..."
                  rows={3}
                  style={styles.field}
                  disabled={isResolved || isRejected || isUpdating}
                />

                {/* STATUS ACTIONS */}

                <div style={styles.actions}>
                  <button
                    type="button"
                    disabled={
                      isUpdating ||
                      complaint.status === "In Progress" ||
                      isResolved ||
                      isRejected
                    }
                    onClick={() =>
                      updateStatus(
                        complaint._id,
                        "In Progress"
                      )
                    }
                    style={styles.progressButton}
                  >
                    {isUpdating
                      ? "Updating..."
                      : "Mark In Progress"}
                  </button>

                  <button
                    type="button"
                    disabled={
                      isUpdating || isResolved || isRejected
                    }
                    onClick={() =>
                      updateStatus(
                        complaint._id,
                        "Resolved"
                      )
                    }
                    style={styles.resolveButton}
                  >
                    Mark Resolved
                  </button>
                </div>
              </article>
            );
          })
        )}
      </main>
    </>
  );
}

// =====================================================
// STATUS BADGE STYLES
// =====================================================

function getStatusStyle(status) {
  const colors = {
    Pending: {
      background: "#fee2e2",
      color: "#991b1b",
    },
    "In Progress": {
      background: "#fef3c7",
      color: "#92400e",
    },
    Resolved: {
      background: "#dcfce7",
      color: "#166534",
    },
    Rejected: {
      background: "#e5e7eb",
      color: "#374151",
    },
  };

  return {
    ...(colors[status] || colors.Pending),
    padding: "7px 10px",
    borderRadius: "20px",
    fontSize: "13px",
    fontWeight: "600",
    whiteSpace: "nowrap",
    height: "fit-content",
  };
}

// =====================================================
// INLINE STYLES
// =====================================================

const styles = {
  page: {
    maxWidth: "1200px",
    margin: "0 auto",
    padding: "24px",
    color: "#1f2937",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "24px",
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "16px",
    marginBottom: "26px",
  },

  statCard: {
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
    background: "#ffffff",
  },

  statLabel: {
    margin: 0,
    color: "#6b7280",
  },

  card: {
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
    marginBottom: "18px",
    background: "#ffffff",
    overflowWrap: "anywhere",
  },

  complaintHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "10px",
  },

  field: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    marginTop: "6px",
    fontFamily: "inherit",
    resize: "vertical",
  },

  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "12px",
  },

  primaryButton: {
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: "600",
    background: "#2563eb",
    color: "#ffffff",
  },

  logoutButton: {
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: "600",
    background: "#fee2e2",
    color: "#991b1b",
  },

  refreshButton: {
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: "600",
    background: "#dbeafe",
    color: "#1d4ed8",
  },

  progressButton: {
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: "600",
    background: "#fef3c7",
    color: "#92400e",
  },

  resolveButton: {
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: "600",
    background: "#dcfce7",
    color: "#166534",
  },

  errorAlert: {
    padding: "12px",
    borderRadius: "8px",
    marginBottom: "16px",
    background: "#fee2e2",
    color: "#991b1b",
  },

  successAlert: {
    padding: "12px",
    borderRadius: "8px",
    marginBottom: "16px",
    background: "#dcfce7",
    color: "#166534",
  },
};

export default AuthorityDashboard;
