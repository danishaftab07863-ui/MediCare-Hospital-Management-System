
import express from "express";

import {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
} from "../controllers/notificationController.js";

import {
    protect
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All notification routes require authentication.
router.use(protect);

// Get current user's notifications.
router.get("/", getNotifications);

// Mark all current user's notifications as read.
router.patch(
    "/read-all",
    markAllNotificationsAsRead
);

// Mark one notification as read.
router.patch(
    "/:id/read",
    markNotificationAsRead
);

// Delete one notification belonging to current user.
router.delete(
    "/:id",
    deleteNotification
);

export default router;
