import { uploadFinancialImport as createFinancialImportBatch } from "../services/financial-import.service.js";

export async function uploadFinancialImportController(req, res) {
  try {
    const { clientId, sourceType } = req.body;

    const importBatch = await createFinancialImportBatch(
      req.file,
      clientId,
      sourceType,
      req.auth,
      req,
    );

    return res.status(201).json({
      success: true,
      message: "Financial CSV uploaded successfully.",
      data: importBatch,
    });
  } catch (error) {
    console.error("Financial import upload error:", error);

    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode < 500
          ? error.message
          : "Unable to upload the financial CSV. Please try again.",
    });
  }
}
