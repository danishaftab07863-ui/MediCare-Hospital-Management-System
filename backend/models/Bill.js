import mongoose from "mongoose";

const billSchema = new mongoose.Schema(
    {
        patient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        appointment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Appointment",
            required: true
        },

        description: {
            type: String,
            default: "Hospital Consultation"
        },

        amount: {
            type: Number,
            required: true,
            min: 0
        },

        paymentStatus: {
            type: String,
            enum: ["Pending", "Paid", "Failed"],
            default: "Pending"
        },

        paymentMethod: {
            type: String,
            enum: ["Cash", "Card", "Online", "Other"],
            default: "Other"
        },

        paidAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

const Bill = mongoose.model("Bill", billSchema);

export default Bill;