
import "./config/env.js";

import express from "express";
import cors from "cors";

import pool from "./config/db.js";

// Routes ระบบเอกสารเดิม
import departmentRoutes from "./routes/departmentRoutes.js";
import organizationRoutes from "./routes/organizationRoutes.js";
import documentTypeRoutes from "./routes/documentTypeRoutes.js";
import deliveryMethodRoutes from "./routes/deliveryMethodRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import documentDepartmentRoutes from "./routes/documentDepartmentRoutes.js";
import auditLogRoutes from "./routes/auditLogRoutes.js";
import commandRegistryRoutes from "./routes/commandRegistryRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

const app = express();

// ========================================
// MIDDLEWARE
// ========================================

// อนุญาต CORS สำหรับช่วงพัฒนา
// เมื่อขึ้น Server จริงค่อยกำหนด Origin ของ Frontend
app.use(cors());

app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// ========================================
// ROUTES ระบบเอกสารเดิม
// ========================================

app.use("/api/departments", departmentRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/document-types", documentTypeRoutes);
app.use("/api/delivery-methods", deliveryMethodRoutes);
app.use("/api/users", userRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/document-departments", documentDepartmentRoutes);
app.use("/api/audit-logs", auditLogRoutes);
app.use("/api/command-registry", commandRegistryRoutes);

// Admin: รีเซ็ตเฉพาะข้อมูลระบบเอกสาร
// ไม่กระทบ command_registry
app.use("/api/admin", adminRoutes);

// ========================================
// HEALTH CHECK
// ========================================

app.get("/", (req, res) => {
  res.json({
    message: "Backend Running",
  });
});

// ========================================
// DATABASE TEST
// ========================================

app.get("/test-db", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      message: "Database Connected",
      time: result.rows[0].now,
    });
  } catch (err) {
    console.error("Database Error:", err.message);

    res.status(503).json({
      message: "Database Connection Failed",
    });
  }
});

// ========================================
// 404 HANDLER
// ========================================

app.use((req, res) => {
  res.status(404).json({
    message: "API endpoint not found",
  });
});

// ========================================
// GLOBAL ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {
  console.error("Server Error:", err.message);

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.status || err.statusCode || 500;

  res.status(statusCode).json({
    message:
      statusCode >= 500
        ? "Internal Server Error"
        : err.message,
  });
});

// ========================================
// START SERVER
// ========================================

const PORT = Number(process.env.PORT || 3000);

// ไม่กำหนด HOST เพื่อใช้ค่าเริ่มต้นของ Node.js
// เมื่อถึงเวลาติดตั้งจริง ค่อยตรวจสอบ Network Configuration
const server = app.listen(PORT, () => {
  console.log("--------------------------------");
  console.log("Document Management Backend");
  console.log(`Server Running Port ${PORT}`);
  console.log("--------------------------------");
});

// ========================================
// GRACEFUL SHUTDOWN
// ========================================

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`\n${signal} received. Shutting down...`);

  server.close(async (err) => {
    if (err) {
      console.error("HTTP Server Shutdown Error:", err.message);
      process.exitCode = 1;
    }

    try {
      await pool.end();
      console.log("PostgreSQL Pool Closed");
    } catch (poolError) {
      console.error("Database Shutdown Error:", poolError.message);
      process.exitCode = 1;
    }

    console.log("Server Shutdown Complete");
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
