
import express from "express";

import {
    createBill,
    getBills,
    updateBillStatus,
    deleteBill
} from "../controllers/billController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get(
    "/",
    authorize("admin", "patient"),
    getBills
);

router.post(
    "/",
    authorize("admin"),
    createBill
);

router.patch(
    "/:id/status",
    authorize("admin"),
    updateBillStatus
);

router.delete(
    "/:id",
    authorize("admin"),
    deleteBill
);

export default router;
