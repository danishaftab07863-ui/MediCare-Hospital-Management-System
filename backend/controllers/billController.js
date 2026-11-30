
import Bill from "../models/Bill.js";
import Appointment from "../models/Appointment.js";
import User from "../models/User.js";
import mongoose from "mongoose";

import {
    createNotification
} from "./notificationController.js";

import {
    sendEmail
} from "../utils/emailService.js";

// Notification errors should not interrupt billing operations.
const sendNotificationSafely = async (notificationData) => {
    try {
        await createNotification(notificationData);
    } catch (error) {
        console.error(
            "Billing notification failed:",
            error.message
        );
    }
};

// Email errors should not interrupt billing operations.
const sendBillingEmailSafely = async ({
    patient,
    bill,
    type = "created"
}) => {
    try {
        if (!patient?.email) {
            console.log(
                "Billing email skipped: Patient email not available."
            );
            return;
        }

        const amount = Number(bill.amount).toLocaleString(
            "en-IN",
            {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }
        );

        let subject = "New Hospital Bill - MediCare";
        let title = "New Bill Generated";
        let message = "";

        if (type === "created") {
            message = `
Hello ${patient.name || "Patient"},

A new bill has been generated for your hospital appointment.

BILL DETAILS
----------------------------

Bill ID: ${bill._id}
Amount: ₹${amount}
Description: ${bill.description || "Hospital Consultation"}
Payment Status: ${bill.paymentStatus}
Bill Date: ${new Date(bill.createdAt).toLocaleDateString("en-IN", {
                timeZone: "Asia/Kolkata"
            })}

----------------------------

Please log in to your MediCare account to view your bill and payment details.

Thank you,
MediCare Hospital Management System
`;
        }

        if (type === "paid") {
            subject = "Payment Confirmation - MediCare";
            title = "Payment Successful";

            message = `
Hello ${patient.name || "Patient"},

Your hospital bill payment has been successfully recorded.

PAYMENT DETAILS
----------------------------

Bill ID: ${bill._id}
Amount Paid: ₹${amount}
Payment Status: Paid
Payment Method: ${bill.paymentMethod || "Not specified"}
Payment Date: ${bill.paidAt
                    ? new Date(bill.paidAt).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata"
                    })
                    : "Not specified"}

----------------------------

Thank you for completing your payment.

Thank you,
MediCare Hospital Management System
`;
        }

        if (type === "failed") {
            subject = "Payment Status Update - MediCare";
            title = "Payment Failed";

            message = `
Hello ${patient.name || "Patient"},

Your bill payment could not be completed.

PAYMENT DETAILS
----------------------------

Bill ID: ${bill._id}
Amount: ₹${amount}
Payment Status: Failed

----------------------------

Please contact the hospital billing department for assistance.

Thank you,
MediCare Hospital Management System
`;
        }

        if (type === "pending") {
            subject = "Payment Pending - MediCare";
            title = "Payment Pending";

            message = `
Hello ${patient.name || "Patient"},

Your hospital bill payment status is currently pending.

BILL DETAILS
----------------------------

Bill ID: ${bill._id}
Amount: ₹${amount}
Payment Status: Pending

----------------------------

Please check your MediCare account for the latest billing information.

Thank you,
MediCare Hospital Management System
`;
        }

        await sendEmail({
            to: patient.email,
            subject,
            title,
            message
        });

    } catch (error) {
        console.error(
            "Billing email failed:",
            error.message
        );
    }
};

// Admin creates bill
export const createBill = async (req, res, next) => {
    try {
        const {
            appointment,
            amount,
            description
        } = req.body;

        if (
            !appointment ||
            !mongoose.isValidObjectId(appointment) ||
            amount === undefined ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid appointment and amount are required"
            });
        }

        const appointmentRecord = await Appointment.findById(
            appointment
        );

        if (!appointmentRecord) {
            return res.status(404).json({
                success: false,
                message: "Appointment not found"
            });
        }

        const existingBill = await Bill.findOne({
            appointment
        });

        if (existingBill) {
            return res.status(409).json({
                success: false,
                message: "A bill already exists for this appointment"
            });
        }

        const bill = await Bill.create({
            patient: appointmentRecord.patient,
            appointment,
            amount: Number(amount),
            description: description || "Hospital Consultation"
        });

        // Notify patient about newly generated bill.
        await sendNotificationSafely({
            recipient: appointmentRecord.patient,
            type: "billing",
            title: "New Bill Generated",
            message: `A new bill of ₹${Number(amount).toLocaleString("en-IN")} has been generated. Please check your billing section.`,
            link: "/bills"
        });

        const populatedBill = await Bill.findById(bill._id)
            .populate("patient", "name email")
            .populate("appointment");

        // Send new bill email.
        await sendBillingEmailSafely({
            patient: populatedBill.patient,
            bill,
            type: "created"
        });

        return res.status(201).json({
            success: true,
            message: "Bill created successfully",
            bill: populatedBill
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A bill already exists for this appointment"
            });
        }

        next(error);
    }
};

// Patient sees own bills, admin sees all
export const getBills = async (req, res, next) => {
    try {
        const filter = req.user.role === "patient"
            ? { patient: req.user._id }
            : {};

        const bills = await Bill.find(filter)
            .populate("patient", "name email")
            .populate("appointment")
            .sort({ createdAt: -1 });

        return res.json({
            success: true,
            count: bills.length,
            bills
        });

    } catch (error) {
        next(error);
    }
};

// Admin records payment status
export const updateBillStatus = async (req, res, next) => {
    try {
        const { paymentStatus, paymentMethod } = req.body;

        if (
            !["Pending", "Paid", "Failed"].includes(paymentStatus)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment status"
            });
        }

        if (
            paymentMethod !== undefined &&
            !["Cash", "Card", "Online", "Other"].includes(paymentMethod)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method"
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID"
            });
        }

        const bill = await Bill.findById(req.params.id);

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found"
            });
        }

        const previousStatus = bill.paymentStatus;

        bill.paymentStatus = paymentStatus;

        if (paymentMethod) {
            bill.paymentMethod = paymentMethod;
        }

        bill.paidAt = paymentStatus === "Paid"
            ? (previousStatus === "Paid" && bill.paidAt
                ? bill.paidAt
                : new Date())
            : null;

        await bill.save();

        // Notify and email only when status actually changes.
        if (previousStatus !== paymentStatus) {
            if (paymentStatus === "Paid") {
                await sendNotificationSafely({
                    recipient: bill.patient,
                    type: "billing",
                    title: "Payment Successful",
                    message: `Your payment of ₹${Number(bill.amount).toLocaleString("en-IN")} has been recorded successfully.`,
                    link: "/bills"
                });

                await sendBillingEmailSafely({
                    patient: await User.findById(bill.patient)
                        .select("name email"),
                    bill,
                    type: "paid"
                });

            } else if (paymentStatus === "Failed") {
                await sendNotificationSafely({
                    recipient: bill.patient,
                    type: "billing",
                    title: "Payment Failed",
                    message: "Your bill payment could not be completed. Please contact the hospital billing department.",
                    link: "/bills"
                });

                await sendBillingEmailSafely({
                    patient: await User.findById(bill.patient)
                        .select("name email"),
                    bill,
                    type: "failed"
                });

            } else if (paymentStatus === "Pending") {
                await sendNotificationSafely({
                    recipient: bill.patient,
                    type: "billing",
                    title: "Payment Pending",
                    message: "Your bill payment status is now pending.",
                    link: "/bills"
                });

                await sendBillingEmailSafely({
                    patient: await User.findById(bill.patient)
                        .select("name email"),
                    bill,
                    type: "pending"
                });
            }
        }

        const populatedBill = await Bill.findById(bill._id)
            .populate("patient", "name email")
            .populate("appointment");

        return res.json({
            success: true,
            message: "Bill updated successfully",
            bill: populatedBill
        });

    } catch (error) {
        next(error);
    }
};

// Admin deletes bill
export const deleteBill = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID"
            });
        }

        const bill = await Bill.findById(id);

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found"
            });
        }

        const patientId = bill.patient;

        await Bill.findByIdAndDelete(id);

        // Notify patient about bill removal.
        await sendNotificationSafely({
            recipient: patientId,
            type: "billing",
            title: "Bill Removed",
            message: "A bill has been removed from your billing records.",
            link: "/bills"
        });

        return res.json({
            success: true,
            message: "Bill deleted successfully"
        });

    } catch (error) {
        next(error);
    }
};
