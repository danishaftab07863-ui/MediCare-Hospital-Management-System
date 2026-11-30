
import express from "express";

import {
    createAppointment,
    getAppointments,
    updateAppointmentStatus,
    deleteAppointment
} from "../controllers/appointmentController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// Patient: Book appointment
router.post(
    "/",
    authorize("patient"),
    createAppointment
);

// Admin, Doctor, Patient: View appointments
router.get(
    "/",
    authorize("admin", "doctor", "patient"),
    getAppointments
);

// Admin, Doctor: Update appointment status
router.patch(
    "/:id/status",
    authorize("admin", "doctor"),
    updateAppointmentStatus
);

// Admin only: Delete appointment
router.delete(
    "/:id",
    authorize("admin"),
    deleteAppointment
);

export default router;
