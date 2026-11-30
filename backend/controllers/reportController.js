
import mongoose from "mongoose";

import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import Bill from "../models/Bill.js";

// Get hospital reports and analytics
export const getReports = async (req, res, next) => {
    try {
        const { from, to } = req.query;

        // Validate date filters
        let startDate;
        let endDate;

        if (from) {
            startDate = new Date(from);

            if (Number.isNaN(startDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid start date"
                });
            }

            startDate.setHours(0, 0, 0, 0);
        }

        if (to) {
            endDate = new Date(to);

            if (Number.isNaN(endDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid end date"
                });
            }

            endDate.setHours(23, 59, 59, 999);
        }

        if (startDate && endDate && startDate > endDate) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date"
            });
        }

        const appointmentFilter = {};

        if (startDate || endDate) {
            appointmentFilter.appointmentDate = {};

            if (startDate) {
                appointmentFilter.appointmentDate.$gte = startDate;
            }

            if (endDate) {
                appointmentFilter.appointmentDate.$lte = endDate;
            }
        }

        // Patient and doctor totals
        const [
            totalPatients,
            totalDoctors,
            totalUsers,
            appointments,
            bills
        ] = await Promise.all([
            User.countDocuments({
                role: "patient",
                isActive: true,
                isDeleted: { $ne: true }
            }),

            User.countDocuments({
                role: "doctor",
                isActive: true,
                isDeleted: { $ne: true }
            }),

            User.countDocuments({
                isActive: true,
                isDeleted: { $ne: true }
            }),

            Appointment.find(appointmentFilter)
                .populate("patient", "name email")
                .populate({
                    path: "doctor",
                    populate: {
                        path: "user",
                        select: "name email"
                    }
                })
                .sort({ appointmentDate: -1 })
                .lean(),

            Bill.find()
                .populate("patient", "name email")
                .populate("appointment", "appointmentDate status")
                .sort({ createdAt: -1 })
                .lean()
        ]);

        // Appointment statistics
        const appointmentStats = {
            total: appointments.length,
            pending: 0,
            confirmed: 0,
            completed: 0,
            cancelled: 0
        };

        appointments.forEach((appointment) => {
            const status = appointment.status.toLowerCase();

            if (status === "pending") appointmentStats.pending++;
            if (status === "confirmed") appointmentStats.confirmed++;
            if (status === "completed") appointmentStats.completed++;
            if (status === "cancelled") appointmentStats.cancelled++;
        });

        // Filter bills using their effective payment date
        const filteredBills = bills.filter((bill) => {
            const effectiveDate = bill.paidAt || bill.updatedAt || bill.createdAt;
            const date = new Date(effectiveDate);

            if (startDate && date < startDate) return false;
            if (endDate && date > endDate) return false;

            return true;
        });

        // Payment statistics
        const paymentStats = {
            total: filteredBills.length,
            paid: 0,
            pending: 0,
            failed: 0
        };

        let totalRevenue = 0;

        filteredBills.forEach((bill) => {
            if (bill.paymentStatus === "Paid") {
                paymentStats.paid++;
                totalRevenue += Number(bill.amount) || 0;
            } else if (bill.paymentStatus === "Pending") {
                paymentStats.pending++;
            } else if (bill.paymentStatus === "Failed") {
                paymentStats.failed++;
            }
        });

        // Monthly appointment trends
        const monthlyAppointments = {};

        appointments.forEach((appointment) => {
            const date = new Date(appointment.appointmentDate);

            const month = date.toLocaleString("en-US", {
                month: "short",
                year: "numeric"
            });

            if (!monthlyAppointments[month]) {
                monthlyAppointments[month] = 0;
            }

            monthlyAppointments[month]++;
        });

        // Monthly revenue trends
        const monthlyRevenue = {};

        filteredBills.forEach((bill) => {
            if (bill.paymentStatus !== "Paid") return;

            const date = new Date(
                bill.paidAt || bill.updatedAt || bill.createdAt
            );

            const month = date.toLocaleString("en-US", {
                month: "short",
                year: "numeric"
            });

            if (!monthlyRevenue[month]) {
                monthlyRevenue[month] = 0;
            }

            monthlyRevenue[month] += Number(bill.amount) || 0;
        });

        // Doctor-wise appointment statistics
        const doctorMap = {};

        appointments.forEach((appointment) => {
            const doctorId = appointment.doctor?._id?.toString();

            if (!doctorId) return;

            const doctorName =
                appointment.doctor?.user?.name || "Unknown Doctor";

            if (!doctorMap[doctorId]) {
                doctorMap[doctorId] = {
                    doctorId,
                    doctorName,
                    specialization:
                        appointment.doctor?.specialization || "",
                    totalAppointments: 0,
                    completed: 0,
                    pending: 0,
                    cancelled: 0
                };
            }

            doctorMap[doctorId].totalAppointments++;

            if (appointment.status === "Completed") {
                doctorMap[doctorId].completed++;
            }

            if (appointment.status === "Pending") {
                doctorMap[doctorId].pending++;
            }

            if (appointment.status === "Cancelled") {
                doctorMap[doctorId].cancelled++;
            }
        });

        const doctorStats = Object.values(doctorMap).sort(
            (a, b) => b.totalAppointments - a.totalAppointments
        );

        // Latest appointments
        const recentAppointments = appointments
            .slice(0, 10)
            .map((appointment) => ({
                _id: appointment._id,
                patientName: appointment.patient?.name || "Unknown",
                doctorName:
                    appointment.doctor?.user?.name || "Unknown",
                appointmentDate: appointment.appointmentDate,
                status: appointment.status
            }));

        // Latest bills
        const recentBills = filteredBills.slice(0, 10).map((bill) => ({
            _id: bill._id,
            patientName: bill.patient?.name || "Unknown",
            amount: bill.amount,
            paymentStatus: bill.paymentStatus,
            paymentMethod: bill.paymentMethod,
            paidAt: bill.paidAt,
            createdAt: bill.createdAt
        }));

        res.status(200).json({
            success: true,
            data: {
                overview: {
                    totalPatients,
                    totalDoctors,
                    totalUsers,
                    totalAppointments: appointmentStats.total,
                    totalRevenue
                },

                appointmentStats,
                paymentStats,

                monthlyAppointments: Object.entries(monthlyAppointments).map(
                    ([month, count]) => ({
                        month,
                        count
                    })
                ),

                monthlyRevenue: Object.entries(monthlyRevenue).map(
                    ([month, revenue]) => ({
                        month,
                        revenue
                    })
                ),

                doctorStats,
                recentAppointments,
                recentBills
            }
        });
    } catch (error) {
        next(error);
    }
};
