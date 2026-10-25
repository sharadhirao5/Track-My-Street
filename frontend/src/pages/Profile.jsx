
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import {
  FaUser,
  FaEnvelope,
  FaPhone,
  FaClipboardList,
  FaCheckCircle,
  FaClock,
  FaEdit,
  FaSignOutAlt,
  FaBell,
  FaArrowRight,
  FaShieldAlt,
} from "react-icons/fa";
import "../styles/profile.css";

function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");

    if (!storedUser) return;

    try {
      setUser(JSON.parse(storedUser));
    } catch (error) {
      console.error("Error reading user information:", error);
      localStorage.removeItem("user");
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  const handleEditProfile = () => {
    window.alert(
      "Profile editing is not available yet."
    );
  };

  if (!user) {
    return (
      <>
        <Navbar />

        <main className="profile-page">
          <div className="back-button-wrapper">
            <button
              type="button"
              className="back-button"
              onClick={() => navigate("/dashboard")}
            >
              ← Back to Dashboard
            </button>
          </div>

          <section className="profile-header">
            <span className="profile-label">
              TRACK MY STREET / CITIZEN PORTAL
            </span>
            <h1>Account Profile</h1>
            <p>
              Please log in to view your account information.
            </p>
          </section>

          <section className="profile-login-card">
            <div className="profile-login-icon">
              <FaUser />
            </div>
            <h2>Login Required</h2>
            <p>
              Sign in to access your profile and account details.
            </p>
            <Link to="/login" className="profile-primary-btn">
              Go to Login <FaArrowRight />
            </Link>
          </section>
        </main>
      </>
    );
  }

  const name = user.name || user.fullName || "User";
  const email = user.email || "Not provided";
  const phone = user.phone || user.phoneNumber || "Not provided";

  const role = user.role
    ? String(user.role).charAt(0).toUpperCase() +
      String(user.role).slice(1)
    : "Citizen";

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const joinedDate = user.createdAt || user.created_at;

  const formattedDate = joinedDate
    ? new Date(joinedDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Account active";

  return (
    <>
      <Navbar />

      <main className="profile-page">
        <div className="back-button-wrapper">
          <button
            type="button"
            className="back-button"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to Dashboard
          </button>
        </div>

        <section className="profile-header">
          <span className="profile-label">
            TRACK MY STREET / CITIZEN PORTAL
          </span>
          <h1>My Profile</h1>
          <p>
            Manage your account information and track your activity.
          </p>
        </section>

        <section className="profile-content">
          <div className="profile-sidebar">
            <div className="profile-card">
              <div className="profile-avatar">
                {initials || <FaUser />}
              </div>

              <h2>{name}</h2>

              <span className="profile-role">
                <FaShieldAlt /> {role}
              </span>

              <p className="profile-card-description">
                Track My Street member
              </p>

              <button
                type="button"
                className="edit-profile-btn"
                onClick={handleEditProfile}
              >
                <FaEdit /> Edit Profile
              </button>

              <button
                type="button"
                className="logout-profile-btn"
                onClick={handleLogout}
              >
                <FaSignOutAlt /> Log Out
              </button>
            </div>
          </div>

          <div className="profile-main-content">
            <section className="profile-details">
              <div className="profile-section-heading">
                <div>
                  <span className="profile-section-label">
                    ACCOUNT DETAILS
                  </span>
                  <h2>Personal Information</h2>
                </div>

                <div className="profile-heading-icon">
                  <FaUser />
                </div>
              </div>

              <div className="profile-info-grid">
                <div className="detail-item">
                  <div className="detail-icon">
                    <FaUser />
                  </div>
                  <div className="detail-text">
                    <span>Full Name</span>
                    <strong>{name}</strong>
                  </div>
                </div>

                <div className="detail-item">
                  <div className="detail-icon">
                    <FaEnvelope />
                  </div>
                  <div className="detail-text">
                    <span>Email Address</span>
                    <strong>{email}</strong>
                  </div>
                </div>

                <div className="detail-item">
                  <div className="detail-icon">
                    <FaPhone />
                  </div>
                  <div className="detail-text">
                    <span>Phone Number</span>
                    <strong>{phone}</strong>
                  </div>
                </div>

                <div className="detail-item">
                  <div className="detail-icon">
                    <FaShieldAlt />
                  </div>
                  <div className="detail-text">
                    <span>Account Role</span>
                    <strong>{role}</strong>
                  </div>
                </div>
              </div>
            </section>

            <section className="profile-quick-links">
              <div className="profile-section-heading">
                <div>
                  <span className="profile-section-label">
                    YOUR ACTIVITY
                  </span>
                  <h2>Quick Access</h2>
                </div>

                <div className="profile-heading-icon">
                  <FaClipboardList />
                </div>
              </div>

              <Link to="/complaints" className="profile-activity-link">
                <div className="activity-link-icon">
                  <FaClipboardList />
                </div>
                <div className="activity-link-text">
                  <strong>My Complaints</strong>
                  <span>View your reported road issues</span>
                </div>
                <FaArrowRight className="activity-arrow" />
              </Link>

              <Link
                to="/notifications"
                className="profile-activity-link"
              >
                <div className="activity-link-icon">
                  <FaBell />
                </div>
                <div className="activity-link-text">
                  <strong>Notifications</strong>
                  <span>Check updates about your reports</span>
                </div>
                <FaArrowRight className="activity-arrow" />
              </Link>
            </section>
          </div>
        </section>

        <footer className="profile-footer">
          <FaShieldAlt />
          <span>
            Track My Street — Building safer roads through citizen
            participation.
          </span>
        </footer>
      </main>
    </>
  );
}

export default Profile;
