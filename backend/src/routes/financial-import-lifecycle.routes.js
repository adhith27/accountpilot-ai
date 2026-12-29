import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";

import {
  cancelFinancialImportController,
  voidFinancialImportController,
} from "../controllers/financial-import-lifecycle.controller.js";

const router = Router();

router.use(requireAuth);

// Cancel an uploaded import that has not started processing.
router.post("/:batchId/cancel", cancelFinancialImportController);

// Void an imported batch with a mandatory reason.
router.post("/:batchId/void", voidFinancialImportController);

export default router;
