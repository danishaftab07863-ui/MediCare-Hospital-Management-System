
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            select: false
        },

        phone: {
            type: String,
            trim: true,
            default: ""
        },

        role: {
            type: String,
            enum: ["admin", "doctor", "patient"],
            default: "patient"
        },

        isActive: {
            type: Boolean,
            default: true
        },

        // Password reset security fields
        passwordResetToken: {
            type: String,
            select: false,
            default: undefined
        },

        passwordResetExpires: {
            type: Date,
            select: false,
            default: undefined
        },

        // Soft delete: keeps historical records safe
        isDeleted: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

// Hash password before saving
userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    this.password = await bcrypt.hash(this.password, 12);
});

// Compare entered password with hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
    if (!this.password || !enteredPassword) {
        return false;
    }

    return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
