import express from "express";

import {
    getDocumentTypes,
    getDocumentTypeById,
    createDocumentType,
    updateDocumentType,
    deleteDocumentType,
    restoreDocumentType
} from "../controllers/documentTypeController.js";

const router = express.Router();

router.get("/", getDocumentTypes);

router.get("/:id", getDocumentTypeById);

router.post("/", createDocumentType);

router.put("/:id", updateDocumentType);

router.delete("/:id", deleteDocumentType);

router.patch("/:id/restore", restoreDocumentType);

export default router;