
import express from "express";

import {
    getAllAuditLogs,
    getAuditLogsByDocument,
    deleteAllAuditLogs
} from "../controllers/auditLogController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// ตรวจสอบสิทธิ์ Admin
const requireAdmin = (req, res, next) => {
    const role = String(req.user?.role || "")
        .trim()
        .toLowerCase();

    if (role !== "admin") {
        return res.status(403).json({
            message: "ไม่มีสิทธิ์ดำเนินการนี้"
        });
    }

    next();
};

// GET /api/audit-logs
router.get(
    "/",
    requireAdmin,
    getAllAuditLogs
);

// DELETE /api/audit-logs
router.delete(
    "/",
    requireAdmin,
    deleteAllAuditLogs
);

// GET /api/audit-logs/document/:documentId
// คง API เดิมไว้
router.get(
    "/document/:documentId",
    getAuditLogsByDocument
);

export default router;
