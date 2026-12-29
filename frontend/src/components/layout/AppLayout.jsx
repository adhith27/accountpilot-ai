
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "./Sidebar";

const pageTitles = {
  "/dashboard": "Overview",
  "/clients": "Clients",
  "/employees": "Employees",
  "/documents": "Documents",
  "/financial-imports": "Financial Imports",
};

export default function AppLayout() {
  const { firm, role } = useAuth();
  const location = useLocation();

  const pageTitle =
    pageTitles[location.pathname] || "Workspace";

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="workspace-container">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">
              {firm?.name || "FIRM WORKSPACE"}
            </p>

            <h1>{pageTitle}</h1>
          </div>

          <span className="role-badge">
            {role}
          </span>
        </header>

        <main className="workspace-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
