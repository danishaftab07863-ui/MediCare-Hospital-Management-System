
import express from "express";
import rateLimit from "express-rate-limit";

import {
    registerUser,
    loginUser,
    getMe,
    forgotPassword,
    resetPassword
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Forgot Password: maximum 5 requests per 15 minutes per IP.
const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many password reset requests. Please try again after 15 minutes."
    }
});

// Reset Password: maximum 10 attempts per 15 minutes per IP.
const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many reset attempts. Please try again later."
    }
});

router.post("/register", registerUser);
router.post("/login", loginUser);

router.post(
    "/forgot-password",
    forgotPasswordLimiter,
    forgotPassword
);

router.post(
    "/reset-password/:token",
    resetPasswordLimiter,
    resetPassword
);

router.get("/me", protect, getMe);

export default router;
