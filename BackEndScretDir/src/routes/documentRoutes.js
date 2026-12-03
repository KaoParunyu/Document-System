import express from "express";

import {
    getDocuments,
    getDocumentById,
    createDocument,
    updateDocument,
    changeRegistrationNumber,
    openDocumentFile,
    updateDocumentAction,
    deleteDocument,
    getNextRegistrationNumber
} from "../controllers/documentController.js";

import uploadPdf from "../middleware/uploadPdf.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// ============================================================
// DOCUMENT ROUTES
//
// ทุก Route ต้องผ่าน authMiddleware
// เพื่อให้เฉพาะผู้ใช้ที่ล็อกอินแล้วเรียกใช้งานได้
// ============================================================


// ============================================================
// GET NEXT REGISTRATION NUMBER
//
// GET /api/documents/next-registration-number
// ============================================================

router.get(
    "/next-registration-number",
    authMiddleware,
    getNextRegistrationNumber
);


// ============================================================
// GET ALL DOCUMENTS
//
// GET /api/documents
// ============================================================

router.get(
    "/",
    authMiddleware,
    getDocuments
);


// ============================================================
// GET DOCUMENT BY ID
//
// GET /api/documents/:id
// ============================================================

router.get(
    "/:id",
    authMiddleware,
    getDocumentById
);


// ============================================================
// CREATE DOCUMENT
//
// POST /api/documents
//
// PDF field name = file
// ============================================================

router.post(
    "/",
    authMiddleware,
    uploadPdf.single("file"),
    createDocument
);


// ============================================================
// UPDATE DOCUMENT
//
// PUT /api/documents/:id
//
// PDF field name = file
// ============================================================

router.put(
    "/:id",
    authMiddleware,
    uploadPdf.single("file"),
    updateDocument
);


// ============================================================
// CHANGE REGISTRATION NUMBER
//
// PUT /api/documents/:id/registration-number
// ============================================================

router.put(
    "/:id/registration-number",
    authMiddleware,
    changeRegistrationNumber
);


// ============================================================
// OPEN DOCUMENT PDF
//
// GET /api/documents/:id/file
//
// ต้องผ่านการตรวจสอบ:
// 1. ผู้ใช้ล็อกอินแล้ว
// 2. ผู้ใช้มีสิทธิ์เข้าถึงเอกสาร
// 3. เป็นแผนกปลายทางที่ได้รับเอกสาร
// 4. dispatch status ต้องเป็น received
//
// pending และ recalled เปิด PDF ไม่ได้
// ============================================================

router.get(
    "/:id/file",
    authMiddleware,
    openDocumentFile
);


// ============================================================
// UPDATE DOCUMENT ACTION
//
// PATCH /api/documents/:id/action
// ============================================================

router.patch(
    "/:id/action",
    authMiddleware,
    updateDocumentAction
);


// ============================================================
// SOFT DELETE DOCUMENT
//
// DELETE /api/documents/:id
// ============================================================

router.delete(
    "/:id",
    authMiddleware,
    deleteDocument
);


export default router;