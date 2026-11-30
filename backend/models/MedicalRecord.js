
import mongoose from "mongoose";

const medicalRecordSchema = new mongoose.Schema(
    {
        patient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        title: {
            type: String,
            required: [true, "Record title is required"],
            trim: true,
            maxlength: 150
        },

        documentType: {
            type: String,
            required: true,
            enum: [
                "Lab Report",
                "X-Ray",
                "Scan",
                "Prescription",
                "Discharge Summary",
                "Other"
            ]
        },

        description: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        reportDate: {
            type: Date,
            required: true
        },

        fileName: {
            type: String,
            required: true
        },

        filePath: {
            type: String,
            required: true,
            select: false
        },

        mimeType: {
            type: String,
            required: true,
            enum: [
                "application/pdf",
                "image/jpeg",
                "image/png"
            ]
        },

        fileSize: {
            type: Number,
            required: true
        },

        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

medicalRecordSchema.index({
    patient: 1,
    reportDate: -1
});

const MedicalRecord = mongoose.model(
    "MedicalRecord",
    medicalRecordSchema
);

export default MedicalRecord;
