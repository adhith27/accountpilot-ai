import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import { prisma } from "./config/database.js";
import authRoutes from "./routes/auth.routes.js";
import employeeRoutes from "./routes/employee.routes.js";
import clientRoutes from "./routes/client.routes.js";
import documentRoutes from "./routes/document.routes.js";
import financialImportRoutes from "./routes/financial-import.routes.js";
import financialImportProcessingRoutes from "./routes/financial-import-processing.routes.js";
import financialImportHistoryRoutes from "./routes/financial-import-history.routes.js";
import financialImportLifecycleRoutes from "./routes/financial-import-lifecycle.routes.js";
const app = express();

// Security middleware
app.use(helmet());

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  }),
);

// Request parsing
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/financial-imports", financialImportRoutes);
app.use("/api/financial-imports", financialImportProcessingRoutes);
app.use("/api/financial-imports", financialImportHistoryRoutes);
app.use("/api/financial-imports", financialImportLifecycleRoutes);

// Basic health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    application: "AccountPilot AI",
    status: "running",
  });
});

// Database readiness check
app.get("/api/health/ready", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      success: true,
      application: "AccountPilot AI",
      database: "connected",
      status: "ready",
    });
  } catch (error) {
    console.error("Database readiness check failed:", error.message);

    res.status(503).json({
      success: false,
      application: "AccountPilot AI",
      database: "disconnected",
      status: "not ready",
    });
  }
});

// Server configuration
const PORT = Number(process.env.PORT || 5001);

const server = app.listen(PORT, () => {
  console.log(`AccountPilot API running on port ${PORT}`);
});

// Graceful shutdown
async function shutdown(signal) {
  console.log(`${signal} received. Shutting down AccountPilot API...`);

  server.close(async () => {
    try {
      await prisma.$disconnect();
      console.log("Database connection closed.");
      process.exit(0);
    } catch (error) {
      console.error("Error during shutdown:", error);
      process.exit(1);
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
