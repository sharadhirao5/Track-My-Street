
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import "../styles/navbar.css";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  const navigationItems = [
    { to: "/", label: "Home", icon: "⌂", end: true },
    { to: "/dashboard", label: "Dashboard", icon: "▦" },
    { to: "/register", label: "Register", icon: "＋" },
    { to: "/login", label: "Citizen Login", icon: "♙" },
    { to: "/admin/login", label: "Admin Portal", icon: "▣" },
    { to: "/profile", label: "Citizen Profile", icon: "◎" },
  ];

  return (
    <>
      <button
        className="sidebar-mobile-toggle"
        type="button"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
      >
        {menuOpen ? "✕" : "☰"}
      </button>

      {menuOpen && (
        <button
          className="sidebar-overlay"
          type="button"
          aria-label="Close navigation menu"
          onClick={closeMenu}
        />
      )}

      <aside className={`navbar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link to="/" className="logo" onClick={closeMenu}>
          <span className="logo-icon" aria-hidden="true">
            🚧
          </span>
          <span className="logo-text">
            Track My Street
          </span>
        </Link>

        <div className="sidebar-section-label">
          MAIN MENU
        </div>

        <ul className="nav-links">
          {navigationItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <span className="sidebar-icon" aria-hidden="true">
                  {item.icon}
                </span>

                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">
          <div className="sidebar-footer-divider" />

          <div className="sidebar-footer-text">
            <span className="sidebar-footer-icon">🛣️</span>
            <div>
              <strong>Safer Roads,</strong>
              <span>Better Communities</span>
            </div>
          </div>

          <p>Track My Street © 2026</p>
        </div>
      </aside>
    </>
  );
}

export default Navbar;
