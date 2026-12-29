import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, firm, role } = useAuth();

  return (
    <div className="dashboard-page">
      <section className="welcome-panel">
        <p className="eyebrow">ACCOUNTPILOT AI</p>

        <h2>
          Welcome, {user?.fullName || "User"}.
        </h2>

        <p>
          Your workspace is ready. Start managing your
          firm's financial documents and client workflows.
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
          <h3>{role || "Member"}</h3>
          <p>Your access role</p>
        </article>

        <article className="dashboard-card">
          <span>Signed in as</span>
          <h3>{user?.email || "Not available"}</h3>
          <p>Authenticated session</p>
        </article>
      </section>
    </div>
  );
}