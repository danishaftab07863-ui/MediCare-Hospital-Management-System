
import jwt from "jsonwebtoken";
import crypto from "crypto";

import User from "../models/User.js";

import {
    sendEmail
} from "../utils/emailService.js";

// Generate JWT token
const generateToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1d"
        }
    );
};

// Send welcome email safely
const sendWelcomeEmailSafely = async (user) => {
    try {
        if (!user?.email) {
            return;
        }

        await sendEmail({
            to: user.email,
            subject: "Welcome to MediCare Hospital",
            title: "Welcome to MediCare!",
            message: `
Hello ${user.name},

Welcome to MediCare Hospital Management System!

Your patient account has been successfully created.

ACCOUNT DETAILS
----------------------------

Name: ${user.name}
Email: ${user.email}
Account Type: Patient

----------------------------

You can now log in to your MediCare account to:

- View your appointments
- Check your prescriptions
- View hospital bills
- Receive important notifications
- Access your medical records

Thank you for choosing MediCare.

We wish you good health!

Regards,
MediCare Hospital Management System
`
        });

        console.log(
            "Welcome email processed for:",
            user.email
        );

    } catch (error) {
        console.error(
            "Welcome email failed:",
            error.message
        );
    }
};

// Patient Registration
export const registerUser = async (req, res, next) => {
    try {
        const { name, email, password, phone } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }

        if (
            typeof name !== "string" ||
            !name.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid name"
            });
        }

        if (
            typeof email !== "string" ||
            !email.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email"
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

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Public registration can only create patient accounts.
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password,
            phone,
            role: "patient"
        });

        // Send welcome email without interrupting registration.
        await sendWelcomeEmailSafely(user);

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            token: generateToken(user),
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        next(error);
    }
};

// Login
export const loginUser = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid login details"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Explicitly select password because schema has select: false.
        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        if (
            !user ||
            !user.isActive ||
            user.isDeleted
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!user.password) {
            console.error(
                "User password is missing in database."
            );

            return res.status(500).json({
                success: false,
                message: "Account password data is unavailable. Please contact the administrator."
            });
        }

        const isPasswordCorrect = await user.matchPassword(password);

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token: generateToken(user),
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role
            }
        });

    } catch (error) {
        next(error);
    }
};

// Forgot Password
export const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;

        if (
            typeof email !== "string" ||
            !email.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const genericMessage =
            "If an active account exists with this email, password reset instructions will be sent.";

        const user = await User.findOne({
            email: normalizedEmail,
            isActive: true,
            isDeleted: false,
            role: "patient"
        });

        // Same response whether account exists or not.
        if (!user) {
            return res.status(200).json({
                success: true,
                message: genericMessage
            });
        }

        const frontendUrl = process.env.FRONTEND_URL;

        if (!frontendUrl) {
            console.error(
                "FRONTEND_URL is missing. Password reset email cannot be created."
            );

            return res.status(200).json({
                success: true,
                message: genericMessage
            });
        }

        // Generate a cryptographically secure random token.
        const resetToken = crypto
            .randomBytes(32)
            .toString("hex");

        // Store only the SHA-256 hash in the database.
        const hashedToken = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        user.passwordResetToken = hashedToken;

        // Reset link expires after 15 minutes.
        user.passwordResetExpires = new Date(
            Date.now() + 15 * 60 * 1000
        );

        await user.save();

        const resetUrl =
            `${frontendUrl.replace(/\/+$/, "")}/reset-password/${resetToken}`;

        let emailSent = false;

        try {
            emailSent = await sendEmail({
                to: user.email,
                subject: "MediCare Password Reset",
                title: "Reset Your Password",
                message: `
Hello ${user.name},

We received a request to reset your MediCare account password.

Use the following link to create a new password:

${resetUrl}

IMPORTANT:
- This link expires in 15 minutes.
- This link can only be used once.
- If you did not request this reset, please ignore this email.

For your security, never share this link with anyone.

Regards,
MediCare Hospital Management System
`
            });

        } catch (emailError) {
            console.error(
                "Password reset email failed:",
                emailError.message
            );
        }

        // Clear unused token if email delivery failed.
        if (!emailSent) {
            user.passwordResetToken = undefined;
            user.passwordResetExpires = undefined;

            await user.save();

            console.error(
                "Password reset email could not be delivered."
            );
        }

        return res.status(200).json({
            success: true,
            message: genericMessage
        });

    } catch (error) {
        next(error);
    }
};

// Reset Password
export const resetPassword = async (req, res, next) => {
    try {
        const { token } = req.params;
        const { password, confirmPassword } = req.body;

        if (
            typeof token !== "string" ||
            !token.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired reset link"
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

        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match"
            });
        }

        // Hash the received token before database lookup.
        const hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const user = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: {
                $gt: new Date()
            },
            isActive: true,
            isDeleted: false,
            role: "patient"
        }).select(
            "+passwordResetToken +passwordResetExpires"
        );

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired reset link. Please request a new one."
            });
        }

        // Assigning password triggers the existing bcrypt pre-save hook.
        user.password = password;

        // Make the reset link unusable after successful reset.
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;

        await user.save();

        // Send password-change notification safely.
        try {
            await sendEmail({
                to: user.email,
                subject: "MediCare Password Changed",
                title: "Password Successfully Changed",
                message: `
Hello ${user.name},

Your MediCare account password has been successfully changed.

If you made this change, no further action is required.

If you did not make this change, please contact the hospital administrator.

Regards,
MediCare Hospital Management System
`
            });
        } catch (emailError) {
            console.error(
                "Password change notification failed:",
                emailError.message
            );
        }

        return res.status(200).json({
            success: true,
            message: "Password reset successful. You can now log in with your new password."
        });

    } catch (error) {
        next(error);
    }
};

// Current logged-in user
export const getMe = async (req, res) => {
    return res.status(200).json({
        success: true,
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            phone: req.user.phone,
            role: req.user.role
        }
    });
};
