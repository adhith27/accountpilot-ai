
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

function formatDocumentType(value) {
  if (!value) return "Not available";

  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function Documents() {
  const [clients, setClients] = useState([]);
  const [documents, setDocuments] = useState([]);

  const [clientId, setClientId] = useState("");
  const [documentType, setDocumentType] = useState("OTHER");
  const [file, setFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [reviewCategory, setReviewCategory] = useState("OTHER");
  const [reviewing, setReviewing] = useState(false);

  const [selectedDocument, setSelectedDocument] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load clients and documents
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

  // Upload document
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

  // Process document using OCR
  async function handleProcess(document) {
    setError("");
    setSuccess("");
    setProcessingId(document.id);
    setSelectedDocument(null);

    try {
      const response = await api.processDocument(document.id);

      if (!response?.data) {
        throw new Error("OCR completed but no extraction data was returned.");
      }

      setSelectedDocument({
        ...document,
        ...response.data,
        extractedData:
          response.data.extractedData ||
          response.data.extraction ||
          null,
      });

      setSuccess("Document text extracted successfully.");

      await loadPage();
    } catch (err) {
      setError(err.message || "OCR processing failed.");
    } finally {
      setProcessingId(null);
    }
  }

  // Download document
  async function handleDownload(document) {
    setError("");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api/documents/${encodeURIComponent(document.id)}/download`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => null);

        throw new Error(
          result?.message || "Unable to download document."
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
  // Soft-delete a document
  async function handleDeleteDocument(document) {
    if (!document || deletingId) return;

    const reason = window.prompt(
      `Enter the reason for deleting "${document.fileName}":`,
    );

    if (reason === null) return;

    const cleanReason = reason.trim();

    if (cleanReason.length < 5) {
      setError("Please enter a deletion reason of at least 5 characters.");
      return;
    }

    if (cleanReason.length > 500) {
      setError("Deletion reason cannot exceed 500 characters.");
      return;
    }

    const confirmed = window.confirm(
      `Delete "${document.fileName}"?\n\nThis will hide it from normal document operations. Its record and physical file will be retained.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(document.id);

    try {
      await api.deleteDocument(document.id, cleanReason);

      if (selectedDocument?.id === document.id) {
        setSelectedDocument(null);
      }

      setSuccess("Document deleted successfully.");
      await loadPage();
    } catch (err) {
      setError(err.message || "Unable to delete document.");
    } finally {
      setDeletingId(null);
    }
  }


  // View extracted text from an existing document
  function handleViewExtractedText(document) {
    setError("");
    setSuccess("");

    if (!document.extractedData) {
      setError("No extracted text is available for this document.");
      return;
    }

    setSelectedDocument(document);

    setReviewCategory(
      document.extractedData?.classification?.predicted_type ||
      document.documentType ||
      "OTHER"
    );
  }

  // Save human classification review

  // Save human classification review
  async function handleReviewDocument() {
    if (!selectedDocument) return;

    setError("");
    setSuccess("");
    setReviewing(true);

    try {
      const response = await api.reviewDocument(
        selectedDocument.id,
        reviewCategory
      );

      if (!response?.data) {
        throw new Error("No review result was returned.");
      }

      setSelectedDocument((previous) => ({
        ...previous,
        ...response.data,
      }));

      setSuccess("Document classification reviewed successfully.");

      await loadPage();
    } catch (err) {


      if (err.status === 403) {
        setError(
          "Access denied: You do not have permission to review document classifications. Please contact your firm administrator."
        );
      } else if (err.status === 401) {
        setError("Your session has expired. Please log in again.");
      } else {
        setError(
          err.message || "Unable to save document review. Please try again."
        );
      }
    } finally {
      setReviewing(false);
    }
  }


  return (
    <div className="documents-page">

      <Link to="/dashboard" className="back-link">
        ← Back to Dashboard
      </Link>

      {/* Page Header */}
      <header className="documents-header">
        <div>
          <p className="eyebrow">ACCOUNTING WORKSPACE</p>

          <h1>Document Intelligence</h1>

          <p className="documents-subtitle">
            Upload, organise and manage your clients' financial documents.
          </p>
        </div>
      </header>

      {/* Alerts */}
      {error && (
        <div className="alert-error">
          {error}
        </div>
      )}

      {success && (
        <div className="alert-success">
          {success}
        </div>
      )}

      {/* Document Statistics */}
      <section className="document-stats">

        <article className="document-stat">
          <span>Total documents</span>
          <strong>{documents.length}</strong>
        </article>

        <article className="document-stat">
          <span>Uploaded</span>
          <strong>
            {documents.filter(
              (item) => item.status === "UPLOADED"
            ).length}
          </strong>
        </article>

        <article className="document-stat">
          <span>Processing</span>
          <strong>
            {documents.filter(
              (item) => item.status === "PROCESSING"
            ).length}
          </strong>
        </article>

        <article className="document-stat">
          <span>Processed</span>
          <strong>
            {documents.filter(
              (item) => item.status === "PROCESSED"
            ).length}
          </strong>
        </article>

        <article className="document-stat">
          <span>Failed</span>
          <strong>
            {documents.filter(
              (item) => item.status === "FAILED"
            ).length}
          </strong>
        </article>

      </section>

      {/* Upload Document */}
      <section className="document-panel">

        <h2>Upload a document</h2>

        <p className="document-help">
          Supported formats: PDF, JPG and PNG. Maximum size: 10 MB.
        </p>

        <form
          className="document-upload-form"
          onSubmit={handleUpload}
        >

          <div className="document-form-grid">

            <div>
              <label htmlFor="document-client">
                Select client
              </label>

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
              <label htmlFor="document-type">
                Document category
              </label>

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
              <label htmlFor="document-file">
                Choose file
              </label>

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

      {/* Document List */}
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
          <div className="empty-state">
            Loading documents...
          </div>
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
                  <th>Selected Category</th>
                  <th>Automatic Prediction</th>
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

                    <td>
                      {document.client?.name || "—"}
                    </td>

                    <td>
                      {formatDocumentType(document.documentType)}
                    </td>

                    <td>
                      {document.extractedData?.classification ? (
                        <div className="classification-cell">
                          <strong>
                            {formatDocumentType(
                              document.extractedData.classification.predicted_type
                            )}
                          </strong>

                          <small>
                            {document.extractedData.classification.confidence}% heuristic score
                          </small>

                          <span>
                            {document.extractedData.humanReview?.reviewed
                              ? "Human reviewed"
                              : document.extractedData.classification.needs_review
                                ? "Review required"
                                : "Prediction available"}
                          </span>
                        </div>
                      ) : (
                        <span>
                          {document.status === "PROCESSED"
                            ? "Not available"
                            : "Pending OCR"}
                        </span>
                      )}
                    </td>

                    <td>
                      {formatFileSize(document.fileSize)}
                    </td>

                    <td>
                      {formatDate(document.uploadedAt)}
                    </td>

                    <td>
                      <span
                        className={`document-status status-${document.status.toLowerCase()}`}
                      >
                        {document.status}
                      </span>
                    </td>

                    <td>
                      <div className="document-actions">

                      <button
  className="danger-button"
  type="button"
  disabled={deletingId !== null || processingId !== null}
  onClick={() => handleDeleteDocument(document)}
>
  {deletingId === document.id ? "Deleting..." : "Delete"}
</button>

                        {(document.status === "UPLOADED" ||
                          document.status === "FAILED") && (

                          <button
                            className="text-button"
                            type="button"
                            disabled={processingId !== null}
                            onClick={() => handleProcess(document)}
                          >
                            {processingId === document.id
                              ? "Processing..."
                              : "Process OCR"}
                          </button>

                        )}

                        {document.status === "PROCESSED" && (

                          <button
                            className="text-button"
                            type="button"
                            onClick={() =>
                              handleViewExtractedText(document)
                            }
                          >
                            View extracted text
                          </button>

                        )}

                      </div>
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </section>

      {/* Extracted Text Viewer */}
      {selectedDocument && (

        <section className="document-panel">

          <div className="document-list-header">

            <div>
              <h2>Extracted Document Text</h2>

              <p className="document-help">
                {selectedDocument.fileName}
              </p>
            </div>

            <button
              className="text-button"
              type="button"
              onClick={() => setSelectedDocument(null)}
            >
              Close
            </button>

          </div>

          {/* Extraction Statistics */}
          <div className="document-stats">

            <article className="document-stat">
              <span>File format</span>

              <strong>
                {selectedDocument.extractedData?.document_type ||
                  selectedDocument.extractedData?.documentType ||
                  "—"}
              </strong>
            </article>

            <article className="document-stat">
              <span>Pages</span>

              <strong>
                {selectedDocument.extractedData?.total_pages ?? "—"}
              </strong>
            </article>

            <article className="document-stat">
              <span>Extraction method</span>

              <strong>
                {selectedDocument.extractedData?.pages?.[0]?.method || "—"}
              </strong>
            </article>

          </div>

          {/* Automatic Document Classification */}
          {selectedDocument.extractedData?.classification && (
            <div className="classification-panel">

              <h3>Automatic Document Classification</h3>

              <div className="classification-details">

                <div>
                  <span>Selected Category</span>
                  <strong>
                    {formatDocumentType(selectedDocument.documentType)}
                  </strong>
                </div>

                <div>
                  <span>AI Predicted Category</span>
                  <strong>
                    {formatDocumentType(
                      selectedDocument.extractedData.classification.predicted_type
                    )}
                  </strong>
                </div>

                <div>
                  <span>Heuristic Confidence Score</span>
                  <strong>
                    {selectedDocument.extractedData.classification.confidence}%
                  </strong>
                </div>

                <div>
                  <span>Review Status</span>
                  <strong>
                    {selectedDocument.extractedData.humanReview?.reviewed
                      ? "Human reviewed"
                      : selectedDocument.extractedData.classification.needs_review
                        ? "Review required"
                        : "Not yet reviewed"}
                  </strong>
                </div>

              </div>

              <div className="classification-evidence">
                <h4>Classification Evidence</h4>

                {selectedDocument.extractedData.classification.evidence?.length > 0 ? (
                  <ul>
                    {selectedDocument.extractedData.classification.evidence.map(
                      (item, index) => (
                        <li key={`${item.keyword}-${index}`}>
                          {item.keyword} (weight: {item.weight})
                        </li>
                      )
                    )}
                  </ul>
                ) : (
                  <p>No matching evidence found.</p>
                )}
              </div>

            </div>
          )}

          {/* Accountant Human Review */}
          {selectedDocument.extractedData?.classification && (

            <div className="human-review-panel">

              <h3>Accountant Review</h3>

              {selectedDocument.extractedData.humanReview?.reviewed ? (

                <div className="review-completed">

                  <strong>Review completed</strong>

                  <p>
                    Final category:{" "}
                    {formatDocumentType(
                      selectedDocument.extractedData.humanReview.finalDocumentType
                    )}
                  </p>

                  <p>
                    Decision:{" "}
                    {selectedDocument.extractedData.humanReview.decision}
                  </p>

                  <p>
                    Reviewed on:{" "}
                    {new Date(
                      selectedDocument.extractedData.humanReview.reviewedAt
                    ).toLocaleString("en-IN")}
                  </p>

                  <p>
                    Reviewer ID:{" "}
                    {selectedDocument.extractedData.humanReview.reviewedBy}
                  </p>

                </div>

              ) : (

                <>
                  <p>
                    Compare the AI prediction with the correct document
                    category. Accept the prediction or choose a different
                    category.
                  </p>

                  <label htmlFor="review-category">
                    Final document category
                  </label>

                  <select
                    id="review-category"
                    value={reviewCategory}
                    onChange={(event) =>
                      setReviewCategory(event.target.value)
                    }
                  >
                    <option value="OTHER">Other</option>
                    <option value="BANK_STATEMENT">Bank Statement</option>
                    <option value="INVOICE">Invoice</option>
                    <option value="LEDGER">Ledger</option>
                    <option value="GST_RETURN">GST Return</option>
                  </select>

                  <div className="review-actions">

                    <button
                      type="button"
                      className="secondary-button"
                      disabled={reviewing}
                      onClick={() => {
                        setReviewCategory(
                          selectedDocument.extractedData.classification.predicted_type
                        );
                      }}
                    >
                      Accept AI Prediction
                    </button>

                    <button
                      type="button"
                      className="primary-button"
                      disabled={reviewing}
                      onClick={handleReviewDocument}
                    >
                      {reviewing ? "Saving Review..." : "Save Review"}
                    </button>

                  </div>
                </>

              )}

            </div>

          )}

          {/* Extracted Text */}
          <h3>Extracted Text</h3>

          <pre className="extracted-text">
            {selectedDocument.extractedData?.full_text ||
              "No text was extracted from this document."}
          </pre>

        </section>

      )}

    </div>
  );
}
