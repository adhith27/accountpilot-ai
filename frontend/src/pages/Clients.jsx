
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./Clients.css";
const emptyForm = {
  clientCode: "",
  name: "",
  email: "",
  phone: "",
  gstin: "",
  address: "",
};

export default function Clients() {
  const { role } = useAuth();

  const canManage = role === "OWNER" || role === "ADMIN";

  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [editingClientId, setEditingClientId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [employeeId, setEmployeeId] = useState("");
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [workForm, setWorkForm] = useState({
    action: "DOCUMENT_REVIEW",
    description: "",
  });

  const [recordingWork, setRecordingWork] = useState(false);
  const loadClients = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.getClients();
      setClients(response.data || []);
    } catch (err) {
      setError(err.message || "Unable to load clients.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEmployees = useCallback(async () => {
    if (!canManage) return;

    try {
      const response = await api.getEmployees();
      setEmployees(response.data || []);
    } catch (err) {
      setError(err.message || "Unable to load employees.");
    }
  }, [canManage]);

  useEffect(() => {
    loadClients();
    loadEmployees();
  }, [loadClients, loadEmployees]);

  async function handleCreateClient(event) {
    event.preventDefault();
  
    setSaving(true);
    setError("");
    setSuccess("");
  
    try {
      if (editingClientId) {
        const { clientCode, ...editableClient } = form;
  
        await api.updateClient(editingClientId, editableClient);
  
        setSuccess("Client details updated successfully.");
        setEditingClientId(null);
      } else {
        await api.createClient(form);
  
        setSuccess("Client registered successfully.");
      }
  
      setForm(emptyForm);
      setShowForm(false);
  
      await loadClients();
    } catch (err) {
      setError(err.message || "Unable to save client details.");
    } finally {
      setSaving(false);
    }
  }

  async function handleViewClient(id) {
    try {
      setError("");
      setSuccess("");

      const response = await api.getClient(id);
      setSelectedClient(response.data);
      setEmployeeId("");
      setAssignmentNotes("");
    } catch (err) {
      setError(err.message || "Unable to load client details.");
    }
  }

  async function handleAssignClient(event) {
    event.preventDefault();

    if (!selectedClient || !employeeId) {
      setError("Please select an employee.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await api.assignClient(selectedClient.id, {
        employeeId,
        notes: assignmentNotes,
      });

      setSuccess("Client assigned successfully.");

      await handleViewClient(selectedClient.id);
      await loadClients();
    } catch (err) {
      setError(err.message || "Unable to assign client.");
    } finally {
      setSaving(false);
    }
  }
  async function handleRecordWork(event) {
    event.preventDefault();

    if (!selectedClient) return;

    try {
      setRecordingWork(true);
      setError("");
      setSuccess("");

      await api.recordClientWork(selectedClient.id, workForm);

      setWorkForm({
        action: "DOCUMENT_REVIEW",
        description: "",
      });

      setSuccess("Work history recorded successfully.");

      await handleViewClient(selectedClient.id);
    } catch (err) {
      setError(err.message || "Unable to record work.");
    } finally {
      setRecordingWork(false);
    }
  }
  function handleEditClient(client) {
    if (!client) return;
  
    setEditingClientId(client.id);
  
    setForm({
      clientCode: client.clientCode || "",
      name: client.name || "",
      email: client.email || "",
      phone: client.phone || "",
      gstin: client.gstin || "",
      address: client.address || "",
    });
  
    setShowForm(true);
    setSelectedClient(null);
    setError("");
    setSuccess("");
  }
  async function handleChangeClientStatus(client) {
    if (!client) return;
  
    const isDeactivating = client.status === "ACTIVE";
  
    const confirmed = window.confirm(
      isDeactivating
        ? `Are you sure you want to deactivate ${client.name}?`
        : `Are you sure you want to reactivate ${client.name}?`
    );
  
    if (!confirmed) return;
  
    try {
      setSaving(true);
      setError("");
      setSuccess("");
  
      const newStatus = isDeactivating ? "INACTIVE" : "ACTIVE";
  
      await api.updateClientStatus(
        client.id,
        newStatus,
        isDeactivating
          ? "Client deactivated by firm administrator."
          : "Client reactivated by firm administrator."
      );
  
      setSuccess(
        isDeactivating
          ? "Client deactivated successfully."
          : "Client reactivated successfully."
      );
  
      await loadClients();
      await handleViewClient(client.id);
    } catch (err) {
      setError(err.message || "Unable to update client status.");
    } finally {
      setSaving(false);
    }
  }
  function handleCancelForm() {
    setForm(emptyForm);
    setEditingClientId(null);
    setShowForm(false);
    setError("");
    setSuccess("");
  }

  const filteredClients = clients.filter((client) => {
    const term = search.toLowerCase();

    return (
      client.name?.toLowerCase().includes(term) ||
      client.clientCode?.toLowerCase().includes(term) ||
      client.email?.toLowerCase().includes(term) ||
      client.gstin?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="clients-page">
      <header className="clients-header">
        <div>
          <Link to="/dashboard" className="back-link">
            ← Dashboard
          </Link>

          <p className="eyebrow">FIRM WORKSPACE</p>
          <h1>Client Management</h1>
          <p className="muted">
            Manage your firm's clients and employee assignments.
          </p>
        </div>

        {canManage && (
          <button
            className="primary-button add-client-button"
            onClick={() => {
              setShowForm((previous) => !previous);
              setSelectedClient(null);
              setError("");
              setSuccess("");
            }}
          >
            {showForm ? "Cancel" : "+ Add client"}
          </button>
        )}
      </header>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      {showForm && canManage && (
        <section className="client-panel">
          <h2>{editingClientId ? "Edit client details" : "Register a new client"}</h2>

          <form
            className="client-form"
            onSubmit={handleCreateClient}
          >
            <div className="form-grid">
              <div>
                <label htmlFor="clientCode">Client code *</label>
                <input
                  id="clientCode"
                  value={form.clientCode}
                  onChange={(e) =>
                    setForm({ ...form, clientCode: e.target.value })
                  }
                  placeholder="CLI-002"
                  minLength={2}
                  maxLength={30}
                  required
                  readOnly={Boolean(editingClientId)}
                />
              </div>

              <div>
                <label htmlFor="clientName">Client name *</label>
                <input
                  id="clientName"
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="Business or individual name"
                  minLength={2}
                  maxLength={150}
                  required
                />
              </div>

              <div>
                <label htmlFor="clientEmail">Email</label>
                <input
                  id="clientEmail"
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  placeholder="client@example.com"
                />
              </div>

              <div>
                <label htmlFor="clientPhone">Phone</label>
                <input
                  id="clientPhone"
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  maxLength={20}
                  placeholder="Contact number"
                />
              </div>

              <div>
                <label htmlFor="clientGstin">GSTIN</label>
                <input
                  id="clientGstin"
                  value={form.gstin}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gstin: e.target.value.toUpperCase(),
                    })
                  }
                  maxLength={15}
                  placeholder="15-character GSTIN"
                />
              </div>

              <div>
                <label htmlFor="clientAddress">Address</label>
                <input
                  id="clientAddress"
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  maxLength={500}
                  placeholder="Business address"
                />
              </div>
            </div>

            <div className="form-actions">
  <button type="submit" disabled={saving}>
    {saving
      ? "Saving..."
      : editingClientId
        ? "Save changes"
        : "Create client"}
  </button>

  <button
    type="button"
    onClick={handleCancelForm}
    disabled={saving}
  >
    Cancel
  </button>
</div>
          </form>
        </section>
      )}

      <section className="client-panel">
        <div className="client-list-header">
          <div>
            <h2>Your clients</h2>
            <p className="muted">
              {clients.length} client(s) available to your account
            </p>
          </div>

          <input
            className="search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients..."
          />
        </div>

        {loading ? (
          <p className="empty-state">Loading clients...</p>
        ) : filteredClients.length === 0 ? (
          <p className="empty-state">
            No matching clients found.
          </p>
        ) : (
          <div className="client-table-wrapper">
            <table className="client-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Client code</th>
                  <th>GSTIN</th>
                  <th>Assigned employee</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredClients.map((client) => (
                  <tr key={client.id}>
                    <td>
                      <strong>{client.name}</strong>
                      <small>{client.email || "No email"}</small>
                    </td>

                    <td>{client.clientCode}</td>
                    <td>{client.gstin || "—"}</td>
                    <td>{client.assignedTo?.fullName || "Unassigned"}</td>
                    <td>
                      <span className="status-label">
                        {client.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="text-button"
                        onClick={() => handleViewClient(client.id)}
                      >
                        View details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedClient && (
        <section className="client-panel detail-panel">
          <div className="detail-header">
            <div>
              <p className="eyebrow">CLIENT PROFILE</p>
              <h2>{selectedClient.name}</h2>
              {canManage && (
  <button
    type="button"
    className="primary-button"
    onClick={() => handleEditClient(selectedClient)}
  >
    Edit Client
  </button>
  
)}
{canManage && (
  <button
    type="button"
    className={
      selectedClient.status === "ACTIVE"
        ? "danger-button"
        : "success-button"
    }
    onClick={() => handleChangeClientStatus(selectedClient)}
    disabled={saving}
  >
    {saving
      ? "Please wait..."
      : selectedClient.status === "ACTIVE"
        ? "Deactivate Client"
        : "Reactivate Client"}
  </button>
)}

              <p className="muted">
                {selectedClient.clientCode}
              </p>
            </div>

            <button
              className="secondary-button"
              onClick={() => setSelectedClient(null)}
            >
              Close
            </button>
          </div>

          <div className="detail-grid">
            <div>
              <span>Email</span>
              <strong>{selectedClient.email || "—"}</strong>
            </div>

            <div>
              <span>Phone</span>
              <strong>{selectedClient.phone || "—"}</strong>
            </div>

            <div>
              <span>GSTIN</span>
              <strong>{selectedClient.gstin || "—"}</strong>
            </div>

            <div>
              <span>Status</span>
              <strong>{selectedClient.status}</strong>
            </div>

            <div>
              <span>Assigned employee</span>
              <strong>
                {selectedClient.assignedTo?.fullName || "Unassigned"}
              </strong>
            </div>

            <div>
              <span>Address</span>
              <strong>{selectedClient.address || "—"}</strong>
            </div>
          </div>

          {canManage && (
            <div className="assignment-section">
              <h3>Assign client to employee</h3>

              <form
                className="assignment-form"
                onSubmit={handleAssignClient}
              >
                <label htmlFor="employee">Select employee</label>

                <select
                  id="employee"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  required
                >
                  <option value="">Choose an employee</option>

                  {employees
                    .filter((employee) => employee.user?.isActive)
                    .map((employee) => (
                      <option
                        key={employee.user.id}
                        value={employee.user.id}
                      >
                        {employee.user.fullName} ({employee.role})
                      </option>
                    ))}
                </select>

                <label htmlFor="assignmentNotes">Assignment notes</label>

                <textarea
                  id="assignmentNotes"
                  value={assignmentNotes}
                  onChange={(e) => setAssignmentNotes(e.target.value)}
                  maxLength={500}
                  placeholder="Describe the employee's responsibility..."
                  rows={3}
                />

                <button
                  className="primary-button form-submit"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "Assigning..." : "Assign employee"}
                </button>
              </form>
            </div>
          )}
          
          {/* <div className="history-section">
            <h3>Employee assignment history</h3>
            <p className="muted">
              View current and previous employee assignments for this client.
            </p>

            {selectedClient.assignments?.length ? (
              selectedClient.assignments.map((assignment) => (
                <div className="history-entry" key={assignment.id}>
                  <strong>
                    {assignment.assignedTo?.fullName || "Unknown employee"}
                  </strong>

                  <p>
                    {assignment.endedAt
                      ? "Previous assignment"
                      : "Current assignment"}
                  </p>

                  <small>
                    Assigned:{" "}
                    {new Date(assignment.assignedAt).toLocaleString()}
                  </small>

                  <br />

                  <small>
                    {assignment.endedAt
                      ? `Ended: ${new Date(assignment.endedAt).toLocaleString()}`
                      : "Currently assigned"}
                  </small>

                  <br />

                  <small>
                    Assigned by:{" "}
                    {assignment.assignedBy?.fullName || "System"}
                  </small>

                  {assignment.notes && (
                    <p>
                      <strong>Notes:</strong> {assignment.notes}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="muted">
                No employee assignment history available.
              </p>
            )}
          </div> */}


<div className="assignment-section">
  <h3>Record completed work</h3>
  <p className="muted">
    Record the work performed for this client. Your account and the date
    will be recorded automatically.
  </p>

  <form className="assignment-form" onSubmit={handleRecordWork}>
    <label htmlFor="workAction">Work category</label>

    <select
      id="workAction"
      value={workForm.action}
      onChange={(e) =>
        setWorkForm({ ...workForm, action: e.target.value })
      }
      required
    >
      <option value="DOCUMENT_REVIEW">Document review</option>
      <option value="BANK_RECONCILIATION">Bank reconciliation</option>
      <option value="INVOICE_VERIFICATION">Invoice verification</option>
      <option value="GST_REVIEW">GST review</option>
      <option value="LEDGER_VERIFICATION">Ledger verification</option>
      <option value="OTHER">Other</option>
    </select>

    <label htmlFor="workDescription">Work description</label>

    <textarea
      id="workDescription"
      value={workForm.description}
      onChange={(e) =>
        setWorkForm({ ...workForm, description: e.target.value })
      }
      minLength={5}
      maxLength={1000}
      rows={4}
      placeholder="Describe the work you completed..."
      required
    />

    <button
      className="primary-button form-submit"
      type="submit"
      disabled={recordingWork}
    >
      {recordingWork ? "Recording..." : "Record work"}
    </button>
  </form>
</div>



<div className="activity-timeline-section">
  <div className="activity-timeline-header">
    <div>
      <h3>Client Activity Timeline</h3>
      <p className="muted">
        Complete chronological history of activities performed for this client.
      </p>
    </div>

    <span className="activity-count">
      {selectedClient.activityTimeline?.length || 0} activities
    </span>
  </div>

  {selectedClient.activityTimeline?.length ? (
    <div className="activity-timeline">
      {selectedClient.activityTimeline.map((activity) => {
        const actionLabels = {
          CLIENT_CREATED: "Client created",
          CLIENT_UPDATED: "Client profile updated",
          CLIENT_ASSIGNED: "Employee assigned",
          CLIENT_DEACTIVATED: "Client deactivated",
          CLIENT_REACTIVATED: "Client reactivated",
          CLIENT_WORK_RECORDED: "Work recorded",
          DOCUMENT_REVIEW: "Document review",
          BANK_RECONCILIATION: "Bank reconciliation",
          INVOICE_VERIFICATION: "Invoice verification",
          GST_REVIEW: "GST review",
          LEDGER_VERIFICATION: "Ledger verification",
          OTHER: "Other work",
        };

        const title =
          actionLabels[activity.action] ||
          activity.action.replaceAll("_", " ");

        return (
          <div className="activity-timeline-item" key={activity.id}>
            <div className="activity-timeline-marker">
              {activity.source === "AUDIT_LOG" ? "●" : "✓"}
            </div>

            <div className="activity-timeline-content">
              <div className="activity-timeline-title-row">
                <strong>{title}</strong>

                <span className="activity-source">
                  {activity.source === "AUDIT_LOG"
                    ? "System activity"
                    : "Work history"}
                </span>
              </div>

              <p>
                {activity.description || "No additional description."}
              </p>

              <div className="activity-timeline-meta">
                <span>
                  <strong>Performed by:</strong>{" "}
                  {activity.actor?.fullName || "System"}
                </span>

                <span>
                  {new Date(activity.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  ) : (
    <p className="muted activity-empty">
      No activities recorded for this client yet.
    </p>
  )}
</div>

        </section>
      )}
    </div>
  );
}
