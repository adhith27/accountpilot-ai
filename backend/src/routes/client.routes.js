import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

import {
  addClient,
  getClients,
  getClientDetails,
  editClient,
  assignClientToEmployee,
  addClientWorkHistory,
  changeClientStatus,
} from "../controllers/client.controller.js";

const router = Router();

// All client routes require a valid authenticated session.
router.use(requireAuth);

// Read access, with accountant assignment filtering in the service.
router.get("/", getClients);
router.get("/:id", getClientDetails);

// Only firm owners and admins can register or edit clients.
router.post("/", requireRole("OWNER", "ADMIN"), addClient);
router.patch("/:id", requireRole("OWNER", "ADMIN"), editClient);
router.patch("/:id/status", requireRole("OWNER", "ADMIN"), changeClientStatus);

// Only owners and admins can assign employees.
router.post(
  "/:id/assign",
  requireRole("OWNER", "ADMIN"),
  assignClientToEmployee,
);
// Authenticated employees can record work for eligible clients.
router.post("/:id/work-history", addClientWorkHistory);

export default router;
