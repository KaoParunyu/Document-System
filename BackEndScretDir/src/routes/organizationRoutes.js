import express from "express";

import {
  getOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  deleteOrganization,
  restoreOrganization,
} from "../controllers/organizationController.js";

const router = express.Router();

// GET /api/organizations
// ดึงรายการหน่วยงานที่เปิดใช้งาน
router.get("/", getOrganizations);

// POST /api/organizations
// เพิ่มหน่วยงานใหม่ (รองรับส่งเฉพาะ organization_name)
router.post("/", createOrganization);

// GET /api/organizations/:id
router.get("/:id", getOrganizationById);

// PUT /api/organizations/:id
router.put("/:id", updateOrganization);

// DELETE /api/organizations/:id
// Soft delete โดยตั้ง is_active = FALSE
router.delete("/:id", deleteOrganization);

// PATCH /api/organizations/:id/restore
router.patch("/:id/restore", restoreOrganization);

export default router;
