
import express from "express";

import {
    createPrescription,
    getPrescriptions,
    getPrescriptionById,
    updatePrescription,
    deletePrescription
} from "../controllers/prescriptionController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get(
    "/",
    authorize("admin", "doctor", "patient"),
    getPrescriptions
);

router.get(
    "/:id",
    authorize("admin", "doctor", "patient"),
    getPrescriptionById
);

router.post(
    "/",
    authorize("admin", "doctor"),
    createPrescription
);

router.put(
    "/:id",
    authorize("admin", "doctor"),
    updatePrescription
);

router.delete(
    "/:id",
    authorize("admin"),
    deletePrescription
);

export default router;
