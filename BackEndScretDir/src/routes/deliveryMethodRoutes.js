import express from "express";

import {
    getDeliveryMethods,
    getDeliveryMethodById,
    createDeliveryMethod,
    updateDeliveryMethod,
    deleteDeliveryMethod,
    restoreDeliveryMethod
} from "../controllers/deliveryMethodController.js";

const router = express.Router();

router.get("/", getDeliveryMethods);

router.get("/:id", getDeliveryMethodById);

router.post("/", createDeliveryMethod);

router.put("/:id", updateDeliveryMethod);

router.delete("/:id", deleteDeliveryMethod);

router.patch("/:id/restore", restoreDeliveryMethod);

export default router;