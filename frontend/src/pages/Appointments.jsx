
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    CalendarDays,
    Clock,
    UserRound,
    Stethoscope,
    Search,
    Plus,
    X,
    CheckCircle2,
    XCircle,
    AlertCircle,
    RefreshCw,
    ClipboardList,
    CalendarCheck,
    Ban,
    FileText,
    Trash2,
    Activity,
    Filter,
    Mail,
    Phone,
    LoaderCircle,
    ChevronRight,
} from "lucide-react";

import api from "../lib/api";
import { useAuth } from "../context/AuthContext";

const formatDate = (date) => {
    if (!date) return "Not available";
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "Not available";

    return parsedDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatTime = (date) => {
    if (!date) return "Not available";
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "Not available";

    return parsedDate.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
    });
};

const getDoctorName = (doctor) =>
    doctor?.user?.name || "Unknown Doctor";

const getPatientName = (patient) =>
    patient?.name || "Unknown Patient";

const getId = (item) => item?._id || item?.id;

const statusStyles = {
    Pending: "bg-amber-50 text-amber-700 border-amber-200",
    Confirmed: "bg-blue-50 text-blue-700 border-blue-200",
    Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Cancelled: "bg-red-50 text-red-700 border-red-200",
};

const getLocalDateTime = () => {
    const now = new Date();
    const local = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 16);
};

export default function Appointments() {
    const { user } = useAuth();

    const role = user?.role;
    const isPatient = role === "patient";
    const canManage = ["admin", "doctor"].includes(role);
    const isAdmin = role === "admin";

    const [appointments, setAppointments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);

    const [loading, setLoading] = useState(true);
    const [booking, setBooking] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadingOptions, setLoadingOptions] = useState(false);

    const [showBooking, setShowBooking] = useState(false);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [form, setForm] = useState({
        patient: "",
        doctor: "",
        appointmentDate: "",
        reason: "",
    });

    const [notes, setNotes] = useState({});

    // Fetch appointments
    const fetchAppointments = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/appointments");

            setAppointments(response.data.appointments || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load appointments."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    // Fetch doctors
    const fetchDoctors = useCallback(async () => {
        try {
            const response = await api.get("/doctors");
            setDoctors(response.data.doctors || []);
        } catch (err) {
            console.error("Doctor loading error:", err);
        }
    }, []);

    // Fetch patients for admin
    const fetchPatients = useCallback(async () => {
        try {
            const response = await api.get("/patients");

            setPatients(
                (response.data.patients || []).filter(
                    (patient) =>
                        patient.isActive !== false &&
                        patient.isDeleted !== true
                )
            );
        } catch (err) {
            console.error("Patient loading error:", err);
            setError(
                err.response?.data?.message ||
                "Unable to load patients."
            );
        }
    }, []);

    useEffect(() => {
        fetchAppointments();

        if (isPatient || isAdmin) {
            fetchDoctors();
        }

        if (isAdmin) {
            fetchPatients();
        }
    }, [
        fetchAppointments,
        fetchDoctors,
        fetchPatients,
        isPatient,
        isAdmin,
    ]);

    // Search and filter
    const filteredAppointments = useMemo(() => {
        const searchValue = search.trim().toLowerCase();

        return appointments.filter((appointment) => {
            const searchText = [
                getPatientName(appointment.patient),
                getDoctorName(appointment.doctor),
                appointment.reason,
                appointment.doctor?.specialization,
                appointment.patient?.email,
            ]
                .join(" ")
                .toLowerCase();

            const matchesSearch = searchText.includes(searchValue);

            const matchesStatus =
                statusFilter === "All" ||
                appointment.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [appointments, search, statusFilter]);

    // Statistics
    const stats = useMemo(() => ({
        total: appointments.length,
        pending: appointments.filter(
            (item) => item.status === "Pending"
        ).length,
        confirmed: appointments.filter(
            (item) => item.status === "Confirmed"
        ).length,
        completed: appointments.filter(
            (item) => item.status === "Completed"
        ).length,
    }), [appointments]);

    // Form changes
    const handleFormChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // Open booking modal
    const openBookingModal = () => {
        setError("");
        setSuccess("");

        setForm({
            patient: "",
            doctor: "",
            appointmentDate: "",
            reason: "",
        });

        setShowBooking(true);

        if (isAdmin) {
            setLoadingOptions(true);

            Promise.all([
                fetchDoctors(),
                fetchPatients(),
            ]).finally(() => setLoadingOptions(false));
        }
    };

    // Close booking modal
    const closeBookingModal = () => {
        if (booking) return;

        setShowBooking(false);
        setError("");
    };

    // Create appointment
    const handleBooking = async (event) => {
        event.preventDefault();

        if (
            (isAdmin && !form.patient) ||
            !form.doctor ||
            !form.appointmentDate ||
            !form.reason.trim()
        ) {
            setError("Please fill all required fields.");
            return;
        }

        const appointmentDate = new Date(form.appointmentDate);

        if (
            Number.isNaN(appointmentDate.getTime()) ||
            appointmentDate <= new Date()
        ) {
            setError("Please select a valid future date and time.");
            return;
        }

        try {
            setBooking(true);
            setError("");
            setSuccess("");

            const payload = {
                doctor: form.doctor,
                appointmentDate: appointmentDate.toISOString(),
                reason: form.reason.trim(),
            };

            // Admin can select a patient
            if (isAdmin) {
                payload.patient = form.patient;
            }

            await api.post("/appointments", payload);

            setSuccess(
                isAdmin
                    ? "Appointment added successfully!"
                    : "Appointment booked successfully!"
            );

            setForm({
                patient: "",
                doctor: "",
                appointmentDate: "",
                reason: "",
            });

            setShowBooking(false);

            await fetchAppointments();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to create appointment."
            );
        } finally {
            setBooking(false);
        }
    };

    // Update appointment status
    const handleStatusUpdate = async (appointmentId, status) => {
        const appointment = appointments.find(
            (item) => getId(item) === appointmentId
        );

        if (!appointment) return;

        const confirmed = window.confirm(
            `Are you sure you want to mark this appointment as ${status}?`
        );

        if (!confirmed) return;

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            await api.patch(
                `/appointments/${appointmentId}/status`,
                {
                    status,
                    notes: notes[appointmentId] || "",
                }
            );

            setSuccess(
                `Appointment ${status.toLowerCase()} successfully.`
            );

            await fetchAppointments();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update appointment."
            );
        } finally {
            setSaving(false);
        }
    };

    // Delete appointment - Admin only
    const handleDeleteAppointment = async (appointmentId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this appointment?"
        );

        if (!confirmed) return;

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            await api.delete(`/appointments/${appointmentId}`);

            setSuccess("Appointment deleted successfully.");

            await fetchAppointments();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete appointment."
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-7 pb-8">

            {/* Page Header */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#10243e] via-[#173b55] to-[#087e83] p-6 text-white shadow-xl sm:p-8">
                <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
                    <div>
                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-100">
                            <Activity size={14} />
                            Hospital Management
                        </div>

                        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                            Appointments Management
                        </h1>

                        <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                            {isPatient
                                ? "Book appointments and keep track of your doctor visits."
                                : role === "doctor"
                                    ? "Manage your appointments and patient visits."
                                    : "Monitor, manage and organize hospital appointments."
                            }
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={fetchAppointments}
                            disabled={loading}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh
                        </button>

                        {(isPatient || isAdmin) && (
                            <button
                                type="button"
                                onClick={openBookingModal}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#087e83] shadow-lg transition hover:bg-teal-50"
                            >
                                <Plus size={18} />
                                {isAdmin
                                    ? "Add Appointment"
                                    : "Book Appointment"}
                            </button>
                        )}
                    </div>
                </div>

                <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />
                <div className="pointer-events-none absolute -bottom-32 right-32 h-64 w-64 rounded-full border-[35px] border-white/5" />
            </div>

            {/* Error Alert */}
            {error && !showBooking && (
                <Alert
                    type="error"
                    message={error}
                    onClose={() => setError("")}
                />
            )}

            {/* Success Alert */}
            {success && (
                <Alert
                    type="success"
                    message={success}
                    onClose={() => setSuccess("")}
                />
            )}

            {/* Statistics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Total Appointments"
                    value={stats.total}
                    icon={ClipboardList}
                    color="blue"
                    description="All appointment records"
                />

                <StatCard
                    title="Pending"
                    value={stats.pending}
                    icon={Clock}
                    color="orange"
                    description="Waiting for confirmation"
                />

                <StatCard
                    title="Confirmed"
                    value={stats.confirmed}
                    icon={CalendarCheck}
                    color="indigo"
                    description="Scheduled appointments"
                />

                <StatCard
                    title="Completed"
                    value={stats.completed}
                    icon={CheckCircle2}
                    color="green"
                    description="Successfully completed"
                />
            </div>

            {/* Search and Filter */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                        <Filter size={18} />
                    </div>

                    <div>
                        <h3 className="text-sm font-bold text-slate-800">
                            Find Appointments
                        </h3>
                        <p className="text-xs text-slate-400">
                            Search and filter appointment records
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-3 md:flex-row">
                    <div className="relative flex-1">
                        <Search
                            size={18}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search patient, doctor or reason..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                        />
                    </div>

                    <div className="relative">
                        <select
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-10 text-sm font-medium text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10 md:w-52"
                        >
                            <option value="All">All Statuses</option>
                            <option value="Pending">Pending</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                        </select>

                        <ChevronRight
                            size={16}
                            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-slate-400"
                        />
                    </div>
                </div>
            </div>

            {/* Appointment Records */}
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                            <CalendarDays size={21} />
                        </div>

                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Appointment Records
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                                {filteredAppointments.length} records found
                            </p>
                        </div>
                    </div>

                    <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                        {statusFilter === "All"
                            ? "All Appointments"
                            : statusFilter}
                    </span>
                </div>

                {loading ? (
                    <div className="flex min-h-72 flex-col items-center justify-center gap-3">
                        <LoaderCircle
                            size={32}
                            className="animate-spin text-teal-600"
                        />
                        <p className="text-sm font-semibold text-slate-700">
                            Loading appointments...
                        </p>
                    </div>
                ) : filteredAppointments.length === 0 ? (
                    <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
                        <CalendarDays size={35} className="text-slate-400" />

                        <h3 className="mt-4 font-bold text-slate-800">
                            No appointments found
                        </h3>

                        <p className="mt-1 max-w-sm text-sm text-slate-500">
                            {search || statusFilter !== "All"
                                ? "Try changing your search text or status filter."
                                : "Appointments will appear here when they are booked."
                            }
                        </p>

                        {(search || statusFilter !== "All") && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch("");
                                    setStatusFilter("All");
                                }}
                                className="mt-4 text-sm font-semibold text-teal-700 hover:text-teal-800"
                            >
                                Clear Filters
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {filteredAppointments.map((appointment) => {
                            const appointmentId = getId(appointment);

                            const isClosed = [
                                "Completed",
                                "Cancelled",
                            ].includes(appointment.status);

                            return (
                                <AppointmentCard
                                    key={appointmentId}
                                    appointment={appointment}
                                    role={role}
                                    canManage={canManage}
                                    isAdmin={isAdmin}
                                    saving={saving}
                                    notes={notes[appointmentId] || ""}
                                    onNotesChange={(value) =>
                                        setNotes((previous) => ({
                                            ...previous,
                                            [appointmentId]: value,
                                        }))
                                    }
                                    onStatusUpdate={handleStatusUpdate}
                                    onDelete={handleDeleteAppointment}
                                    isClosed={isClosed}
                                />
                            );
                        })}
                    </div>
                )}

                <div className="flex flex-col justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center">
                    <p className="text-xs font-medium text-slate-500">
                        Showing {filteredAppointments.length} of {appointments.length} appointments
                    </p>

                    <p className="text-xs text-slate-400">
                        MediCare Appointment Management
                    </p>
                </div>
            </div>

            {/* Add / Book Appointment Modal */}
            {showBooking && (isPatient || isAdmin) && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeBookingModal();
                        }
                    }}
                >
                    <div className="my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-white/50 bg-white shadow-2xl">
                        <div className="flex items-center justify-between bg-gradient-to-r from-[#10243e] to-[#087e83] p-5 text-white">
                            <div>
                                <div className="flex items-center gap-2">
                                    <CalendarCheck size={19} />
                                    <h2 className="text-lg font-bold">
                                        {isAdmin
                                            ? "Add Appointment"
                                            : "Book Appointment"}
                                    </h2>
                                </div>

                                <p className="mt-1 text-sm text-blue-100">
                                    {isAdmin
                                        ? "Select patient and doctor details."
                                        : "Enter your appointment details."
                                    }
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeBookingModal}
                                disabled={booking}
                                className="rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form
                            onSubmit={handleBooking}
                            className="space-y-5 p-5 sm:p-6"
                        >
                            {loadingOptions ? (
                                <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
                                    <LoaderCircle className="animate-spin" size={20} />
                                    Loading patients and doctors...
                                </div>
                            ) : (
                                <>
                                    {/* Patient - Admin only */}
                                    {isAdmin && (
                                        <div>
                                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                                Select Patient *
                                            </label>

                                            <select
                                                name="patient"
                                                value={form.patient}
                                                onChange={handleFormChange}
                                                required
                                                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                                            >
                                                <option value="">
                                                    Choose a patient
                                                </option>

                                                {patients.map((patient) => (
                                                    <option
                                                        key={getId(patient)}
                                                        value={getId(patient)}
                                                    >
                                                        {patient.name} - {patient.email}
                                                    </option>
                                                ))}
                                            </select>

                                            {patients.length === 0 && (
                                                <p className="mt-2 text-xs text-amber-600">
                                                    No active patients found.
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {/* Doctor */}
                                    <div>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            Select Doctor *
                                        </label>

                                        <select
                                            name="doctor"
                                            value={form.doctor}
                                            onChange={handleFormChange}
                                            required
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                                        >
                                            <option value="">
                                                Choose a doctor
                                            </option>

                                            {doctors.map((doctor) => (
                                                <option
                                                    key={getId(doctor)}
                                                    value={getId(doctor)}
                                                >
                                                    Dr. {getDoctorName(doctor)} - {doctor.specialization}
                                                </option>
                                            ))}
                                        </select>

                                        {doctors.length === 0 && (
                                            <p className="mt-2 text-xs text-amber-600">
                                                No available doctors found.
                                            </p>
                                        )}
                                    </div>

                                    {/* Date and Time */}
                                    <div>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            Appointment Date & Time *
                                        </label>

                                        <input
                                            type="datetime-local"
                                            name="appointmentDate"
                                            value={form.appointmentDate}
                                            onChange={handleFormChange}
                                            min={getLocalDateTime()}
                                            required
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                                        />

                                        <p className="mt-2 text-xs text-slate-400">
                                            Select a future date and time.
                                        </p>
                                    </div>

                                    {/* Reason */}
                                    <div>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            Reason for Appointment *
                                        </label>

                                        <textarea
                                            name="reason"
                                            value={form.reason}
                                            onChange={handleFormChange}
                                            rows={4}
                                            maxLength={1000}
                                            required
                                            placeholder="Describe the reason for the visit..."
                                            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                                        />

                                        <p className="mt-1 text-right text-xs text-slate-400">
                                            {form.reason.length}/1000
                                        </p>
                                    </div>
                                </>
                            )}

                            {error && (
                                <Alert
                                    type="error"
                                    message={error}
                                    onClose={() => setError("")}
                                />
                            )}

                            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    onClick={closeBookingModal}
                                    disabled={booking}
                                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={
                                        booking ||
                                        loadingOptions ||
                                        doctors.length === 0 ||
                                        (isAdmin && patients.length === 0)
                                    }
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#087e83] px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#06696d] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {booking ? (
                                        <>
                                            <LoaderCircle size={17} className="animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <CalendarCheck size={17} />
                                            {isAdmin
                                                ? "Add Appointment"
                                                : "Confirm Booking"}
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

/* Appointment Card */
function AppointmentCard({
    appointment,
    role,
    canManage,
    isAdmin,
    saving,
    notes,
    onNotesChange,
    onStatusUpdate,
    onDelete,
    isClosed,
}) {
    const appointmentId = getId(appointment);

    return (
        <div className="p-5 transition duration-200 hover:bg-teal-50/20 sm:p-6">
            <div className="flex flex-col justify-between gap-5 xl:flex-row">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={appointment.status} />

                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                            ID: {appointmentId?.slice(-8)}
                        </span>
                    </div>

                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                        <InfoItem
                            icon={Stethoscope}
                            title="Doctor"
                            value={getDoctorName(appointment.doctor)}
                            subtitle={appointment.doctor?.specialization || "Specialization not available"}
                            color="blue"
                        />

                        <InfoItem
                            icon={UserRound}
                            title="Patient"
                            value={getPatientName(appointment.patient)}
                            subtitle={appointment.patient?.email || "Email not available"}
                            color="purple"
                        />

                        <InfoItem
                            icon={CalendarDays}
                            title="Appointment Date"
                            value={formatDate(appointment.appointmentDate)}
                            color="green"
                        />

                        <InfoItem
                            icon={Clock}
                            title="Appointment Time"
                            value={formatTime(appointment.appointmentDate)}
                            color="orange"
                        />
                    </div>

                    <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                            <FileText size={15} />
                            Appointment Reason
                        </div>

                        <p className="mt-2 text-sm leading-6 text-slate-700">
                            {appointment.reason || "No reason provided."}
                        </p>
                    </div>

                    {appointment.notes && (
                        <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
                            <p className="text-xs font-bold text-blue-700">
                                Doctor / Admin Notes
                            </p>

                            <p className="mt-2 text-sm leading-6 text-slate-700">
                                {appointment.notes}
                            </p>
                        </div>
                    )}

                    {role !== "patient" && (
                        <div className="mt-4 flex flex-wrap gap-4">
                            {appointment.patient?.phone && (
                                <a
                                    href={`tel:${appointment.patient.phone}`}
                                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-teal-700"
                                >
                                    <Phone size={14} />
                                    {appointment.patient.phone}
                                </a>
                            )}

                            {appointment.patient?.email && (
                                <a
                                    href={`mailto:${appointment.patient.email}`}
                                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-teal-700"
                                >
                                    <Mail size={14} />
                                    Contact Patient
                                </a>
                            )}
                        </div>
                    )}

                    {isAdmin && (
                        <div className="mt-5 flex justify-end">
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => onDelete(appointmentId)}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Trash2 size={16} />
                                Delete Appointment
                            </button>
                        </div>
                    )}
                </div>

                {canManage && !isClosed && (
                    <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 xl:w-64 xl:shrink-0 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
                        <div>
                            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">
                                Appointment Notes
                            </label>

                            <textarea
                                rows={3}
                                maxLength={1000}
                                value={notes}
                                onChange={(event) =>
                                    onNotesChange(event.target.value)
                                }
                                placeholder="Write optional notes..."
                                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                            />
                        </div>

                        {appointment.status === "Pending" && (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                    onStatusUpdate(appointmentId, "Confirmed")
                                }
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                            >
                                <CheckCircle2 size={16} />
                                Confirm Appointment
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                                onStatusUpdate(appointmentId, "Completed")
                            }
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                            <CheckCircle2 size={16} />
                            Mark Completed
                        </button>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                                onStatusUpdate(appointmentId, "Cancelled")
                            }
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                        >
                            <Ban size={16} />
                            Cancel Appointment
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

/* Alert */
function Alert({ type, message, onClose }) {
    const isError = type === "error";

    return (
        <div className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${isError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}>
            {isError
                ? <AlertCircle size={19} className="mt-0.5 shrink-0" />
                : <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            }

            <span className="flex-1">{message}</span>

            <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 transition hover:bg-black/5"
            >
                <X size={17} />
            </button>
        </div>
    );
}

/* Statistics Card */
function StatCard({ title, value, icon: Icon, color, description }) {
    const colors = {
        blue: {
            icon: "bg-blue-50 text-blue-600",
            accent: "bg-blue-500",
        },
        orange: {
            icon: "bg-orange-50 text-orange-600",
            accent: "bg-orange-500",
        },
        indigo: {
            icon: "bg-indigo-50 text-indigo-600",
            accent: "bg-indigo-500",
        },
        green: {
            icon: "bg-emerald-50 text-emerald-600",
            accent: "bg-emerald-500",
        },
    };

    const theme = colors[color] || colors.blue;

    return (
        <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-semibold text-slate-500">
                        {title}
                    </p>

                    <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                        {value}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                        {description}
                    </p>
                </div>

                <div className={`rounded-2xl p-3 transition group-hover:scale-110 ${theme.icon}`}>
                    <Icon size={23} />
                </div>
            </div>

            <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-100">
                <div className={`h-full w-1/3 ${theme.accent}`} />
            </div>
        </div>
    );
}

/* Status Badge */
function StatusBadge({ status }) {
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${statusStyles[status] ||
            "border-slate-200 bg-slate-100 text-slate-600"
            }`}>
            {status === "Completed" && <CheckCircle2 size={14} />}
            {status === "Cancelled" && <XCircle size={14} />}
            {status === "Confirmed" && <CalendarCheck size={14} />}
            {status === "Pending" && <Clock size={14} />}
            {status || "Unknown"}
        </span>
    );
}

/* Information Item */
function InfoItem({ icon: Icon, title, value, subtitle, color }) {
    const colors = {
        blue: "bg-blue-50 text-blue-600",
        purple: "bg-purple-50 text-purple-600",
        green: "bg-emerald-50 text-emerald-600",
        orange: "bg-orange-50 text-orange-600",
    };

    return (
        <div className="flex min-w-0 items-start gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors[color] || colors.blue}`}>
                <Icon size={20} />
            </div>

            <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">
                    {title}
                </p>

                <p className="mt-1 truncate text-sm font-bold text-slate-800">
                    {value}
                </p>

                {subtitle && (
                    <p className="mt-1 truncate text-xs text-slate-500">
                        {subtitle}
                    </p>
                )}
            </div>
        </div>
    );
}
