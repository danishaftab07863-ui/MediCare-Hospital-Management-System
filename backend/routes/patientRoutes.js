
import express from "express";

import {
    createPatient,
    getPatients,
    getPatientById,
    getPatientMedicalHistory,
    updatePatient,
    deactivatePatient
} from "../controllers/patientController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, authorize("admin"));

// Add patient or reactivate existing patient
router.post("/", createPatient);

// Get all patients
router.get("/", getPatients);

// Get patient's complete medical history
router.get("/:id/medical-history", getPatientMedicalHistory);

// Get one patient
router.get("/:id", getPatientById);

// Update patient
router.put("/:id", updatePatient);

// Deactivate patient
router.patch("/:id/deactivate", deactivatePatient);

export default router;
