
import express from "express";

// ========================================
// CONTROLLERS: ทะเบียนคำสั่ง
// ========================================

import {
    getCommandEntries,
    getCommandEntryById,
    createCommandEntry,
    updateCommandEntry,
    deleteCommandEntry
} from "../controllers/commandRegistryController.js";

// ========================================
// CONTROLLERS: ไฟล์แนบ
// ========================================

import {
    getCommandFiles,
    uploadCommandEntryFiles,
    downloadCommandFile,
    deleteCommandFile
} from "../controllers/commandRegistryFileController.js";

// ========================================
// MIDDLEWARE: อัปโหลด PDF
// ========================================

import {
    uploadCommandPdf
} from "../middleware/uploadPdf.js";

// ========================================
// MIDDLEWARE: ตรวจสอบ Token
// ========================================

import {
    authMiddleware
} from "../middleware/authMiddleware.js";


const router = express.Router();


// ========================================
// ตรวจสอบ Token ทุก API
// ========================================

router.use(authMiddleware);


// ========================================
// ROUTES: จัดการไฟล์แนบ
// ========================================

// ดาวน์โหลดไฟล์ PDF
router.get(
    "/files/:fileId/download",
    downloadCommandFile
);

// ลบไฟล์ PDF
router.delete(
    "/files/:fileId",
    deleteCommandFile
);

// ดูรายการไฟล์แนบของคำสั่ง
router.get(
    "/:id/files",
    getCommandFiles
);

// อัปโหลดไฟล์ PDF ครั้งละ 1 ไฟล์
router.post(
    "/:id/files",
    (req, res, next) => {
        uploadCommandPdf.single("file")(
            req,
            res,
            (error) => {
                if (error) {
                    return res.status(error.status || 400).json({
                        message:
                            error.message ||
                            "อัปโหลดไฟล์ไม่สำเร็จ"
                    });
                }

                next();
            }
        );
    },
    uploadCommandEntryFiles
);


// ========================================
// ROUTES: จัดการทะเบียนคำสั่ง
// ========================================

// GET: ดึงรายการทะเบียนคำสั่งทั้งหมด
router.get(
    "/",
    getCommandEntries
);

// GET: ดึงรายละเอียดทะเบียนคำสั่งตาม ID
router.get(
    "/:id",
    getCommandEntryById
);

// POST: เพิ่มทะเบียนคำสั่ง
router.post(
    "/",
    createCommandEntry
);

// PUT: แก้ไขทะเบียนคำสั่ง
router.put(
    "/:id",
    updateCommandEntry
);

// DELETE: ลบทะเบียนคำสั่งและไฟล์แนบ
router.delete(
    "/:id",
    deleteCommandEntry
);


// ========================================
// EXPORT ROUTER
// ========================================

export default router;
