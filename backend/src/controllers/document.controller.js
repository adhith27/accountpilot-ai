import {
  uploadDocument,
  listDocuments,
  getDocumentForDownload,
  processDocumentWithOcr,
  reviewDocumentClassification,
  deleteDocument,
} from "../services/document.service.js";

function handleError(res, error) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Document upload failed:", error);

  return res.status(500).json({
    success: false,
    message: "Unable to upload the document.",
  });
}

export async function addDocument(req, res) {
  try {
    const { clientId, documentType } = req.body;

    const document = await uploadDocument(
      req.file,
      clientId,
      documentType,
      req.auth,
      req,
    );

    return res.status(201).json({
      success: true,
      message: "Document uploaded successfully.",
      data: document,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
export async function getDocuments(req, res) {
  try {
    const { clientId } = req.query;

    const documents = await listDocuments(req.auth, clientId || null);

    return res.status(200).json({
      success: true,
      message: "Documents retrieved successfully.",
      count: documents.length,
      data: documents,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function downloadDocument(req, res) {
  try {
    const document = await getDocumentForDownload(
      req.params.documentId,
      req.auth,
    );

    res.type(document.mimeType);

    return res.download(document.absolutePath, document.fileName, (error) => {
      if (!error || res.headersSent) {
        return;
      }

      if (error.code === "ENOENT") {
        return res.status(404).json({
          success: false,
          message: "Document file not found in storage.",
        });
      }

      console.error("Document download failed:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to download document.",
      });
    });
  } catch (error) {
    return handleError(res, error);
  }
}
export async function processDocument(req, res) {
  try {
    const document = await processDocumentWithOcr(
      req.params.documentId,
      req.auth,
    );

    return res.status(200).json({
      success: true,
      message: "Document OCR processing completed.",
      data: document,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function reviewDocument(req, res) {
  try {
    const { finalDocumentType } = req.body;

    const document = await reviewDocumentClassification(
      req.params.documentId,
      finalDocumentType,
      req.auth,
      req,
    );

    return res.status(200).json({
      success: true,
      message: "Document classification reviewed successfully.",
      data: document,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
export async function removeDocument(req, res) {
  try {
    const { reason } = req.body || {};

    const result = await deleteDocument(
      req.params.documentId,
      reason,
      req.auth,
      req,
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
