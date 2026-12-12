import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

import {
  addClient,
  getClients,
  getClientDetails,
  editClient,
  assignClientToEmployee,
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

// Only owners and admins can assign employees.
router.post(
  "/:id/assign",
  requireRole("OWNER", "ADMIN"),
  assignClientToEmployee,
);

export default router;
