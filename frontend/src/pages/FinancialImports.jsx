
// import { useCallback, useEffect, useState } from "react";
// import { api } from "../services/api";

// const PAGE_SIZE = 10;

// const initialFilters = {
//   clientId: "",
//   status: "",
//   sourceType: "",
// };

// function formatDate(value) {
//   if (!value) return "—";
//   return new Date(value).toLocaleString();
// }

// function formatBytes(bytes) {
//   if (!Number.isFinite(Number(bytes))) return "—";
//   return `${(Number(bytes) / (1024 * 1024)).toFixed(2)} MB`;
// }

// function formatStatus(status) {
//   return String(status || "").replaceAll("_", " ");
// }

// function StatusBadge({ status }) {
//   const className = String(status || "")
//     .toLowerCase()
//     .replaceAll("_", "-");

//   return (
//     <span className={`import-status ${className}`}>
//       {formatStatus(status)}
//     </span>
//   );
// }

// export default function FinancialImports() {
//   const [clients, setClients] = useState([]);
//   const [imports, setImports] = useState([]);
//   const [pagination, setPagination] = useState({
//     page: 1,
//     limit: PAGE_SIZE,
//     total: 0,
//     totalPages: 0,
//   });

//   const [filters, setFilters] = useState(initialFilters);
//   const [selectedFile, setSelectedFile] = useState(null);
//   const [uploadClientId, setUploadClientId] = useState("");
//   const [uploadSourceType, setUploadSourceType] =
//     useState("BANK_STATEMENT");

//   const [selectedBatch, setSelectedBatch] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [loadingDetails, setLoadingDetails] = useState(false);
//   const [uploading, setUploading] = useState(false);
//   const [processingId, setProcessingId] = useState("");
//   const [error, setError] = useState("");
//   const [success, setSuccess] = useState("");

//   const loadClients = useCallback(async () => {
//     try {
//       const response = await api.getClients();
//       setClients(response.data || []);
//     } catch (err) {
//       setError(err.message || "Unable to load clients.");
//     }
//   }, []);

//   const loadImports = useCallback(async (page = 1) => {
//     try {
//       setLoading(true);
//       setError("");

//       const response = await api.getFinancialImports({
//         page,
//         limit: PAGE_SIZE,
//         ...filters,
//       });

//       const result = response.data || {};

//       setImports(result.imports || []);
//       setPagination(
//         result.pagination || {
//           page,
//           limit: PAGE_SIZE,
//           total: 0,
//           totalPages: 0,
//         },
//       );
//     } catch (err) {
//       setError(err.message || "Unable to load import history.");
//     } finally {
//       setLoading(false);
//     }
//   }, [filters]);

//   useEffect(() => {
//     loadClients();
//   }, [loadClients]);

//   useEffect(() => {
//     loadImports(1);
//   }, [loadImports]);

//   async function handleUpload(event) {
//     event.preventDefault();

//     if (!selectedFile) {
//       setError("Please select a CSV file.");
//       return;
//     }

//     if (!uploadClientId) {
//       setError("Please select a client.");
//       return;
//     }

//     if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
//       setError("Only CSV files are allowed.");
//       return;
//     }

//     if (selectedFile.size > 10 * 1024 * 1024) {
//       setError("The CSV file cannot exceed 10 MB.");
//       return;
//     }

//     const formData = new FormData();
//     formData.append("clientId", uploadClientId);
//     formData.append("sourceType", uploadSourceType);
//     formData.append("file", selectedFile);

//     try {
//       setUploading(true);
//       setError("");
//       setSuccess("");
//       setSelectedBatch(null);

//       const response = await api.uploadFinancialImport(formData);

//       setSuccess(
//         response.message || "Financial CSV uploaded successfully.",
//       );

//       setSelectedFile(null);

//       const fileInput = document.getElementById("financial-import-file");
//       if (fileInput) fileInput.value = "";

//       await loadImports(1);
//     } catch (err) {
//       setError(err.message || "Unable to upload financial CSV.");
//     } finally {
//       setUploading(false);
//     }
//   }

//   async function handleProcess(batchId) {
//     const confirmed = window.confirm(
//       "Process this financial import batch now?",
//     );

//     if (!confirmed) return;

//     try {
//       setProcessingId(batchId);
//       setError("");
//       setSuccess("");
//       setSelectedBatch(null);

//       const response = await api.processFinancialImport(batchId);

//       setSuccess(
//         response.message || "Financial import processed successfully.",
//       );

//       await loadImports(pagination.page);
//     } catch (err) {
//       setError(err.message || "Unable to process this import.");
//       await loadImports(pagination.page);
//     } finally {
//       setProcessingId("");
//     }

//   }
//   async function handleCancel(batchId) {
//     const confirmed = window.confirm(
//       "Cancel this uploaded batch? The stored CSV file will be deleted, but its batch history will be preserved.",
//     );

//     if (!confirmed) return;

//     try {
//       setProcessingId(batchId);
//       setError("");
//       setSuccess("");
//       setSelectedBatch(null);

//       const response = await api.cancelFinancialImport(batchId);

//       setSuccess(
//         response.message || "Financial import cancelled successfully.",
//       );

//       await loadImports(pagination.page);
//     } catch (err) {
//       setError(err.message || "Unable to cancel this import.");
//       await loadImports(pagination.page);
//     } finally {
//       setProcessingId("");
//     }
//   }

//   async function handleVoid(batchId) {
//     const reason = window.prompt(
//       "Enter the reason for voiding this financial import:",
//     );

//     if (reason === null) return;

//     if (reason.trim().length < 5) {
//       setError("Please enter a void reason of at least 5 characters.");
//       return;
//     }

//     const confirmed = window.confirm(
//       "Void this financial import? Its financial records will be preserved but excluded from future financial calculations.",
//     );

//     if (!confirmed) return;

//     try {
//       setProcessingId(batchId);
//       setError("");
//       setSuccess("");
//       setSelectedBatch(null);

//       const response = await api.voidFinancialImport(
//         batchId,
//         reason.trim(),
//       );

//       setSuccess(
//         response.message || "Financial import voided successfully.",
//       );

//       await loadImports(pagination.page);
//     } catch (err) {
//       setError(err.message || "Unable to void this import.");
//       await loadImports(pagination.page);
//     } finally {
//       setProcessingId("");
//     }
//   }

//   async function handleViewDetails(batchId) {
//     try {
//       setLoadingDetails(true);
//       setError("");

//       const response = await api.getFinancialImportDetails(batchId);
//       setSelectedBatch(response.data || null);
//     } catch (err) {
//       setError(err.message || "Unable to load batch details.");
//     } finally {
//       setLoadingDetails(false);
//     }
//   }

//   function updateFilter(name, value) {
//     setFilters((previous) => ({
//       ...previous,
//       [name]: value,
//     }));
//   }

//   function handleClearFilters() {
//     setFilters(initialFilters);
//   }

//   return (
//     <div className="financial-imports-page">
//       <header className="financial-imports-header">
//         <div>
//           <p className="eyebrow">FINANCIAL OPERATIONS</p>
//           <h1>Financial Imports</h1>
//           <p className="muted">
//             Upload bank statements and ledger files, process transactions,
//             and review import history.
//           </p>
//         </div>
//       </header>

//       {error && <div className="alert-error">{error}</div>}
//       {success && <div className="alert-success">{success}</div>}

//       <section className="financial-import-panel">
//         <div className="panel-heading">
//           <div>
//             <h2>Upload financial data</h2>
//             <p className="muted">
//               Upload a UTF-8 CSV file. Maximum file size: 10 MB.
//             </p>
//           </div>
//         </div>

//         <form className="financial-import-form" onSubmit={handleUpload}>
//           <div className="financial-import-form-grid">
//             <div>
//               <label htmlFor="financial-client">Client *</label>
//               <select
//                 id="financial-client"
//                 value={uploadClientId}
//                 onChange={(event) => setUploadClientId(event.target.value)}
//                 required
//               >
//                 <option value="">Select a client</option>
//                 {clients.map((client) => (
//                   <option key={client.id} value={client.id}>
//                     {client.name} ({client.clientCode})
//                   </option>
//                 ))}
//               </select>
//             </div>

//             <div>
//               <label htmlFor="financial-source">Import source *</label>
//               <select
//                 id="financial-source"
//                 value={uploadSourceType}
//                 onChange={(event) =>
//                   setUploadSourceType(event.target.value)
//                 }
//                 required
//               >
//                 <option value="BANK_STATEMENT">Bank statement</option>
//                 <option value="LEDGER">Ledger</option>
//               </select>
//             </div>

//             <div className="financial-file-field">
//               <label htmlFor="financial-import-file">CSV file *</label>
//               <input
//                 id="financial-import-file"
//                 type="file"
//                 accept=".csv,text/csv"
//                 onChange={(event) =>
//                   setSelectedFile(event.target.files?.[0] || null)
//                 }
//                 required
//               />
//               {selectedFile && (
//                 <small>
//                   {selectedFile.name} · {formatBytes(selectedFile.size)}
//                 </small>
//               )}
//             </div>
//           </div>

//           <button
//             type="submit"
//             className="primary-button"
//             disabled={uploading}
//           >
//             {uploading ? "Uploading..." : "Upload CSV"}
//           </button>
//         </form>
//       </section>

//       <section className="financial-import-panel">
//         <div className="panel-heading">
//           <div>
//             <h2>Import history</h2>
//             <p className="muted">
//               {pagination.total} import batch(es) found.
//             </p>
//           </div>
//           <button
//             className="secondary-button"
//             type="button"
//             onClick={() => loadImports(pagination.page)}
//             disabled={loading}
//           >
//             Refresh
//           </button>
//         </div>

//         <div className="financial-import-filters">
//           <div>
//             <label htmlFor="filter-client">Client</label>
//             <select
//               id="filter-client"
//               value={filters.clientId}
//               onChange={(event) =>
//                 updateFilter("clientId", event.target.value)
//               }
//             >
//               <option value="">All clients</option>
//               {clients.map((client) => (
//                 <option key={client.id} value={client.id}>
//                   {client.name}
//                 </option>
//               ))}
//             </select>
//           </div>

//           <div>
//             <label htmlFor="filter-source">Source</label>
//             <select
//               id="filter-source"
//               value={filters.sourceType}
//               onChange={(event) =>
//                 updateFilter("sourceType", event.target.value)
//               }
//             >
//               <option value="">All sources</option>
//               <option value="BANK_STATEMENT">Bank statement</option>
//               <option value="LEDGER">Ledger</option>
//             </select>
//           </div>

//           <div>
//             <label htmlFor="filter-status">Status</label>
//             <select
//               id="filter-status"
//               value={filters.status}
//               onChange={(event) =>
//                 updateFilter("status", event.target.value)
//               }
//             >
//               <option value="">All statuses</option>
//               <option value="UPLOADED">Uploaded</option>
//               <option value="VALIDATING">Validating</option>
//               <option value="READY">Ready</option>
//               <option value="IMPORTED">Imported</option>
//               <option value="PARTIALLY_IMPORTED">Partially imported</option>
//               <option value="FAILED">Failed</option>
//               <option value="CANCELLED">Cancelled</option>
// <option value="VOIDED">Voided</option>
//             </select>
//           </div>

//           <button
//             type="button"
//             className="text-button"
//             onClick={handleClearFilters}
//           >
//             Clear filters
//           </button>
//         </div>

//         {loading ? (
//           <p className="empty-state">Loading import history...</p>
//         ) : imports.length === 0 ? (
//           <p className="empty-state">
//             No financial imports found. Upload a CSV file to get started.
//           </p>
//         ) : (
//           <div className="financial-import-table-wrapper">
//             <table className="financial-import-table">
//               <thead>
//                 <tr>
//                   <th>File</th>
//                   <th>Client</th>
//                   <th>Source</th>
//                   <th>Status</th>
//                   <th>Rows</th>
//                   <th>Uploaded</th>
//                   <th>Actions</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {imports.map((batch) => (
//                   <tr key={batch.id}>
//                     <td>
//                       <strong>{batch.fileName}</strong>
//                       <small>{formatBytes(batch.fileSize)}</small>
//                     </td>
//                     <td>{batch.client?.name || "—"}</td>
//                     <td>{formatStatus(batch.sourceType)}</td>
//                     <td>
//                       <StatusBadge status={batch.status} />
//                     </td>
//                     <td>
//                       <strong>{batch.importedRows}</strong>
//                       <small>
//                         / {batch.totalRows} total · {batch.rejectedRows} rejected
//                       </small>
//                     </td>
//                     <td>{formatDate(batch.createdAt)}</td>
//                     <td>
//                       <div className="import-actions">
//                         <button
//                           type="button"
//                           className="text-button"
//                           onClick={() => handleViewDetails(batch.id)}
//                         >
//                           Details
//                         </button>

//                         {batch.status === "UPLOADED" && (
//                           <button
//                             type="button"
//                             className="text-button"
//                             disabled={processingId === batch.id}
//                             onClick={() => handleProcess(batch.id)}
//                           >
//                             {processingId === batch.id
//                               ? "Processing..."
//                               : "Process"}
//                           </button>
//                         )}
//                         {batch.status === "UPLOADED" && (
//   <button
//     type="button"
//     className="text-button"
//     disabled={processingId === batch.id}
//     onClick={() => handleCancel(batch.id)}
//   >
//     {processingId === batch.id ? "Working..." : "Cancel"}
//   </button>
// )}

// {["IMPORTED", "PARTIALLY_IMPORTED"].includes(batch.status) && (
//   <button
//     type="button"
//     className="text-button"
//     disabled={processingId === batch.id}
//     onClick={() => handleVoid(batch.id)}
//   >
//     {processingId === batch.id ? "Working..." : "Void"}
//   </button>
// )}
//                       </div>
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}

//         {!loading && pagination.totalPages > 1 && (
//           <div className="import-pagination">
//             <button
//               type="button"
//               className="secondary-button"
//               disabled={pagination.page <= 1}
//               onClick={() => loadImports(pagination.page - 1)}
//             >
//               Previous
//             </button>
//             <span>
//               Page {pagination.page} of {pagination.totalPages}
//             </span>
//             <button
//               type="button"
//               className="secondary-button"
//               disabled={pagination.page >= pagination.totalPages}
//               onClick={() => loadImports(pagination.page + 1)}
//             >
//               Next
//             </button>
//           </div>
//         )}
//       </section>

//       {loadingDetails && (
//         <section className="financial-import-panel">
//           <p className="empty-state">Loading batch details...</p>
//         </section>
//       )}

//       {selectedBatch && (
//         <section className="financial-import-panel import-detail-panel">
//           <div className="panel-heading">
//             <div>
//               <p className="eyebrow">IMPORT BATCH DETAILS</p>
//               <h2>{selectedBatch.fileName}</h2>
//               <p className="muted">
//                 {selectedBatch.client?.name || "Unknown client"} ·{" "}
//                 {formatStatus(selectedBatch.sourceType)}
//               </p>
//             </div>
//             <button
//               type="button"
//               className="secondary-button"
//               onClick={() => setSelectedBatch(null)}
//             >
//               Close
//             </button>
//           </div>

//           <div className="import-detail-grid">
//             <div>
//               <span>Status</span>
//               <StatusBadge status={selectedBatch.status} />
//             </div>
//             <div>
//               <span>Total rows</span>
//               <strong>{selectedBatch.totalRows}</strong>
//             </div>
//             <div>
//               <span>Imported rows</span>
//               <strong>{selectedBatch.importedRows}</strong>
//             </div>
//             <div>
//               <span>Rejected rows</span>
//               <strong>{selectedBatch.rejectedRows}</strong>
//             </div>
//             <div>
//               <span>File size</span>
//               <strong>{formatBytes(selectedBatch.fileSize)}</strong>
//             </div>
//             <div>
//               <span>Uploaded</span>
//               <strong>{formatDate(selectedBatch.createdAt)}</strong>
//             </div>
//             <div>
//               <span>Completed</span>
//               <strong>{formatDate(selectedBatch.completedAt)}</strong>
//             </div>
//             <div>
//               <span>Uploaded by</span>
//               <strong>{selectedBatch.uploadedBy?.fullName || "—"}</strong>
//             </div>
//           </div>
//           {selectedBatch.status === "VOIDED" && (
//   <div className="alert-error import-error-summary">
//     <strong>Import voided</strong>
//     <p>
//       This batch has been voided. Its financial records are preserved
//       but excluded from future financial calculations.
//     </p>
//     <p>
//       Reason: {selectedBatch.financialRecords?.find(
//         (record) => record.voidReason,
//       )?.voidReason || "No reason available"}
//     </p>
//   </div>
// )}

//           {selectedBatch.errorSummary && (
//             <div className="alert-error import-error-summary">
//               {typeof selectedBatch.errorSummary === "string"
//                 ? selectedBatch.errorSummary
//                 : JSON.stringify(selectedBatch.errorSummary)}
//             </div>
//           )}

//           <h3>Imported financial records</h3>

//           {!selectedBatch.financialRecords?.length ? (
//             <p className="empty-state">
//               No financial records were imported for this batch.
//             </p>
//           ) : (
//             <div className="financial-import-table-wrapper">
//               <table className="financial-import-table">
//                 <thead>
//                   <tr>
//                     <th>Row</th>
//                     <th>Date</th>
//                     <th>Reference</th>
//                     <th>Description</th>
//                     <th>Direction</th>
//                     <th>Amount</th>
//                     <th>Type</th>
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {selectedBatch.financialRecords.map((record) => (
//                     <tr key={record.id}>
//                       <td>{record.importRowNumber ?? "—"}</td>
//                       <td>
//                         {record.transactionDate
//                           ? new Date(record.transactionDate).toLocaleDateString()
//                           : "—"}
//                       </td>
//                       <td>{record.externalReference || "—"}</td>
//                       <td>{record.description}</td>
//                       <td>{record.direction}</td>
//                       <td>
//                         {record.currency} {record.amount}
//                       </td>
//                       <td>{record.recordType}</td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           )}
//         </section>
//       )}
//     </div>
//   );
// }









import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";

const PAGE_SIZE = 10;

const initialFilters = {
  clientId: "",
  status: "",
  sourceType: "",
};

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function formatBytes(bytes) {
  if (!Number.isFinite(Number(bytes))) return "—";
  return `${(Number(bytes) / (1024 * 1024)).toFixed(2)} MB`;
}

function formatStatus(status) {
  return String(status || "").replaceAll("_", " ");
}

function StatusBadge({ status }) {
  const className = String(status || "")
    .toLowerCase()
    .replaceAll("_", "-");

  return (
    <span className={`import-status ${className}`}>
      {formatStatus(status)}
    </span>
  );
}

export default function FinancialImports() {
  const [clients, setClients] = useState([]);
  const [imports, setImports] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [filters, setFilters] = useState(initialFilters);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadClientId, setUploadClientId] = useState("");
  const [uploadSourceType, setUploadSourceType] =
    useState("BANK_STATEMENT");

  const [selectedBatch, setSelectedBatch] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [processingId, setProcessingId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadClients = useCallback(async () => {
    try {
      const response = await api.getClients();
      setClients(response.data || []);
    } catch (err) {
      setError(err.message || "Unable to load clients.");
    }
  }, []);

  const loadImports = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);
        setError("");

        const response = await api.getFinancialImports({
          page,
          limit: PAGE_SIZE,
          ...filters,
        });

        const result = response.data || {};

        setImports(result.imports || []);
        setPagination(
          result.pagination || {
            page,
            limit: PAGE_SIZE,
            total: 0,
            totalPages: 0,
          }
        );
      } catch (err) {
        setError(err.message || "Unable to load import history.");
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    loadImports(1);
  }, [loadImports]);

  async function handleUpload(event) {
    event.preventDefault();

    if (!selectedFile) {
      setError("Please select a CSV file.");
      return;
    }

    if (!uploadClientId) {
      setError("Please select a client.");
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setError("Only CSV files are allowed.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("The CSV file cannot exceed 10 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("clientId", uploadClientId);
    formData.append("sourceType", uploadSourceType);
    formData.append("file", selectedFile);

    try {
      setUploading(true);
      setError("");
      setSuccess("");
      setSelectedBatch(null);

      const response = await api.uploadFinancialImport(formData);

      setSuccess(
        response.message || "Financial CSV uploaded successfully."
      );

      setSelectedFile(null);

      const fileInput = document.getElementById(
        "financial-import-file"
      );

      if (fileInput) {
        fileInput.value = "";
      }

      await loadImports(1);
    } catch (err) {
      setError(err.message || "Unable to upload financial CSV.");
    } finally {
      setUploading(false);
    }
  }

  async function handleProcess(batchId) {
    const confirmed = window.confirm(
      "Process this financial import batch now?"
    );

    if (!confirmed) return;

    try {
      setProcessingId(batchId);
      setError("");
      setSuccess("");
      setSelectedBatch(null);

      const response = await api.processFinancialImport(batchId);

      setSuccess(
        response.message || "Financial import processed successfully."
      );

      await loadImports(pagination.page);
    } catch (err) {
      setError(err.message || "Unable to process this import.");
      await loadImports(pagination.page);
    } finally {
      setProcessingId("");
    }
  }

  async function handleCancel(batchId) {
    const confirmed = window.confirm(
      "Cancel this uploaded batch? The stored CSV file will be deleted, but its batch history will be preserved."
    );

    if (!confirmed) return;

    try {
      setProcessingId(batchId);
      setError("");
      setSuccess("");

      const response = await api.cancelFinancialImport(batchId);

      setSuccess(
        response.message || "Financial import cancelled successfully."
      );

      setSelectedBatch(null);
      await loadImports(pagination.page);
    } catch (err) {
      setError(err.message || "Unable to cancel this import.");
      await loadImports(pagination.page);
    } finally {
      setProcessingId("");
    }
  }

  async function handleVoid(batchId) {
    const reason = window.prompt(
      "Enter the reason for voiding this financial import:"
    );

    if (reason === null) return;

    if (reason.trim().length < 5) {
      setError("Please enter a void reason of at least 5 characters.");
      return;
    }

    const confirmed = window.confirm(
      "Void this financial import? Its financial records will be preserved but excluded from future financial calculations."
    );

    if (!confirmed) return;

    try {
      setProcessingId(batchId);
      setError("");
      setSuccess("");

      const response = await api.voidFinancialImport(
        batchId,
        reason.trim()
      );

      setSuccess(
        response.message || "Financial import voided successfully."
      );

      setSelectedBatch(null);
      await loadImports(pagination.page);
    } catch (err) {
      setError(err.message || "Unable to void this import.");
      await loadImports(pagination.page);
    } finally {
      setProcessingId("");
    }
  }

  async function handleViewDetails(batchId) {
    try {
      setLoadingDetails(true);
      setError("");
      setSelectedBatch(null);

      const response = await api.getFinancialImportDetails(batchId);
      setSelectedBatch(response.data || null);
    } catch (err) {
      setError(err.message || "Unable to load batch details.");
    } finally {
      setLoadingDetails(false);
    }
  }

  function updateFilter(name, value) {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleClearFilters() {
    setFilters(initialFilters);
  }

  
  return (
    <div className="financial-imports-page">
      <header className="financial-imports-header">
        <div>
          <p className="eyebrow">FINANCIAL OPERATIONS</p>
          <h1>Financial Imports</h1>
          <p className="muted">
            Upload bank statements and ledger files, process transactions,
            and review import history.
          </p>
        </div>
      </header>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      <section className="financial-import-panel">
        <div className="panel-heading">
          <div>
            <h2>Upload financial data</h2>
            <p className="muted">
              Upload a UTF-8 CSV file. Maximum file size: 10 MB.
            </p>
          </div>
        </div>

        <form
          className="financial-import-form"
          onSubmit={handleUpload}
        >
          <div className="financial-import-form-grid">
            <div>
              <label htmlFor="financial-client">Client *</label>
              <select
                id="financial-client"
                value={uploadClientId}
                onChange={(event) =>
                  setUploadClientId(event.target.value)
                }
                required
              >
                <option value="">Select a client</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name} ({client.clientCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="financial-source">
                Import source *
              </label>
              <select
                id="financial-source"
                value={uploadSourceType}
                onChange={(event) =>
                  setUploadSourceType(event.target.value)
                }
                required
              >
                <option value="BANK_STATEMENT">
                  Bank statement
                </option>
                <option value="LEDGER">Ledger</option>
              </select>
            </div>

            <div className="financial-file-field">
              <label htmlFor="financial-import-file">
                CSV file *
              </label>
              <input
                id="financial-import-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] || null)
                }
                required
              />

              {selectedFile && (
                <small>
                  {selectedFile.name} · {formatBytes(selectedFile.size)}
                </small>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="primary-button"
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "Upload CSV"}
          </button>
        </form>
      </section>

      <section className="financial-import-panel">
        <div className="panel-heading">
          <div>
            <h2>Import history</h2>
            <p className="muted">
              {pagination.total} import batch(es) found.
            </p>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={() => loadImports(pagination.page)}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        <div className="financial-import-filters">
          <div>
            <label htmlFor="filter-client">Client</label>
            <select
              id="filter-client"
              value={filters.clientId}
              onChange={(event) =>
                updateFilter("clientId", event.target.value)
              }
            >
              <option value="">All clients</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-source">Source</label>
            <select
              id="filter-source"
              value={filters.sourceType}
              onChange={(event) =>
                updateFilter("sourceType", event.target.value)
              }
            >
              <option value="">All sources</option>
              <option value="BANK_STATEMENT">Bank statement</option>
              <option value="LEDGER">Ledger</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-status">Status</label>
            <select
              id="filter-status"
              value={filters.status}
              onChange={(event) =>
                updateFilter("status", event.target.value)
              }
            >
              <option value="">All statuses</option>
              <option value="UPLOADED">Uploaded</option>
              <option value="VALIDATING">Validating</option>
              <option value="READY">Ready</option>
              <option value="IMPORTED">Imported</option>
              <option value="PARTIALLY_IMPORTED">
                Partially imported
              </option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="VOIDED">Voided</option>
            </select>
          </div>

          <button
            type="button"
            className="text-button"
            onClick={handleClearFilters}
          >
            Clear filters
          </button>
        </div>

        {loading ? (
          <p className="empty-state">
            Loading import history...
          </p>
        ) : imports.length === 0 ? (
          <p className="empty-state">
            No financial imports found. Upload a CSV file to get started.
          </p>
        ) : (
          <div className="financial-import-table-wrapper">
            <table className="financial-import-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Client</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Rows</th>
                  <th>Uploaded</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {imports.map((batch) => (
                  <tr key={batch.id}>
                    <td>
                      <strong>{batch.fileName}</strong>
                      <small>{formatBytes(batch.fileSize)}</small>
                    </td>

                    <td>{batch.client?.name || "—"}</td>
                    <td>{formatStatus(batch.sourceType)}</td>

                    <td>
                      <StatusBadge status={batch.status} />
                    </td>

                    <td>
                      <strong>{batch.importedRows}</strong>
                      <small>
                        / {batch.totalRows} total ·{" "}
                        {batch.rejectedRows} rejected
                      </small>
                    </td>

                    <td>{formatDate(batch.createdAt)}</td>

                    <td>
                      <div className="import-actions">
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => handleViewDetails(batch.id)}
                        >
                          Details
                        </button>

                        {batch.status === "UPLOADED" && (
                          <button
                            type="button"
                            className="text-button"
                            disabled={processingId === batch.id}
                            onClick={() => handleProcess(batch.id)}
                          >
                            {processingId === batch.id
                              ? "Processing..."
                              : "Process"}
                          </button>
                        )}

                        {batch.status === "UPLOADED" && (
                          <button
                            type="button"
                            className="text-button"
                            disabled={processingId === batch.id}
                            onClick={() => handleCancel(batch.id)}
                          >
                            {processingId === batch.id
                              ? "Working..."
                              : "Cancel"}
                          </button>
                        )}

                        {[
                          "IMPORTED",
                          "PARTIALLY_IMPORTED",
                        ].includes(batch.status) && (
                          <button
                            type="button"
                            className="text-button"
                            disabled={processingId === batch.id}
                            onClick={() => handleVoid(batch.id)}
                          >
                            {processingId === batch.id
                              ? "Working..."
                              : "Void"}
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

        {!loading && pagination.totalPages > 1 && (
          <div className="import-pagination">
            <button
              type="button"
              className="secondary-button"
              disabled={pagination.page <= 1}
              onClick={() => loadImports(pagination.page - 1)}
            >
              Previous
            </button>

            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <button
              type="button"
              className="secondary-button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => loadImports(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>


      
      {loadingDetails && (
        <section className="financial-import-panel">
          <p className="empty-state">
            Loading batch details...
          </p>
        </section>
      )}

      {selectedBatch && (
        <section className="financial-import-panel import-detail-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">IMPORT BATCH DETAILS</p>
              <h2>{selectedBatch.fileName}</h2>
              <p className="muted">
                {selectedBatch.client?.name || "Unknown client"} ·{" "}
                {formatStatus(selectedBatch.sourceType)}
              </p>
            </div>

            <div className="import-actions">
              {selectedBatch.status === "UPLOADED" && (
                <>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={processingId === selectedBatch.id}
                    onClick={() => handleProcess(selectedBatch.id)}
                  >
                    {processingId === selectedBatch.id
                      ? "Processing..."
                      : "Process Batch"}
                  </button>

                  <button
                    type="button"
                    className="text-button"
                    disabled={processingId === selectedBatch.id}
                    onClick={() => handleCancel(selectedBatch.id)}
                  >
                    {processingId === selectedBatch.id
                      ? "Working..."
                      : "Cancel Batch"}
                  </button>
                </>
              )}

              {[
                "IMPORTED",
                "PARTIALLY_IMPORTED",
              ].includes(selectedBatch.status) && (
                <button
                  type="button"
                  className="text-button"
                  disabled={processingId === selectedBatch.id}
                  onClick={() => handleVoid(selectedBatch.id)}
                >
                  {processingId === selectedBatch.id
                    ? "Working..."
                    : "Void Batch"}
                </button>
              )}

              <button
                type="button"
                className="secondary-button"
                onClick={() => setSelectedBatch(null)}
              >
                Close
              </button>
            </div>
          </div>

          <div className="import-detail-grid">
            <div>
              <span>Status</span>
              <StatusBadge status={selectedBatch.status} />
            </div>

            <div>
              <span>Total rows</span>
              <strong>{selectedBatch.totalRows}</strong>
            </div>

            <div>
              <span>Imported rows</span>
              <strong>{selectedBatch.importedRows}</strong>
            </div>

            <div>
              <span>Rejected rows</span>
              <strong>{selectedBatch.rejectedRows}</strong>
            </div>

            <div>
              <span>File size</span>
              <strong>{formatBytes(selectedBatch.fileSize)}</strong>
            </div>

            <div>
              <span>Uploaded</span>
              <strong>{formatDate(selectedBatch.createdAt)}</strong>
            </div>

            <div>
              <span>Completed</span>
              <strong>{formatDate(selectedBatch.completedAt)}</strong>
            </div>

            <div>
              <span>Uploaded by</span>
              <strong>
                {selectedBatch.uploadedBy?.fullName || "—"}
              </strong>
            </div>
          </div>

          {selectedBatch.status === "VOIDED" && (
            <div className="alert-error import-error-summary">
              <strong>Import voided</strong>
              <p>
                This batch has been voided. Its financial records
                are preserved but excluded from future financial
                calculations.
              </p>

              <p>
                Reason:{" "}
                {selectedBatch.financialRecords?.find(
                  (record) => record.voidReason
                )?.voidReason || "No reason available"}
              </p>
            </div>
          )}

          {selectedBatch.status === "CANCELLED" && (
            <div className="alert-error import-error-summary">
              <strong>Import cancelled</strong>
              <p>
                This batch was cancelled. Its batch history is
                preserved, but its uploaded CSV file was removed.
              </p>
            </div>
          )}

          {selectedBatch.errorSummary && (
            <div className="alert-error import-error-summary">
              {typeof selectedBatch.errorSummary === "string"
                ? selectedBatch.errorSummary
                : JSON.stringify(selectedBatch.errorSummary)}
            </div>
          )}

          <h3>Imported financial records</h3>

          {!selectedBatch.financialRecords?.length ? (
            <p className="empty-state">
              No financial records were imported for this batch.
            </p>
          ) : (
            <div className="financial-import-table-wrapper">
              <table className="financial-import-table">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Date</th>
                    <th>Reference</th>
                    <th>Description</th>
                    <th>Direction</th>
                    <th>Amount</th>
                    <th>Type</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedBatch.financialRecords.map((record) => (
                    <tr key={record.id}>
                      <td>{record.importRowNumber ?? "—"}</td>

                      <td>
                        {record.transactionDate
                          ? new Date(
                              record.transactionDate
                            ).toLocaleDateString()
                          : "—"}
                      </td>

                      <td>{record.externalReference || "—"}</td>
                      <td>{record.description}</td>
                      <td>{record.direction}</td>

                      <td>
                        {record.currency} {record.amount}
                      </td>

                      <td>{record.recordType}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}









