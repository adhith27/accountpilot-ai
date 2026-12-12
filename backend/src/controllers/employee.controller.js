import {
  createEmployeeSchema,
  updateEmployeeRoleSchema,
  employeeIdSchema,
} from "../validators/employee.validator.js";

import {
  createEmployee,
  listEmployees,
  changeEmployeeRole,
  removeEmployee,
  getEmployeeWorkHistory,
} from "../services/employee.service.js";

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
    message: "Unable to complete the employee operation.",
  });
}

export async function addEmployee(req, res) {
  const validation = createEmployeeSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid employee information.",
      errors: validation.error.issues,
    });
  }

  try {
    const result = await createEmployee(validation.data, req.auth, req);

    return res.status(201).json({
      success: true,
      message: "Employee added successfully.",
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Employee creation");
  }
}

export async function getEmployees(req, res) {
  try {
    const employees = await listEmployees(req.auth.firmId);

    return res.status(200).json({
      success: true,
      count: employees.length,
      data: employees,
    });
  } catch (error) {
    return handleError(res, error, "Employee listing");
  }
}

export async function updateEmployeeRole(req, res) {
  const idValidation = employeeIdSchema.safeParse(req.params);
  const bodyValidation = updateEmployeeRoleSchema.safeParse(req.body);

  if (!idValidation.success || !bodyValidation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid employee ID or role.",
    });
  }

  try {
    const employee = await changeEmployeeRole(
      idValidation.data.id,
      bodyValidation.data.role,
      req.auth,
      req,
    );

    return res.status(200).json({
      success: true,
      message: "Employee role updated successfully.",
      data: employee,
    });
  } catch (error) {
    return handleError(res, error, "Employee role update");
  }
}

export async function deleteEmployee(req, res) {
  const validation = employeeIdSchema.safeParse(req.params);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid employee ID.",
    });
  }

  try {
    await removeEmployee(validation.data.id, req.auth, req);

    return res.status(200).json({
      success: true,
      message: "Employee removed from this firm successfully.",
    });
  } catch (error) {
    return handleError(res, error, "Employee removal");
  }
}

export async function getEmployeeWorkHistoryDetails(req, res) {
  const validation = employeeIdSchema.safeParse(req.params);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid employee ID.",
    });
  }

  try {
    const result = await getEmployeeWorkHistory(
      validation.data.id,
      req.auth.firmId,
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return handleError(res, error, "Employee work-history retrieval");
  }
}
