
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
export default function Dashboard() {
  const { user, firm, role, logout } = useAuth();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      window.location.href = "/login";
    }
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark">AP</span>
          <span>AccountPilot AI</span>
        </div>

        <p className="sidebar-label">WORKSPACE</p>
        <div className="sidebar-link active">Overview</div>
        <Link to="/clients" className="sidebar-link">
  Clients
</Link>{(role === "OWNER" || role === "ADMIN") && (
  <Link to="/employees" className="sidebar-link">
    Employees
  </Link>
)}
        <Link to="/documents" className="sidebar-link">
  Documents
</Link>
        <div className="sidebar-link">Reconciliation</div>
        <div className="sidebar-link">Reports</div>

        <div className="sidebar-bottom">
          <div className="user-summary">
            <strong>{user?.fullName}</strong>
            <span>{role}</span>
          </div>
          <button className="logout-button" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">FIRM WORKSPACE</p>
            <h1>Overview</h1>
          </div>
          <span className="role-badge">{role}</span>
        </header>

        <section className="welcome-panel">
          <p className="eyebrow">ACCOUNTpilot AI</p>
          <h2>Welcome, {user?.fullName}.</h2>
          <p>
            Your workspace is ready. Start managing your firm's
            financial documents and client workflows.
          </p>
        </section>

        <section className="dashboard-grid">
          <article className="dashboard-card">
            <span>Firm</span>
            <h3>{firm?.name || "Your firm"}</h3>
            <p>Active workspace</p>
          </article>

          <article className="dashboard-card">
            <span>Account</span>
            <h3>{role}</h3>
            <p>Your access role</p>
          </article>

          <article className="dashboard-card">
            <span>Signed in as</span>
            <h3>{user?.email}</h3>
            <p>Authenticated session</p>
          </article>
        </section>
      </main>
    </div>
  );
}
