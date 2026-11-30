
import { useCallback, useEffect, useMemo, useState } from "react";

import {
    Activity,
    AlertCircle,
    CalendarDays,
    CheckCircle2,
    Clock,
    CreditCard,
    Download,
    FileText,
    IndianRupee,
    LoaderCircle,
    RefreshCw,
    TrendingUp,
    Users,
    UserRound,
    Stethoscope,
    Printer,
} from "lucide-react";

import {
    ResponsiveContainer,
    AreaChart,
    Area,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    Legend,
} from "recharts";

import api from "../lib/api";

const COLORS = ["#3b82f6", "#f59e0b", "#10b981", "#ef4444"];

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(Number(amount) || 0);

const formatNumber = (number) =>
    new Intl.NumberFormat("en-IN").format(Number(number) || 0);

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const getDateRange = (range) => {
    const today = new Date();

    const start = new Date(today);
    const end = new Date(today);

    if (range === "today") {
        // Today
    } else if (range === "7days") {
        start.setDate(today.getDate() - 6);
    } else if (range === "30days") {
        start.setDate(today.getDate() - 29);
    } else if (range === "month") {
        start.setDate(1);
    } else if (range === "year") {
        start.setMonth(0, 1);
    }

    const toInputDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    };

    return {
        from: toInputDate(start),
        to: toInputDate(end),
    };
};

function StatCard({ title, value, subtitle, icon: Icon, color }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-sm font-medium text-slate-500">
                        {title}
                    </p>

                    <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-800">
                        {value}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400">
                        {subtitle}
                    </p>
                </div>

                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}>
                    <Icon size={23} />
                </div>
            </div>
        </div>
    );
}

function SectionCard({ title, subtitle, children, action }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-base font-bold text-slate-800">
                        {title}
                    </h3>

                    {subtitle && (
                        <p className="mt-1 text-xs text-slate-400">
                            {subtitle}
                        </p>
                    )}
                </div>

                {action}
            </div>

            {children}
        </div>
    );
}

function StatusBadge({ status }) {
    const styles = {
        Pending: "bg-amber-50 text-amber-700",
        Confirmed: "bg-blue-50 text-blue-700",
        Completed: "bg-emerald-50 text-emerald-700",
        Cancelled: "bg-red-50 text-red-700",
        Paid: "bg-emerald-50 text-emerald-700",
        Failed: "bg-red-50 text-red-700",
    };

    return (
        <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold ${styles[status] || "bg-slate-100 text-slate-600"}`}>
            {status || "Unknown"}
        </span>
    );
}

export default function Reports() {
    const initialRange = getDateRange("30days");

    const [range, setRange] = useState("30days");
    const [from, setFrom] = useState(initialRange.from);
    const [to, setTo] = useState(initialRange.to);

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const fetchReports = useCallback(async (startDate = from, endDate = to, refresh = false) => {
        try {
            if (refresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const response = await api.get("/reports", {
                params: {
                    from: startDate,
                    to: endDate,
                },
            });

            setReport(response.data.data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load reports. Please try again."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [from, to]);

    useEffect(() => {
        fetchReports();
    }, [fetchReports]);

    const handleRangeChange = (value) => {
        setRange(value);

        if (value === "custom") return;

        const dates = getDateRange(value);

        setFrom(dates.from);
        setTo(dates.to);
        fetchReports(dates.from, dates.to);
    };

    const handleApplyFilter = () => {
        if (!from || !to) {
            setError("Please select both start and end dates.");
            return;
        }

        if (from > to) {
            setError("Start date cannot be after end date.");
            return;
        }

        setRange("custom");
        fetchReports(from, to);
    };

    const handleRefresh = () => {
        fetchReports(from, to, true);
    };

    const appointmentChartData = useMemo(() => {
        if (!report?.appointmentStats) return [];

        const stats = report.appointmentStats;

        return [
            { name: "Pending", value: stats.pending || 0 },
            { name: "Confirmed", value: stats.confirmed || 0 },
            { name: "Completed", value: stats.completed || 0 },
            { name: "Cancelled", value: stats.cancelled || 0 },
        ];
    }, [report]);

    const revenueData = report?.monthlyRevenue || [];
    const monthlyAppointments = report?.monthlyAppointments || [];
    const doctorStats = report?.doctorStats || [];

    const overview = report?.overview || {};
    const appointmentStats = report?.appointmentStats || {};
    const paymentStats = report?.paymentStats || {};

    const handlePrint = () => {
        window.print();
    };

    if (loading && !report) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
                <LoaderCircle size={36} className="animate-spin text-blue-600" />
                <p className="text-sm font-medium text-slate-500">
                    Loading hospital reports...
                </p>
            </div>
        );
    }

    if (error && !report) {
        return (
            <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-2xl border border-red-100 bg-white p-8 text-center">
                <AlertCircle size={40} className="text-red-500" />

                <h3 className="mt-4 text-lg font-bold text-slate-800">
                    Unable to load reports
                </h3>

                <p className="mt-2 max-w-md text-sm text-slate-500">
                    {error}
                </p>

                <button
                    type="button"
                    onClick={() => fetchReports()}
                    className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                >
                    <RefreshCw size={16} />
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">

            {/* HEADER */}
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                            <Activity size={21} />
                        </div>

                        <div>
                            <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">
                                Reports & Analytics
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Hospital performance and financial overview
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={refreshing}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-60"
                    >
                        <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={handlePrint}
                        className="flex items-center gap-2 rounded-xl bg-[#10243e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1b3a60]"
                    >
                        <Printer size={16} />
                        Print / PDF
                    </button>
                </div>
            </div>

            {/* DATE FILTER */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm no-print">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                    <div className="flex flex-wrap gap-2">
                        {[
                            { label: "Today", value: "today" },
                            { label: "Last 7 Days", value: "7days" },
                            { label: "Last 30 Days", value: "30days" },
                            { label: "This Month", value: "month" },
                            { label: "This Year", value: "year" },
                        ].map((item) => (
                            <button
                                key={item.value}
                                type="button"
                                onClick={() => handleRangeChange(item.value)}
                                className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${range === item.value
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-200"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                                From Date
                            </label>

                            <input
                                type="date"
                                value={from}
                                onChange={(e) => {
                                    setFrom(e.target.value);
                                    setRange("custom");
                                }}
                                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                                To Date
                            </label>

                            <input
                                type="date"
                                value={to}
                                onChange={(e) => {
                                    setTo(e.target.value);
                                    setRange("custom");
                                }}
                                min={from || undefined}
                                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={handleApplyFilter}
                            className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700"
                        >
                            Apply
                        </button>
                    </div>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={17} />
                    {error}
                </div>
            )}

            {loading && (
                <div className="flex items-center gap-2 text-sm text-blue-600">
                    <LoaderCircle size={16} className="animate-spin" />
                    Updating report...
                </div>
            )}

            {/* OVERVIEW CARDS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Total Patients"
                    value={formatNumber(overview.totalPatients)}
                    subtitle="Active patient accounts"
                    icon={Users}
                    color="bg-blue-100 text-blue-600"
                />

                <StatCard
                    title="Total Doctors"
                    value={formatNumber(overview.totalDoctors)}
                    subtitle="Active doctor accounts"
                    icon={Stethoscope}
                    color="bg-teal-100 text-teal-600"
                />

                <StatCard
                    title="Appointments"
                    value={formatNumber(overview.totalAppointments)}
                    subtitle="Appointments in selected period"
                    icon={CalendarDays}
                    color="bg-violet-100 text-violet-600"
                />

                <StatCard
                    title="Total Revenue"
                    value={formatCurrency(overview.totalRevenue)}
                    subtitle="Successfully paid bills"
                    icon={IndianRupee}
                    color="bg-emerald-100 text-emerald-600"
                />
            </div>

            {/* APPOINTMENT + PAYMENT STATS */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <SectionCard
                    title="Appointment Overview"
                    subtitle="Appointment status distribution"
                >
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-center">
                        <div className="h-[230px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={appointmentChartData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={58}
                                        outerRadius={88}
                                        paddingAngle={4}
                                    >
                                        {appointmentChartData.map((entry, index) => (
                                            <Cell
                                                key={entry.name}
                                                fill={COLORS[index]}
                                            />
                                        ))}
                                    </Pie>

                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="space-y-4">
                            {appointmentChartData.map((item, index) => (
                                <div
                                    key={item.name}
                                    className="flex items-center justify-between"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="h-3 w-3 rounded-full"
                                            style={{ backgroundColor: COLORS[index] }}
                                        />

                                        <span className="text-sm font-medium text-slate-600">
                                            {item.name}
                                        </span>
                                    </div>

                                    <span className="text-sm font-extrabold text-slate-800">
                                        {formatNumber(item.value)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </SectionCard>

                <SectionCard
                    title="Payment Overview"
                    subtitle="Bill payment statistics"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {[
                            {
                                label: "Paid Bills",
                                value: paymentStats.paid,
                                icon: CheckCircle2,
                                color: "text-emerald-600 bg-emerald-50",
                            },
                            {
                                label: "Pending Bills",
                                value: paymentStats.pending,
                                icon: Clock,
                                color: "text-amber-600 bg-amber-50",
                            },
                            {
                                label: "Failed Bills",
                                value: paymentStats.failed,
                                icon: AlertCircle,
                                color: "text-red-600 bg-red-50",
                            },
                        ].map((item) => {
                            const Icon = item.icon;

                            return (
                                <div
                                    key={item.label}
                                    className="rounded-2xl border border-slate-100 bg-slate-50 p-4"
                                >
                                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>
                                        <Icon size={20} />
                                    </div>

                                    <h4 className="mt-4 text-2xl font-extrabold text-slate-800">
                                        {formatNumber(item.value)}
                                    </h4>

                                    <p className="mt-1 text-xs font-medium text-slate-500">
                                        {item.label}
                                    </p>
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-5 rounded-xl bg-emerald-50 p-4">
                        <p className="text-xs font-semibold text-emerald-700">
                            Total Collected Revenue
                        </p>

                        <h3 className="mt-1 text-2xl font-extrabold text-emerald-700">
                            {formatCurrency(overview.totalRevenue)}
                        </h3>
                    </div>
                </SectionCard>
            </div>

            {/* REVENUE CHART */}
            <SectionCard
                title="Monthly Revenue"
                subtitle="Revenue from successfully paid bills"
            >
                {revenueData.length > 0 ? (
                    <div className="h-[310px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueData}>
                                <defs>
                                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                                    </linearGradient>
                                </defs>

                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />

                                <XAxis
                                    dataKey="month"
                                    tick={{ fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <YAxis
                                    tickFormatter={(value) => `₹${value}`}
                                    tick={{ fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <Tooltip
                                    formatter={(value) => [formatCurrency(value), "Revenue"]}
                                />

                                <Area
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="#0d9488"
                                    strokeWidth={3}
                                    fill="url(#revenueGradient)"
                                    activeDot={{ r: 6 }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="flex h-[250px] items-center justify-center text-sm text-slate-400">
                        No revenue data available for this period.
                    </div>
                )}
            </SectionCard>

            {/* MONTHLY APPOINTMENTS */}
            <SectionCard
                title="Monthly Appointment Trends"
                subtitle="Number of appointments over time"
            >
                {monthlyAppointments.length > 0 ? (
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={monthlyAppointments}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />

                                <XAxis
                                    dataKey="month"
                                    tick={{ fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <YAxis
                                    allowDecimals={false}
                                    tick={{ fontSize: 11 }}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <Tooltip />

                                <Bar
                                    dataKey="count"
                                    name="Appointments"
                                    fill="#3b82f6"
                                    radius={[7, 7, 0, 0]}
                                    maxBarSize={55}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="flex h-[250px] items-center justify-center text-sm text-slate-400">
                        No appointment data available for this period.
                    </div>
                )}
            </SectionCard>

            {/* DOCTOR PERFORMANCE */}
            <SectionCard
                title="Doctor Performance"
                subtitle="Doctor-wise appointment statistics"
            >
                {doctorStats.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[650px] text-left">
                            <thead>
                                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                                    <th className="px-4 py-3 font-bold">Doctor</th>
                                    <th className="px-4 py-3 font-bold">Specialization</th>
                                    <th className="px-4 py-3 font-bold">Total</th>
                                    <th className="px-4 py-3 font-bold">Completed</th>
                                    <th className="px-4 py-3 font-bold">Pending</th>
                                    <th className="px-4 py-3 font-bold">Cancelled</th>
                                </tr>
                            </thead>

                            <tbody>
                                {doctorStats.map((doctor) => (
                                    <tr
                                        key={doctor.doctorId}
                                        className="border-b border-slate-50 last:border-0 hover:bg-slate-50"
                                    >
                                        <td className="px-4 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                                    <UserRound size={17} />
                                                </div>

                                                <span className="text-sm font-bold text-slate-700">
                                                    {doctor.doctorName}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-4 py-4 text-sm text-slate-500">
                                            {doctor.specialization || "—"}
                                        </td>

                                        <td className="px-4 py-4 text-sm font-bold text-slate-800">
                                            {doctor.totalAppointments}
                                        </td>

                                        <td className="px-4 py-4 text-sm font-semibold text-emerald-600">
                                            {doctor.completed}
                                        </td>

                                        <td className="px-4 py-4 text-sm font-semibold text-amber-600">
                                            {doctor.pending}
                                        </td>

                                        <td className="px-4 py-4 text-sm font-semibold text-red-600">
                                            {doctor.cancelled}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="py-12 text-center text-sm text-slate-400">
                        No doctor performance data available.
                    </div>
                )}
            </SectionCard>

            {/* RECENT APPOINTMENTS */}
            <SectionCard
                title="Recent Appointments"
                subtitle="Latest appointment records in selected period"
            >
                {report?.recentAppointments?.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] text-left">
                            <thead>
                                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                                    <th className="px-4 py-3 font-bold">Patient</th>
                                    <th className="px-4 py-3 font-bold">Doctor</th>
                                    <th className="px-4 py-3 font-bold">Date</th>
                                    <th className="px-4 py-3 font-bold">Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {report.recentAppointments.map((item) => (
                                    <tr
                                        key={item._id}
                                        className="border-b border-slate-50 last:border-0"
                                    >
                                        <td className="px-4 py-4 text-sm font-semibold text-slate-700">
                                            {item.patientName}
                                        </td>

                                        <td className="px-4 py-4 text-sm text-slate-600">
                                            {item.doctorName}
                                        </td>

                                        <td className="px-4 py-4 text-sm text-slate-500">
                                            {formatDate(item.appointmentDate)}
                                        </td>

                                        <td className="px-4 py-4">
                                            <StatusBadge status={item.status} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="py-10 text-center text-sm text-slate-400">
                        No recent appointments found.
                    </div>
                )}
            </SectionCard>

            {/* RECENT PAYMENTS */}
            <SectionCard
                title="Recent Payments"
                subtitle="Latest billing records in selected period"
            >
                {report?.recentBills?.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] text-left">
                            <thead>
                                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                                    <th className="px-4 py-3 font-bold">Patient</th>
                                    <th className="px-4 py-3 font-bold">Amount</th>
                                    <th className="px-4 py-3 font-bold">Method</th>
                                    <th className="px-4 py-3 font-bold">Date</th>
                                    <th className="px-4 py-3 font-bold">Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {report.recentBills.map((bill) => (
                                    <tr
                                        key={bill._id}
                                        className="border-b border-slate-50 last:border-0"
                                    >
                                        <td className="px-4 py-4 text-sm font-semibold text-slate-700">
                                            {bill.patientName}
                                        </td>

                                        <td className="px-4 py-4 text-sm font-bold text-slate-800">
                                            {formatCurrency(bill.amount)}
                                        </td>

                                        <td className="px-4 py-4 text-sm text-slate-500">
                                            {bill.paymentMethod}
                                        </td>

                                        <td className="px-4 py-4 text-sm text-slate-500">
                                            {formatDate(bill.paidAt || bill.createdAt)}
                                        </td>

                                        <td className="px-4 py-4">
                                            <StatusBadge status={bill.paymentStatus} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="py-10 text-center text-sm text-slate-400">
                        No payment records found.
                    </div>
                )}
            </SectionCard>

            {/* FOOTER */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                    <FileText size={15} />
                    MediCare Hospital Management Reports
                </div>

                <p>
                    Report period: {formatDate(from)} – {formatDate(to)}
                </p>
            </div>

            {/* PRINT STYLES */}
            <style>{`
                @media print {
                    @page {
                        size: A4 landscape;
                        margin: 12mm;
                    }

                    body {
                        background: white !important;
                        color: #0f172a !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    #root,
                    #root * {
                        visibility: visible !important;
                    }

                    header,
                    aside,
                    .no-print {
                        display: none !important;
                    }

                    main {
                        padding: 0 !important;
                    }

                    main > div {
                        max-width: none !important;
                        margin: 0 !important;
                    }

                    .rounded-2xl {
                        break-inside: avoid;
                    }

                    button {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    );
}
