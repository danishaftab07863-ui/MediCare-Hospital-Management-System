
import fs from "fs/promises";
import path from "path";
import mongoose from "mongoose";

import MedicalRecord from "../models/MedicalRecord.js";
import User from "../models/User.js";

const uploadDirectory = path.resolve(
    "private_uploads",
    "medical-records"
);

const allowedMimeTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png"
];

const allowedDocumentTypes = [
    "Lab Report",
    "X-Ray",
    "Scan",
    "Prescription",
    "Discharge Summary",
    "Other"
];

// Keep file access restricted to the private upload directory.
const getSafeFilePath = (filePath) => {
    if (!filePath || typeof filePath !== "string") {
        throw new Error("Invalid document path.");
    }

    const resolvedPath = path.resolve(filePath);
    const relativePath = path.relative(
        uploadDirectory,
        resolvedPath
    );

    if (
        !relativePath ||
        relativePath.startsWith("..") ||
        path.isAbsolute(relativePath)
    ) {
        throw new Error("Invalid document path.");
    }

    return resolvedPath;
};

// Detect actual file format using its binary signature.
const detectFileMimeType = async (filePath) => {
    const fileHandle = await fs.open(filePath, "r");

    try {
        const buffer = Buffer.alloc(8);

        const { bytesRead } = await fileHandle.read(
            buffer,
            0,
            8,
            0
        );

        const signature = buffer.subarray(0, bytesRead);

        // PDF signature: %PDF-
        if (
            signature.length >= 5 &&
            signature.subarray(0, 5).toString() === "%PDF-"
        ) {
            return "application/pdf";
        }

        // JPEG signature: FF D8 FF
        if (
            signature.length >= 3 &&
            signature[0] === 0xff &&
            signature[1] === 0xd8 &&
            signature[2] === 0xff
        ) {
            return "image/jpeg";
        }

        // PNG signature
        if (
            signature.length >= 8 &&
            signature.equals(
                Buffer.from([
                    0x89,
                    0x50,
                    0x4e,
                    0x47,
                    0x0d,
                    0x0a,
                    0x1a,
                    0x0a
                ])
            )
        ) {
            return "image/png";
        }

        return null;
    } finally {
        await fileHandle.close();
    }
};

// Safely remove an uploaded file.
const removeUploadedFile = async (filePath) => {
    if (!filePath) return;

    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error(
                "Uploaded file cleanup failed:",
                error.message
            );
        }
    }
};

// Upload medical record
export const uploadMedicalRecord = async (req, res, next) => {
    // Capture immediately so every validation failure can clean it up.
    const uploadedPath = req.file?.path;

    let recordCreated = false;

    const rejectUpload = async (statusCode, message) => {
        if (!recordCreated) {
            await removeUploadedFile(uploadedPath);
        }

        return res.status(statusCode).json({
            success: false,
            message
        });
    };

    try {
        const {
            patient,
            title,
            documentType,
            description,
            reportDate
        } = req.body;

        // File is required.
        if (!req.file || !uploadedPath) {
            return rejectUpload(
                400,
                "Please select a document to upload."
            );
        }

        // Validate required fields.
        if (
            !mongoose.Types.ObjectId.isValid(patient) ||
            !title?.trim() ||
            !documentType ||
            !reportDate
        ) {
            return rejectUpload(
                400,
                "Patient, title, document type and report date are required."
            );
        }

        if (title.trim().length > 150) {
            return rejectUpload(
                400,
                "Document title cannot exceed 150 characters."
            );
        }

        if (
            description &&
            description.trim().length > 1000
        ) {
            return rejectUpload(
                400,
                "Description cannot exceed 1000 characters."
            );
        }

        if (!allowedDocumentTypes.includes(documentType)) {
            return rejectUpload(
                400,
                "Invalid document type."
            );
        }

        // Check the claimed MIME type.
        if (!allowedMimeTypes.includes(req.file.mimetype)) {
            return rejectUpload(
                400,
                "Only PDF, JPG and PNG files are allowed."
            );
        }

        // Check the actual binary signature.
        const detectedMimeType = await detectFileMimeType(
            uploadedPath
        );

        if (!detectedMimeType) {
            return rejectUpload(
                400,
                "Invalid or unsupported document file."
            );
        }

        // Claimed MIME and actual file content must match.
        if (detectedMimeType !== req.file.mimetype) {
            return rejectUpload(
                400,
                "File content does not match its declared format."
            );
        }

        // Validate report date.
        const parsedDate = new Date(reportDate);

        if (
            Number.isNaN(parsedDate.getTime()) ||
            !Number.isFinite(parsedDate.getTime())
        ) {
            return rejectUpload(
                400,
                "Invalid report date."
            );
        }

        // Verify patient account.
        const patientExists = await User.findOne({
            _id: patient,
            role: "patient",
            isActive: true,
            isDeleted: { $ne: true }
        }).select("_id");

        if (!patientExists) {
            return rejectUpload(
                404,
                "Active patient not found."
            );
        }

        // Store only a safe basename as the original filename.
        const safeOriginalName = path
            .basename(req.file.originalname)
            .replace(/[\r\n"]/g, "_")
            .slice(0, 200);

        const record = await MedicalRecord.create({
            patient,
            title: title.trim(),
            documentType,
            description: description?.trim() || "",
            reportDate: parsedDate,
            fileName: safeOriginalName,
            filePath: uploadedPath,
            mimeType: detectedMimeType,
            fileSize: req.file.size,
            uploadedBy: req.user._id
        });

        // From this point the file belongs to a database record.
        recordCreated = true;

        const populatedRecord = await MedicalRecord.findById(
            record._id
        )
            .select("-filePath")
            .populate("patient", "name email phone")
            .populate("uploadedBy", "name role");

        return res.status(201).json({
            success: true,
            message: "Medical record uploaded successfully.",
            record: populatedRecord
        });
    } catch (error) {
        if (!recordCreated) {
            await removeUploadedFile(uploadedPath);
        }

        next(error);
    }
};

// Get medical records
export const getMedicalRecords = async (req, res, next) => {
    try {
        const filter = {};

        // Patients can only see their own records.
        if (req.user.role === "patient") {
            filter.patient = req.user._id;
        } else if (req.query.patientId) {
            if (
                !mongoose.Types.ObjectId.isValid(
                    req.query.patientId
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid patient ID."
                });
            }

            filter.patient = req.query.patientId;
        }

        const records = await MedicalRecord.find(filter)
            .select("-filePath")
            .populate("patient", "name email phone")
            .populate("uploadedBy", "name role")
            .sort({
                reportDate: -1,
                createdAt: -1
            });

        return res.status(200).json({
            success: true,
            count: records.length,
            records
        });
    } catch (error) {
        next(error);
    }
};

// Preview or download a medical document
export const downloadMedicalRecord = async (
    req,
    res,
    next
) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid record ID."
            });
        }

        const record = await MedicalRecord.findById(id)
            .select("+filePath");

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Medical record not found."
            });
        }

        // Patients can access only their own documents.
        if (
            req.user.role === "patient" &&
            record.patient.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to access this document."
            });
        }

        const safePath = getSafeFilePath(record.filePath);

        const fileStats = await fs.stat(safePath);

        if (!fileStats.isFile()) {
            return res.status(404).json({
                success: false,
                message: "Document file not found."
            });
        }

        // Recheck file signature before serving it.
        const actualMimeType = await detectFileMimeType(
            safePath
        );

        if (
            !actualMimeType ||
            actualMimeType !== record.mimeType
        ) {
            return res.status(400).json({
                success: false,
                message: "Document file failed security validation."
            });
        }

        const safeFileName = path
            .basename(record.fileName)
            .replace(/[\r\n"]/g, "_");

        res.setHeader("Content-Type", actualMimeType);

        res.setHeader(
            "Content-Disposition",
            `inline; filename="${safeFileName}"`
        );

        res.setHeader(
            "X-Content-Type-Options",
            "nosniff"
        );

        res.setHeader(
            "Cache-Control",
            "private, no-store"
        );

        return res.sendFile(safePath);
    } catch (error) {
        if (error.code === "ENOENT") {
            return res.status(404).json({
                success: false,
                message: "Document file not found."
            });
        }

        if (error.message === "Invalid document path.") {
            return res.status(400).json({
                success: false,
                message: "Invalid document path."
            });
        }

        next(error);
    }
};

// Delete medical record
export const deleteMedicalRecord = async (
    req,
    res,
    next
) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid record ID."
            });
        }

        const record = await MedicalRecord.findById(id)
            .select("+filePath");

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Medical record not found."
            });
        }

        const safePath = getSafeFilePath(record.filePath);

        // Delete database entry first, then clean up the file.
        await MedicalRecord.deleteOne({
            _id: record._id
        });

        await removeUploadedFile(safePath);

        return res.status(200).json({
            success: true,
            message: "Medical record deleted successfully."
        });
    } catch (error) {
        if (error.message === "Invalid document path.") {
            return res.status(400).json({
                success: false,
                message: "Invalid document path."
            });
        }

        next(error);
    }
};
