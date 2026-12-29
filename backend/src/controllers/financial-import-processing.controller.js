import { processFinancialImport } from "../services/financial-import-processing.service.js";

export async function processFinancialImportController(req, res) {
  try {
    const { batchId } = req.params;

    const result = await processFinancialImport(batchId, req.auth);

    return res.status(200).json({
      success: true,
      message: "Financial import processed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Financial import processing error:", error);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode < 500
          ? error.message
          : "Unable to process the financial import. Please try again.",
    });
  }
}
