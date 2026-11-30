
import mongoose from "mongoose";
import Notification from "../models/Notification.js";

const allowedTypes = [
    "appointment",
    "prescription",
    "billing",
    "system"
];

// Reusable function for creating notifications.
export const createNotification = async ({
    recipient,
    type,
    title,
    message,
    link = ""
}) => {
    if (
        !recipient ||
        !mongoose.Types.ObjectId.isValid(recipient) ||
        !allowedTypes.includes(type) ||
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 120 ||
        typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 300
    ) {
        throw new Error("Invalid notification details.");
    }

    if (
        typeof link !== "string" ||
        link.length > 200 ||
        (
            link &&
            (
                !link.startsWith("/") ||
                link.startsWith("//") ||
                link.includes("\\") ||
                /[\r\n]/.test(link)
            )
        )
    ) {
        throw new Error("Invalid notification link.");
    }

    return Notification.create({
        recipient,
        type,
        title: title.trim(),
        message: message.trim(),
        link
    });
};

// Get current user's notifications.
export const getNotifications = async (req, res, next) => {
    try {
        const rawPage = req.query.page;
        const rawLimit = req.query.limit;

        const page = rawPage === undefined
            ? 1
            : Number(rawPage);

        const limit = rawLimit === undefined
            ? 20
            : Number(rawLimit);

        if (
            !Number.isSafeInteger(page) ||
            page < 1 ||
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const filter = {
            recipient: req.user._id
        };

        if (req.query.type) {
            if (!allowedTypes.includes(req.query.type)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid notification type."
                });
            }

            filter.type = req.query.type;
        }

        if (req.query.unread !== undefined) {
            if (
                req.query.unread !== "true" &&
                req.query.unread !== "false"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid unread filter."
                });
            }

            if (req.query.unread === "true") {
                filter.isRead = false;
            }
        }

        const [notifications, total, unreadCount] =
            await Promise.all([
                Notification.find(filter)
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),

                Notification.countDocuments(filter),

                Notification.countDocuments({
                    recipient: req.user._id,
                    isRead: false
                })
            ]);

        return res.status(200).json({
            success: true,
            notifications,
            unreadCount,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        next(error);
    }
};

// Mark one notification as read.
export const markNotificationAsRead = async (
    req,
    res,
    next
) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOne({
            _id: id,
            recipient: req.user._id
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        if (!notification.isRead) {
            notification.isRead = true;
            notification.readAt = new Date();

            await notification.save();
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            notification
        });
    } catch (error) {
        next(error);
    }
};

// Mark all current user's notifications as read.
export const markAllNotificationsAsRead = async (
    req,
    res,
    next
) => {
    try {
        await Notification.updateMany(
            {
                recipient: req.user._id,
                isRead: false
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date()
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read."
        });
    } catch (error) {
        next(error);
    }
};

// Delete one notification belonging to current user.
export const deleteNotification = async (
    req,
    res,
    next
) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndDelete({
            _id: id,
            recipient: req.user._id
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully."
        });
    } catch (error) {
        next(error);
    }
};
