
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "./models/User.js";

dotenv.config();

const checkUsers = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected successfully.");

        const users = await User.find({})
            .select("name email role isActive")
            .lean();

        console.log("\n========== MEDICARE USERS ==========\n");

        if (users.length === 0) {
            console.log("No users found in database.");
        }

        users.forEach((user, index) => {
            console.log(`User ${index + 1}`);
            console.log("Name:", user.name);
            console.log("Email:", user.email);
            console.log("Role:", user.role);
            console.log("Active:", user.isActive);
            console.log("-----------------------------------");
        });

        console.log("\nTotal users:", users.length);

    } catch (error) {
        console.error("Error:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

checkUsers();
