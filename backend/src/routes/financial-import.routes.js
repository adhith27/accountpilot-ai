import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";

import { uploadFinancialImport as uploadCsv } from "../middleware/financial-import.middleware.js";

import { uploadFinancialImportController } from "../controllers/financial-import.controller.js";

const router = Router();

// Require authentication before accepting file uploads.
router.use(requireAuth);

// Upload a financial CSV file.
router.post("/", uploadCsv, uploadFinancialImportController);

export default router;
