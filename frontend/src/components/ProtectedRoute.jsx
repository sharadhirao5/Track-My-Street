
import { Navigate, useLocation } from "react-router-dom";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function getHomeForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "citizen") return "/dashboard";
  return "/login";
}

function ProtectedRoute({ allowedRole, children }) {
  const location = useLocation();
  const token = localStorage.getItem("token");
  const user = getStoredUser();

  // Redirect unauthenticated users to the correct login page.
  if (!token || !user || !user.role) {
    const loginPath =
      allowedRole === "admin" ? "/admin/login" : "/login";

    return (
      <Navigate
        to={loginPath}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  // Prevent access to another role's dashboard.
  if (allowedRole && user.role !== allowedRole) {
    return (
      <Navigate
        to={getHomeForRole(user.role)}
        replace
      />
    );
  }

  return children;
}

export default ProtectedRoute;
