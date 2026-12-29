const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

export async function apiRequest(endpoint, options = {}) {
  const { headers = {}, body, ...restOptions } = options;

  const isFormData = body instanceof FormData;

  const requestHeaders = {
    ...headers,
  };

  if (body !== undefined && !isFormData) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...restOptions,
    credentials: "include",
    headers: requestHeaders,

    ...(body !== undefined
      ? {
          body: isFormData
            ? body
            : typeof body === "string"
              ? body
              : JSON.stringify(body),
        }
      : {}),
  });

  const contentType = response.headers.get("content-type");

  const data = contentType?.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = new Error(
      data?.message || `Request failed (${response.status})`,
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}

export const api = {
  // System
  health: () => apiRequest("/api/health"),

  // Authentication
  login: (credentials) =>
    apiRequest("/api/auth/login", {
      method: "POST",
      body: credentials,
    }),

  register: (firmDetails) =>
    apiRequest("/api/auth/register", {
      method: "POST",
      body: firmDetails,
    }),

  logout: () =>
    apiRequest("/api/auth/logout", {
      method: "POST",
    }),

  currentUser: () => apiRequest("/api/auth/me"),

  // Clients
  getClients: () => apiRequest("/api/clients"),

  getClient: (id) => apiRequest(`/api/clients/${id}`),

  createClient: (client) =>
    apiRequest("/api/clients", {
      method: "POST",
      body: client,
    }),

  updateClient: (id, client) =>
    apiRequest(`/api/clients/${id}`, {
      method: "PATCH",
      body: client,
    }),
  updateClientStatus: (id, status, reason = "") =>
    apiRequest(`/api/clients/${id}/status`, {
      method: "PATCH",
      body: { status, reason },
    }),

  assignClient: (id, assignment) =>
    apiRequest(`/api/clients/${id}/assign`, {
      method: "POST",
      body: assignment,
    }),

  // Employees
  getEmployees: () => apiRequest("/api/employees"),

  createEmployee: (employee) =>
    apiRequest("/api/employees", {
      method: "POST",
      body: employee,
    }),

  updateEmployeeRole: (id, role) =>
    apiRequest(`/api/employees/${id}/role`, {
      method: "PATCH",
      body: { role },
    }),

  removeEmployee: (id) =>
    apiRequest(`/api/employees/${id}`, {
      method: "DELETE",
    }),

  // Employee Work History
  recordClientWork: (clientId, work) =>
    apiRequest(`/api/clients/${clientId}/work-history`, {
      method: "POST",
      body: work,
    }),

  getEmployeeWorkHistory: (employeeId) =>
    apiRequest(`/api/employees/${employeeId}/work-history`),

  // Document Management
  getDocuments: (clientId) =>
    apiRequest(
      clientId
        ? `/api/documents?clientId=${encodeURIComponent(clientId)}`
        : "/api/documents",
    ),
  processDocument: (documentId) =>
    apiRequest(`/api/documents/${encodeURIComponent(documentId)}/process`, {
      method: "POST",
    }),

  reviewDocument: (documentId, finalDocumentType) =>
    apiRequest(`/api/documents/${encodeURIComponent(documentId)}/review`, {
      method: "PATCH",
      body: { finalDocumentType },
    }),
  deleteDocument: (documentId, reason) =>
    apiRequest(`/api/documents/${encodeURIComponent(documentId)}`, {
      method: "DELETE",
      body: { reason },
    }),

  uploadDocument: (formData) =>
    apiRequest("/api/documents", {
      method: "POST",
      body: formData,
    }),

  // Financial Import
  uploadFinancialImport: (formData) =>
    apiRequest("/api/financial-imports", {
      method: "POST",
      body: formData,
    }),

  getFinancialImports: (filters = {}) => {
    const params = new URLSearchParams();

    if (filters.page) params.set("page", filters.page);
    if (filters.limit) params.set("limit", filters.limit);
    if (filters.clientId) params.set("clientId", filters.clientId);
    if (filters.status) params.set("status", filters.status);
    if (filters.sourceType) params.set("sourceType", filters.sourceType);

    const query = params.toString();

    return apiRequest(`/api/financial-imports${query ? `?${query}` : ""}`);
  },

  getFinancialImportDetails: (batchId) =>
    apiRequest(`/api/financial-imports/${encodeURIComponent(batchId)}`),

  processFinancialImport: (batchId) =>
    apiRequest(
      `/api/financial-imports/${encodeURIComponent(batchId)}/process`,
      {
        method: "POST",
      },
    ),
  // Cancel an unprocessed financial import
  cancelFinancialImport: (batchId) =>
    apiRequest(`/api/financial-imports/${encodeURIComponent(batchId)}/cancel`, {
      method: "POST",
    }),

  // Void an imported financial batch
  voidFinancialImport: (batchId, reason) =>
    apiRequest(`/api/financial-imports/${encodeURIComponent(batchId)}/void`, {
      method: "POST",
      body: { reason },
    }),
};
