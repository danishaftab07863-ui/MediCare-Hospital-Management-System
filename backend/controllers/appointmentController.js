
import mongoose from "mongoose";

import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";

import {
    createNotification
} from "./notificationController.js";

import {
    sendEmail
} from "../utils/emailService.js";

// Safely create notifications.
const sendNotificationSafely = async (notificationData) => {
    try {
        await createNotification(notificationData);
    } catch (error) {
        console.error(
            "Appointment notification failed:",
            error.message
        );
    }
};

// Safely send emails.
const sendEmailSafely = async (emailData) => {
    try {
        await sendEmail(emailData);
    } catch (error) {
        console.error(
            "Appointment email failed:",
            error.message
        );
    }
};

// Format appointment date and time.
const formatAppointmentDate = (date) => {
    return new Date(date).toLocaleString("en-IN", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "Asia/Kolkata"
    });
};

// Create appointment email content.
const appointmentEmailMessage = ({
    name,
    doctorName,
    patientName,
    appointmentDate,
    reason,
    status
}) => {
    return `
Hello ${name || "User"},

Your MediCare appointment information:

Patient: ${patientName}
Doctor: Dr. ${doctorName}
Date & Time: ${appointmentDate}
Reason: ${reason}
Status: ${status}

Please arrive at the hospital on time.

Thank you for choosing MediCare Hospital.
`;
};

// Create appointment.
export const createAppointment = async (req, res, next) => {
    try {
        const {
            patient: selectedPatient,
            doctor,
            appointmentDate,
            reason
        } = req.body;

        if (
            !doctor ||
            !appointmentDate ||
            typeof reason !== "string" ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Doctor, date and reason are required"
            });
        }

        if (reason.trim().length > 500) {
            return res.status(400).json({
                success: false,
                message: "Reason cannot exceed 500 characters"
            });
        }

        if (!mongoose.isValidObjectId(doctor)) {
            return res.status(400).json({
                success: false,
                message: "Invalid doctor ID"
            });
        }

        let patientId;
        let patientName = "Patient";
        let patientRecord;

        if (req.user.role === "admin") {
            if (
                !selectedPatient ||
                !mongoose.isValidObjectId(selectedPatient)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a valid patient"
                });
            }

            patientRecord = await User.findOne({
                _id: selectedPatient,
                role: "patient",
                isActive: true,
                isDeleted: { $ne: true }
            });

            if (!patientRecord) {
                return res.status(404).json({
                    success: false,
                    message: "Patient not found or account is inactive"
                });
            }

            patientId = patientRecord._id;
            patientName = patientRecord.name;

        } else if (req.user.role === "patient") {
            patientRecord = await User.findOne({
                _id: req.user._id,
                role: "patient",
                isActive: true,
                isDeleted: { $ne: true }
            });

            if (!patientRecord) {
                return res.status(404).json({
                    success: false,
                    message: "Patient account not found or inactive"
                });
            }

            patientId = patientRecord._id;
            patientName = patientRecord.name || "Patient";

        } else {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to create appointments"
            });
        }

        const date = new Date(appointmentDate);

        if (
            Number.isNaN(date.getTime()) ||
            date <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Appointment must be scheduled in the future"
            });
        }

        const doctorRecord = await Doctor.findOne({
            _id: doctor,
            available: true
        }).populate({
            path: "user",
            match: { isActive: true }
        });

        if (!doctorRecord || !doctorRecord.user) {
            return res.status(404).json({
                success: false,
                message: "Doctor is not available"
            });
        }

        const doctorName = doctorRecord.user.name || "Doctor";

        const day = date.toLocaleDateString("en-US", {
            weekday: "long",
            timeZone: "UTC"
        });

        if (
            doctorRecord.availableDays.length > 0 &&
            !doctorRecord.availableDays.includes(day)
        ) {
            return res.status(400).json({
                success: false,
                message: "Doctor is not available on this day"
            });
        }

        // Prevent duplicate booking for the same doctor and minute.
        const start = new Date(date);
        start.setSeconds(0, 0);

        const end = new Date(start.getTime() + 60 * 1000);

        const existingAppointment = await Appointment.findOne({
            doctor,
            appointmentDate: {
                $gte: start,
                $lt: end
            },
            status: { $in: ["Pending", "Confirmed"] }
        });

        if (existingAppointment) {
            return res.status(409).json({
                success: false,
                message: "This appointment slot is already booked"
            });
        }

        const appointment = await Appointment.create({
            patient: patientId,
            doctor,
            appointmentDate: date,
            reason: reason.trim()
        });

        const populated = await appointment.populate([
            {
                path: "patient",
                select: "name email phone"
            },
            {
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            }
        ]);

        const formattedDate = formatAppointmentDate(date);

        // Patient notification.
        await sendNotificationSafely({
            recipient: patientId,
            type: "appointment",
            title: "Appointment Booked",
            message: `Your appointment with Dr. ${doctorName} has been booked for ${formattedDate}.`,
            link: "/appointments"
        });

        // Doctor notification.
        await sendNotificationSafely({
            recipient: doctorRecord.user._id,
            type: "appointment",
            title: "New Appointment",
            message: `${patientName} has booked an appointment for ${formattedDate}.`,
            link: "/appointments"
        });

        // Patient email.
        if (populated.patient?.email) {
            await sendEmailSafely({
                to: populated.patient.email,
                subject: "Appointment Booked - MediCare",
                title: "Appointment Booked Successfully",
                message: appointmentEmailMessage({
                    name: populated.patient.name,
                    patientName,
                    doctorName,
                    appointmentDate: formattedDate,
                    reason: reason.trim(),
                    status: "Pending"
                })
            });
        }

        // Doctor email.
        if (populated.doctor?.user?.email) {
            await sendEmailSafely({
                to: populated.doctor.user.email,
                subject: "New Appointment - MediCare",
                title: "New Patient Appointment",
                message: appointmentEmailMessage({
                    name: doctorName,
                    patientName,
                    doctorName,
                    appointmentDate: formattedDate,
                    reason: reason.trim(),
                    status: "Pending"
                })
            });
        }

        return res.status(201).json({
            success: true,
            message: "Appointment created successfully",
            appointment: populated
        });

    } catch (error) {
        next(error);
    }
};

// Get appointments according to role.
export const getAppointments = async (req, res, next) => {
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

        const appointments = await Appointment.find(filter)
            .populate("patient", "name email phone")
            .populate({
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            })
            .sort({ appointmentDate: 1 });

        return res.json({
            success: true,
            count: appointments.length,
            appointments
        });

    } catch (error) {
        next(error);
    }
};

// Update appointment status.
export const updateAppointmentStatus = async (
    req,
    res,
    next
) => {
    try {
        const { status, notes } = req.body;

        const allowedStatuses = [
            "Confirmed",
            "Completed",
            "Cancelled"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid appointment status"
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid appointment ID"
            });
        }

        if (
            notes !== undefined &&
            typeof notes !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes must be valid text"
            });
        }

        if (notes && notes.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Notes cannot exceed 1000 characters"
            });
        }

        const appointment = await Appointment.findById(
            req.params.id
        );

        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: "Appointment not found"
            });
        }

        if (req.user.role === "doctor") {
            const doctor = await Doctor.findOne({
                user: req.user._id
            });

            if (
                !doctor ||
                appointment.doctor.toString() !== doctor._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Access denied"
                });
            }
        }

        if (
            appointment.status === "Cancelled" ||
            appointment.status === "Completed"
        ) {
            return res.status(400).json({
                success: false,
                message: "This appointment is already closed"
            });
        }

        const previousStatus = appointment.status;

        appointment.status = status;

        if (
            notes !== undefined &&
            ["admin", "doctor"].includes(req.user.role)
        ) {
            appointment.notes = notes.slice(0, 1000);
        }

        await appointment.save();

        const populated = await appointment.populate([
            {
                path: "patient",
                select: "name email phone"
            },
            {
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            }
        ]);

        if (previousStatus !== status) {
            const patientId = populated.patient?._id;
            const doctorUserId = populated.doctor?.user?._id;

            const notificationMessages = {
                Confirmed: {
                    title: "Appointment Confirmed",
                    message: "Your appointment has been confirmed."
                },
                Completed: {
                    title: "Appointment Completed",
                    message: "Your appointment has been marked as completed."
                },
                Cancelled: {
                    title: "Appointment Cancelled",
                    message: "Your appointment has been cancelled."
                }
            };

            const notification = notificationMessages[status];

            const formattedDate = formatAppointmentDate(
                populated.appointmentDate
            );

            const patientName = populated.patient?.name || "Patient";
            const doctorName = populated.doctor?.user?.name || "Doctor";

            // Patient notification.
            if (patientId) {
                await sendNotificationSafely({
                    recipient: patientId,
                    type: "appointment",
                    title: notification.title,
                    message: notification.message,
                    link: "/appointments"
                });
            }

            // Patient email.
            if (populated.patient?.email) {
                await sendEmailSafely({
                    to: populated.patient.email,
                    subject: `Appointment ${status} - MediCare`,
                    title: notification.title,
                    message: appointmentEmailMessage({
                        name: patientName,
                        patientName,
                        doctorName,
                        appointmentDate: formattedDate,
                        reason: populated.reason,
                        status
                    })
                });
            }

            // Notify doctor when admin changes the status.
            if (
                req.user.role === "admin" &&
                doctorUserId
            ) {
                await sendNotificationSafely({
                    recipient: doctorUserId,
                    type: "appointment",
                    title: "Appointment Status Updated",
                    message: `An appointment status has been changed to ${status}.`,
                    link: "/appointments"
                });

                if (populated.doctor?.user?.email) {
                    await sendEmailSafely({
                        to: populated.doctor.user.email,
                        subject: `Appointment ${status} - MediCare`,
                        title: "Appointment Status Updated",
                        message: appointmentEmailMessage({
                            name: doctorName,
                            patientName,
                            doctorName,
                            appointmentDate: formattedDate,
                            reason: populated.reason,
                            status
                        })
                    });
                }
            }
        }

        return res.json({
            success: true,
            message: "Appointment updated",
            appointment: populated
        });

    } catch (error) {
        next(error);
    }
};

// Delete appointment (Admin only).
export const deleteAppointment = async (
    req,
    res,
    next
) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid appointment ID"
            });
        }

        const appointment = await Appointment.findById(id)
            .populate("patient", "name email")
            .populate({
                path: "doctor",
                populate: {
                    path: "user",
                    select: "name email"
                }
            });

        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: "Appointment not found"
            });
        }

        const patientId = appointment.patient?._id;
        const doctorUserId = appointment.doctor?.user?._id;

        await Appointment.findByIdAndDelete(id);

        const formattedDate = formatAppointmentDate(
            appointment.appointmentDate
        );

        const patientName = appointment.patient?.name || "Patient";
        const doctorName = appointment.doctor?.user?.name || "Doctor";

        // Patient notification.
        if (patientId) {
            await sendNotificationSafely({
                recipient: patientId,
                type: "appointment",
                title: "Appointment Removed",
                message: "Your appointment has been removed from the hospital schedule.",
                link: "/appointments"
            });
        }

        // Patient email.
        if (appointment.patient?.email) {
            await sendEmailSafely({
                to: appointment.patient.email,
                subject: "Appointment Removed - MediCare",
                title: "Appointment Removed",
                message: appointmentEmailMessage({
                    name: patientName,
                    patientName,
                    doctorName,
                    appointmentDate: formattedDate,
                    reason: appointment.reason,
                    status: "Removed"
                })
            });
        }

        // Doctor notification.
        if (doctorUserId) {
            await sendNotificationSafely({
                recipient: doctorUserId,
                type: "appointment",
                title: "Appointment Removed",
                message: "An appointment has been removed from your schedule.",
                link: "/appointments"
            });
        }

        // Doctor email.
        if (appointment.doctor?.user?.email) {
            await sendEmailSafely({
                to: appointment.doctor.user.email,
                subject: "Appointment Removed - MediCare",
                title: "Appointment Removed",
                message: appointmentEmailMessage({
                    name: doctorName,
                    patientName,
                    doctorName,
                    appointmentDate: formattedDate,
                    reason: appointment.reason,
                    status: "Removed"
                })
            });
        }

        return res.json({
            success: true,
            message: "Appointment deleted successfully"
        });

    } catch (error) {
        next(error);
    }
};
