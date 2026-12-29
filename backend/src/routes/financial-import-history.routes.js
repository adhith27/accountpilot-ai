import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";

import {
  listFinancialImportsController,
  getFinancialImportDetailsController,
} from "../controllers/financial-import-history.controller.js";

const router = Router();

// Protect all financial import history endpoints.
router.use(requireAuth);

// List financial imports with pagination and filters.
router.get("/", listFinancialImportsController);

// Retrieve details of a specific import batch.
router.get("/:batchId", getFinancialImportDetailsController);

export default router;
