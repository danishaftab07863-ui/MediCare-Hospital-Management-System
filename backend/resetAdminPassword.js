
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";

dotenv.config();

const resetAdminPassword = async () => {
    try {
        const email = process.argv[2]?.trim().toLowerCase();
        const newPassword = process.argv[3];

        if (!email || !newPassword) {
            console.log(
                'Usage: node resetAdminPassword.js "admin@email.com" "NewPassword"'
            );
            process.exitCode = 1;
            return;
        }

        if (newPassword.length < 8) {
            throw new Error("Password must contain at least 8 characters.");
        }

        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing from environment.");
        }

        await mongoose.connect(process.env.MONGO_URI);

        const admin = await User.findOne({
            email,
            role: "admin"
        }).select("+password");

        if (!admin) {
            throw new Error("Admin account not found.");
        }

        // Set password and save through Mongoose
        // The User pre-save hook will hash it.
        admin.password = newPassword;
        await admin.save();

        // Verify that a hashed password now exists
        const verifyAdmin = await User.findById(admin._id)
            .select("+password");

        const passwordValid = await bcrypt.compare(
            newPassword,
            verifyAdmin.password
        );

        if (!passwordValid) {
            throw new Error("Password verification failed.");
        }

        console.log("Admin password reset successfully.");
        console.log("Password verification: Passed.");

    } catch (error) {
        console.error("Password reset failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

resetAdminPassword();
