import {
  listFinancialImports,
  getFinancialImportDetails,
} from "../services/financial-import-history.service.js";

// GET /api/financial-imports
export async function listFinancialImportsController(req, res) {
  try {
    const result = await listFinancialImports(req.auth, req.query);

    return res.status(200).json({
      success: true,
      message: "Financial import history retrieved successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Financial import history error:", error);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode < 500
          ? error.message
          : "Unable to retrieve financial import history.",
    });
  }
}

// GET /api/financial-imports/:batchId
export async function getFinancialImportDetailsController(req, res) {
  try {
    const { batchId } = req.params;

    const result = await getFinancialImportDetails(batchId, req.auth);

    return res.status(200).json({
      success: true,
      message: "Financial import details retrieved successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Financial import details error:", error);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode < 500
          ? error.message
          : "Unable to retrieve financial import details.",
    });
  }
}
