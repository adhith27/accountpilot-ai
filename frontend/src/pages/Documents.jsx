
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import "./Documents.css";

function formatFileSize(bytes) {
  if (!Number.isFinite(Number(bytes))) return "—";

  const size = Number(bytes);

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Documents() {
  const [clients, setClients] = useState([]);
  const [documents, setDocuments] = useState([]);

  const [clientId, setClientId] = useState("");
  const [documentType, setDocumentType] = useState("OTHER");
  const [file, setFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadPage() {
    setLoading(true);
    setError("");

    try {
      const [clientResponse, documentResponse] = await Promise.all([
        api.getClients(),
        api.getDocuments(clientId || undefined),
      ]);

      setClients(clientResponse.data || []);
      setDocuments(documentResponse.data || []);
    } catch (err) {
      setError(err.message || "Unable to load documents.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPage();
  }, [clientId]);

  async function handleUpload(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!file || !clientId) {
      setError("Select a client and a document.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size cannot exceed 10 MB.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only PDF, JPG and PNG files are supported.");
      return;
    }

    const formData = new FormData();

    formData.append("file", file);
    formData.append("clientId", clientId);
    formData.append("documentType", documentType);

    setUploading(true);

    try {
      await api.uploadDocument(formData);

      setSuccess("Document uploaded successfully.");
      setFile(null);

      event.target.reset();

      await loadPage();
    } catch (err) {
      setError(err.message || "Document upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(document) {
    setError("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api/documents/${encodeURIComponent(document.id)}/download`,
        {
          method: "GET",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(
          result?.message || "Unable to download document.",
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.fileName;
      window.document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Download failed.");
    }
  }

  return (
    <div className="documents-page">
      <Link to="/dashboard" className="back-link">
        ← Back to Dashboard
      </Link>

      <header className="documents-header">
        <div>
          <p className="eyebrow">ACCOUNTING WORKSPACE</p>
          <h1>Document Intelligence</h1>
          <p className="documents-subtitle">
            Upload, organise and manage your clients' financial documents.
          </p>
        </div>
      </header>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      <section className="document-stats">
        <article className="document-stat">
          <span>Total documents</span>
          <strong>{documents.length}</strong>
        </article>

        <article className="document-stat">
          <span>Uploaded</span>
          <strong>
            {documents.filter((item) => item.status === "UPLOADED").length}
          </strong>
        </article>

        <article className="document-stat">
          <span>Processing</span>
          <strong>
            {documents.filter((item) => item.status === "PROCESSING").length}
          </strong>
        </article>

        <article className="document-stat">
          <span>Failed</span>
          <strong>
            {documents.filter((item) => item.status === "FAILED").length}
          </strong>
        </article>
      </section>

      <section className="document-panel">
        <h2>Upload a document</h2>
        <p className="document-help">
          Supported formats: PDF, JPG and PNG. Maximum size: 10 MB.
        </p>

        <form className="document-upload-form" onSubmit={handleUpload}>
          <div className="document-form-grid">
            <div>
              <label htmlFor="document-client">Select client</label>
              <select
                id="document-client"
                value={clientId}
                onChange={(event) => setClientId(event.target.value)}
                required
              >
                <option value="">Choose a client</option>

                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name} ({client.clientCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="document-type">Document category</label>
              <select
                id="document-type"
                value={documentType}
                onChange={(event) => setDocumentType(event.target.value)}
              >
                <option value="OTHER">Other</option>
                <option value="BANK_STATEMENT">Bank Statement</option>
                <option value="INVOICE">Invoice</option>
                <option value="LEDGER">Ledger</option>
                <option value="GST_RETURN">GST Return</option>
              </select>
            </div>

            <div className="document-file-field">
              <label htmlFor="document-file">Choose file</label>
              <input
                id="document-file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(event) =>
                  setFile(event.target.files?.[0] || null)
                }
                required
              />
              {file && (
                <small>
                  {file.name} · {formatFileSize(file.size)}
                </small>
              )}
            </div>
          </div>

          <button
            className="primary-button document-upload-button"
            type="submit"
            disabled={uploading || clients.length === 0}
          >
            {uploading ? "Uploading..." : "Upload document"}
          </button>

          {clients.length === 0 && !loading && (
            <p className="document-help">
              No accessible clients found. Add a client or check your assignment.
            </p>
          )}
        </form>
      </section>

      <section className="document-panel">
        <div className="document-list-header">
          <div>
            <h2>Documents</h2>
            <p className="document-help">
              Your firm's accessible document records.
            </p>
          </div>

          <select
            aria-label="Filter documents by client"
            value={clientId}
            onChange={(event) => setClientId(event.target.value)}
          >
            <option value="">All clients</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="empty-state">Loading documents...</div>
        ) : documents.length === 0 ? (
          <div className="empty-state">
            No documents found. Upload your first document above.
          </div>
        ) : (
          <div className="document-table-wrapper">
            <table className="document-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Client</th>
                  <th>Category</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {documents.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <strong>{document.fileName}</strong>
                      <small>{document.mimeType}</small>
                    </td>

                    <td>{document.client?.name || "—"}</td>
                    <td>{document.documentType.replaceAll("_", " ")}</td>
                    <td>{formatFileSize(document.fileSize)}</td>
                    <td>{formatDate(document.uploadedAt)}</td>

                    <td>
                      <span
                        className={`document-status status-${document.status.toLowerCase()}`}
                      >
                        {document.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => handleDownload(document)}
                      >
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
