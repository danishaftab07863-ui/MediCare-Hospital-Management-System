
import { useCallback, useEffect, useMemo, useState } from "react";

import {
    Receipt,
    IndianRupee,
    Wallet,
    Clock,
    Search,
    RefreshCw,
    Plus,
    X,
    CheckCircle2,
    AlertCircle,
    CalendarDays,
    UserRound,
    CreditCard,
    FileText,
    LoaderCircle,
    Save,
    Trash2,
    ShieldCheck,
    Activity,
    ArrowUpRight,
    Stethoscope,
} from "lucide-react";

import api from "../lib/api";

const PAYMENT_STATUSES = ["Pending", "Paid", "Failed"];
const PAYMENT_METHODS = ["Cash", "Card", "Online", "Other"];

function formatCurrency(value) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function formatDate(value) {
    if (!value) return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "N/A";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function getId(value) {
    if (!value) return "";
    return typeof value === "object" ? value._id || "" : value;
}

function StatusBadge({ status }) {
    const styles = {
        Paid: "bg-emerald-50 text-emerald-700 ring-emerald-100",
        Pending: "bg-amber-50 text-amber-700 ring-amber-100",
        Failed: "bg-red-50 text-red-700 ring-red-100",
    };

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${styles[status] || "bg-slate-100 text-slate-600 ring-slate-200"
                }`}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {status || "Pending"}
        </span>
    );
}

function StatCard({ title, value, icon: Icon, color, description }) {
    return (
        <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-medium text-slate-500">
                        {title}
                    </p>

                    <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
                        {value}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400">
                        {description}
                    </p>
                </div>

                <div className={`rounded-2xl p-3 ${color}`}>
                    <Icon size={23} />
                </div>
            </div>

            <div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-slate-100/70 transition-transform duration-500 group-hover:scale-150" />
        </div>
    );
}

export default function Bills() {
    const [bills, setBills] = useState([]);
    const [appointments, setAppointments] = useState([]);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [updatingId, setUpdatingId] = useState("");
    const [deletingId, setDeletingId] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const [showCreateForm, setShowCreateForm] = useState(false);

    const [form, setForm] = useState({
        appointment: "",
        amount: "",
        description: "Hospital Consultation",
    });

    const [paymentEdits, setPaymentEdits] = useState({});

    const user = JSON.parse(localStorage.getItem("medicare_user") || "{}");
    const isAdmin = user.role === "admin";

    // Fetch bills
    const fetchBills = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/bills");
            setBills(response.data.bills || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load billing records."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    // Fetch appointments for admin
    const fetchAppointments = useCallback(async () => {
        if (!isAdmin) return;

        try {
            const response = await api.get("/appointments");
            setAppointments(response.data.appointments || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load appointments."
            );
        }
    }, [isAdmin]);

    const refreshData = useCallback(async () => {
        await fetchBills();

        if (isAdmin) {
            await fetchAppointments();
        }
    }, [fetchBills, fetchAppointments, isAdmin]);

    useEffect(() => {
        refreshData();
    }, [refreshData]);

    // Appointments without bills
    const billedAppointmentIds = useMemo(
        () => new Set(bills.map((bill) => getId(bill.appointment))),
        [bills]
    );

    const availableAppointments = useMemo(
        () =>
            appointments.filter(
                (appointment) =>
                    !billedAppointmentIds.has(appointment._id)
            ),
        [appointments, billedAppointmentIds]
    );

    // Search and filter
    const filteredBills = useMemo(() => {
        return bills.filter((bill) => {
            const patientName = bill.patient?.name || "";
            const patientEmail = bill.patient?.email || "";
            const description = bill.description || "";
            const appointmentId = getId(bill.appointment);

            const matchesSearch = [
                patientName,
                patientEmail,
                description,
                appointmentId,
            ]
                .join(" ")
                .toLowerCase()
                .includes(search.toLowerCase());

            const matchesStatus =
                statusFilter === "All" ||
                bill.paymentStatus === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [bills, search, statusFilter]);

    // Statistics
    const totalAmount = bills.reduce(
        (sum, bill) => sum + Number(bill.amount || 0),
        0
    );

    const paidAmount = bills
        .filter((bill) => bill.paymentStatus === "Paid")
        .reduce((sum, bill) => sum + Number(bill.amount || 0), 0);

    const pendingAmount = bills
        .filter((bill) => bill.paymentStatus === "Pending")
        .reduce((sum, bill) => sum + Number(bill.amount || 0), 0);

    const failedCount = bills.filter(
        (bill) => bill.paymentStatus === "Failed"
    ).length;

    // Form change
    const handleFormChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // Create bill
    const handleCreateBill = async (event) => {
        event.preventDefault();

        try {
            setSubmitting(true);
            setError("");
            setSuccess("");

            if (!form.appointment || !form.amount) {
                setError(
                    "Please select an appointment and enter an amount."
                );
                return;
            }

            const amount = Number(form.amount);

            if (!Number.isFinite(amount) || amount <= 0) {
                setError("Please enter a valid bill amount.");
                return;
            }

            const response = await api.post("/bills", {
                appointment: form.appointment,
                amount,
                description:
                    form.description.trim() ||
                    "Hospital Consultation",
            });

            setSuccess(
                response.data.message ||
                "Bill created successfully."
            );

            setForm({
                appointment: "",
                amount: "",
                description: "Hospital Consultation",
            });

            setShowCreateForm(false);

            await refreshData();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to create bill."
            );
        } finally {
            setSubmitting(false);
        }
    };

    // Payment edit
    const handlePaymentEdit = (billId, field, value) => {
        setPaymentEdits((previous) => ({
            ...previous,
            [billId]: {
                ...previous[billId],
                [field]: value,
            },
        }));
    };

    // Update payment
    const handleUpdatePayment = async (bill) => {
        const billId = bill._id;
        const edits = paymentEdits[billId] || {};

        const paymentStatus =
            edits.paymentStatus || bill.paymentStatus || "Pending";

        const paymentMethod =
            edits.paymentMethod || bill.paymentMethod || "Other";

        try {
            setUpdatingId(billId);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/bills/${billId}/status`,
                {
                    paymentStatus,
                    paymentMethod,
                }
            );

            setBills((previous) =>
                previous.map((item) =>
                    item._id === billId
                        ? response.data.bill
                        : item
                )
            );

            setPaymentEdits((previous) => {
                const updated = { ...previous };
                delete updated[billId];
                return updated;
            });

            setSuccess(
                response.data.message ||
                "Payment updated successfully."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to update payment."
            );
        } finally {
            setUpdatingId("");
        }
    };

    // Delete bill
    const handleDeleteBill = async (bill) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete the bill for ${bill.patient?.name || "this patient"
            }?\n\nAmount: ${formatCurrency(bill.amount)}\n\nThis action cannot be undone.`
        );

        if (!confirmed) return;

        try {
            setDeletingId(bill._id);
            setError("");
            setSuccess("");

            const response = await api.delete(
                `/bills/${bill._id}`
            );

            setBills((previous) =>
                previous.filter(
                    (item) => item._id !== bill._id
                )
            );

            setPaymentEdits((previous) => {
                const updated = { ...previous };
                delete updated[bill._id];
                return updated;
            });

            setSuccess(
                response.data.message ||
                "Bill deleted successfully."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to delete bill."
            );
        } finally {
            setDeletingId("");
        }
    };

    return (
        <div className="min-h-full space-y-6 pb-8">

            {/* Page Header */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-800 p-6 text-white shadow-xl sm:p-8">
                <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-blue-400/10" />
                <div className="absolute -bottom-24 right-36 h-64 w-64 rounded-full bg-cyan-400/10" />

                <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div>
                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-100">
                            <ShieldCheck size={14} />
                            MediCare Secure Billing
                        </div>

                        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                            Billing Management
                        </h1>

                        <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/80">
                            {isAdmin
                                ? "Manage hospital bills, generate invoices and track patient payments from one place."
                                : "View your hospital bills, payment status and billing history."}
                        </p>

                        <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-blue-100/80">
                            <span className="flex items-center gap-2">
                                <Activity size={15} />
                                Billing Overview
                            </span>

                            <span className="flex items-center gap-2">
                                <Receipt size={15} />
                                {bills.length} Total Records
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <button
                            onClick={refreshData}
                            disabled={loading}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh
                        </button>

                        {isAdmin && (
                            <button
                                onClick={() => {
                                    setShowCreateForm(true);
                                    setError("");
                                    setSuccess("");
                                }}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-900 shadow-lg transition hover:bg-blue-50"
                            >
                                <Plus size={18} />
                                Create New Bill
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Alerts */}
            {error && (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle
                        size={20}
                        className="mt-0.5 shrink-0"
                    />

                    <p className="flex-1">{error}</p>

                    <button
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                        className="rounded-lg p-1 hover:bg-red-100"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2
                        size={20}
                        className="mt-0.5 shrink-0"
                    />

                    <p className="flex-1">{success}</p>

                    <button
                        onClick={() => setSuccess("")}
                        aria-label="Dismiss success"
                        className="rounded-lg p-1 hover:bg-emerald-100"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div>
                <div className="mb-4 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Financial Overview
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                            Summary of billing and payments
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        title="Total Bills"
                        value={bills.length}
                        icon={Receipt}
                        color="bg-blue-50 text-blue-600"
                        description="All billing records"
                    />

                    <StatCard
                        title="Total Billing"
                        value={formatCurrency(totalAmount)}
                        icon={IndianRupee}
                        color="bg-violet-50 text-violet-600"
                        description="Total generated amount"
                    />

                    <StatCard
                        title="Amount Received"
                        value={formatCurrency(paidAmount)}
                        icon={Wallet}
                        color="bg-emerald-50 text-emerald-600"
                        description="Successfully paid bills"
                    />

                    <StatCard
                        title="Pending Amount"
                        value={formatCurrency(pendingAmount)}
                        icon={Clock}
                        color="bg-amber-50 text-amber-600"
                        description={`${failedCount} failed payment(s)`}
                    />
                </div>
            </div>

            {/* Create Bill Form */}
            {isAdmin && showCreateForm && (
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 p-5 sm:px-7">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                                <Receipt size={22} />
                            </div>

                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    Generate New Bill
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    Enter appointment and billing information
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={() => setShowCreateForm(false)}
                            className="rounded-xl p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label="Close form"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <form
                        onSubmit={handleCreateBill}
                        className="space-y-5 p-5 sm:p-7"
                    >
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Select Appointment
                                </label>

                                <select
                                    name="appointment"
                                    value={form.appointment}
                                    onChange={handleFormChange}
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                >
                                    <option value="">
                                        Choose an appointment
                                    </option>

                                    {availableAppointments.map((appointment) => (
                                        <option
                                            key={appointment._id}
                                            value={appointment._id}
                                        >
                                            {appointment.patient?.name || "Patient"} —{" "}
                                            {formatDate(appointment.appointmentDate)}
                                        </option>
                                    ))}
                                </select>

                                {availableAppointments.length === 0 && (
                                    <p className="mt-2 text-xs text-amber-600">
                                        No appointments without bills are available.
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Bill Amount (₹)
                                </label>

                                <div className="relative">
                                    <IndianRupee
                                        size={17}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <input
                                        type="number"
                                        name="amount"
                                        value={form.amount}
                                        onChange={handleFormChange}
                                        min="0.01"
                                        step="0.01"
                                        required
                                        placeholder="Enter amount"
                                        className="w-full rounded-xl border border-slate-200 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                    />
                                </div>
                            </div>

                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Bill Description
                                </label>

                                <input
                                    type="text"
                                    name="description"
                                    value={form.description}
                                    onChange={handleFormChange}
                                    placeholder="Hospital Consultation"
                                    maxLength={300}
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                            <button
                                type="button"
                                onClick={() => setShowCreateForm(false)}
                                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={
                                    submitting ||
                                    availableAppointments.length === 0
                                }
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {submitting ? (
                                    <LoaderCircle
                                        size={17}
                                        className="animate-spin"
                                    />
                                ) : (
                                    <Plus size={17} />
                                )}

                                {submitting ? "Creating..." : "Generate Bill"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Search and Filters */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex items-center justify-between">
                    <div>
                        <h2 className="font-bold text-slate-900">
                            Search Billing Records
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Find bills by patient, email or description
                        </p>
                    </div>

                    <Search
                        size={21}
                        className="text-slate-400"
                    />
                </div>

                <div className="flex flex-col gap-3 md:flex-row">
                    <div className="relative flex-1">
                        <Search
                            size={18}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Search patient, email or description..."
                            className="w-full rounded-xl border border-slate-200 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                        className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 md:min-w-48"
                    >
                        <option value="All">All Payments</option>
                        <option value="Paid">Paid</option>
                        <option value="Pending">Pending</option>
                        <option value="Failed">Failed</option>
                    </select>
                </div>
            </div>

            {/* Billing Records */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:px-6">
                    <div>
                        <div className="flex items-center gap-2">
                            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                                <Receipt size={19} />
                            </div>

                            <h2 className="font-bold text-slate-900">
                                Billing Records
                            </h2>
                        </div>

                        <p className="mt-2 text-xs text-slate-500">
                            Showing {filteredBills.length} of {bills.length} records
                        </p>
                    </div>

                    <div className="inline-flex items-center gap-2 self-start rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 sm:self-auto">
                        <Activity size={14} />
                        Live Records
                    </div>
                </div>

                {loading ? (
                    <div className="flex min-h-72 flex-col items-center justify-center gap-3 text-sm text-slate-500">
                        <LoaderCircle
                            size={30}
                            className="animate-spin text-blue-600"
                        />
                        Loading billing records...
                    </div>
                ) : filteredBills.length === 0 ? (
                    <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
                        <div className="rounded-2xl bg-slate-100 p-5 text-slate-400">
                            <FileText size={34} />
                        </div>

                        <h3 className="mt-4 font-bold text-slate-800">
                            No billing records found
                        </h3>

                        <p className="mt-2 max-w-sm text-sm text-slate-500">
                            {search || statusFilter !== "All"
                                ? "Try changing your search or payment filter."
                                : "New bills will appear here once generated."}
                        </p>

                        {isAdmin && !search && statusFilter === "All" && (
                            <button
                                onClick={() => setShowCreateForm(true)}
                                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                            >
                                <Plus size={17} />
                                Create First Bill
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[950px] text-left">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="px-5 py-4 font-bold">
                                        Patient
                                    </th>

                                    <th className="px-5 py-4 font-bold">
                                        Description
                                    </th>

                                    <th className="px-5 py-4 font-bold">
                                        Date
                                    </th>

                                    <th className="px-5 py-4 font-bold">
                                        Amount
                                    </th>

                                    <th className="px-5 py-4 font-bold">
                                        Payment
                                    </th>

                                    {isAdmin && (
                                        <th className="px-5 py-4 font-bold">
                                            Actions
                                        </th>
                                    )}
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredBills.map((bill) => {
                                    const edits =
                                        paymentEdits[bill._id] || {};

                                    const selectedStatus =
                                        edits.paymentStatus ||
                                        bill.paymentStatus ||
                                        "Pending";

                                    const selectedMethod =
                                        edits.paymentMethod ||
                                        bill.paymentMethod ||
                                        "Other";

                                    const hasChanges =
                                        selectedStatus !==
                                        (bill.paymentStatus || "Pending") ||
                                        selectedMethod !==
                                        (bill.paymentMethod || "Other");

                                    const isBusy =
                                        updatingId === bill._id ||
                                        deletingId === bill._id;

                                    return (
                                        <tr
                                            key={bill._id}
                                            className="transition hover:bg-blue-50/30"
                                        >
                                            {/* Patient */}
                                            <td className="px-5 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                                        <UserRound size={20} />
                                                    </div>

                                                    <div>
                                                        <p className="font-bold text-slate-800">
                                                            {bill.patient?.name ||
                                                                "Unknown Patient"}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {bill.patient?.email ||
                                                                "No email"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Description */}
                                            <td className="px-5 py-5">
                                                <p className="text-sm font-semibold text-slate-700">
                                                    {bill.description ||
                                                        "Hospital Consultation"}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-400">
                                                    Appointment:{" "}
                                                    {getId(
                                                        bill.appointment
                                                    ).slice(-8) || "N/A"}
                                                </p>
                                            </td>

                                            {/* Date */}
                                            <td className="px-5 py-5">
                                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                                    <CalendarDays
                                                        size={15}
                                                        className="text-slate-400"
                                                    />

                                                    {formatDate(bill.createdAt)}
                                                </div>
                                            </td>

                                            {/* Amount */}
                                            <td className="px-5 py-5">
                                                <span className="text-sm font-extrabold text-slate-900">
                                                    {formatCurrency(bill.amount)}
                                                </span>
                                            </td>

                                            {/* Payment */}
                                            <td className="px-5 py-5">
                                                <div className="space-y-2">
                                                    <StatusBadge
                                                        status={bill.paymentStatus}
                                                    />

                                                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                                                        <CreditCard size={13} />
                                                        {bill.paymentMethod ||
                                                            "Not recorded"}
                                                    </p>
                                                </div>
                                            </td>

                                            {/* Admin Actions */}
                                            {isAdmin && (
                                                <td className="px-5 py-5">
                                                    <div className="flex min-w-52 flex-col gap-2.5">
                                                        <select
                                                            value={selectedStatus}
                                                            disabled={isBusy}
                                                            onChange={(event) =>
                                                                handlePaymentEdit(
                                                                    bill._id,
                                                                    "paymentStatus",
                                                                    event.target.value
                                                                )
                                                            }
                                                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                                                        >
                                                            {PAYMENT_STATUSES.map(
                                                                (status) => (
                                                                    <option
                                                                        key={status}
                                                                        value={status}
                                                                    >
                                                                        {status}
                                                                    </option>
                                                                )
                                                            )}
                                                        </select>

                                                        <select
                                                            value={selectedMethod}
                                                            disabled={isBusy}
                                                            onChange={(event) =>
                                                                handlePaymentEdit(
                                                                    bill._id,
                                                                    "paymentMethod",
                                                                    event.target.value
                                                                )
                                                            }
                                                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                                                        >
                                                            {PAYMENT_METHODS.map(
                                                                (method) => (
                                                                    <option
                                                                        key={method}
                                                                        value={method}
                                                                    >
                                                                        {method}
                                                                    </option>
                                                                )
                                                            )}
                                                        </select>

                                                        <button
                                                            onClick={() =>
                                                                handleUpdatePayment(
                                                                    bill
                                                                )
                                                            }
                                                            disabled={
                                                                !hasChanges ||
                                                                isBusy
                                                            }
                                                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                                                        >
                                                            {updatingId === bill._id ? (
                                                                <LoaderCircle
                                                                    size={14}
                                                                    className="animate-spin"
                                                                />
                                                            ) : (
                                                                <Save size={14} />
                                                            )}

                                                            Save Payment
                                                        </button>

                                                        <button
                                                            onClick={() =>
                                                                handleDeleteBill(
                                                                    bill
                                                                )
                                                            }
                                                            disabled={isBusy}
                                                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-600 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            {deletingId === bill._id ? (
                                                                <LoaderCircle
                                                                    size={14}
                                                                    className="animate-spin"
                                                                />
                                                            ) : (
                                                                <Trash2 size={14} />
                                                            )}

                                                            {deletingId === bill._id
                                                                ? "Deleting..."
                                                                : "Delete Bill"}
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Patient Notice */}
            {!isAdmin && (
                <div className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm text-blue-800">
                    <div className="rounded-xl bg-white p-2 text-blue-600 shadow-sm">
                        <ShieldCheck size={20} />
                    </div>

                    <div>
                        <p className="font-bold">
                            Your Billing Information is Secure
                        </p>

                        <p className="mt-1 leading-6 text-blue-700/80">
                            This page displays your billing records only.
                            For payment-related questions, please contact
                            the hospital administration.
                        </p>
                    </div>
                </div>
            )}

            {/* Footer */}
            <div className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center">
                <p className="flex items-center gap-2">
                    <Stethoscope size={14} />
                    MediCare Hospital Management System
                </p>

                <p className="flex items-center gap-1">
                    Secure Billing Dashboard
                    <ArrowUpRight size={13} />
                </p>
            </div>
        </div>
    );
}
