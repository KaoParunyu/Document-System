
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

// ========================================
// ฟังก์ชันสร้าง PDF Upload
// ========================================

const createPdfUploader = (uploadDir) => {
    fs.mkdirSync(uploadDir, { recursive: true });

    const storage = multer.diskStorage({
        destination: (_req, _file, cb) => {
            cb(null, uploadDir);
        },

        filename: (_req, _file, cb) => {
            const filename = `${Date.now()}-${crypto.randomUUID()}.pdf`;
            cb(null, filename);
        },
    });

    return multer({
        storage,

        limits: {
            fileSize: 10 * 1024 * 1024,
            files: 1,
        },

        fileFilter: (_req, file, cb) => {
            const isPdf =
                path.extname(file.originalname).toLowerCase() === ".pdf" &&
                file.mimetype === "application/pdf";

            if (!isPdf) {
                const error = new Error(
                    "กรุณาอัปโหลดไฟล์ PDF เท่านั้น"
                );

                error.status = 400;

                return cb(error);
            }

            cb(null, true);
        },
    });
};

// ========================================
// โฟลเดอร์ระบบเอกสารเดิม
// ========================================

const documentUploadDir = path.resolve("uploads/documents");

// คงตัวเดิมไว้เพื่อไม่ให้ระบบเดิมเสีย
const uploadPdf = createPdfUploader(documentUploadDir);

// ========================================
// โฟลเดอร์ระบบทะเบียนคำสั่ง
// ========================================

export const commandRegistryUploadDir = path.resolve(
    "uploads/command-registry"
);

export const uploadCommandPdf = createPdfUploader(
    commandRegistryUploadDir
);

// ========================================
// Default Export สำหรับระบบเดิม
// ========================================

export default uploadPdf;
