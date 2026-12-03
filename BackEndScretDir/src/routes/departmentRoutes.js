import express from "express";

import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  restoreDepartment
} from "../controllers/departmentController.js";

const router = express.Router();

router.get("/", getDepartments);

router.post("/", createDepartment);

router.put("/:id", updateDepartment);

router.delete("/:id", deleteDepartment);

router.patch("/:id/restore", restoreDepartment);

export default router;