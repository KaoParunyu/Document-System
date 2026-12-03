import express from "express";

import {
    getDocumentDepartments,
    getDepartmentsByDocument,
    sendDocumentToDepartment,
    receiveDocument,
    getDocumentsForDepartment,
    recallDocument,
} from "../controllers/documentDepartmentController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// ============================================================
// ตรวจสอบ JWT ก่อนเข้าใช้งานทุก Endpoint
// ============================================================

router.use(authMiddleware);

// ============================================================
// GET /api/document-departments
// ดูรายการเอกสารที่ส่งไปแต่ละหน่วยงาน
// ============================================================

router.get(
    "/",
    getDocumentDepartments
);

// ============================================================
// GET /api/document-departments/inbox
// กล่องรับเอกสารของแผนกที่กำลัง Login
// ============================================================

router.get(
    "/inbox",
    getDocumentsForDepartment
);

// รองรับ URL เดิม
router.get(
    "/for-department",
    getDocumentsForDepartment
);

// ============================================================
// GET /api/document-departments/document/:documentId
// ดูประวัติการส่งต่อเอกสารแต่ละฉบับ
// ============================================================

router.get(
    "/document/:documentId",
    getDepartmentsByDocument
);

// ============================================================
// POST /api/document-departments
// ส่งเอกสารไปยังแผนกปลายทาง
// ============================================================

router.post(
    "/",
    sendDocumentToDepartment
);

// ============================================================
// PATCH /api/document-departments/:id/receive
// ยืนยันรับเอกสาร
// ============================================================

router.patch(
    "/:id/receive",
    receiveDocument
);

// รองรับ Frontend เดิมที่ใช้ PUT
router.put(
    "/:id/receive",
    receiveDocument
);

// ============================================================
// PATCH /api/document-departments/:id/recall
// ดึงเอกสารกลับ
// ============================================================

router.patch(
    "/:id/recall",
    recallDocument
);

export default router;