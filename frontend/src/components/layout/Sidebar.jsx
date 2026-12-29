import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Sidebar() {
  const { user, role, logout } = useAuth();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      window.location.href = "/login";
    }
  }

  const linkClass = ({ isActive }) =>
    `sidebar-link ${isActive ? "active" : ""}`;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark">AP</span>
        <span>AccountPilot AI</span>
      </div>

      <p className="sidebar-label">WORKSPACE</p>

      <nav className="sidebar-navigation">
        <NavLink to="/dashboard" className={linkClass}>
          <span className="nav-icon">⌂</span>
          Overview
        </NavLink>

        <NavLink to="/clients" className={linkClass}>
          <span className="nav-icon">▣</span>
          Clients
        </NavLink>

        {(role === "OWNER" || role === "ADMIN") && (
          <NavLink to="/employees" className={linkClass}>
            <span className="nav-icon">♙</span>
            Employees
          </NavLink>
        )}

        <NavLink to="/documents" className={linkClass}>
          <span className="nav-icon">▤</span>
          Documents
        </NavLink>
        <NavLink to="/financial-imports" className={linkClass}>
  <span className="nav-icon">⇄</span>
  Financial Imports
</NavLink>
      </nav>

      <div className="sidebar-bottom">
        <div className="user-summary">
          <strong>{user?.fullName || "Account user"}</strong>
          <span>{role || "Member"}</span>
        </div>

        <button
          className="logout-button"
          onClick={handleLogout}
        >
          Log out
        </button>
      </div>
    </aside>
  );
}