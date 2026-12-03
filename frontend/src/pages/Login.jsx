
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import "../styles/login.css";
import { API_ROOT } from "../config/api";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  // Identify which login portal is being accessed.
  const isAdminLogin = location.pathname === "/admin/login";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_ROOT}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      if (!data.token || !data.user || !data.user.role) {
        throw new Error("Incomplete authentication response.");
      }

      // Determine the expected account role.
      const expectedRole = isAdminLogin ? "admin" : "citizen";

      // Prevent users from entering the wrong portal.
      if (data.user.role !== expectedRole) {
        throw new Error(
          isAdminLogin
            ? "This account is not registered as an administrator. Please use Citizen Login."
            : "This is an administrator account. Please use the Admin Portal."
        );
      }

      // Clear the previous browser session.
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      // Store the authenticated session.
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      // Admin login redirects to Admin Dashboard.
      if (expectedRole === "admin") {
        navigate("/admin", { replace: true });
        return;
      }

      // Citizen login redirects to the requested page
      // only if it is an allowed citizen route.
      const requestedPath = location.state?.from;

      const allowedCitizenPaths = [
        "/dashboard",
        "/report",
        "/complaints",
        "/notifications",
        "/profile",
      ];

      if (
        typeof requestedPath === "string" &&
        allowedCitizenPaths.includes(requestedPath)
      ) {
        navigate(requestedPath, { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }

    } catch (err) {
      console.error("Login error:", err);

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

      <div className="login-container">
        <div className="login-card">

          {/* Portal Heading */}
          <h2>
            {isAdminLogin
              ? "Admin Portal Login"
              : "Citizen Login"}
          </h2>

          <p
            style={{
              textAlign: "center",
              color: "#6b7280",
            }}
          >
            {isAdminLogin
              ? "Sign in to manage road damage complaints."
              : "Sign in to report and track road damage."}
          </p>

          {/* Error Message */}
          {error && (
            <p
              className="login-message error"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit}>

            <input
              type="email"
              placeholder="Enter Email"
              autoComplete="username"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              disabled={loading}
              required
            />

            <input
              type="password"
              placeholder="Enter Password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              disabled={loading}
              required
            />

            <button
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Logging in..."
                : isAdminLogin
                  ? "Login as Admin"
                  : "Login as Citizen"}
            </button>

          </form>

          {/* Registration Link - Citizen Portal Only */}
          {!isAdminLogin && (
            <p
              style={{
                textAlign: "center",
                marginTop: "15px",
              }}
            >
              Don't have an account?{" "}

              <button
                type="button"
                onClick={() =>
                  !loading && navigate("/register")
                }
                disabled={loading}
                style={{
                  border: "none",
                  background: "none",
                  color: "#2563eb",
                  cursor: loading
                    ? "not-allowed"
                    : "pointer",
                  fontWeight: "600",
                  padding: 0,
                  fontSize: "inherit",
                }}
              >
                Register
              </button>
            </p>
          )}

        </div>
      </div>
    </>
  );
}

export default Login;
