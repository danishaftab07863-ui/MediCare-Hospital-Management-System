
import express from "express";

import {
    getDoctors,
    getAllDoctorsForAdmin,
    getDoctorById,
    createDoctor,
    updateDoctor,
    deleteDoctor
} from "../controllers/doctorController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Public: Patients can see only available doctors
router.get("/", getDoctors);

// Admin: See all active doctor accounts,
// including available and unavailable doctors
router.get(
    "/admin/all",
    protect,
    authorize("admin"),
    getAllDoctorsForAdmin
);

// Get single doctor
router.get("/:id", getDoctorById);

// Add doctor (Admin only)
router.post(
    "/",
    protect,
    authorize("admin"),
    createDoctor
);

// Update doctor (Admin only)
router.put(
    "/:id",
    protect,
    authorize("admin"),
    updateDoctor
);

// Deactivate doctor (Admin only)
router.delete(
    "/:id",
    protect,
    authorize("admin"),
    deleteDoctor
);

export default router;
