import Doctor from "../models/Doctor.js";
import User from "../models/User.js";

// Patient/public: Get only available doctors with active accounts
export const getDoctors = async (req, res, next) => {
    try {
        const doctors = await Doctor.find({ available: true })
            .populate({
                path: "user",
                select: "name email phone",
                match: { isActive: true }
            })
            .sort({ createdAt: -1 });

        // Remove doctors whose User account is deactivated
        const activeDoctors = doctors.filter(
            (doctor) => doctor.user !== null
        );

        res.json({
            success: true,
            count: activeDoctors.length,
            doctors: activeDoctors
        });
    } catch (error) {
        next(error);
    }
};

// Admin: Get all doctors whose accounts are active,
// including doctors whose availability is turned OFF
export const getAllDoctorsForAdmin = async (req, res, next) => {
    try {
        const doctors = await Doctor.find()
            .populate({
                path: "user",
                select: "name email phone",
                match: { isActive: true }
            })
            .sort({ createdAt: -1 });

        const activeDoctors = doctors.filter(
            (doctor) => doctor.user !== null
        );

        res.json({
            success: true,
            count: activeDoctors.length,
            doctors: activeDoctors
        });
    } catch (error) {
        next(error);
    }
};

// Get single doctor
export const getDoctorById = async (req, res, next) => {
    try {
        const doctor = await Doctor.findById(req.params.id)
            .populate("user", "name email phone");

        if (!doctor || !doctor.user || !doctor.user.isActive) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found"
            });
        }

        res.json({
            success: true,
            doctor
        });
    } catch (error) {
        next(error);
    }
};

// Create a new doctor or reactivate a deactivated doctor
export const createDoctor = async (req, res, next) => {
    try {
        const {
            name,
            email,
            password,
            phone,
            specialization,
            qualification,
            experience,
            consultationFee,
            department,
            availableDays
        } = req.body;

        if (
            !name?.trim() ||
            !email?.trim() ||
            !specialization?.trim() ||
            !department?.trim() ||
            consultationFee === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Required doctor details are missing"
            });
        }

        if (
            !Number.isFinite(Number(consultationFee)) ||
            Number(consultationFee) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid consultation fee"
            });
        }

        if (
            !Number.isFinite(Number(experience || 0)) ||
            Number(experience || 0) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid experience"
            });
        }

        const validDays = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday"
        ];

        const days = availableDays === undefined ? [] : availableDays;

        if (
            !Array.isArray(days) ||
            !days.every((day) => validDays.includes(day)) ||
            new Set(days).size !== days.length
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid, non-duplicate available days"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        // Reactivate an existing deactivated doctor
        if (existingUser) {
            if (
                existingUser.role !== "doctor" ||
                existingUser.isActive
            ) {
                return res.status(409).json({
                    success: false,
                    message: "Email already registered"
                });
            }

            let doctor = await Doctor.findOne({
                user: existingUser._id
            });

            existingUser.name = name.trim();
            existingUser.phone = phone || "";
            existingUser.isActive = true;

            await existingUser.save();

            const doctorData = {
                specialization: specialization.trim(),
                qualification: qualification || "",
                experience: Number(experience || 0),
                consultationFee: Number(consultationFee),
                department: department.trim(),
                availableDays: days,
                available: true
            };

            if (doctor) {
                doctor.set(doctorData);
                await doctor.save();
            } else {
                doctor = await Doctor.create({
                    user: existingUser._id,
                    ...doctorData
                });
            }

            return res.status(200).json({
                success: true,
                message: "Previous doctor account reactivated successfully",
                doctor: await doctor.populate(
                    "user",
                    "name email phone"
                )
            });
        }

        // New doctor requires a password
        if (!password || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password,
            phone: phone || "",
            role: "doctor"
        });

        try {
            const doctor = await Doctor.create({
                user: user._id,
                specialization: specialization.trim(),
                qualification: qualification || "",
                experience: Number(experience || 0),
                consultationFee: Number(consultationFee),
                department: department.trim(),
                availableDays: days,
                available: true
            });

            return res.status(201).json({
                success: true,
                message: "Doctor created successfully",
                doctor: await doctor.populate(
                    "user",
                    "name email phone"
                )
            });
        } catch (error) {
            await User.findByIdAndDelete(user._id);
            throw error;
        }
    } catch (error) {
        next(error);
    }
};

// Update doctor details, schedule and availability
export const updateDoctor = async (req, res, next) => {
    try {
        const allowedFields = [
            "specialization",
            "qualification",
            "experience",
            "consultationFee",
            "department",
            "availableDays",
            "available"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (updates.consultationFee !== undefined) {
            const fee = Number(updates.consultationFee);

            if (!Number.isFinite(fee) || fee < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Consultation fee must be a valid non-negative number"
                });
            }

            updates.consultationFee = fee;
        }

        if (updates.experience !== undefined) {
            const experience = Number(updates.experience);

            if (!Number.isFinite(experience) || experience < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Experience must be a valid non-negative number"
                });
            }

            updates.experience = experience;
        }

        if (
            updates.available !== undefined &&
            typeof updates.available !== "boolean"
        ) {
            return res.status(400).json({
                success: false,
                message: "Availability must be true or false"
            });
        }

        const validDays = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday"
        ];

        if (updates.availableDays !== undefined) {
            if (
                !Array.isArray(updates.availableDays) ||
                !updates.availableDays.every(
                    (day) => validDays.includes(day)
                ) ||
                new Set(updates.availableDays).size !== updates.availableDays.length
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide valid, non-duplicate available days"
                });
            }
        }

        if (updates.specialization !== undefined) {
            if (
                typeof updates.specialization !== "string" ||
                !updates.specialization.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Specialization cannot be empty"
                });
            }

            updates.specialization = updates.specialization.trim();
        }

        if (updates.department !== undefined) {
            if (
                typeof updates.department !== "string" ||
                !updates.department.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Department cannot be empty"
                });
            }

            updates.department = updates.department.trim();
        }

        if (updates.qualification !== undefined) {
            if (typeof updates.qualification !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Qualification must be text"
                });
            }

            updates.qualification = updates.qualification.trim();
        }

        const doctor = await Doctor.findByIdAndUpdate(
            req.params.id,
            updates,
            {
                returnDocument: "after",
                runValidators: true
            }
        ).populate("user", "name email phone");

        if (!doctor || !doctor.user || !doctor.user.isActive) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found"
            });
        }

        res.json({
            success: true,
            message: "Doctor updated successfully",
            doctor
        });
    } catch (error) {
        next(error);
    }
};

// Soft delete / deactivate doctor
export const deleteDoctor = async (req, res, next) => {
    try {
        const doctor = await Doctor.findById(req.params.id);

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found"
            });
        }

        doctor.available = false;
        await doctor.save();

        await User.findByIdAndUpdate(doctor.user, {
            isActive: false
        });

        res.json({
            success: true,
            message: "Doctor deactivated successfully"
        });
    } catch (error) {
        next(error);
    }
};