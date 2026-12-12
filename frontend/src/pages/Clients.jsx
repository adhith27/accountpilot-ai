
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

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

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await api.createClient(form);

      setForm(emptyForm);
      setShowForm(false);
      setSuccess("Client created successfully.");

      await loadClients();
    } catch (err) {
      setError(err.message || "Unable to create client.");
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
          <h2>Register a new client</h2>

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

            <button
              className="primary-button form-submit"
              type="submit"
              disabled={saving}
            >
              {saving ? "Creating..." : "Create client"}
            </button>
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


          <div className="history-section">
            <h3>Client work history</h3>

            {selectedClient.workHistory?.length ? (
              selectedClient.workHistory.map((entry) => (
                <div className="history-entry" key={entry.id}>
                  <strong>{entry.action}</strong>
                  <p>{entry.description || "No additional description."}</p>
                  <small>
                    {entry.performedBy?.fullName || "System"} ·{" "}
                    {new Date(entry.createdAt).toLocaleString()}
                  </small>
                </div>
              ))
            ) : (
              <p className="muted">No work history available.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
