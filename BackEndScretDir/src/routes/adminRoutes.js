import express from "express";

import { resetDocuments } from "../controllers/adminController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// ทุกคำขอต้องผ่าน JWT Middleware และตรวจสอบ Admin ใน Controller ซ้ำจากฐานข้อมูล
router.post(
    "/reset-documents",
    authMiddleware,
    resetDocuments
);

export default router;
