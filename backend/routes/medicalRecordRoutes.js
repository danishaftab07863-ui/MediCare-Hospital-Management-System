
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

import {
    uploadMedicalRecord,
    getMedicalRecords,
    downloadMedicalRecord,
    deleteMedicalRecord
} from "../controllers/medicalRecordController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Private upload directory
const uploadDirectory = path.resolve(
    "private_uploads",
    "medical-records"
);

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, {
        recursive: true
    });
}

// Allowed MIME types
const allowedMimeTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png"
];

// Use server-generated filenames and extensions.
const extensionsByMimeType = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png"
};

// Multer storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension =
            extensionsByMimeType[file.mimetype];

        cb(
            null,
            `${randomUUID()}${extension || ".upload"}`
        );
    }
});

// Initial MIME check.
// Actual file signatures are checked in the controller.
const fileFilter = (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
        return cb(
            new Error(
                "Only PDF, JPG and PNG files are allowed."
            )
        );
    }

    cb(null, true);
};

// Upload configuration
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 10,
        parts: 12
    }
});

// Convert Multer errors into clean JSON responses.
const handleMedicalRecordUpload = (req, res, next) => {
    upload.single("document")(req, res, (error) => {
        if (!error) {
            return next();
        }

        if (error instanceof multer.MulterError) {
            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({
                    success: false,
                    message: "File size cannot exceed 5 MB."
                });
            }

            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(400).json({
            success: false,
            message: error.message ||
                "Unable to upload document."
        });
    });
};

// All medical record routes require authentication.
router.use(protect);

// Admin can upload documents.
router.post(
    "/",
    authorize("admin"),
    handleMedicalRecordUpload,
    uploadMedicalRecord
);

// Admin sees all records; patients see only their own.
router.get(
    "/",
    authorize("admin", "patient"),
    getMedicalRecords
);

// Admin and owning patient can preview/download.
router.get(
    "/:id/download",
    authorize("admin", "patient"),
    downloadMedicalRecord
);

// Only admin can delete documents.
router.delete(
    "/:id",
    authorize("admin"),
    deleteMedicalRecord
);

export default router;
