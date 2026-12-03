
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { API_ROOT } from "../config/api";
import "../styles/register.css";

const initialForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  role: "citizen",
  adminRegistrationSecret: "",
};

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    // Required field validation
    if (
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.phone.trim() ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    // Email validation
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        formData.email.trim()
      )
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    // Phone validation
    if (!/^[0-9]{10}$/.test(formData.phone.trim())) {
      setError("Phone number must contain exactly 10 digits.");
      return;
    }

    // Password validation
    if (formData.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    // Admin authorization validation
    if (
      formData.role === "admin" &&
      !formData.adminRegistrationSecret.trim()
    ) {
      setError("Admin authorization code is required.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_ROOT}/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: formData.name.trim(),
            email: formData.email.trim(),
            phone: formData.phone.trim(),
            password: formData.password,
            role: formData.role,

            ...(formData.role === "admin"
              ? {
                  adminRegistrationSecret:
                    formData.adminRegistrationSecret,
                }
              : {}),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Registration failed. Please try again."
        );
      }

      // Save selected role before resetting the form
      const selectedRole = formData.role;

      setSuccess(
        `Account created successfully! Redirecting to ${
          selectedRole === "admin"
            ? "Admin Login"
            : "Citizen Login"
        }...`
      );

      setFormData(initialForm);

      // Redirect according to registered role
      window.setTimeout(() => {
        if (selectedRole === "admin") {
          navigate("/admin/login", { replace: true });
        } else {
          navigate("/login", { replace: true });
        }
      }, 1500);

    } catch (err) {
      setError(
        err.message ||
          "Unable to connect to the server. Check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />

      <div className="register-container">
        <div className="register-card">

          <h2>Create Account</h2>

          {error && (
            <p
              className="register-message error"
              role="alert"
            >
              {error}
            </p>
          )}

          {success && (
            <p
              className="register-message success"
              role="status"
            >
              {success}
            </p>
          )}

          <form onSubmit={handleSubmit}>

            {/* Full Name */}
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              autoComplete="name"
              value={formData.name}
              onChange={handleChange}
              disabled={loading}
              required
            />

            {/* Email */}
            <input
              type="email"
              name="email"
              placeholder="Email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              disabled={loading}
              required
            />

            {/* Phone */}
            <input
              type="tel"
              name="phone"
              placeholder="Phone Number"
              autoComplete="tel"
              value={formData.phone}
              onChange={handleChange}
              disabled={loading}
              required
            />

            {/* Account Role */}
            <label htmlFor="role">
              Register As
            </label>

            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              disabled={loading}
            >
              <option value="citizen">
                Citizen
              </option>

              <option value="admin">
                Admin
              </option>
            </select>

            {/* Admin Authorization */}
            {formData.role === "admin" && (
              <>
                <label htmlFor="adminRegistrationSecret">
                  Admin Authorization Code
                </label>

                <input
                  id="adminRegistrationSecret"
                  type="password"
                  name="adminRegistrationSecret"
                  placeholder="Enter authorization code"
                  value={formData.adminRegistrationSecret}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />

                <p>
                  Administrator registration requires a valid
                  server-configured authorization code.
                </p>
              </>
            )}

            {/* Password */}
            <input
              type="password"
              name="password"
              placeholder="Password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleChange}
              disabled={loading}
              required
            />

            {/* Confirm Password */}
            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              autoComplete="new-password"
              value={formData.confirmPassword}
              onChange={handleChange}
              disabled={loading}
              required
            />

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Creating Account..."
                : "Create Account"}
            </button>

          </form>

          {/* Login Link */}
          <p
            style={{
              textAlign: "center",
              marginTop: "15px",
            }}
          >
            Already have an account?{" "}

            <button
              type="button"
              onClick={() =>
                !loading && navigate("/login")
              }
              disabled={loading}
              style={{
                border: "none",
                background: "none",
                color: "#2563eb",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Login
            </button>
          </p>

        </div>
      </div>
    </>
  );
}

export default Register;
