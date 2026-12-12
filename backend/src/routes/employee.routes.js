import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

import {
  addEmployee,
  getEmployees,
  updateEmployeeRole,
  deleteEmployee,
} from "../controllers/employee.controller.js";

const router = Router();

// Every employee-management endpoint requires authentication.
router.use(requireAuth);

// Owner and admin can view and manage employees,
// subject to additional checks inside the service.
router.get("/", requireRole("OWNER", "ADMIN"), getEmployees);

router.post("/", requireRole("OWNER", "ADMIN"), addEmployee);

router.patch("/:id/role", requireRole("OWNER", "ADMIN"), updateEmployeeRole);

router.delete("/:id", requireRole("OWNER", "ADMIN"), deleteEmployee);

export default router;
