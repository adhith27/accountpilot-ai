import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";

import { processFinancialImportController } from "../controllers/financial-import-processing.controller.js";

const router = Router();

// Protect all financial processing endpoints.
router.use(requireAuth);

// Process a specific financial import batch.
router.post("/:batchId/process", processFinancialImportController);

export default router;
