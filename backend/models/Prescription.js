
import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        dosage: {
            type: String,
            required: true,
            trim: true
        },
        frequency: {
            type: String,
            required: true,
            trim: true
        },
        duration: {
            type: String,
            required: true,
            trim: true
        },
        instructions: {
            type: String,
            default: "",
            trim: true
        }
    },
    { _id: true }
);

const prescriptionSchema = new mongoose.Schema(
    {
        appointment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Appointment",
            required: true,
            unique: true
        },

        patient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        doctor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Doctor",
            required: true
        },

        diagnosis: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },

        medicines: {
            type: [medicineSchema],
            validate: {
                validator: (items) =>
                    Array.isArray(items) && items.length > 0,
                message: "At least one medicine is required"
            }
        },

        instructions: {
            type: String,
            default: "",
            maxlength: 2000
        },

        followUpDate: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

const Prescription = mongoose.model(
    "Prescription",
    prescriptionSchema
);

export default Prescription;
