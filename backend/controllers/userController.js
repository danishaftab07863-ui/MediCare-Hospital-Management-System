
import mongoose from "mongoose";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";

// Admin: Get all active user accounts
export const getUsers = async (req, res, next) => {
    try {
        const users = await User.find({
            isActive: true,
            isDeleted: { $ne: true }
        })
            .select("-password")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: users.length,
            users
        });
    } catch (error) {
        next(error);
    }
};

// Admin: Activate or deactivate an account
export const updateUserStatus = async (req, res, next) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false"
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        if (
            req.params.id === req.user._id.toString() &&
            !isActive
        ) {
            return res.status(400).json({
                success: false,
                message: "You cannot deactivate your own account"
            });
        }

        const targetUser = await User.findById(req.params.id);

        if (!targetUser || targetUser.isDeleted) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Prevent deactivating the last active administrator
        if (
            targetUser.role === "admin" &&
            !isActive &&
            targetUser.isActive
        ) {
            const activeAdmins = await User.countDocuments({
                role: "admin",
                isActive: true,
                isDeleted: { $ne: true }
            });

            if (activeAdmins <= 1) {
                return res.status(400).json({
                    success: false,
                    message: "The last active administrator cannot be deactivated"
                });
            }
        }

        targetUser.isActive = isActive;
        await targetUser.save();

        res.json({
            success: true,
            message: `User ${isActive ? "activated" : "deactivated"} successfully`,
            user: {
                _id: targetUser._id,
                name: targetUser.name,
                email: targetUser.email,
                phone: targetUser.phone,
                role: targetUser.role,
                isActive: targetUser.isActive
            }
        });
    } catch (error) {
        next(error);
    }
};

// Admin: Safely remove a patient or doctor account
export const deleteUser = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const targetUser = await User.findById(id);

        if (!targetUser || targetUser.isDeleted) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Admin accounts must never be deleted through this endpoint
        if (targetUser.role === "admin") {
            return res.status(403).json({
                success: false,
                message: "Administrator accounts are protected"
            });
        }

        if (!["patient", "doctor"].includes(targetUser.role)) {
            return res.status(400).json({
                success: false,
                message: "Only patient and doctor accounts can be removed"
            });
        }

        // Soft-delete the account and preserve historical records
        targetUser.isActive = false;
        targetUser.isDeleted = true;
        await targetUser.save();

        // Also make the doctor's profile unavailable
        if (targetUser.role === "doctor") {
            await Doctor.findOneAndUpdate(
                { user: targetUser._id },
                { $set: { available: false } },
                { returnDocument: "after" }
            );
        }

        res.json({
            success: true,
            message: `${targetUser.role === "doctor" ? "Doctor" : "Patient"} account removed successfully. Medical records have been preserved.`,
            userId: targetUser._id,
            role: targetUser.role,
            isActive: false,
            isDeleted: true
        });
    } catch (error) {
        next(error);
    }
};
