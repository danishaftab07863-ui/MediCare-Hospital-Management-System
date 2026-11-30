import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        specialization: {
            type: String,
            required: true,
            trim: true
        },

        qualification: {
            type: String,
            default: ""
        },

        experience: {
            type: Number,
            default: 0,
            min: 0
        },

        consultationFee: {
            type: Number,
            required: true,
            min: 0
        },

        department: {
            type: String,
            required: true
        },

        availableDays: [{
            type: String,
            enum: [
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday"
            ]
        }],

        available: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

const Doctor = mongoose.model("Doctor", doctorSchema);

export default Doctor;