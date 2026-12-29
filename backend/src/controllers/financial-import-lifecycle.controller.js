import {
  cancelFinancialImport,
  voidFinancialImport,
} from "../services/financial-import-lifecycle.service.js";

export async function cancelFinancialImportController(req, res) {
  try {
    const result = await cancelFinancialImport(
      req.params.batchId,
      req.auth,
      req.ip,
    );

    return res.status(200).json({
      success: true,
      message: "Financial import cancelled successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Financial import cancellation error:", error);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode < 500
          ? error.message
          : "Unable to cancel the financial import. Please try again.",
    });
  }
}

export async function voidFinancialImportController(req, res) {
  try {
    const result = await voidFinancialImport(
      req.params.batchId,
      req.body?.reason,
      req.auth,
      req.ip,
    );

    return res.status(200).json({
      success: true,
      message: "Financial import voided successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Financial import voiding error:", error);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode < 500
          ? error.message
          : "Unable to void the financial import. Please try again.",
    });
  }
}
