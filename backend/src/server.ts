
import express from "express";
import helmet from "helmet";
import cors from "cors";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    application: "AccountPilot AI",
    status: "running",
  });
});

const PORT = Number(process.env.PORT || 5000);

app.listen(PORT, () => {
  console.log(`AccountPilot API running on port ${PORT}`);
});
