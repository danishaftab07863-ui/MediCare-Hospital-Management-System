
import { useCallback, useEffect, useState } from "react";
import {
    Activity,
    CalendarDays,
    CreditCard,
    Stethoscope,
    ArrowUpRight,
    Clock3,
    RefreshCw,
    HeartPulse,
    CheckCircle2,
    AlertCircle,
    Users,
    ShieldCheck,
} from "lucide-react";

import api from "../lib/api";
import { useAuth } from "../context/AuthContext";

function getList(response) {
    const data = response?.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.doctors)) return data.doctors;
    if (Array.isArray(data?.appointments)) return data.appointments;
    if (Array.isArray(data?.bills)) return data.bills;

    return [];
}

function getGreeting() {
    const hour = new Date().getHours();

    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function formatTime(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getStatusStyle(status) {
    switch (status?.toLowerCase()) {
        case "confirmed":
            return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";

        case "completed":
            return "bg-blue-50 text-blue-700 ring-blue-600/20";

        case "cancelled":
            return "bg-red-50 text-red-700 ring-red-600/20";

        case "pending":
        default:
            return "bg-amber-50 text-amber-700 ring-amber-600/20";
    }
}

function StatCard({ title, value, subtitle, icon: Icon, color, iconBg }) {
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

                <div className={`rounded-xl p-3 ${iconBg} transition-transform duration-300 group-hover:scale-110`}>
                    <Icon size={23} className={color} />
                </div>
            </div>
        </div>
    );
}

function SectionHeading({ title, subtitle, icon: Icon }) {
    return (
        <div className="mb-6 flex items-center justify-between gap-3">
            <div>
                <h3 className="text-lg font-bold tracking-tight text-slate-900">
                    {title}
                </h3>

                <p className="mt-1 text-sm text-slate-400">
                    {subtitle}
                </p>
            </div>

            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <Icon size={21} />
            </div>
        </div>
    );
}

export default function Dashboard() {
    const { user } = useAuth();

    const [stats, setStats] = useState({
        doctors: 0,
        appointments: 0,
        pending: 0,
        bills: 0,
    });

    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [notice, setNotice] = useState("");

    const isAdmin = user?.role === "admin";
    const isPatient = user?.role === "patient";
    const isDoctor = user?.role === "doctor";

    const loadDashboard = useCallback(async (isRefresh = false) => {
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setNotice("");

        try {
            const requests = [
                api.get("/doctors"),
                api.get("/appointments"),
                ...(isAdmin || isPatient ? [api.get("/bills")] : []),
            ];

            const results = await Promise.allSettled(requests);

            const doctorList =
                results[0].status === "fulfilled"
                    ? getList(results[0].value)
                    : [];

            const appointmentList =
                results[1].status === "fulfilled"
                    ? getList(results[1].value)
                    : [];

            const billList =
                results[2]?.status === "fulfilled"
                    ? getList(results[2].value)
                    : [];

            const pendingCount = appointmentList.filter(
                (item) => item.status?.toLowerCase() === "pending"
            ).length;

            setStats({
                doctors: doctorList.length,
                appointments: appointmentList.length,
                pending: pendingCount,
                bills: billList.length,
            });

            const sortedAppointments = [...appointmentList]
                .sort(
                    (a, b) =>
                        new Date(b.appointmentDate || b.createdAt || 0) -
                        new Date(a.appointmentDate || a.createdAt || 0)
                )
                .slice(0, 5);

            setAppointments(sortedAppointments);

            if (results.every((result) => result.status === "rejected")) {
                setNotice(
                    "Unable to load dashboard data. Please check your backend server and try again."
                );
            } else if (
                results.some((result) => result.status === "rejected")
            ) {
                setNotice(
                    "Some dashboard information could not be loaded. Please refresh to try again."
                );
            }
        } catch (error) {
            console.error("Dashboard loading error:", error);

            setNotice(
                "Something went wrong while loading dashboard information."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [isAdmin, isPatient]);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const cards = [
        {
            title: "Total Doctors",
            value: stats.doctors,
            subtitle: "Available doctors",
            icon: Stethoscope,
            color: "text-blue-600",
            iconBg: "bg-blue-50",
        },
        {
            title: "Appointments",
            value: stats.appointments,
            subtitle: "Your appointment records",
            icon: CalendarDays,
            color: "text-violet-600",
            iconBg: "bg-violet-50",
        },
        {
            title: "Pending Appointments",
            value: stats.pending,
            subtitle: "Awaiting confirmation",
            icon: Clock3,
            color: "text-amber-600",
            iconBg: "bg-amber-50",
        },
        {
            title: "Bills",
            value: stats.bills,
            subtitle: "Available billing records",
            icon: CreditCard,
            color: "text-emerald-600",
            iconBg: "bg-emerald-50",
        },
    ];

    const currentDate = new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });

    return (
        <div className="space-y-7 pb-8">

            {/* Welcome Section */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10243e] via-[#17466b] to-[#087e8b] p-6 text-white shadow-xl shadow-blue-950/10 sm:p-8">
                <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
                <div className="absolute -bottom-24 right-36 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

                <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
                    <div>
                        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-cyan-100">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            MediCare Hospital Management
                        </div>

                        <p className="text-sm font-medium text-cyan-200">
                            {currentDate}
                        </p>

                        <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                            {getGreeting()},{" "}
                            {user?.name?.split(" ")[0] || "there"}!
                        </h2>

                        <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                            Welcome to your healthcare workspace. Manage
                            appointments, doctors and hospital activities
                            from one place.
                        </p>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold capitalize backdrop-blur-sm">
                                <ShieldCheck size={17} />
                                {user?.role || "User"} Account
                            </span>

                            <span className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-blue-50">
                                <HeartPulse size={17} />
                                Healthcare Workspace
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-end">
                        <div className="hidden rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md sm:block">
                            <HeartPulse size={66} strokeWidth={1.3} />
                        </div>

                        <button
                            type="button"
                            onClick={() => loadDashboard(true)}
                            disabled={refreshing}
                            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#123653] shadow-lg transition-all hover:-translate-y-0.5 hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <RefreshCw
                                size={16}
                                className={refreshing ? "animate-spin" : ""}
                            />
                            {refreshing ? "Refreshing..." : "Refresh Dashboard"}
                        </button>
                    </div>
                </div>
            </section>

            {/* Error Notice */}
            {notice && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <p>{notice}</p>
                </div>
            )}

            {/* Statistics */}
            <section>
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">
                            Overview
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                            Your hospital activity at a glance
                        </p>
                    </div>

                    <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:flex">
                        <Activity size={14} />
                        Live data
                    </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    {cards.map((card) => (
                        <StatCard key={card.title} {...card} />
                    ))}
                </div>
            </section>

            {/* Main Content */}
            <div className="grid gap-6 xl:grid-cols-3">

                {/* Recent Appointments */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
                    <SectionHeading
                        title="Recent Appointments"
                        subtitle="Your latest appointment records"
                        icon={CalendarDays}
                    />

                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16">
                            <RefreshCw
                                size={28}
                                className="animate-spin text-blue-600"
                            />
                            <p className="mt-4 text-sm font-medium text-slate-500">
                                Loading appointments...
                            </p>
                        </div>
                    ) : appointments.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-12 text-center">
                            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                                <CalendarDays size={25} />
                            </div>

                            <p className="mt-4 font-bold text-slate-800">
                                No appointments found
                            </p>

                            <p className="mt-1 text-sm text-slate-400">
                                Your appointment records will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[540px] text-left">
                                <thead>
                                    <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400">
                                        <th className="pb-4 font-semibold">
                                            Appointment
                                        </th>

                                        <th className="pb-4 font-semibold">
                                            Date & Time
                                        </th>

                                        <th className="pb-4 font-semibold">
                                            Status
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {appointments.map((appointment) => (
                                        <tr
                                            key={appointment._id}
                                            className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70"
                                        >
                                            <td className="py-4 pr-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                                        <Stethoscope size={19} />
                                                    </div>

                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">
                                                            {appointment.reason ||
                                                                "General consultation"}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-400">
                                                            ID:{" "}
                                                            {appointment._id?.slice(-8) ||
                                                                "—"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-4 pr-3">
                                                <p className="text-sm font-medium text-slate-700">
                                                    {formatDate(
                                                        appointment.appointmentDate
                                                    )}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-400">
                                                    {formatTime(
                                                        appointment.appointmentDate
                                                    )}
                                                </p>
                                            </td>

                                            <td className="py-4">
                                                <span
                                                    className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold capitalize ring-1 ring-inset ${getStatusStyle(
                                                        appointment.status
                                                    )}`}
                                                >
                                                    {appointment.status ||
                                                        "Pending"}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {!loading && appointments.length > 0 && (
                        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-400">
                            <CheckCircle2 size={15} className="text-emerald-500" />
                            Showing your latest {appointments.length} records
                        </div>
                    )}
                </section>

                {/* Workspace Panel */}
                <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#10243e] to-[#1c4262] p-6 text-white shadow-lg shadow-blue-950/10">
                    <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full border-[25px] border-white/5" />

                    <div className="relative">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-cyan-300">
                            <Activity size={27} />
                        </div>

                        <h3 className="mt-6 text-xl font-bold">
                            MediCare Workspace
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-blue-100">
                            Your hospital management tools are organized in
                            one secure workspace.
                        </p>

                        <div className="mt-7 space-y-4">
                            <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                <span className="text-sm text-blue-100">
                                    Account role
                                </span>

                                <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold capitalize">
                                    {user?.role || "User"}
                                </span>
                            </div>

                            <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                <span className="text-sm text-blue-100">
                                    Workspace
                                </span>

                                <span className="flex items-center gap-2 text-xs font-semibold">
                                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                    MediCare HMS
                                </span>
                            </div>

                            <div className="flex items-center justify-between">
                                <span className="text-sm text-blue-100">
                                    Access level
                                </span>

                                <span className="text-xs font-semibold capitalize text-cyan-200">
                                    {isAdmin
                                        ? "Full access"
                                        : isDoctor
                                            ? "Doctor access"
                                            : isPatient
                                                ? "Patient access"
                                                : "Standard access"}
                                </span>
                            </div>
                        </div>

                        <div className="mt-8 flex items-center justify-between rounded-xl border border-white/10 bg-white/10 p-4">
                            <div>
                                <p className="text-sm font-bold">
                                    Healthcare Management
                                </p>

                                <p className="mt-1 text-xs text-blue-200">
                                    Organized. Connected. Efficient.
                                </p>
                            </div>

                            <ArrowUpRight
                                size={22}
                                className="text-cyan-300"
                            />
                        </div>
                    </div>
                </section>
            </div>

            {/* Bottom Information */}
            <section className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
                    <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                        <ShieldCheck size={23} />
                    </div>

                    <div>
                        <p className="font-semibold text-slate-800">
                            Secure Workspace
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                            Role-based access to hospital features
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
                    <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                        <Users size={23} />
                    </div>

                    <div>
                        <p className="font-semibold text-slate-800">
                            Connected Healthcare
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                            Doctors, patients and appointments in one place
                        </p>
                    </div>
                </div>
            </section>

            <p className="flex items-center justify-center gap-2 text-center text-xs text-slate-400">
                <HeartPulse size={15} className="text-teal-600" />
                MediCare Hospital Management System
            </p>
        </div>
    );
}
