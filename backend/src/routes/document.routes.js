import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { uploadSingleDocument } from "../middleware/document-upload.middleware.js";
import {
  addDocument,
  getDocuments,
  downloadDocument,
  processDocument,
  reviewDocument,
  removeDocument,
} from "../controllers/document.controller.js";

const router = Router();

// Every document operation requires an authenticated user.
router.use(requireAuth);
router.get("/", getDocuments);
// Upload a document for an accessible client.
router.get("/:documentId/download", downloadDocument);
router.post("/", uploadSingleDocument, addDocument);
router.post("/:documentId/process", processDocument);
router.patch("/:documentId/review", reviewDocument);
router.delete("/:documentId", removeDocument);

export default router;
