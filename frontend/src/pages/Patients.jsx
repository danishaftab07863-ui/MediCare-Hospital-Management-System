
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Search, Users, UserRound, UserCheck, UserX, Eye, Pencil,
    Power, X, RefreshCw, Phone, Mail, CalendarDays,
    LoaderCircle, CheckCircle2, AlertCircle, Activity,
    Filter, ChevronRight, Trash2, Plus, ClipboardList,
    CreditCard, FileText, Printer, Pill, Stethoscope,
    Clock, IndianRupee,
} from "lucide-react";

import api from "../lib/api";

/* ========================================
   HELPERS
======================================== */

const formatDate = (date) => {
    if (!date) return "Not available";
    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "Not available";

    return parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const formatDateTime = (date) => {
    if (!date) return "Not available";
    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "Not available";

    return parsed.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(amount) || 0);

const getInitials = (name) =>
    (name || "Patient")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

const getDoctorName = (doctor) =>
    doctor?.user?.name || doctor?.name || "Not available";

const initialAddForm = {
    name: "",
    email: "",
    phone: "",
    password: "",
};

const historyTabs = [
    { id: "appointments", label: "Appointments", icon: CalendarDays },
    { id: "prescriptions", label: "Prescriptions", icon: Pill },
    { id: "bills", label: "Billing", icon: CreditCard },
];

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10";

/* ========================================
   PATIENTS PAGE
======================================== */

export default function Patients() {
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [selectedPatient, setSelectedPatient] = useState(null);
    const [viewPatient, setViewPatient] = useState(null);

    const [showAddModal, setShowAddModal] = useState(false);
    const [addPatientForm, setAddPatientForm] = useState(initialAddForm);

    const [editForm, setEditForm] = useState({
        name: "",
        phone: "",
    });

    // Medical History
    const [medicalHistoryPatient, setMedicalHistoryPatient] = useState(null);

    const [medicalHistory, setMedicalHistory] = useState({
        appointments: [],
        prescriptions: [],
        bills: [],
    });

    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");
    const [activeHistoryTab, setActiveHistoryTab] =
        useState("appointments");

    /* Fetch Patients */

    const fetchPatients = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/patients");

            setPatients(response.data.patients || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load patients. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPatients();
    }, [fetchPatients]);

    /* Statistics */

    const activePatients = patients.filter(
        (patient) => patient.isActive
    ).length;

    const inactivePatients = patients.length - activePatients;

    /* Search and Filter */

    const filteredPatients = useMemo(() => {
        const searchText = search.trim().toLowerCase();

        return patients.filter((patient) => {
            const matchesSearch =
                !searchText ||
                patient.name?.toLowerCase().includes(searchText) ||
                patient.email?.toLowerCase().includes(searchText) ||
                patient.phone?.toLowerCase().includes(searchText);

            const matchesStatus =
                statusFilter === "all" ||
                (statusFilter === "active" && patient.isActive) ||
                (statusFilter === "inactive" && !patient.isActive);

            return matchesSearch && matchesStatus;
        });
    }, [patients, search, statusFilter]);

    /* Add Patient */

    const openAddModal = () => {
        setAddPatientForm(initialAddForm);
        setError("");
        setSuccess("");
        setShowAddModal(true);
    };

    const closeAddModal = () => {
        if (saving) return;

        setShowAddModal(false);
        setAddPatientForm(initialAddForm);
        setError("");
    };

    const handleAddPatientChange = (event) => {
        const { name, value } = event.target;

        setAddPatientForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleAddPatient = async (event) => {
        event.preventDefault();

        const name = addPatientForm.name.trim();
        const email = addPatientForm.email.trim().toLowerCase();
        const phone = addPatientForm.phone.trim();
        const password = addPatientForm.password;

        if (!name || !email) {
            setError("Patient name and email are required.");
            return;
        }

        if (password && password.length < 8) {
            setError("Password must contain at least 8 characters.");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const response = await api.post("/patients", {
                name,
                email,
                phone,
                password,
            });

            setShowAddModal(false);
            setAddPatientForm(initialAddForm);

            if (response.data.action === "reactivated") {
                setSuccess(
                    "Existing patient account reactivated successfully. Previous history is preserved."
                );
            } else {
                setSuccess("New patient created successfully.");
            }

            await fetchPatients();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to add or reactivate patient."
            );
        } finally {
            setSaving(false);
        }
    };

    /* Edit Patient */

    const openEditModal = (patient) => {
        setSelectedPatient(patient);

        setEditForm({
            name: patient.name || "",
            phone: patient.phone || "",
        });

        setError("");
        setSuccess("");
    };

    const handleEditChange = (event) => {
        const { name, value } = event.target;

        setEditForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleUpdatePatient = async (event) => {
        event.preventDefault();

        if (!editForm.name.trim()) {
            setError("Patient name is required.");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const response = await api.put(
                `/patients/${selectedPatient._id}`,
                {
                    name: editForm.name.trim(),
                    phone: editForm.phone.trim(),
                }
            );

            const updatedPatient = response.data.patient;

            setPatients((previous) =>
                previous.map((patient) =>
                    patient._id === updatedPatient._id
                        ? { ...patient, ...updatedPatient }
                        : patient
                )
            );

            if (viewPatient?._id === updatedPatient._id) {
                setViewPatient((previous) => ({
                    ...previous,
                    ...updatedPatient,
                }));
            }

            setSelectedPatient(null);
            setSuccess("Patient details updated successfully.");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update patient details."
            );
        } finally {
            setSaving(false);
        }
    };

    const closeEditModal = () => {
        if (saving) return;
        setSelectedPatient(null);
        setError("");
    };

    /* Patient Details */

    const closeViewModal = () => setViewPatient(null);

    /* Medical History */

    const closeMedicalHistory = () => {
        if (historyLoading) return;

        setMedicalHistoryPatient(null);

        setMedicalHistory({
            appointments: [],
            prescriptions: [],
            bills: [],
        });

        setHistoryError("");
        setActiveHistoryTab("appointments");
    };

    // Fetch complete history from the dedicated backend endpoint.
    const openMedicalHistory = async (patient) => {
        if (!patient?._id) return;

        setMedicalHistoryPatient(patient);

        setMedicalHistory({
            appointments: [],
            prescriptions: [],
            bills: [],
        });

        setActiveHistoryTab("appointments");
        setHistoryError("");
        setHistoryLoading(true);

        try {
            const response = await api.get(
                `/patients/${patient._id}/medical-history`
            );

            const data = response.data;

            setMedicalHistory({
                appointments: data.appointments || [],
                prescriptions: data.prescriptions || [],
                bills: data.bills || [],
            });
        } catch (err) {
            setHistoryError(
                err.response?.data?.message ||
                "Unable to load medical history. Please try again."
            );
        } finally {
            setHistoryLoading(false);
        }
    };

    const handlePrintHistory = () => {
        window.print();
    };

    /* Delete Patient */

    const handleDeletePatient = async (patient) => {
        if (!patient?._id || deletingId) return;

        const confirmed = window.confirm(
            `Are you sure you want to delete ${patient.name}'s account?\n\n` +
            "This will deactivate the patient account. Existing appointments and billing history will be preserved."
        );

        if (!confirmed) return;

        try {
            setDeletingId(patient._id);
            setError("");
            setSuccess("");

            await api.delete(`/users/${patient._id}`);

            setPatients((previous) =>
                previous.filter((item) => item._id !== patient._id)
            );

            if (viewPatient?._id === patient._id) {
                setViewPatient(null);
            }

            if (selectedPatient?._id === patient._id) {
                setSelectedPatient(null);
            }

            if (medicalHistoryPatient?._id === patient._id) {
                setMedicalHistoryPatient(null);
                setMedicalHistory({
                    appointments: [],
                    prescriptions: [],
                    bills: [],
                });
                setHistoryError("");
            }

            setSuccess(
                `${patient.name}'s account has been deleted successfully. Historical records have been preserved.`
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete patient account."
            );
        } finally {
            setDeletingId(null);
        }
    };

    /* Activate / Deactivate */

    const handleStatusChange = async (patient) => {
        const nextStatus = !patient.isActive;

        const confirmed = window.confirm(
            `Are you sure you want to ${nextStatus ? "activate" : "deactivate"} ${patient.name}'s account?`
        );

        if (!confirmed) return;

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/users/${patient._id}/status`,
                { isActive: nextStatus }
            );

            const updatedUser = response.data.user;

            setPatients((previous) =>
                previous.map((item) =>
                    item._id === patient._id
                        ? {
                            ...item,
                            isActive: updatedUser.isActive,
                        }
                        : item
                )
            );

            if (viewPatient?._id === patient._id) {
                setViewPatient((previous) => ({
                    ...previous,
                    isActive: updatedUser.isActive,
                }));
            }

            if (selectedPatient?._id === patient._id) {
                setSelectedPatient((previous) => ({
                    ...previous,
                    isActive: updatedUser.isActive,
                }));
            }

            setSuccess(
                `Patient account ${nextStatus ? "activated" : "deactivated"} successfully.`
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update patient account status."
            );
        } finally {
            setSaving(false);
        }
    };

    /* ========================================
       PAGE UI
    ======================================== */

    return (
        <div className="space-y-7 pb-8">

            {/* Header */}

            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#10243e] via-[#173b55] to-[#087e83] p-6 text-white shadow-xl sm:p-8">
                <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
                    <div>
                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-100">
                            <Activity size={14} />
                            Hospital Management
                        </div>

                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                            Patient Management
                        </h2>

                        <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                            Manage patient records, monitor account status
                            and keep patient information organized.
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                        <button
                            type="button"
                            onClick={openAddModal}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#087e83] shadow-lg transition hover:bg-teal-50"
                        >
                            <Plus size={18} />
                            Add Patient
                        </button>

                        <button
                            type="button"
                            onClick={fetchPatients}
                            disabled={loading}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh Patients
                        </button>
                    </div>
                </div>

                <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />
                <div className="pointer-events-none absolute -bottom-32 right-32 h-64 w-64 rounded-full border-[35px] border-white/5" />
            </div>

            {/* Notifications */}

            {error && !selectedPatient && !showAddModal && (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            {success && (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                    <p>{success}</p>
                </div>
            )}

            {/* Statistics */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard
                    title="Total Patients"
                    value={patients.length}
                    icon={Users}
                    color="blue"
                    description="All registered patient accounts"
                />

                <StatCard
                    title="Active Patients"
                    value={activePatients}
                    icon={UserCheck}
                    color="green"
                    description="Patients with active accounts"
                />

                <StatCard
                    title="Inactive Patients"
                    value={inactivePatients}
                    icon={UserX}
                    color="orange"
                    description="Deactivated patient accounts"
                />
            </div>

            {/* Patient Table */}

            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5 sm:p-6">
                    <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-center">
                        <div className="flex items-center gap-2">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                <Users size={20} />
                            </div>

                            <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    All Patients
                                </h3>

                                <p className="mt-0.5 text-xs text-slate-500">
                                    {filteredPatients.length} patients found
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="relative">
                                <Search
                                    size={18}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search patients..."
                                    className={`${inputClass} pl-11 sm:w-64`}
                                />
                            </div>

                            <div className="relative">
                                <Filter
                                    size={16}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-9 text-sm sm:w-44"
                                >
                                    <option value="all">All Patients</option>
                                    <option value="active">Active Only</option>
                                    <option value="inactive">Inactive Only</option>
                                </select>

                                <ChevronRight
                                    size={16}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-slate-400"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {loading ? (
                    <LoadingState message="Loading patients..." />
                ) : error && patients.length === 0 ? (
                    <EmptyState
                        title="Unable to load patients"
                        message="Check your backend connection and try again."
                        onRetry={fetchPatients}
                    />
                ) : filteredPatients.length === 0 ? (
                    <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
                        <Users size={35} className="text-slate-400" />

                        <h4 className="mt-4 font-bold text-slate-800">
                            No patients found
                        </h4>

                        <p className="mt-2 text-sm text-slate-500">
                            Try changing your search or status filter.
                        </p>

                        {(search || statusFilter !== "all") && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch("");
                                    setStatusFilter("all");
                                }}
                                className="mt-4 text-sm font-semibold text-teal-700"
                            >
                                Clear Filters
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[1050px] text-left">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50">
                                    {[
                                        "Patient",
                                        "Contact Information",
                                        "Registered",
                                        "Account Status",
                                        "Actions",
                                    ].map((heading) => (
                                        <th
                                            key={heading}
                                            className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500"
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredPatients.map((patient) => (
                                    <tr
                                        key={patient._id}
                                        className="transition hover:bg-teal-50/30"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 font-bold text-teal-800">
                                                    {getInitials(patient.name)}
                                                </div>

                                                <div>
                                                    <p className="font-semibold text-slate-800">
                                                        {patient.name}
                                                    </p>

                                                    <p className="mt-1 text-xs text-slate-400">
                                                        ID: {patient._id.slice(-8)}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-6 py-4">
                                            <p className="flex items-center gap-2 text-sm text-slate-700">
                                                <Mail size={14} />
                                                {patient.email || "No email"}
                                            </p>

                                            <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                                                <Phone size={13} />
                                                {patient.phone || "No phone"}
                                            </p>
                                        </td>

                                        <td className="px-6 py-4 text-sm text-slate-600">
                                            <CalendarDays
                                                size={15}
                                                className="mr-2 inline"
                                            />
                                            {formatDate(patient.createdAt)}
                                        </td>

                                        <td className="px-6 py-4">
                                            <StatusBadge isActive={patient.isActive} />
                                        </td>

                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                <ActionButton
                                                    title="Medical history"
                                                    onClick={() => openMedicalHistory(patient)}
                                                >
                                                    <ClipboardList size={17} />
                                                </ActionButton>

                                                <ActionButton
                                                    title="View details"
                                                    onClick={() => setViewPatient(patient)}
                                                >
                                                    <Eye size={17} />
                                                </ActionButton>

                                                <ActionButton
                                                    title="Edit patient"
                                                    onClick={() => openEditModal(patient)}
                                                >
                                                    <Pencil size={17} />
                                                </ActionButton>

                                                <ActionButton
                                                    title={patient.isActive ? "Deactivate" : "Activate"}
                                                    danger={patient.isActive}
                                                    disabled={saving || !!deletingId}
                                                    onClick={() => handleStatusChange(patient)}
                                                >
                                                    <Power size={17} />
                                                </ActionButton>

                                                <ActionButton
                                                    title="Delete patient"
                                                    danger
                                                    disabled={saving || deletingId !== null}
                                                    onClick={() => handleDeletePatient(patient)}
                                                >
                                                    {deletingId === patient._id ? (
                                                        <LoaderCircle size={17} className="animate-spin" />
                                                    ) : (
                                                        <Trash2 size={17} />
                                                    )}
                                                </ActionButton>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="flex flex-col justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row">
                    <p className="text-xs text-slate-500">
                        Showing {filteredPatients.length} of {patients.length} patients
                    </p>

                    <p className="text-xs text-slate-400">
                        MediCare Patient Management
                    </p>
                </div>
            </div>

            {/* Add Patient Modal */}

            {showAddModal && (
                <ModalOverlay onClose={closeAddModal}>
                    <ModalHeader
                        title="Add New Patient"
                        subtitle="Create or restore a patient account"
                        icon={UserRound}
                        onClose={closeAddModal}
                        disabled={saving}
                    />

                    <form onSubmit={handleAddPatient} className="space-y-5 p-5 sm:p-6">
                        {error && <ErrorMessage message={error} />}

                        <FormField label="Patient Name" required>
                            <input
                                name="name"
                                value={addPatientForm.name}
                                onChange={handleAddPatientChange}
                                required
                                maxLength={80}
                                placeholder="Enter patient full name"
                                className={inputClass}
                            />
                        </FormField>

                        <FormField label="Email Address" required>
                            <input
                                type="email"
                                name="email"
                                value={addPatientForm.email}
                                onChange={handleAddPatientChange}
                                required
                                placeholder="patient@example.com"
                                className={inputClass}
                            />
                        </FormField>

                        <FormField label="Phone Number">
                            <input
                                type="tel"
                                name="phone"
                                value={addPatientForm.phone}
                                onChange={handleAddPatientChange}
                                maxLength={20}
                                placeholder="Enter phone number"
                                className={inputClass}
                            />
                        </FormField>

                        <FormField label="Password">
                            <input
                                type="password"
                                name="password"
                                value={addPatientForm.password}
                                onChange={handleAddPatientChange}
                                minLength={8}
                                placeholder="Minimum 8 characters"
                                className={inputClass}
                            />

                            <p className="mt-2 text-xs text-slate-400">
                                New patient: password of at least 8 characters is required.
                                Existing patient: leave blank to preserve the old password.
                            </p>
                        </FormField>

                        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={closeAddModal}
                                disabled={saving}
                                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold"
                            >
                                Cancel
                            </button>

                            <SubmitButton loading={saving}>
                                Add / Restore Patient
                            </SubmitButton>
                        </div>
                    </form>
                </ModalOverlay>
            )}

            {/* Edit Patient Modal */}

            {selectedPatient && (
                <ModalOverlay onClose={closeEditModal}>
                    <ModalHeader
                        title="Edit Patient"
                        subtitle="Update patient information"
                        icon={Pencil}
                        onClose={closeEditModal}
                        disabled={saving}
                    />

                    <form onSubmit={handleUpdatePatient} className="space-y-5 p-5 sm:p-6">
                        {error && <ErrorMessage message={error} />}

                        <FormField label="Patient Name">
                            <input
                                name="name"
                                value={editForm.name}
                                onChange={handleEditChange}
                                required
                                maxLength={80}
                                className={inputClass}
                            />
                        </FormField>

                        <FormField label="Email Address">
                            <input
                                value={selectedPatient.email || ""}
                                disabled
                                className="w-full rounded-xl border bg-slate-100 px-4 py-3 text-sm"
                            />
                        </FormField>

                        <FormField label="Phone Number">
                            <input
                                name="phone"
                                value={editForm.phone}
                                onChange={handleEditChange}
                                maxLength={20}
                                className={inputClass}
                            />
                        </FormField>

                        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={closeEditModal}
                                disabled={saving}
                                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold"
                            >
                                Cancel
                            </button>

                            <SubmitButton loading={saving}>
                                Save Changes
                            </SubmitButton>
                        </div>
                    </form>
                </ModalOverlay>
            )}

            {/* Patient Details Modal */}

            {viewPatient && (
                <ModalOverlay onClose={closeViewModal}>
                    <ModalHeader
                        title="Patient Details"
                        subtitle="Patient profile information"
                        icon={UserRound}
                        onClose={closeViewModal}
                    />

                    <div className="p-5 sm:p-6">
                        <div className="flex flex-col items-center text-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-teal-50 text-2xl font-bold text-teal-800">
                                {getInitials(viewPatient.name)}
                            </div>

                            <h4 className="mt-4 text-xl font-bold text-slate-900">
                                {viewPatient.name}
                            </h4>

                            <p className="mt-1 text-sm text-slate-500">
                                Patient Account
                            </p>

                            <div className="mt-3">
                                <StatusBadge isActive={viewPatient.isActive} />
                            </div>
                        </div>

                        <div className="mt-7 space-y-4 rounded-2xl bg-slate-50 p-4">
                            <DetailRow icon={Mail} label="Email Address" value={viewPatient.email} />
                            <DetailRow icon={Phone} label="Phone Number" value={viewPatient.phone} />
                            <DetailRow icon={CalendarDays} label="Registration Date" value={formatDate(viewPatient.createdAt)} />
                            <DetailRow icon={UserRound} label="Patient ID" value={viewPatient._id} />
                        </div>

                        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setViewPatient(null);
                                    openEditModal(viewPatient);
                                }}
                                className="flex items-center justify-center gap-2 rounded-xl bg-[#087e83] px-4 py-3 text-sm font-semibold text-white"
                            >
                                <Pencil size={17} />
                                Edit Patient
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setViewPatient(null);
                                    openMedicalHistory(viewPatient);
                                }}
                                className="flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800"
                            >
                                <ClipboardList size={17} />
                                Medical History
                            </button>

                            <button
                                type="button"
                                disabled={saving || !!deletingId}
                                onClick={() => handleStatusChange(viewPatient)}
                                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold disabled:opacity-50"
                            >
                                <Power size={17} />
                                {viewPatient.isActive ? "Deactivate" : "Activate"}
                            </button>

                            <button
                                type="button"
                                disabled={saving || !!deletingId}
                                onClick={() => handleDeletePatient(viewPatient)}
                                className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50"
                            >
                                <Trash2 size={17} />
                                Delete Patient
                            </button>
                        </div>
                    </div>
                </ModalOverlay>
            )}

            {/* Medical History Modal */}

            {medicalHistoryPatient && (
                <MedicalHistoryModal
                    patient={medicalHistoryPatient}
                    history={medicalHistory}
                    loading={historyLoading}
                    error={historyError}
                    activeTab={activeHistoryTab}
                    setActiveTab={setActiveHistoryTab}
                    onClose={closeMedicalHistory}
                    onPrint={handlePrintHistory}
                    onRetry={() => openMedicalHistory(medicalHistoryPatient)}
                />
            )}
        </div>
    );
}

/* ========================================
   COMMON MODAL COMPONENTS
======================================== */

function ModalOverlay({ children, onClose }) {
    return (
        <div
            className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose?.();
            }}
        >
            <div className="my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-white/50 bg-white shadow-2xl">
                {children}
            </div>
        </div>
    );
}

function ModalHeader({ title, subtitle, icon: Icon, onClose, disabled }) {
    return (
        <div className="flex items-center justify-between bg-gradient-to-r from-[#10243e] to-[#087e83] p-5 text-white">
            <div>
                <div className="flex items-center gap-2">
                    <Icon size={19} />
                    <h3 className="text-lg font-bold">{title}</h3>
                </div>

                <p className="mt-1 text-sm text-blue-100">{subtitle}</p>
            </div>

            <button
                type="button"
                onClick={onClose}
                disabled={disabled}
                className="rounded-xl p-2 text-white/80 hover:bg-white/15 disabled:opacity-50"
            >
                <X size={20} />
            </button>
        </div>
    );
}

function FormField({ label, required = false, children }) {
    return (
        <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
                {label}
                {required && <span className="text-red-500"> *</span>}
            </label>
            {children}
        </div>
    );
}

function SubmitButton({ loading, children }) {
    return (
        <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#087e83] px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#06696d] disabled:opacity-60"
        >
            {loading && <LoaderCircle size={17} className="animate-spin" />}
            {loading ? "Processing..." : children}
        </button>
    );
}

function ErrorMessage({ message }) {
    return (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <p>{message}</p>
        </div>
    );
}

function LoadingState({ message }) {
    return (
        <div className="flex min-h-72 flex-col items-center justify-center gap-3">
            <LoaderCircle size={35} className="animate-spin text-teal-600" />
            <p className="text-sm font-semibold text-slate-700">{message}</p>
        </div>
    );
}

function EmptyState({ title, message, onRetry }) {
    return (
        <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
            <AlertCircle size={35} className="text-red-500" />
            <h4 className="mt-4 font-bold text-slate-800">{title}</h4>
            <p className="mt-2 text-sm text-slate-500">{message}</p>

            <button
                type="button"
                onClick={onRetry}
                className="mt-5 rounded-xl bg-[#10243e] px-5 py-2.5 text-sm font-semibold text-white"
            >
                Try Again
            </button>
        </div>
    );
}

/* ========================================
   MEDICAL HISTORY MODAL
======================================== */

function MedicalHistoryModal({
    patient,
    history,
    loading,
    error,
    activeTab,
    setActiveTab,
    onClose,
    onPrint,
    onRetry,
}) {
    const totalRecords =
        history.appointments.length +
        history.prescriptions.length +
        history.bills.length;

    const totalPaid = history.bills
        .filter((bill) => bill.paymentStatus === "Paid")
        .reduce((sum, bill) => sum + Number(bill.amount || 0), 0);

    return (
        <div
            className="medical-history-overlay fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-2 backdrop-blur-sm sm:p-5"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) onClose();
            }}
        >
            <div className="medical-history-print-area my-auto flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/40 bg-slate-50 shadow-2xl">

                {/* Header */}

                <div className="flex shrink-0 items-center justify-between gap-4 bg-gradient-to-r from-[#10243e] to-[#087e83] px-5 py-5 text-white sm:px-7">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="rounded-2xl border border-white/20 bg-white/10 p-3">
                            <ClipboardList size={24} />
                        </div>

                        <div className="min-w-0">
                            <h2 className="text-lg font-bold sm:text-xl">
                                Medical History
                            </h2>

                            <p className="mt-1 text-sm text-teal-100">
                                {patient.name} · Patient Record
                            </p>
                        </div>
                    </div>

                    <div className="no-print flex shrink-0 items-center gap-2">
                        <button
                            type="button"
                            onClick={onPrint}
                            disabled={loading || !!error}
                            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm font-semibold disabled:opacity-50"
                        >
                            <Printer size={17} />
                            <span className="hidden sm:inline">Print</span>
                        </button>

                        <button
                            type="button"
                            onClick={onClose}
                            disabled={loading}
                            className="rounded-xl p-2.5 text-white/80 hover:bg-white/15 disabled:opacity-50"
                        >
                            <X size={21} />
                        </button>
                    </div>
                </div>

                {/* Patient Summary */}

                <div className="shrink-0 border-b border-slate-200 bg-white p-5 sm:px-7">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-center gap-3">
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-lg font-bold text-teal-800">
                                {getInitials(patient.name)}
                            </div>

                            <div className="min-w-0">
                                <h3 className="font-bold text-slate-900">
                                    {patient.name}
                                </h3>

                                <p className="mt-1 break-all text-sm text-slate-500">
                                    {patient.email || "No email"}
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    Patient ID: {patient._id}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            <HistorySummary
                                label="Appointments"
                                value={history.appointments.length}
                                icon={CalendarDays}
                            />

                            <HistorySummary
                                label="Prescriptions"
                                value={history.prescriptions.length}
                                icon={Pill}
                            />

                            <HistorySummary
                                label="Paid Amount"
                                value={formatCurrency(totalPaid)}
                                icon={IndianRupee}
                                wide
                            />
                        </div>
                    </div>
                </div>

                {/* Tabs */}

                <div className="no-print flex shrink-0 gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-3 sm:px-7">
                    {historyTabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        const count = history[tab.id]?.length || 0;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${isActive
                                        ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                                        : "text-slate-500 hover:bg-slate-100"
                                    }`}
                            >
                                <Icon size={17} />
                                {tab.label}

                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                                    {count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Print Heading */}

                <div className="hidden print-history-heading border-b border-slate-300 bg-white px-7 py-4">
                    <h2 className="text-xl font-bold text-slate-900">
                        MediCare - Patient Medical History
                    </h2>

                    <p className="mt-1 text-sm text-slate-600">
                        Patient: {patient.name} | Generated: {formatDateTime(new Date())}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        Patient ID: {patient._id}
                    </p>
                </div>

                {/* Content */}

                <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-7">
                    {loading ? (
                        <div className="flex min-h-72 flex-col items-center justify-center gap-3">
                            <LoaderCircle
                                size={36}
                                className="animate-spin text-teal-600"
                            />

                            <p className="font-semibold text-slate-700">
                                Loading medical history...
                            </p>

                            <p className="text-sm text-slate-400">
                                Fetching appointments, prescriptions and bills.
                            </p>
                        </div>
                    ) : error ? (
                        <div className="flex min-h-72 flex-col items-center justify-center text-center">
                            <AlertCircle size={38} className="text-red-500" />

                            <h3 className="mt-4 font-bold text-slate-800">
                                Unable to load medical history
                            </h3>

                            <p className="mt-2 max-w-md text-sm text-slate-500">
                                {error}
                            </p>

                            <button
                                type="button"
                                onClick={onRetry}
                                className="no-print mt-5 inline-flex items-center gap-2 rounded-xl bg-[#087e83] px-5 py-3 text-sm font-semibold text-white"
                            >
                                <RefreshCw size={16} />
                                Try Again
                            </button>
                        </div>
                    ) : totalRecords === 0 ? (
                        <EmptyHistory message="No appointments, prescriptions or bills have been recorded for this patient yet." />
                    ) : (
                        <>
                            {activeTab === "appointments" && (
                                <AppointmentHistory records={history.appointments} />
                            )}

                            {activeTab === "prescriptions" && (
                                <PrescriptionHistory records={history.prescriptions} />
                            )}

                            {activeTab === "bills" && (
                                <BillHistory records={history.bills} />
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}

                <div className="no-print flex shrink-0 flex-col justify-between gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-7">
                    <p className="text-xs text-slate-500">
                        {totalRecords} total medical records
                    </p>

                    <p className="text-xs text-slate-400">
                        MediCare Hospital Management System
                    </p>
                </div>
            </div>

            <style>{`
                @media print {
                    @page {
                        size: A4;
                        margin: 14mm;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    .medical-history-print-area,
                    .medical-history-print-area * {
                        visibility: visible !important;
                    }

                    .medical-history-overlay {
                        position: absolute !important;
                        inset: 0 !important;
                        display: block !important;
                        overflow: visible !important;
                        padding: 0 !important;
                        background: white !important;
                        backdrop-filter: none !important;
                    }

                    .medical-history-print-area {
                        position: static !important;
                        display: block !important;
                        width: 100% !important;
                        max-width: none !important;
                        max-height: none !important;
                        overflow: visible !important;
                        border: 0 !important;
                        border-radius: 0 !important;
                        box-shadow: none !important;
                        background: white !important;
                    }

                    .medical-history-print-area .overflow-y-auto {
                        overflow: visible !important;
                    }

                    .medical-history-print-area .no-print {
                        display: none !important;
                    }

                    .medical-history-print-area .print-history-heading {
                        display: block !important;
                    }

                    .medical-history-print-area .print-card {
                        break-inside: avoid;
                        page-break-inside: avoid;
                    }

                    .medical-history-print-area .print-table {
                        width: 100% !important;
                        border-collapse: collapse !important;
                    }

                    .medical-history-print-area .print-table th,
                    .medical-history-print-area .print-table td {
                        border: 1px solid #cbd5e1 !important;
                        padding: 8px !important;
                        font-size: 10px !important;
                    }
                }
            `}</style>
        </div>
    );
}

/* ========================================
   HISTORY COMPONENTS
======================================== */

function HistorySummary({ label, value, icon: Icon, wide = false }) {
    return (
        <div className={`rounded-xl border border-slate-200 bg-slate-50 p-3 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
            <div className="flex items-center gap-2 text-slate-400">
                <Icon size={15} />
                <span className="text-xs font-medium">{label}</span>
            </div>

            <p className="mt-2 text-sm font-bold text-slate-800">
                {value}
            </p>
        </div>
    );
}

function HistorySectionHeading({ title, description, count, icon: Icon }) {
    return (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
                <div className="rounded-xl bg-teal-50 p-3 text-teal-700">
                    <Icon size={21} />
                </div>

                <div>
                    <h3 className="font-bold text-slate-900">{title}</h3>
                    <p className="mt-1 text-xs text-slate-500">{description}</p>
                </div>
            </div>

            <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {count} records
            </span>
        </div>
    );
}

function AppointmentHistory({ records }) {
    if (!records.length) {
        return <EmptyHistory message="No appointment history found for this patient." />;
    }

    return (
        <div className="space-y-4">
            <HistorySectionHeading
                title="Appointment History"
                description="Previous and upcoming patient appointments"
                count={records.length}
                icon={CalendarDays}
            />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {records.map((appointment) => (
                    <div
                        key={appointment._id}
                        className="print-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                    <CalendarDays size={20} />
                                </div>

                                <div>
                                    <p className="text-sm font-bold text-slate-800">
                                        {formatDateTime(appointment.appointmentDate)}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Appointment
                                    </p>
                                </div>
                            </div>

                            <RecordBadge status={appointment.status} />
                        </div>

                        <div className="mt-5 space-y-3">
                            <RecordDetail
                                icon={Stethoscope}
                                label="Doctor"
                                value={getDoctorName(appointment.doctor)}
                            />

                            <RecordDetail
                                icon={Activity}
                                label="Specialization"
                                value={appointment.doctor?.specialization}
                            />

                            <RecordDetail
                                icon={FileText}
                                label="Reason"
                                value={appointment.reason}
                            />

                            {appointment.notes && (
                                <RecordDetail
                                    icon={ClipboardList}
                                    label="Doctor Notes"
                                    value={appointment.notes}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function PrescriptionHistory({ records }) {
    if (!records.length) {
        return <EmptyHistory message="No prescription history found for this patient." />;
    }

    return (
        <div className="space-y-4">
            <HistorySectionHeading
                title="Prescription History"
                description="Diagnoses, prescribed medicines and follow-up details"
                count={records.length}
                icon={Pill}
            />

            <div className="space-y-5">
                {records.map((prescription) => (
                    <div
                        key={prescription._id}
                        className="print-card overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-slate-50 p-5 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-3">
                                <div className="rounded-xl bg-teal-50 p-3 text-teal-700">
                                    <FileText size={21} />
                                </div>

                                <div>
                                    <h4 className="font-bold text-slate-800">
                                        Prescription
                                    </h4>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Created: {formatDateTime(prescription.createdAt)}
                                    </p>
                                </div>
                            </div>

                            <div className="text-sm text-slate-600">
                                <span className="font-semibold">Doctor:</span>{" "}
                                {getDoctorName(prescription.doctor)}
                            </div>
                        </div>

                        <div className="space-y-5 p-5">
                            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4">
                                <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
                                    Diagnosis
                                </p>

                                <p className="mt-2 text-sm font-semibold text-slate-800">
                                    {prescription.diagnosis || "Not available"}
                                </p>
                            </div>

                            <div>
                                <div className="mb-3 flex items-center gap-2">
                                    <Pill size={17} className="text-teal-700" />
                                    <h5 className="font-bold text-slate-800">
                                        Prescribed Medicines
                                    </h5>
                                </div>

                                {prescription.medicines?.length ? (
                                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                                        <table className="print-table w-full min-w-[600px] text-left">
                                            <thead className="bg-slate-50">
                                                <tr>
                                                    {["Medicine", "Dosage", "Frequency", "Duration"].map((item) => (
                                                        <th key={item} className="px-4 py-3 text-xs font-bold text-slate-500">
                                                            {item}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>

                                            <tbody className="divide-y divide-slate-100">
                                                {prescription.medicines.map((medicine, index) => (
                                                    <tr key={medicine._id || index}>
                                                        <td className="px-4 py-3 text-sm font-semibold text-slate-800">
                                                            {medicine.name}

                                                            {medicine.instructions && (
                                                                <p className="mt-1 text-xs font-normal text-slate-400">
                                                                    {medicine.instructions}
                                                                </p>
                                                            )}
                                                        </td>

                                                        <td className="px-4 py-3 text-sm text-slate-600">
                                                            {medicine.dosage}
                                                        </td>

                                                        <td className="px-4 py-3 text-sm text-slate-600">
                                                            {medicine.frequency}
                                                        </td>

                                                        <td className="px-4 py-3 text-sm text-slate-600">
                                                            {medicine.duration}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400">
                                        No medicine details available.
                                    </p>
                                )}
                            </div>

                            {prescription.instructions && (
                                <RecordDetail
                                    icon={FileText}
                                    label="Additional Instructions"
                                    value={prescription.instructions}
                                />
                            )}

                            {prescription.followUpDate && (
                                <RecordDetail
                                    icon={CalendarDays}
                                    label="Follow-up Date"
                                    value={formatDate(prescription.followUpDate)}
                                />
                            )}

                            {prescription.appointment && (
                                <RecordDetail
                                    icon={Clock}
                                    label="Related Appointment"
                                    value={formatDateTime(prescription.appointment.appointmentDate)}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function BillHistory({ records }) {
    if (!records.length) {
        return <EmptyHistory message="No billing history found for this patient." />;
    }

    const totalAmount = records.reduce(
        (sum, bill) => sum + Number(bill.amount || 0),
        0
    );

    const paidAmount = records
        .filter((bill) => bill.paymentStatus === "Paid")
        .reduce((sum, bill) => sum + Number(bill.amount || 0), 0);

    const pendingAmount = records
        .filter((bill) => bill.paymentStatus === "Pending")
        .reduce((sum, bill) => sum + Number(bill.amount || 0), 0);

    return (
        <div className="space-y-5">
            <HistorySectionHeading
                title="Billing History"
                description="Patient invoices and payment records"
                count={records.length}
                icon={CreditCard}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <BillingSummary label="Total Billed" value={formatCurrency(totalAmount)} />
                <BillingSummary label="Total Paid" value={formatCurrency(paidAmount)} />
                <BillingSummary label="Pending Amount" value={formatCurrency(pendingAmount)} />
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="print-table w-full min-w-[750px] text-left">
                    <thead className="bg-slate-50">
                        <tr>
                            {["Bill Details", "Appointment", "Amount", "Payment", "Date"].map((item) => (
                                <th key={item} className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                                    {item}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {records.map((bill) => (
                            <tr key={bill._id}>
                                <td className="px-5 py-4">
                                    <p className="text-sm font-semibold text-slate-800">
                                        {bill.description || "Hospital Bill"}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Bill ID: {String(bill._id).slice(-8)}
                                    </p>
                                </td>

                                <td className="px-5 py-4 text-sm text-slate-600">
                                    {formatDate(bill.appointment?.appointmentDate)}
                                </td>

                                <td className="px-5 py-4 text-sm font-bold text-slate-800">
                                    {formatCurrency(bill.amount)}
                                </td>

                                <td className="px-5 py-4">
                                    <RecordBadge status={bill.paymentStatus} />

                                    <p className="mt-1 text-xs text-slate-400">
                                        {bill.paymentMethod || "Not specified"}
                                    </p>
                                </td>

                                <td className="px-5 py-4 text-sm text-slate-600">
                                    {formatDate(bill.paidAt || bill.createdAt)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function BillingSummary({ label, value }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-2 text-xl font-bold text-slate-900">{value}</p>
        </div>
    );
}

function RecordDetail({ icon: Icon, label, value }) {
    return (
        <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2 text-slate-500">
                <Icon size={16} />
            </div>

            <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-400">{label}</p>

                <p className="mt-1 break-words text-sm font-medium text-slate-700">
                    {value || "Not available"}
                </p>
            </div>
        </div>
    );
}

function RecordBadge({ status }) {
    const normalized = String(status || "Unknown").toLowerCase();

    const styles = {
        paid: "border-emerald-100 bg-emerald-50 text-emerald-700",
        completed: "border-emerald-100 bg-emerald-50 text-emerald-700",
        confirmed: "border-blue-100 bg-blue-50 text-blue-700",
        pending: "border-amber-100 bg-amber-50 text-amber-700",
        failed: "border-red-100 bg-red-50 text-red-700",
        cancelled: "border-red-100 bg-red-50 text-red-700",
    };

    return (
        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[normalized] || "border-slate-200 bg-slate-100 text-slate-600"}`}>
            {status || "Unknown"}
        </span>
    );
}

function EmptyHistory({ message }) {
    return (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText size={27} />
            </div>

            <h4 className="mt-4 font-bold text-slate-800">
                No Records Found
            </h4>

            <p className="mt-2 max-w-md text-sm text-slate-500">
                {message}
            </p>
        </div>
    );
}

/* ========================================
   GENERAL UI COMPONENTS
======================================== */

function StatCard({ title, value, icon: Icon, color, description }) {
    const colorClasses = {
        blue: {
            icon: "bg-blue-50 text-blue-600",
            accent: "bg-blue-500",
        },
        green: {
            icon: "bg-emerald-50 text-emerald-600",
            accent: "bg-emerald-500",
        },
        orange: {
            icon: "bg-orange-50 text-orange-600",
            accent: "bg-orange-500",
        },
    };

    const theme = colorClasses[color] || colorClasses.blue;

    return (
        <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">
            <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-100">
                <div className={`h-full w-1/3 ${theme.accent}`} />
            </div>

            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm font-semibold text-slate-500">
                        {title}
                    </p>

                    <p className="mt-3 text-3xl font-bold text-slate-900">
                        {value}
                    </p>
                </div>

                <div className={`rounded-2xl p-3 ${theme.icon}`}>
                    <Icon size={23} />
                </div>
            </div>

            <p className="mt-3 text-xs text-slate-400">
                {description}
            </p>
        </div>
    );
}

function StatusBadge({ isActive }) {
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${isActive
                ? "border border-emerald-100 bg-emerald-50 text-emerald-700"
                : "border border-orange-100 bg-orange-50 text-orange-700"
            }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-orange-500"
                }`} />

            {isActive ? "Active" : "Inactive"}
        </span>
    );
}

function ActionButton({
    children,
    title,
    onClick,
    danger = false,
    disabled = false,
}) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            onClick={onClick}
            disabled={disabled}
            className={`rounded-xl border p-2.5 transition disabled:cursor-not-allowed disabled:opacity-40 ${danger
                    ? "border-red-100 bg-white text-red-500 hover:bg-red-50"
                    : "border-slate-200 bg-white text-slate-500 hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                }`}
        >
            {children}
        </button>
    );
}

function DetailRow({ icon: Icon, label, value }) {
    return (
        <div className="flex items-start gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-teal-700 shadow-sm">
                <Icon size={17} />
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-xs font-medium text-slate-400">
                    {label}
                </p>

                <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                    {value || "Not provided"}
                </p>
            </div>
        </div>
    );
}
