import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

import {
  addEmployee,
  getEmployees,
  updateEmployeeRole,
  deleteEmployee,
  getEmployeeWorkHistoryDetails,
} from "../controllers/employee.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", requireRole("OWNER", "ADMIN"), getEmployees);

router.get(
  "/:id/work-history",
  requireRole("OWNER", "ADMIN"),
  getEmployeeWorkHistoryDetails,
);

router.post("/", requireRole("OWNER", "ADMIN"), addEmployee);

router.patch("/:id/role", requireRole("OWNER", "ADMIN"), updateEmployeeRole);

router.delete("/:id", requireRole("OWNER", "ADMIN"), deleteEmployee);

export default router;
