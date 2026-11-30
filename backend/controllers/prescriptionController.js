
import mongoose from "mongoose";

import Prescription from "../models/Prescription.js";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";

import {
    createNotification
} from "./notificationController.js";

import {
    sendEmail
} from "../utils/emailService.js";

// Notification errors should not interrupt prescription operations.
const sendNotificationSafely = async (notificationData) => {
    try {
        await createNotification(notificationData);
    } catch (error) {
        console.error(
            "Prescription notification failed:",
            error.message
        );
    }
};

// Format date in Indian timezone.
const formatPrescriptionDate = (date) => {
    if (!date) return "Not specified";

    return new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
};

// Prepare prescription email content.
const createPrescriptionEmailMessage = ({
    patientName,
    doctorName,
    prescription
}) => {
    const medicineDetails = prescription.medicines
        .map((medicine, index) => {
            return [
                `${index + 1}. ${medicine.name}`,
                `Dosage: ${medicine.dosage}`,
                `Frequency: ${medicine.frequency}`,
                `Duration: ${medicine.duration}`,
                medicine.instructions
                    ? `Medicine Instructions: ${medicine.instructions}`
                    : ""
            ]
                .filter(Boolean)
                .join("\n");
        })
        .join("\n\n");

    return `
Hello ${patientName || "Patient"},

Your prescription has been ${prescription.updatedAt && prescription.updatedAt.getTime() !== prescription.createdAt.getTime() ? "updated" : "created"} successfully.

PRESCRIPTION DETAILS
----------------------------

Patient: ${patientName || "Patient"}
Doctor: Dr. ${doctorName || "Your Doctor"}
Prescription Date: ${formatPrescriptionDate(prescription.createdAt)}

Diagnosis:
${prescription.diagnosis}

Medicines:
${medicineDetails}

General Instructions:
${prescription.instructions || "No additional instructions"}

Follow-up Date:
${prescription.followUpDate
            ? formatPrescriptionDate(prescription.followUpDate)
            : "Not specified"}

----------------------------

You can log in to your MediCare account to view your prescription.

Thank you,
MediCare Hospital Management System

Note: Please follow the instructions provided by your doctor.
`;
};

// Email errors should not interrupt prescription operations.
const sendPrescriptionEmailSafely = async ({
    patient,
    doctorName,
    prescription,
    isUpdate = false
}) => {
    try {
        if (!patient?.email) {
            console.log(
                "Prescription email skipped: Patient email not available."
            );
            return;
        }

        const message = createPrescriptionEmailMessage({
            patientName: patient.name,
            doctorName,
            prescription
        });

        await sendEmail({
            to: patient.email,
            subject: isUpdate
                ? "Your Prescription Has Been Updated - MediCare"
                : "Your New Prescription - MediCare",
            title: isUpdate
                ? "Prescription Updated"
                : "New Prescription Available",
            message
        });

    } catch (error) {
        console.error(
            "Prescription email failed:",
            error.message
        );
    }
};

// Create prescription
export const createPrescription = async (req, res, next) => {
    try {
        const {
            appointment: appointmentId,
            diagnosis,
            medicines,
            instructions,
            followUpDate
        } = req.body;

        if (
            !appointmentId ||
            !mongoose.isValidObjectId(appointmentId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid appointment"
            });
        }

        if (
            typeof diagnosis !== "string" ||
            !diagnosis.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Diagnosis is required"
            });
        }

        if (
            !Array.isArray(medicines) ||
            medicines.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Add at least one medicine"
            });
        }

        const validMedicines = medicines.every((medicine) =>
            medicine &&
            typeof medicine.name === "string" &&
            medicine.name.trim() &&
            typeof medicine.dosage === "string" &&
            medicine.dosage.trim() &&
            typeof medicine.frequency === "string" &&
            medicine.frequency.trim() &&
            typeof medicine.duration === "string" &&
            medicine.duration.trim()
        );

        if (!validMedicines) {
            return res.status(400).json({
                success: false,
                message: "Complete all required medicine fields"
            });
        }

        const appointment = await Appointment.findById(
            appointmentId
        );

        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: "Appointment not found"
            });
        }

        if (appointment.status === "Cancelled") {
            return res.status(400).json({
                success: false,
                message: "Cannot create prescription for a cancelled appointment"
            });
        }

        // Only assigned doctor or admin can create prescription.
        if (req.user.role === "doctor") {
            const doctor = await Doctor.findOne({
                user: req.user._id
            });

            if (
                !doctor ||
                appointment.doctor.toString() !==
                doctor._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "You can only prescribe for your own appointments"
                });
            }
        }

        const patient = await User.findOne({
            _id: appointment.patient,
            role: "patient",
            isActive: true,
            isDeleted: { $ne: true }
        });

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient account is not active"
            });
        }

        const doctorProfile = await Doctor.findById(
            appointment.doctor
        ).populate("user", "name");

        if (!doctorProfile) {
            return res.status(404).json({
                success: false,
                message: "Doctor profile not found"
            });
        }

        const existing = await Prescription.findOne({
            appointment: appointment._id
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "A prescription already exists for this appointment"
            });
        }

        const prescription = await Prescription.create({
            appointment: appointment._id,
            patient: appointment.patient,
            doctor: appointment.doctor,
            diagnosis: diagnosis.trim(),
            medicines: medicines.map((medicine) => ({
                name: medicine.name.trim(),
                dosage: medicine.dosage.trim(),
                frequency: medicine.frequency.trim(),
                duration: medicine.duration.trim(),
                instructions: String(
                    medicine.instructions || ""
                ).trim()
            })),
            instructions: String(instructions || "").trim(),
            followUpDate: followUpDate || null
        });

        const populated = await Prescription.findById(
            prescription._id
        )
            .populate("patient", "name email phone")
            .populate({
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            })
            .populate(
                "appointment",
                "appointmentDate status reason"
            );

        // Notify patient about the new prescription.
        await sendNotificationSafely({
            recipient: patient._id,
            type: "prescription",
            title: "New Prescription Available",
            message: `Dr. ${doctorProfile.user?.name || "Your doctor"} has added a new prescription for you.`,
            link: "/prescriptions"
        });

        // Send prescription email to patient.
        await sendPrescriptionEmailSafely({
            patient,
            doctorName: doctorProfile.user?.name,
            prescription
        });

        return res.status(201).json({
            success: true,
            message: "Prescription created successfully",
            prescription: populated
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A prescription already exists for this appointment"
            });
        }

        next(error);
    }
};

// Get prescriptions according to user role
export const getPrescriptions = async (req, res, next) => {
    try {
        let filter = {};

        if (req.user.role === "patient") {
            filter.patient = req.user._id;
        }

        if (req.user.role === "doctor") {
            const doctor = await Doctor.findOne({
                user: req.user._id
            });

            if (!doctor) {
                return res.status(404).json({
                    success: false,
                    message: "Doctor profile not found"
                });
            }

            filter.doctor = doctor._id;
        }

        const prescriptions = await Prescription.find(filter)
            .populate("patient", "name email phone")
            .populate({
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            })
            .populate(
                "appointment",
                "appointmentDate status reason"
            )
            .sort({ createdAt: -1 });

        return res.json({
            success: true,
            count: prescriptions.length,
            prescriptions
        });

    } catch (error) {
        next(error);
    }
};

// Get single prescription
export const getPrescriptionById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid prescription ID"
            });
        }

        const prescription = await Prescription.findById(id)
            .populate("patient", "name email phone")
            .populate({
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            })
            .populate(
                "appointment",
                "appointmentDate status reason"
            );

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: "Prescription not found"
            });
        }

        if (
            req.user.role === "patient" &&
            prescription.patient._id.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }

        if (req.user.role === "doctor") {
            const doctor = await Doctor.findOne({
                user: req.user._id
            });

            if (
                !doctor ||
                prescription.doctor._id.toString() !==
                doctor._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Access denied"
                });
            }
        }

        return res.json({
            success: true,
            prescription
        });

    } catch (error) {
        next(error);
    }
};

// Update prescription - assigned doctor or admin
export const updatePrescription = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid prescription ID"
            });
        }

        const prescription = await Prescription.findById(id);

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: "Prescription not found"
            });
        }

        if (req.user.role === "doctor") {
            const doctor = await Doctor.findOne({
                user: req.user._id
            });

            if (
                !doctor ||
                prescription.doctor.toString() !==
                doctor._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "You can only update your own prescriptions"
                });
            }
        }

        const {
            diagnosis,
            medicines,
            instructions,
            followUpDate
        } = req.body;

        if (diagnosis !== undefined) {
            if (
                typeof diagnosis !== "string" ||
                !diagnosis.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Diagnosis cannot be empty"
                });
            }

            prescription.diagnosis = diagnosis
                .trim()
                .slice(0, 1000);
        }

        if (medicines !== undefined) {
            if (
                !Array.isArray(medicines) ||
                medicines.length === 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "At least one medicine is required"
                });
            }

            const validMedicines = medicines.every(
                (medicine) =>
                    medicine &&
                    typeof medicine.name === "string" &&
                    medicine.name.trim() &&
                    typeof medicine.dosage === "string" &&
                    medicine.dosage.trim() &&
                    typeof medicine.frequency === "string" &&
                    medicine.frequency.trim() &&
                    typeof medicine.duration === "string" &&
                    medicine.duration.trim()
            );

            if (!validMedicines) {
                return res.status(400).json({
                    success: false,
                    message: "Complete all required medicine fields"
                });
            }

            prescription.medicines = medicines.map(
                (medicine) => ({
                    name: medicine.name.trim(),
                    dosage: medicine.dosage.trim(),
                    frequency: medicine.frequency.trim(),
                    duration: medicine.duration.trim(),
                    instructions: String(
                        medicine.instructions || ""
                    ).trim()
                })
            );
        }

        if (instructions !== undefined) {
            prescription.instructions = String(instructions)
                .trim()
                .slice(0, 2000);
        }

        if (followUpDate !== undefined) {
            prescription.followUpDate = followUpDate || null;
        }

        await prescription.save();

        const populated = await Prescription.findById(
            prescription._id
        )
            .populate("patient", "name email phone")
            .populate({
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            })
            .populate(
                "appointment",
                "appointmentDate status reason"
            );

        // Notify patient about prescription update.
        await sendNotificationSafely({
            recipient: prescription.patient,
            type: "prescription",
            title: "Prescription Updated",
            message: "Your prescription has been updated. Please review the latest details.",
            link: "/prescriptions"
        });

        // Send updated prescription email.
        const patient = await User.findById(
            prescription.patient
        ).select("name email");

        const doctorProfile = await Doctor.findById(
            prescription.doctor
        ).populate("user", "name");

        await sendPrescriptionEmailSafely({
            patient,
            doctorName: doctorProfile?.user?.name,
            prescription,
            isUpdate: true
        });

        return res.json({
            success: true,
            message: "Prescription updated successfully",
            prescription: populated
        });

    } catch (error) {
        next(error);
    }
};

// Delete prescription - admin only
export const deletePrescription = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid prescription ID"
            });
        }

        const prescription = await Prescription.findById(id);

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: "Prescription not found"
            });
        }

        const patientId = prescription.patient;

        await Prescription.findByIdAndDelete(id);

        // Notify patient about prescription removal.
        await sendNotificationSafely({
            recipient: patientId,
            type: "prescription",
            title: "Prescription Removed",
            message: "A prescription has been removed from your medical records.",
            link: "/prescriptions"
        });

        return res.json({
            success: true,
            message: "Prescription deleted successfully"
        });

    } catch (error) {
        next(error);
    }
};
