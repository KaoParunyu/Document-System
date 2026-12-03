import "./env.js";
import { Pool } from "pg";

console.log("DB_USER =", process.env.DB_USER);
console.log("DB_PASSWORD =", process.env.DB_PASSWORD);

const requiredEnv = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const dbPort = Number(process.env.DB_PORT);

if (!Number.isInteger(dbPort) || dbPort <= 0 || dbPort > 65535) {
  throw new Error("Invalid DB_PORT");
}

// ========================================
// CONNECTION POOL
// ========================================

const pool = new Pool({
  host: process.env.DB_HOST,
  port: dbPort,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,

  // จำนวน Connection สูงสุดต่อ Backend process
  max: 20,

  // เวลารอ Connection ก่อน Timeout
  connectionTimeoutMillis: 5000,

  // ปิด Connection ที่ไม่ได้ใช้งานหลังเวลาที่กำหนด
  idleTimeoutMillis: 30000,

  // อายุสูงสุดของ Connection
  maxLifetimeSeconds: 1800,

  // ตั้งชื่อ Application ใน PostgreSQL
  application_name: "document-management-system",
});

// ========================================
// POOL ERROR HANDLER
// ========================================

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

export default pool;