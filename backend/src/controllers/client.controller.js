import {
  createClientSchema,
  updateClientSchema,
  clientIdSchema,
  assignClientSchema,
  createWorkHistorySchema,
  updateClientStatusSchema,
} from "../validators/client.validator.js";

import {
  createClient,
  listClients,
  getClient,
  updateClient,
  assignClient,
  recordClientWork,
  updateClientStatus,
} from "../services/client.service.js";

function handleError(res, error, action) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error(`${action} failed:`, error);

  return res.status(500).json({
    success: false,
    message: "Unable to complete the client operation.",
  });
}

export async function addClient(req, res) {
  const validation = createClientSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid client information.",
      errors: validation.error.issues,
    });
  }

  try {
    const client = await createClient(validation.data, req.auth, req);

    return res.status(201).json({
      success: true,
      message: "Client registered successfully.",
      data: client,
    });
  } catch (error) {
    return handleError(res, error, "Client creation");
  }
}

export async function getClients(req, res) {
  try {
    const clients = await listClients(req.auth);

    return res.status(200).json({
      success: true,
      count: clients.length,
      data: clients,
    });
  } catch (error) {
    return handleError(res, error, "Client listing");
  }
}

export async function getClientDetails(req, res) {
  const validation = clientIdSchema.safeParse(req.params);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID.",
    });
  }

  try {
    const client = await getClient(validation.data.id, req.auth);

    return res.status(200).json({
      success: true,
      data: client,
    });
  } catch (error) {
    return handleError(res, error, "Client retrieval");
  }
}

export async function editClient(req, res) {
  const idValidation = clientIdSchema.safeParse(req.params);
  const bodyValidation = updateClientSchema.safeParse(req.body);

  if (!idValidation.success || !bodyValidation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID or update information.",
      errors: bodyValidation.success ? undefined : bodyValidation.error.issues,
    });
  }

  try {
    const client = await updateClient(
      idValidation.data.id,
      bodyValidation.data,
      req.auth,
      req,
    );

    return res.status(200).json({
      success: true,
      message: "Client updated successfully.",
      data: client,
    });
  } catch (error) {
    return handleError(res, error, "Client update");
  }
}

export async function assignClientToEmployee(req, res) {
  const idValidation = clientIdSchema.safeParse(req.params);
  const bodyValidation = assignClientSchema.safeParse(req.body);

  if (!idValidation.success || !bodyValidation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID or employee assignment.",
    });
  }

  try {
    const result = await assignClient(
      idValidation.data.id,
      bodyValidation.data.employeeId,
      bodyValidation.data.notes,
      req.auth,
      req,
    );

    return res.status(200).json({
      success: true,
      message: "Client assigned successfully.",
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Client assignment");
  }
}

export async function addClientWorkHistory(req, res) {
  const idValidation = clientIdSchema.safeParse(req.params);
  const bodyValidation = createWorkHistorySchema.safeParse(req.body);

  if (!idValidation.success || !bodyValidation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID or work-history information.",
      errors: bodyValidation.success ? undefined : bodyValidation.error.issues,
    });
  }

  try {
    const history = await recordClientWork(
      idValidation.data.id,
      bodyValidation.data,
      req.auth,
      req,
    );

    return res.status(201).json({
      success: true,
      message: "Work history recorded successfully.",
      data: history,
    });
  } catch (error) {
    return handleError(res, error, "Work history recording");
  }
}
export async function changeClientStatus(req, res) {
  const idValidation = clientIdSchema.safeParse(req.params);
  const bodyValidation = updateClientStatusSchema.safeParse(req.body);

  if (!idValidation.success || !bodyValidation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID or status information.",
      errors: bodyValidation.success ? undefined : bodyValidation.error.issues,
    });
  }

  try {
    const client = await updateClientStatus(
      idValidation.data.id,
      bodyValidation.data,
      req.auth,
      req,
    );

    return res.status(200).json({
      success: true,
      message:
        client.status === "INACTIVE"
          ? "Client deactivated successfully."
          : "Client reactivated successfully.",
      data: client,
    });
  } catch (error) {
    return handleError(res, error, "Client status update");
  }
}
