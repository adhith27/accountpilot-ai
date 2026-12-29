
// import { useCallback, useEffect, useState } from "react";
// import { Link } from "react-router-dom";
// import { api } from "../services/api";
// import { useAuth } from "../context/AuthContext";

// const emptyForm = {
//   fullName: "",
//   email: "",
//   password: "",
//   role: "ACCOUNTANT",
// };

// export default function Employees() {
//   const { role: currentRole, user: currentUser } = useAuth();

//   const isOwner = currentRole === "OWNER";
//   const canManage = isOwner || currentRole === "ADMIN";

//   const [employees, setEmployees] = useState([]);
//   const [form, setForm] = useState(emptyForm);
//   const [showForm, setShowForm] = useState(false);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState("");
//   const [success, setSuccess] = useState("");
//   const [selectedEmployee, setSelectedEmployee] = useState(null);
//   const [workHistory, setWorkHistory] = useState([]);
//   const [historyLoading, setHistoryLoading] = useState(false);
//   const loadEmployees = useCallback(async () => {
//     try {
//       setLoading(true);
//       setError("");

//       const response = await api.getEmployees();
//       setEmployees(response.data || []);
//     } catch (err) {
//       setError(err.message || "Unable to load employees.");
//     } finally {
//       setLoading(false);
//     }
//   }, []);

//   useEffect(() => {
//     loadEmployees();
//   }, [loadEmployees]);

//   function handleFormChange(event) {
//     const { name, value } = event.target;

//     setForm((previous) => ({
//       ...previous,
//       [name]: value,
//     }));
//   }

//   async function handleCreateEmployee(event) {
//     event.preventDefault();

//     try {
//       setSaving(true);
//       setError("");
//       setSuccess("");

//       await api.createEmployee(form);

//       setForm(emptyForm);
//       setShowForm(false);
//       setSuccess("Employee account created successfully.");

//       await loadEmployees();
//     } catch (err) {
//       setError(err.message || "Unable to create employee.");
//     } finally {
//       setSaving(false);
//     }
//   }

//   async function handleRoleChange(employee, newRole) {
//     if (newRole === employee.role) return;

//     const confirmed = window.confirm(
//       `Change ${employee.user.fullName}'s role from ${employee.role} to ${newRole}?`,
//     );

//     if (!confirmed) {
//       await loadEmployees();
//       return;
//     }

//     try {
//       setError("");
//       setSuccess("");

//       await api.updateEmployeeRole(employee.id, newRole);

//       setSuccess(
//         `${employee.user.fullName}'s role was updated successfully.`,
//       );

//       await loadEmployees();
//     } catch (err) {
//       setError(err.message || "Unable to update employee role.");
//       await loadEmployees();
//     }
//   }


// async function handleRemoveEmployee(employee) {
//   const confirmed = window.confirm(
//     `Remove ${employee.user.fullName} from this firm? They will lose access to this firm's workspace.`,
//   );

//   if (!confirmed) return;

//   try {
//     setError("");
//     setSuccess("");

//     await api.removeEmployee(employee.id);

//     setSuccess(
//       `${employee.user.fullName} was removed from this firm.`,
//     );

//     await loadEmployees();
//   } catch (err) {
//     setError(err.message || "Unable to remove employee.");
//   }
// }

// async function handleViewWorkHistory(employee) {
//   try {
//     setSelectedEmployee(employee);
//     setHistoryLoading(true);
//     setWorkHistory([]);
//     setError("");
//     setSuccess("");

//     const response = await api.getEmployeeWorkHistory(
//       employee.user.id,
//     );

//     setWorkHistory(response.data?.history || []);
//   } catch (err) {
//     setSelectedEmployee(null);
//     setError(err.message || "Unable to load employee work history.");
//   } finally {
//     setHistoryLoading(false);
//   }
// }


//   if (!canManage) {
//     return (
//       <main className="employees-page">
//         <h1>Employee Management</h1>
//         <p>You do not have permission to manage employees.</p>
//         <Link to="/dashboard">Return to dashboard</Link>
//       </main>
//     );
//   }

//   const accountantCount = employees.filter(
//     (employee) => employee.role === "ACCOUNTANT",
//   ).length;

//   const reviewerCount = employees.filter(
//     (employee) => employee.role === "REVIEWER",
//   ).length;

//   const adminCount = employees.filter(
//     (employee) => employee.role === "ADMIN",
//   ).length;

//   return (
//     <main className="employees-page">
//       <header className="employees-header">
//         <div>
//           <Link to="/dashboard" className="back-link">
//             ← Dashboard
//           </Link>

//           <p className="eyebrow">FIRM WORKSPACE</p>
//           <h1>Employee Management</h1>
//           <p className="muted">
//             Create accounts and manage your firm's team.
//           </p>
//         </div>

//         <button
//           className="primary-button add-employee-button"
//           onClick={() => {
//             setShowForm((previous) => !previous);
//             setError("");
//             setSuccess("");
//           }}
//         >
//           {showForm ? "Cancel" : "+ Add employee"}
//         </button>
//       </header>

//       {error && <div className="alert-error">{error}</div>}
//       {success && <div className="alert-success">{success}</div>}

//       <section className="employee-stats">
//         <article className="employee-stat-card">
//           <span>Total team members</span>
//           <strong>{employees.length}</strong>
//         </article>

//         <article className="employee-stat-card">
//           <span>Accountants</span>
//           <strong>{accountantCount}</strong>
//         </article>

//         <article className="employee-stat-card">
//           <span>Reviewers</span>
//           <strong>{reviewerCount}</strong>
//         </article>

//         <article className="employee-stat-card">
//           <span>Admins</span>
//           <strong>{adminCount}</strong>
//         </article>
//       </section>

//       {showForm && (
//         <section className="employee-panel">
//           <h2>Create employee account</h2>
//           <p className="muted">
//             The employee will use these credentials to sign in.
//           </p>

//           <form
//             className="employee-form"
//             onSubmit={handleCreateEmployee}
//           >
//             <div className="employee-form-grid">
//               <div>
//                 <label htmlFor="employeeName">Full name *</label>
//                 <input
//                   id="employeeName"
//                   name="fullName"
//                   value={form.fullName}
//                   onChange={handleFormChange}
//                   minLength={2}
//                   maxLength={100}
//                   placeholder="Employee full name"
//                   required
//                 />
//               </div>

//               <div>
//                 <label htmlFor="employeeEmail">Email address *</label>
//                 <input
//                   id="employeeEmail"
//                   name="email"
//                   type="email"
//                   value={form.email}
//                   onChange={handleFormChange}
//                   maxLength={254}
//                   placeholder="employee@example.com"
//                   autoComplete="off"
//                   required
//                 />
//               </div>

//               <div>
//                 <label htmlFor="employeePassword">
//                   Initial password *
//                 </label>
//                 <input
//                   id="employeePassword"
//                   name="password"
//                   type="password"
//                   value={form.password}
//                   onChange={handleFormChange}
//                   minLength={8}
//                   maxLength={72}
//                   placeholder="At least 8 characters"
//                   autoComplete="new-password"
//                   required
//                 />
//               </div>

//               <div>
//                 <label htmlFor="employeeRole">Employee role *</label>
//                 <select
//                   id="employeeRole"
//                   name="role"
//                   value={form.role}
//                   onChange={handleFormChange}
//                   required
//                 >
//                   <option value="ACCOUNTANT">Accountant</option>
//                   <option value="REVIEWER">Reviewer</option>
//                   {isOwner && (
//                     <option value="ADMIN">Admin</option>
//                   )}
//                 </select>
//               </div>
//             </div>

//             <p className="employee-form-note">
//               Give the employee their login credentials securely.
//               Never share passwords through public channels.
//             </p>

//             <button
//               className="primary-button employee-submit"
//               type="submit"
//               disabled={saving}
//             >
//               {saving ? "Creating account..." : "Create employee"}
//             </button>
//           </form>
//         </section>
//       )}

//       <section className="employee-panel">
//         <div className="employee-list-header">
//           <div>
//             <h2>Firm employees</h2>
//             <p className="muted">
//               Employee accounts registered in this firm.
//             </p>
//           </div>

//           <button
//             className="secondary-button"
//             onClick={loadEmployees}
//             disabled={loading}
//           >
//             Refresh
//           </button>
//         </div>

//         {loading ? (
//           <p className="empty-state">Loading employees...</p>
//         ) : employees.length === 0 ? (
//           <p className="empty-state">
//             No employee accounts found.
//           </p>
//         ) : (
//           <div className="employee-table-wrapper">
//             <table className="employee-table">
//               <thead>
//                 <tr>
//                   <th>Employee</th>
//                   <th>Role</th>
//                   <th>Account status</th>
//                   <th>Joined</th>
//                   <th>Actions</th>
//                 </tr>
//               </thead>

//               <tbody>
//                 {employees.map((employee) => {
//                   const isCurrentUser =
//                     employee.user.id === currentUser?.id;

//                   const isProtectedAdmin =
//                     employee.role === "ADMIN" && !isOwner;

//                   const canEdit =
//                     !isCurrentUser &&
//                     employee.role !== "OWNER" &&
//                     !isProtectedAdmin;

//                   const canRemove =
//                     !isCurrentUser &&
//                     employee.role !== "OWNER" &&
//                     !isProtectedAdmin;

//                   return (
//                     <tr key={employee.id}>
//                       <td>
//                         <strong>{employee.user.fullName}</strong>
//                         <small>{employee.user.email}</small>
//                         {isCurrentUser && (
//                           <small className="current-user-label">
//                             Your account
//                           </small>
//                         )}
//                       </td>

//                       <td>
//                         {employee.role === "OWNER" ? (
//                           <span className="employee-role owner-role">
//                             OWNER
//                           </span>
//                         ) : (
//                           <select
//                             className="role-select"
//                             value={employee.role}
//                             disabled={!canEdit}
//                             onChange={(event) =>
//                               handleRoleChange(
//                                 employee,
//                                 event.target.value,
//                               )
//                             }
//                           >
//                             <option value="ACCOUNTANT">
//                               ACCOUNTANT
//                             </option>
//                             <option value="REVIEWER">
//                               REVIEWER
//                             </option>
//                             {isOwner && (
//                               <option value="ADMIN">ADMIN</option>
//                             )}
//                           </select>
//                         )}
//                       </td>

//                       <td>
//                         <span
//                           className={
//                             employee.user.isActive
//                               ? "employee-status active-status"
//                               : "employee-status inactive-status"
//                           }
//                         >
//                           {employee.user.isActive
//                             ? "Active"
//                             : "Inactive"}
//                         </span>
//                       </td>

//                       <td>
//                         {new Date(
//                           employee.createdAt,
//                         ).toLocaleDateString()}
//                       </td>


// <td>
//   <div className="employee-actions">
//     <button
//       className="text-button"
//       onClick={() => handleViewWorkHistory(employee)}
//     >
//       View history
//     </button>

//     {canRemove ? (
//       <button
//         className="remove-employee-button"
//         onClick={() => handleRemoveEmployee(employee)}
//       >
//         Remove
//       </button>
//     ) : (
//       <span className="muted">Protected</span>
//     )}
//   </div>
// </td>

//                     </tr>
//                   );
//                 })}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </section>

// {selectedEmployee && (
//   <section className="employee-panel">
//     <div className="employee-list-header">
//       <div>
//         <p className="eyebrow">EMPLOYEE ACTIVITY</p>
//         <h2>{selectedEmployee.user.fullName}</h2>
//         <p className="muted">
//           Complete work history across assigned clients.
//         </p>
//       </div>

//       <button
//         className="secondary-button"
//         onClick={() => {
//           setSelectedEmployee(null);
//           setWorkHistory([]);
//         }}
//       >
//         Close history
//       </button>
//     </div>

//     {historyLoading ? (
//       <p className="empty-state">Loading work history...</p>
//     ) : workHistory.length === 0 ? (
//       <p className="empty-state">
//         No recorded work found for this employee.
//       </p>
//     ) : (
//       <>
//         <p className="muted">
//           {workHistory.length} recorded work entr(y/ies)
//         </p>

//         {workHistory.map((entry) => (
//           <article className="history-entry" key={entry.id}>
//             <strong>
//               {entry.action.replaceAll("_", " ")}
//             </strong>

//             <p>{entry.description || "No description provided."}</p>

//             <small>
//               Client: {entry.client?.name || "Unknown client"}
//               {" "}({entry.client?.clientCode || "—"})
//             </small>

//             <small>
//               Recorded: {new Date(entry.createdAt).toLocaleString()}
//             </small>
//           </article>
//         ))}
//       </>
//     )}
//   </section>
// )}

//     </main>
//   );
// }



import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const emptyForm = {
  fullName: "",
  email: "",
  password: "",
  role: "ACCOUNTANT",
};

export default function Employees() {
  const { role: currentRole, user: currentUser } = useAuth();

  const isOwner = currentRole === "OWNER";
  const canManage = isOwner || currentRole === "ADMIN";

  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(emptyForm);

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Employee work history
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [workHistory, setWorkHistory] = useState([]);
  const [activityTimeline, setActivityTimeline] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const loadEmployees = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.getEmployees();
      setEmployees(response.data || []);
    } catch (err) {
      setError(err.message || "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleCreateEmployee(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await api.createEmployee(form);

      setForm(emptyForm);
      setShowForm(false);
      setSuccess("Employee account created successfully.");

      await loadEmployees();
    } catch (err) {
      setError(err.message || "Unable to create employee.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(employee, newRole) {
    if (newRole === employee.role) return;

    const confirmed = window.confirm(
      `Change ${employee.user.fullName}'s role from ${employee.role} to ${newRole}?`,
    );

    if (!confirmed) {
      await loadEmployees();
      return;
    }

    try {
      setError("");
      setSuccess("");

      await api.updateEmployeeRole(employee.id, newRole);

      setSuccess(
        `${employee.user.fullName}'s role was updated successfully.`,
      );

      await loadEmployees();
    } catch (err) {
      setError(err.message || "Unable to update employee role.");
      await loadEmployees();
    }
  }

  async function handleRemoveEmployee(employee) {
    const confirmed = window.confirm(
      `Remove ${employee.user.fullName} from this firm? They will lose access to this firm's workspace.`,
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await api.removeEmployee(employee.id);

      setSuccess(
        `${employee.user.fullName} was removed from this firm.`,
      );

      if (selectedEmployee?.user.id === employee.user.id) {
        setSelectedEmployee(null);
        setWorkHistory([]);
      }

      await loadEmployees();
    } catch (err) {
      setError(err.message || "Unable to remove employee.");
    }
  }
  async function handleViewWorkHistory(employee) {
    setSelectedEmployee(employee);
    setWorkHistory([]);
    setActivityTimeline([]);
    setHistoryError("");
    setHistoryLoading(true);
  
    try {
      const response = await api.getEmployeeWorkHistory(
        employee.user.id,
      );
  
      if (!response?.success || !response?.data) {
        throw new Error("Invalid employee activity response.");
      }
  
      setWorkHistory(response.data.history || []);
      setActivityTimeline(response.data.activityTimeline || []);
    } catch (err) {
      setHistoryError(
        err.message || "Unable to load employee activity timeline.",
      );
    } finally {
      setHistoryLoading(false);
    }
  }
  
  function closeWorkHistory() {
    setSelectedEmployee(null);
    setWorkHistory([]);
    setActivityTimeline([]);
    setHistoryError("");
    setHistoryLoading(false);
  }

  if (!canManage) {
    return (
      <main className="employees-page">
        <h1>Employee Management</h1>
        <p>You do not have permission to manage employees.</p>
        <Link to="/dashboard">Return to dashboard</Link>
      </main>
    );
  }

  const accountantCount = employees.filter(
    (employee) => employee.role === "ACCOUNTANT",
  ).length;

  const reviewerCount = employees.filter(
    (employee) => employee.role === "REVIEWER",
  ).length;

  const adminCount = employees.filter(
    (employee) => employee.role === "ADMIN",
  ).length;

  return (
    <main className="employees-page">
      <header className="employees-header">
        <div>
          <Link to="/dashboard" className="back-link">
            ← Dashboard
          </Link>

          <p className="eyebrow">FIRM WORKSPACE</p>
          <h1>Employee Management</h1>
          <p className="muted">
            Create accounts and manage your firm's team.
          </p>
        </div>

        <button
          type="button"
          className="primary-button add-employee-button"
          onClick={() => {
            setShowForm((previous) => !previous);
            setError("");
            setSuccess("");
          }}
        >
          {showForm ? "Cancel" : "+ Add employee"}
        </button>
      </header>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      <section className="employee-stats">
        <article className="employee-stat-card">
          <span>Total team members</span>
          <strong>{employees.length}</strong>
        </article>

        <article className="employee-stat-card">
          <span>Accountants</span>
          <strong>{accountantCount}</strong>
        </article>

        <article className="employee-stat-card">
          <span>Reviewers</span>
          <strong>{reviewerCount}</strong>
        </article>

        <article className="employee-stat-card">
          <span>Admins</span>
          <strong>{adminCount}</strong>
        </article>
      </section>

      {showForm && (
        <section className="employee-panel">
          <h2>Create employee account</h2>

          <p className="muted">
            The employee will use these credentials to sign in.
          </p>

          <form
            className="employee-form"
            onSubmit={handleCreateEmployee}
          >
            <div className="employee-form-grid">
              <div>
                <label htmlFor="employeeName">Full name *</label>
                <input
                  id="employeeName"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleFormChange}
                  minLength={2}
                  maxLength={100}
                  placeholder="Employee full name"
                  required
                />
              </div>

              <div>
                <label htmlFor="employeeEmail">Email address *</label>
                <input
                  id="employeeEmail"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleFormChange}
                  maxLength={254}
                  placeholder="employee@example.com"
                  autoComplete="off"
                  required
                />
              </div>

              <div>
                <label htmlFor="employeePassword">
                  Initial password *
                </label>
                <input
                  id="employeePassword"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleFormChange}
                  minLength={8}
                  maxLength={72}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div>
                <label htmlFor="employeeRole">Employee role *</label>
                <select
                  id="employeeRole"
                  name="role"
                  value={form.role}
                  onChange={handleFormChange}
                  required
                >
                  <option value="ACCOUNTANT">Accountant</option>
                  <option value="REVIEWER">Reviewer</option>
                  {isOwner && (
                    <option value="ADMIN">Admin</option>
                  )}
                </select>
              </div>
            </div>

            <p className="employee-form-note">
              Give the employee their login credentials securely.
              Never share passwords through public channels.
            </p>

            <button
              className="primary-button employee-submit"
              type="submit"
              disabled={saving}
            >
              {saving ? "Creating account..." : "Create employee"}
            </button>
          </form>
        </section>
      )}

      <section className="employee-panel">
        <div className="employee-list-header">
          <div>
            <h2>Firm employees</h2>
            <p className="muted">
              Employee accounts registered in this firm.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={loadEmployees}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="empty-state">Loading employees...</p>
        ) : employees.length === 0 ? (
          <p className="empty-state">
            No employee accounts found.
          </p>
        ) : (
          <div className="employee-table-wrapper">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Role</th>
                  <th>Account status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {employees.map((employee) => {
                  const isCurrentUser =
                    employee.user.id === currentUser?.id;

                  const isProtectedAdmin =
                    employee.role === "ADMIN" && !isOwner;

                  const canEdit =
                    !isCurrentUser &&
                    employee.role !== "OWNER" &&
                    !isProtectedAdmin;

                  const canRemove =
                    !isCurrentUser &&
                    employee.role !== "OWNER" &&
                    !isProtectedAdmin;

                  return (
                    <tr key={employee.id}>
                      <td>
                        <strong>{employee.user.fullName}</strong>
                        <small>{employee.user.email}</small>

                        {isCurrentUser && (
                          <small className="current-user-label">
                            Your account
                          </small>
                        )}
                      </td>

                      <td>
                        {employee.role === "OWNER" ? (
                          <span className="employee-role owner-role">
                            OWNER
                          </span>
                        ) : (
                          <select
                            className="role-select"
                            value={employee.role}
                            disabled={!canEdit}
                            onChange={(event) =>
                              handleRoleChange(
                                employee,
                                event.target.value,
                              )
                            }
                          >
                            <option value="ACCOUNTANT">
                              ACCOUNTANT
                            </option>
                            <option value="REVIEWER">
                              REVIEWER
                            </option>
                            {isOwner && (
                              <option value="ADMIN">ADMIN</option>
                            )}
                          </select>
                        )}
                      </td>

                      <td>
                        <span
                          className={
                            employee.user.isActive
                              ? "employee-status active-status"
                              : "employee-status inactive-status"
                          }
                        >
                          {employee.user.isActive
                            ? "Active"
                            : "Inactive"}
                        </span>
                      </td>

                      <td>
                        {new Date(
                          employee.createdAt,
                        ).toLocaleDateString()}
                      </td>

                      <td>
                        <div className="employee-actions">
                          <button
                            type="button"
                            className="text-button view-history-button"
                            onClick={() =>
                              handleViewWorkHistory(employee)
                            }
                          >
                            View history
                          </button>

                          {canRemove ? (
                            <button
                              type="button"
                              className="remove-employee-button"
                              onClick={() =>
                                handleRemoveEmployee(employee)
                              }
                            >
                              Remove
                            </button>
                          ) : (
                            <span className="muted">Protected</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedEmployee && (
        <section className="employee-panel">
          <div className="employee-list-header">
            <div>
              <p className="eyebrow">EMPLOYEE ACTIVITY</p>
              <h2>{selectedEmployee.user.fullName}</h2>
              <p className="muted">
                Work history across all clients in this firm.
              </p>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={closeWorkHistory}
            >
              Close history
            </button>
          </div>

          
{historyLoading ? (
  <p className="empty-state">
    Loading employee activity...
  </p>
) : historyError ? (
  <div className="alert-error">{historyError}</div>
) : activityTimeline.length === 0 ? (
  <p className="empty-state">
    No activity has been recorded for this employee.
  </p>
) : (
  <>
    <p className="muted">
      Total activity entries: {activityTimeline.length}
    </p>

    <div className="employee-activity-timeline">
      {activityTimeline.map((entry) => (
        <article
          className="employee-activity-entry"
          key={entry.id}
        >
          <div className="employee-activity-marker" />

          <div className="employee-activity-content">
            <div className="employee-activity-heading">
              <strong>
                {(entry.action || "ACTIVITY").replaceAll("_", " ")}
              </strong>

              <span className="activity-source">
                {(entry.source || "ACTIVITY").replaceAll("_", " ")}
              </span>
            </div>

            <p>
              {entry.description || "No additional description."}
            </p>

            {entry.client && (
              <small>
                Client: {entry.client.name}
                {" "}({entry.client.clientCode || "—"})
              </small>
            )}

            {entry.actor && (
              <small>
                Performed by: {entry.actor.fullName || "System"}
              </small>
            )}

            {entry.notes && (
              <small>
                Notes: {entry.notes}
              </small>
            )}

            <small>
              Date: {new Date(entry.createdAt).toLocaleString()}
            </small>

            {entry.endedAt && (
              <small>
                Assignment ended:{" "}
                {new Date(entry.endedAt).toLocaleString()}
              </small>
            )}
          </div>
        </article>
      ))}
    </div>
  </>
)}

        </section>
      )}
    </main>
  );
}
