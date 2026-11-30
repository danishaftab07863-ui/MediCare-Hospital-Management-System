
import mongoose from "mongoose";

import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import Prescription from "../models/Prescription.js";
import Bill from "../models/Bill.js";

// Admin: Add a new patient or reactivate an existing patient
export const createPatient = async (req, res, next) => {
    try {
        const { name, email, password, phone } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof email !== "string" ||
            !email.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Patient name and email are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            if (existingUser.role !== "patient") {
                return res.status(409).json({
                    success: false,
                    message: "This email belongs to another account type"
                });
            }

            if (existingUser.isActive && !existingUser.isDeleted) {
                return res.status(409).json({
                    success: false,
                    message: "This patient is already registered"
                });
            }

            existingUser.name = name.trim();
            existingUser.phone = phone ? String(phone).trim() : "";
            existingUser.isActive = true;
            existingUser.isDeleted = false;

            await existingUser.save();

            return res.status(200).json({
                success: true,
                action: "reactivated",
                message: "Existing patient account reactivated successfully",
                patient: {
                    _id: existingUser._id,
                    name: existingUser.name,
                    email: existingUser.email,
                    phone: existingUser.phone,
                    role: existingUser.role,
                    isActive: existingUser.isActive,
                    isDeleted: existingUser.isDeleted
                }
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 8
        ) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const patient = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password,
            phone: phone ? String(phone).trim() : "",
            role: "patient",
            isActive: true,
            isDeleted: false
        });

        return res.status(201).json({
            success: true,
            action: "created",
            message: "Patient created successfully",
            patient: {
                _id: patient._id,
                name: patient.name,
                email: patient.email,
                phone: patient.phone,
                role: patient.role,
                isActive: patient.isActive,
                isDeleted: patient.isDeleted
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered"
            });
        }

        next(error);
    }
};

// Get all patients except deleted accounts
export const getPatients = async (req, res, next) => {
    try {
        const patients = await User.find({
            role: "patient",
            isDeleted: { $ne: true }
        })
            .select("-password")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: patients.length,
            patients
        });
    } catch (error) {
        next(error);
    }
};

// Get one patient's complete medical history
export const getPatientMedicalHistory = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid patient ID"
            });
        }

        const patient = await User.findOne({
            _id: id,
            role: "patient",
            isDeleted: { $ne: true }
        }).select("-password");

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        const [appointments, prescriptions, bills] = await Promise.all([
            Appointment.find({ patient: patient._id })
                .populate({
                    path: "doctor",
                    populate: {
                        path: "user",
                        select: "name email"
                    }
                })
                .sort({ appointmentDate: -1 })
                .lean(),

            Prescription.find({ patient: patient._id })
                .populate({
                    path: "doctor",
                    populate: {
                        path: "user",
                        select: "name email"
                    }
                })
                .populate({
                    path: "appointment",
                    select: "appointmentDate status reason"
                })
                .sort({ createdAt: -1 })
                .lean(),

            Bill.find({ patient: patient._id })
                .populate({
                    path: "appointment",
                    select: "appointmentDate status reason"
                })
                .sort({ createdAt: -1 })
                .lean()
        ]);

        const totalPaidAmount = bills
            .filter(bill => bill.paymentStatus === "Paid")
            .reduce((total, bill) => total + Number(bill.amount || 0), 0);

        return res.status(200).json({
            success: true,
            patient,
            summary: {
                totalAppointments: appointments.length,
                totalPrescriptions: prescriptions.length,
                totalBills: bills.length,
                totalPaidAmount
            },
            appointments,
            prescriptions,
            bills
        });

    } catch (error) {
        next(error);
    }
};

// Get one patient
export const getPatientById = async (req, res, next) => {
    try {
        const patient = await User.findOne({
            _id: req.params.id,
            role: "patient",
            isDeleted: { $ne: true }
        }).select("-password");

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        res.json({ success: true, patient });
    } catch (error) {
        next(error);
    }
};

// Update patient details
export const updatePatient = async (req, res, next) => {
    try {
        const { name, phone } = req.body;
        const updates = {};

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Valid patient name is required"
                });
            }

            updates.name = name.trim();
        }

        if (phone !== undefined) {
            updates.phone = String(phone).trim();
        }

        const patient = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "patient",
                isDeleted: { $ne: true }
            },
            updates,
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        res.json({
            success: true,
            message: "Patient updated successfully",
            patient
        });
    } catch (error) {
        next(error);
    }
};

// Deactivate patient
export const deactivatePatient = async (req, res, next) => {
    try {
        const patient = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "patient",
                isDeleted: { $ne: true }
            },
            { isActive: false },
            { new: true }
        ).select("-password");

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        res.json({
            success: true,
            message: "Patient account deactivated",
            patient
        });
    } catch (error) {
        next(error);
    }
};
