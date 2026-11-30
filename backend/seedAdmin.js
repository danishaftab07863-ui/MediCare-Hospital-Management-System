import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "./models/User.js";

dotenv.config();

const seedAdmin = async () => {
    try {
        if (
            !process.env.MONGO_URI ||
            !process.env.ADMIN_NAME ||
            !process.env.ADMIN_EMAIL ||
            !process.env.ADMIN_PASSWORD
        ) {
            throw new Error(
                "Please configure ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env"
            );
        }

        if (process.env.ADMIN_PASSWORD.length < 12) {
            throw new Error(
                "Admin password must be at least 12 characters"
            );
        }

        await mongoose.connect(process.env.MONGO_URI);

        const email = process.env.ADMIN_EMAIL.trim().toLowerCase();

        const existing = await User.findOne({ email });

        if (existing) {
            if (existing.role !== "admin") {
                throw new Error(
                    "This email already belongs to a non-admin account"
                );
            }

            console.log("Admin account already exists.");
            return;
        }

        await User.create({
            name: process.env.ADMIN_NAME,
            email,
            password: process.env.ADMIN_PASSWORD,
            role: "admin"
        });

        console.log("Admin account created successfully.");
    } catch (error) {
        console.error("Admin seed failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedAdmin();