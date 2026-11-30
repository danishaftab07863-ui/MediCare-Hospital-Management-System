
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    Stethoscope,
    Pencil,
    UserX,
    Trash2,
    X,
    RefreshCw,
    IndianRupee,
    Clock,
    CalendarDays,
    Users,
    Power,
    CheckCircle,
    AlertCircle,
    Phone,
    MessageCircle,
    Mail,
    HeartPulse,
    ShieldCheck,
    Building2,
    GraduationCap,
    Filter,
    UserRound,
} from "lucide-react";

import api from "../lib/api";
import { useAuth } from "../context/AuthContext";

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const emptyForm = {
    name: "",
    email: "",
    password: "",
    phone: "",
    specialization: "",
    qualification: "",
    experience: "0",
    consultationFee: "",
    department: "",
    availableDays: [],
    available: true,
};

function getDoctorId(doctor) {
    return doctor?._id || doctor?.id;
}

function getDoctorName(doctor) {
    return doctor?.user?.name || "Unknown Doctor";
}

function getErrorMessage(error) {
    return (
        error.response?.data?.message ||
        error.message ||
        "Something went wrong. Please try again."
    );
}

function getWhatsAppNumber(phone) {
    if (!phone) return "";

    let number = String(phone).replace(/\D/g, "");

    if (number.length === 10) {
        number = `91${number}`;
    }

    if (number.length < 11 || number.length > 15) {
        return "";
    }

    return number;
}

function getStatusStyle(status) {
    switch (status) {
        case true:
            return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
        case false:
            return "bg-red-50 text-red-700 ring-red-600/20";
        default:
            return "bg-slate-100 text-slate-600";
    }
}

function ContactActions({ doctor }) {
    const phone = doctor?.user?.phone || "";
    const email = doctor?.user?.email || "";

    const callNumber = phone
        ? phone.replace(/[^\d+]/g, "")
        : "";

    const whatsappNumber = getWhatsAppNumber(phone);

    const whatsappMessage = encodeURIComponent(
        `Hello Dr. ${doctor?.user?.name || ""}, I would like to contact you regarding a consultation.`
    );

    const whatsappUrl = whatsappNumber
        ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`
        : "";

    const baseClass =
        "flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-all duration-200";

    return (
        <div className="grid grid-cols-3 gap-2">
            <a
                href={callNumber ? `tel:${callNumber}` : undefined}
                aria-disabled={!callNumber}
                onClick={(event) => {
                    if (!callNumber) event.preventDefault();
                }}
                className={`${baseClass} ${callNumber
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                    }`}
            >
                <Phone size={15} />
                Call
            </a>

            <a
                href={whatsappUrl || undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!whatsappUrl}
                onClick={(event) => {
                    if (!whatsappUrl) event.preventDefault();
                }}
                className={`${baseClass} ${whatsappUrl
                        ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                        : "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                    }`}
            >
                <MessageCircle size={15} />
                WhatsApp
            </a>

            <a
                href={email ? `mailto:${email}` : undefined}
                aria-disabled={!email}
                onClick={(event) => {
                    if (!email) event.preventDefault();
                }}
                className={`${baseClass} ${email
                        ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        : "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                    }`}
            >
                <Mail size={15} />
                Email
            </a>
        </div>
    );
}

function StatCard({ title, value, icon: Icon, color, iconBg, subtitle }) {
    return (
        <div className="group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/60">
            <div className="absolute -right-7 -top-7 h-24 w-24 rounded-full bg-slate-50 transition-transform duration-500 group-hover:scale-150" />

            <div className="relative flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-medium text-slate-500">
                        {title}
                    </p>

                    <h3 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                        {value}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400">
                        {subtitle}
                    </p>
                </div>

                <div className={`rounded-xl p-3 ${iconBg}`}>
                    <Icon size={23} className={color} />
                </div>
            </div>
        </div>
    );
}

function InfoItem({ icon: Icon, label, value }) {
    return (
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:bg-blue-50/60">
            <div className="flex items-center gap-2 text-slate-400">
                <Icon size={15} />
                <span className="text-xs">{label}</span>
            </div>

            <p className="mt-1 break-words text-sm font-semibold text-slate-700">
                {value}
            </p>
        </div>
    );
}

function FormField({ label, children }) {
    return (
        <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
                {label}
            </label>
            {children}
        </div>
    );
}

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100";

export default function Doctors() {
    const { user } = useAuth();

    const isAdmin = user?.role === "admin";

    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [togglingId, setTogglingId] = useState(null);
    const [deactivatingId, setDeactivatingId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const [search, setSearch] = useState("");
    const [departmentFilter, setDepartmentFilter] = useState("All");
    const [availabilityFilter, setAvailabilityFilter] = useState("All");

    const [modalOpen, setModalOpen] = useState(false);
    const [editingDoctor, setEditingDoctor] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Fetch doctors
    const fetchDoctors = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const endpoint = isAdmin
                ? "/doctors/admin/all"
                : "/doctors";

            const response = await api.get(endpoint);
            const data = response.data?.doctors || [];

            setDoctors(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [isAdmin]);

    useEffect(() => {
        fetchDoctors();
    }, [fetchDoctors]);

    // Department options
    const departments = useMemo(() => {
        const values = doctors
            .map((doctor) => doctor.department)
            .filter(Boolean);

        return ["All", ...new Set(values)];
    }, [doctors]);

    // Search and filters
    const filteredDoctors = useMemo(() => {
        return doctors.filter((doctor) => {
            const name = getDoctorName(doctor).toLowerCase();

            const specialization = (
                doctor.specialization || ""
            ).toLowerCase();

            const department = (
                doctor.department || ""
            ).toLowerCase();

            const query = search.trim().toLowerCase();

            const matchesSearch =
                !query ||
                name.includes(query) ||
                specialization.includes(query) ||
                department.includes(query);

            const matchesDepartment =
                departmentFilter === "All" ||
                doctor.department === departmentFilter;

            const isAvailable = doctor.available !== false;

            const matchesAvailability =
                availabilityFilter === "All" ||
                (availabilityFilter === "Available" && isAvailable) ||
                (availabilityFilter === "Unavailable" && !isAvailable);

            return (
                matchesSearch &&
                matchesDepartment &&
                matchesAvailability
            );
        });
    }, [
        doctors,
        search,
        departmentFilter,
        availabilityFilter,
    ]);

    const availableCount = doctors.filter(
        (doctor) => doctor.available !== false
    ).length;

    const unavailableCount = doctors.length - availableCount;

    const updateField = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const toggleDay = (day) => {
        setForm((previous) => ({
            ...previous,
            availableDays: previous.availableDays.includes(day)
                ? previous.availableDays.filter((item) => item !== day)
                : [...previous.availableDays, day],
        }));
    };

    const openAddModal = () => {
        setEditingDoctor(null);
        setForm(emptyForm);
        setError("");
        setSuccess("");
        setModalOpen(true);
    };

    const openEditModal = (doctor) => {
        setEditingDoctor(doctor);

        setForm({
            name: doctor.user?.name || "",
            email: doctor.user?.email || "",
            password: "",
            phone: doctor.user?.phone || "",
            specialization: doctor.specialization || "",
            qualification: doctor.qualification || "",
            experience: String(doctor.experience ?? 0),
            consultationFee: String(doctor.consultationFee ?? ""),
            department: doctor.department || "",
            availableDays: Array.isArray(doctor.availableDays)
                ? doctor.availableDays
                : [],
            available: doctor.available !== false,
        });

        setError("");
        setSuccess("");
        setModalOpen(true);
    };

    const closeModal = () => {
        if (submitting) return;

        setModalOpen(false);
        setEditingDoctor(null);
        setForm(emptyForm);
        setError("");
    };

    // Add or update doctor
    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!isAdmin) return;

        setError("");
        setSuccess("");

        if (
            !form.name.trim() ||
            !form.specialization.trim() ||
            !form.department.trim() ||
            !form.consultationFee
        ) {
            setError("Please fill all required fields.");
            return;
        }

        if (!editingDoctor) {
            if (!form.email.trim() || !form.password) {
                setError("Email and password are required.");
                return;
            }

            if (form.password.length < 8) {
                setError("Password must contain at least 8 characters.");
                return;
            }
        }

        const experience = Number(form.experience);
        const consultationFee = Number(form.consultationFee);

        if (
            !Number.isFinite(experience) ||
            experience < 0 ||
            !Number.isFinite(consultationFee) ||
            consultationFee < 0
        ) {
            setError("Please enter valid experience and consultation fee.");
            return;
        }

        const payload = {
            specialization: form.specialization.trim(),
            qualification: form.qualification.trim(),
            experience,
            consultationFee,
            department: form.department.trim(),
            availableDays: form.availableDays,
            available: form.available,
        };

        setSubmitting(true);

        try {
            if (editingDoctor) {
                await api.put(
                    `/doctors/${getDoctorId(editingDoctor)}`,
                    payload
                );

                setSuccess(
                    "Doctor schedule and details updated successfully."
                );
            } else {
                await api.post("/doctors", {
                    ...payload,
                    name: form.name.trim(),
                    email: form.email.trim(),
                    password: form.password,
                    phone: form.phone.trim(),
                });

                setSuccess("Doctor added successfully.");
            }

            setModalOpen(false);
            setEditingDoctor(null);
            setForm(emptyForm);

            await fetchDoctors();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    // Turn doctor availability ON/OFF
    const handleAvailabilityToggle = async (doctor) => {
        if (!isAdmin) return;

        const doctorId = getDoctorId(doctor);
        const nextAvailability = doctor.available === false;

        setTogglingId(doctorId);
        setError("");
        setSuccess("");

        try {
            const response = await api.put(
                `/doctors/${doctorId}`,
                {
                    available: nextAvailability,
                }
            );

            const updatedDoctor = response.data?.doctor;

            setDoctors((previous) =>
                previous.map((item) =>
                    getDoctorId(item) === doctorId
                        ? updatedDoctor
                            ? {
                                ...item,
                                ...updatedDoctor,
                                user: updatedDoctor.user || item.user,
                            }
                            : {
                                ...item,
                                available: nextAvailability,
                            }
                        : item
                )
            );

            setSuccess(
                `${getDoctorName(doctor)} is now ${nextAvailability ? "available" : "unavailable"
                }.`
            );
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setTogglingId(null);
        }
    };

    // Deactivate doctor using doctor endpoint
    const handleDeactivate = async (doctor) => {
        if (!isAdmin) return;

        const confirmed = window.confirm(
            `Are you sure you want to deactivate ${getDoctorName(doctor)}?`
        );

        if (!confirmed) return;

        const doctorId = getDoctorId(doctor);

        setDeactivatingId(doctorId);
        setError("");
        setSuccess("");

        try {
            await api.delete(`/doctors/${doctorId}`);

            setSuccess("Doctor deactivated successfully.");
            await fetchDoctors();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setDeactivatingId(null);
        }
    };

    // Permanently hide doctor account using soft-delete endpoint
    const handleDeleteDoctor = async (doctor) => {
        if (!isAdmin) return;

        const userId = doctor?.user?._id;

        if (!userId) {
            setError("Doctor account ID not found. Please refresh and try again.");
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to delete ${getDoctorName(doctor)}?\n\nThis doctor will be removed from the active directory. Existing appointments and billing records will be preserved.`
        );

        if (!confirmed) return;

        setDeletingId(userId);
        setError("");
        setSuccess("");

        try {
            // IMPORTANT: This endpoint requires the User ID,
            // not the Doctor profile ID.
            await api.delete(`/users/${userId}`);

            setDoctors((previous) =>
                previous.filter(
                    (item) => item.user?._id !== userId
                )
            );

            setSuccess(
                `${getDoctorName(doctor)} has been deleted successfully. Historical records have been preserved.`
            );

            // Refresh the admin directory from backend
            await fetchDoctors();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="space-y-7 pb-8">

            {/* Header */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10243e] via-[#17466b] to-[#087e8b] p-6 text-white shadow-xl shadow-blue-950/10 sm:p-8">
                <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
                <div className="absolute -bottom-24 right-36 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

                <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div>
                        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-cyan-100">
                            <HeartPulse size={15} />
                            Hospital Management
                        </div>

                        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                            Doctors Management
                        </h2>

                        <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                            Manage your medical team, professional profiles,
                            consultation fees and weekly availability.
                        </p>

                        <div className="mt-6 flex flex-wrap gap-3">
                            <span className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur-sm">
                                <Stethoscope size={17} />
                                Medical Team
                            </span>

                            <span className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-blue-50">
                                <ShieldCheck size={17} />
                                {isAdmin ? "Administrator Access" : "Doctor Directory"}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={fetchDoctors}
                            disabled={loading}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-50"
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh
                        </button>

                        {isAdmin && (
                            <button
                                type="button"
                                onClick={openAddModal}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#123653] shadow-lg transition hover:-translate-y-0.5 hover:bg-cyan-50"
                            >
                                <Plus size={18} />
                                Add Doctor
                            </button>
                        )}
                    </div>
                </div>
            </section>

            {/* Alerts */}
            {error && !modalOpen && (
                <div className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <div className="flex items-start gap-2">
                        <AlertCircle size={18} className="mt-0.5 shrink-0" />
                        <span>{error}</span>
                    </div>

                    <button
                        onClick={() => setError("")}
                        type="button"
                        className="rounded-lg p-1 hover:bg-red-100"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <div className="flex items-center gap-2">
                        <CheckCircle size={18} />
                        {success}
                    </div>

                    <button
                        onClick={() => setSuccess("")}
                        type="button"
                        className="rounded-lg p-1 hover:bg-emerald-100"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <section>
                <div className="mb-5">
                    <h3 className="text-lg font-bold text-slate-900">
                        Doctors Overview
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                        Current doctor directory statistics
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        title="Total Doctors"
                        value={doctors.length}
                        icon={Users}
                        color="text-blue-600"
                        iconBg="bg-blue-50"
                        subtitle="Registered doctor profiles"
                    />

                    <StatCard
                        title="Available"
                        value={availableCount}
                        icon={CheckCircle}
                        color="text-emerald-600"
                        iconBg="bg-emerald-50"
                        subtitle="Ready for appointments"
                    />

                    <StatCard
                        title="Unavailable"
                        value={unavailableCount}
                        icon={AlertCircle}
                        color="text-red-600"
                        iconBg="bg-red-50"
                        subtitle="Currently turned off"
                    />

                    <StatCard
                        title="Search Results"
                        value={filteredDoctors.length}
                        icon={Search}
                        color="text-violet-600"
                        iconBg="bg-violet-50"
                        subtitle="Matching doctor profiles"
                    />
                </div>
            </section>

            {/* Search and Filters */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                    <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                        <Filter size={17} />
                    </div>

                    <div>
                        <h3 className="font-bold text-slate-800">
                            Find a Doctor
                        </h3>
                        <p className="text-xs text-slate-400">
                            Search and filter the doctor directory
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="relative">
                        <Search
                            size={18}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search doctor or specialization..."
                            className={`${inputClass} pl-11`}
                        />
                    </div>

                    <select
                        value={departmentFilter}
                        onChange={(event) =>
                            setDepartmentFilter(event.target.value)
                        }
                        className={inputClass}
                    >
                        {departments.map((department) => (
                            <option key={department} value={department}>
                                {department === "All"
                                    ? "All Departments"
                                    : department}
                            </option>
                        ))}
                    </select>

                    <select
                        value={availabilityFilter}
                        onChange={(event) =>
                            setAvailabilityFilter(event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="All">All Availability</option>
                        <option value="Available">Available</option>
                        <option value="Unavailable">Unavailable</option>
                    </select>
                </div>
            </section>

            {/* Doctor List */}
            <section>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">
                            {isAdmin ? "Medical Team" : "Our Doctors"}
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                            {filteredDoctors.length} doctor
                            {filteredDoctors.length !== 1 ? "s" : ""} found
                        </p>
                    </div>

                    <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                        {isAdmin ? "Admin Directory" : "Available Doctors"}
                    </span>
                </div>

                {loading ? (
                    <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white">
                        <RefreshCw
                            size={32}
                            className="animate-spin text-blue-600"
                        />
                        <p className="mt-4 text-sm font-medium text-slate-500">
                            Loading doctors...
                        </p>
                    </div>
                ) : filteredDoctors.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                            <Stethoscope size={32} />
                        </div>

                        <h3 className="mt-4 text-lg font-bold text-slate-800">
                            No doctors found
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                            Try another search or change your filters.
                        </p>

                        <button
                            type="button"
                            onClick={() => {
                                setSearch("");
                                setDepartmentFilter("All");
                                setAvailabilityFilter("All");
                            }}
                            className="mt-5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                        >
                            Clear Filters
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                        {filteredDoctors.map((doctor) => {
                            const doctorId = getDoctorId(doctor);
                            const userId = doctor.user?._id;
                            const isAvailable = doctor.available !== false;

                            return (
                                <article
                                    key={doctorId}
                                    className="group overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/60"
                                >
                                    <div className="h-1.5 bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-400" />

                                    <div className="p-5 sm:p-6">
                                        {/* Doctor Header */}
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-100 text-blue-700 ring-1 ring-blue-100">
                                                    <Stethoscope size={27} />
                                                </div>

                                                <div className="min-w-0">
                                                    <h3 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                                                        {getDoctorName(doctor)}
                                                    </h3>

                                                    <p className="mt-1 truncate text-sm font-semibold text-blue-600">
                                                        {doctor.specialization}
                                                    </p>

                                                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                                                        <Building2 size={13} />
                                                        {doctor.department}
                                                    </p>
                                                </div>
                                            </div>

                                            <span
                                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${getStatusStyle(isAvailable)}`}
                                            >
                                                <span
                                                    className={`h-1.5 w-1.5 rounded-full ${isAvailable
                                                            ? "bg-emerald-500"
                                                            : "bg-red-500"
                                                        }`}
                                                />
                                                {isAvailable
                                                    ? "Available"
                                                    : "Unavailable"}
                                            </span>
                                        </div>

                                        {/* Doctor Details */}
                                        <div className="my-5 grid grid-cols-2 gap-3">
                                            <InfoItem
                                                icon={Clock}
                                                label="Experience"
                                                value={`${doctor.experience || 0} years`}
                                            />

                                            <InfoItem
                                                icon={IndianRupee}
                                                label="Consultation Fee"
                                                value={`₹${Number(
                                                    doctor.consultationFee || 0
                                                ).toLocaleString("en-IN")}`}
                                            />

                                            <InfoItem
                                                icon={GraduationCap}
                                                label="Qualification"
                                                value={
                                                    doctor.qualification ||
                                                    "Not specified"
                                                }
                                            />

                                            <InfoItem
                                                icon={CalendarDays}
                                                label="Available Days"
                                                value={
                                                    doctor.availableDays?.length
                                                        ? doctor.availableDays.join(", ")
                                                        : "Flexible"
                                                }
                                            />
                                        </div>

                                        {/* Contact Details */}
                                        <div className="space-y-2 border-t border-slate-100 pt-4">
                                            <p className="flex items-center gap-2 break-all text-xs text-slate-500">
                                                <Mail
                                                    size={14}
                                                    className="shrink-0 text-slate-400"
                                                />
                                                {doctor.user?.email ||
                                                    "Email unavailable"}
                                            </p>

                                            <p className="flex items-center gap-2 text-xs text-slate-500">
                                                <Phone
                                                    size={14}
                                                    className="shrink-0 text-slate-400"
                                                />
                                                {doctor.user?.phone ||
                                                    "Phone unavailable"}
                                            </p>
                                        </div>

                                        {/* Contact Actions */}
                                        <div className="mt-4">
                                            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                                                Contact Doctor
                                            </p>

                                            <ContactActions doctor={doctor} />
                                        </div>

                                        {/* Admin Actions */}
                                        {isAdmin && (
                                            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openEditModal(doctor)
                                                    }
                                                    disabled={
                                                        deletingId === userId ||
                                                        deactivatingId === doctorId
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                                                >
                                                    <Pencil size={14} />
                                                    Edit Schedule
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleAvailabilityToggle(doctor)
                                                    }
                                                    disabled={
                                                        togglingId === doctorId ||
                                                        deactivatingId === doctorId ||
                                                        deletingId === userId
                                                    }
                                                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${isAvailable
                                                            ? "border-amber-200 bg-amber-50/50 text-amber-700 hover:bg-amber-100"
                                                            : "border-emerald-200 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-100"
                                                        }`}
                                                >
                                                    <Power size={14} />

                                                    {togglingId === doctorId
                                                        ? "Updating..."
                                                        : isAvailable
                                                            ? "Turn Off"
                                                            : "Turn On"}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleDeactivate(doctor)
                                                    }
                                                    disabled={
                                                        deactivatingId === doctorId ||
                                                        togglingId === doctorId ||
                                                        deletingId === userId
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50/50 px-3 py-2.5 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    <UserX size={14} />
                                                    {deactivatingId === doctorId
                                                        ? "Deactivating..."
                                                        : "Deactivate"}
                                                </button>

                                                {/* NEW DELETE BUTTON */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleDeleteDoctor(doctor)
                                                    }
                                                    disabled={
                                                        !userId ||
                                                        deletingId === userId ||
                                                        deactivatingId === doctorId ||
                                                        togglingId === doctorId
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    {deletingId === userId ? (
                                                        <RefreshCw
                                                            size={14}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Trash2 size={14} />
                                                    )}

                                                    {deletingId === userId
                                                        ? "Deleting..."
                                                        : "Delete Doctor"}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Add/Edit Doctor Modal */}
            {modalOpen && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeModal();
                        }
                    }}
                >
                    <div className="my-auto w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl">
                        {/* Modal Header */}
                        <div className="relative overflow-hidden bg-gradient-to-r from-[#10243e] to-[#087e8b] px-6 py-5 text-white">
                            <div className="absolute -right-8 -top-12 h-36 w-36 rounded-full border-[20px] border-white/5" />

                            <div className="relative flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="rounded-xl bg-white/15 p-3">
                                        {editingDoctor ? (
                                            <Pencil size={22} />
                                        ) : (
                                            <Plus size={22} />
                                        )}
                                    </div>

                                    <div>
                                        <h3 className="text-lg font-bold">
                                            {editingDoctor
                                                ? "Edit Doctor & Schedule"
                                                : "Add New Doctor"}
                                        </h3>

                                        <p className="mt-1 text-xs text-blue-100">
                                            Manage professional details and weekly availability.
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={submitting}
                                    className="rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
                                >
                                    <X size={21} />
                                </button>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="max-h-[65vh] space-y-6 overflow-y-auto p-5 sm:p-7">
                                {error && (
                                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                        <AlertCircle size={18} className="mt-0.5 shrink-0" />
                                        {error}
                                    </div>
                                )}

                                {/* Personal Details */}
                                <div>
                                    <div className="mb-4 flex items-center gap-2">
                                        <UserRound size={18} className="text-blue-600" />
                                        <h4 className="font-bold text-slate-800">
                                            Personal Information
                                        </h4>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <FormField label="Full Name *">
                                            <input
                                                name="name"
                                                value={form.name}
                                                onChange={updateField}
                                                required
                                                disabled={Boolean(editingDoctor)}
                                                placeholder="Doctor name"
                                                className={inputClass}
                                            />
                                        </FormField>

                                        <FormField label="Email Address *">
                                            <input
                                                type="email"
                                                name="email"
                                                value={form.email}
                                                onChange={updateField}
                                                required
                                                disabled={Boolean(editingDoctor)}
                                                placeholder="doctor@example.com"
                                                className={inputClass}
                                            />
                                        </FormField>

                                        {!editingDoctor && (
                                            <>
                                                <FormField label="Login Password *">
                                                    <input
                                                        type="password"
                                                        name="password"
                                                        value={form.password}
                                                        onChange={updateField}
                                                        minLength={8}
                                                        required
                                                        autoComplete="new-password"
                                                        placeholder="At least 8 characters"
                                                        className={inputClass}
                                                    />
                                                </FormField>

                                                <FormField label="Phone">
                                                    <input
                                                        name="phone"
                                                        value={form.phone}
                                                        onChange={updateField}
                                                        placeholder="Phone number"
                                                        className={inputClass}
                                                    />
                                                </FormField>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="border-t border-slate-100" />

                                {/* Professional Details */}
                                <div>
                                    <div className="mb-4 flex items-center gap-2">
                                        <GraduationCap size={19} className="text-blue-600" />
                                        <h4 className="font-bold text-slate-800">
                                            Professional Information
                                        </h4>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <FormField label="Specialization *">
                                            <input
                                                name="specialization"
                                                value={form.specialization}
                                                onChange={updateField}
                                                required
                                                placeholder="e.g. Cardiologist"
                                                className={inputClass}
                                            />
                                        </FormField>

                                        <FormField label="Department *">
                                            <input
                                                name="department"
                                                value={form.department}
                                                onChange={updateField}
                                                required
                                                placeholder="e.g. Cardiology"
                                                className={inputClass}
                                            />
                                        </FormField>

                                        <FormField label="Qualification">
                                            <input
                                                name="qualification"
                                                value={form.qualification}
                                                onChange={updateField}
                                                placeholder="e.g. MBBS, MD"
                                                className={inputClass}
                                            />
                                        </FormField>

                                        <FormField label="Experience (Years)">
                                            <input
                                                type="number"
                                                name="experience"
                                                value={form.experience}
                                                onChange={updateField}
                                                min="0"
                                                step="1"
                                                className={inputClass}
                                            />
                                        </FormField>

                                        <FormField label="Consultation Fee (₹) *">
                                            <input
                                                type="number"
                                                name="consultationFee"
                                                value={form.consultationFee}
                                                onChange={updateField}
                                                min="0"
                                                step="0.01"
                                                required
                                                placeholder="500"
                                                className={inputClass}
                                            />
                                        </FormField>
                                    </div>
                                </div>

                                <div className="border-t border-slate-100" />

                                {/* Availability */}
                                <div>
                                    <div className="mb-4 flex items-center gap-2">
                                        <CalendarDays size={18} className="text-blue-600" />
                                        <h4 className="font-bold text-slate-800">
                                            Availability & Schedule
                                        </h4>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <h5 className="text-sm font-bold text-slate-800">
                                                    Doctor Availability
                                                </h5>

                                                <p className="mt-1 text-xs text-slate-500">
                                                    Enable or disable this doctor's availability.
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setForm((previous) => ({
                                                        ...previous,
                                                        available: !previous.available,
                                                    }))
                                                }
                                                className={`rounded-xl px-5 py-2.5 text-xs font-bold transition ${form.available
                                                        ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                                                        : "bg-red-100 text-red-700 hover:bg-red-200"
                                                    }`}
                                            >
                                                {form.available ? "ON" : "OFF"}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-5">
                                        <label className="mb-3 block text-sm font-semibold text-slate-700">
                                            Weekly Available Days
                                        </label>

                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                            {DAYS.map((day) => {
                                                const selected =
                                                    form.availableDays.includes(day);

                                                return (
                                                    <button
                                                        key={day}
                                                        type="button"
                                                        onClick={() => toggleDay(day)}
                                                        className={`rounded-xl border px-3 py-3 text-xs font-semibold transition ${selected
                                                                ? "border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20"
                                                                : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50"
                                                            }`}
                                                    >
                                                        {selected ? "✓ " : ""}
                                                        {day}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <p className="mt-3 text-xs text-slate-400">
                                            Leave all days unselected for flexible availability.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={submitting}
                                    className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {submitting && (
                                        <RefreshCw size={16} className="animate-spin" />
                                    )}

                                    {submitting
                                        ? "Saving..."
                                        : editingDoctor
                                            ? "Save Changes"
                                            : "Add Doctor"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
