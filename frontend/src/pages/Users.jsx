
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Users,
    UserRound,
    UserCheck,
    UserX,
    Search,
    RefreshCw,
    Power,
    Mail,
    Phone,
    ShieldCheck,
    Stethoscope,
    UserCircle,
    LoaderCircle,
    AlertCircle,
    CheckCircle2,
    X,
    Trash2,
} from "lucide-react";

import api from "../lib/api";

const ROLES = ["All", "admin", "doctor", "patient"];
const STATUSES = ["All", "Active", "Inactive"];

function StatCard({ title, value, icon: Icon, color }) {
    return (
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-sm font-medium text-slate-500">{title}</p>
                    <h3 className="mt-2 text-2xl font-bold text-slate-900">
                        {value}
                    </h3>
                </div>
                <div className={`rounded-xl p-3 ${color}`}>
                    <Icon size={23} />
                </div>
            </div>
        </div>
    );
}

function RoleBadge({ role }) {
    const styles = {
        admin: "bg-violet-50 text-violet-700",
        doctor: "bg-blue-50 text-blue-700",
        patient: "bg-cyan-50 text-cyan-700",
    };

    const icons = {
        admin: ShieldCheck,
        doctor: Stethoscope,
        patient: UserRound,
    };

    const Icon = icons[role] || UserCircle;

    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${styles[role] || "bg-slate-100 text-slate-600"}`}>
            <Icon size={13} />
            {role || "Unknown"}
        </span>
    );
}

function StatusBadge({ isActive }) {
    return (
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${isActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}>
            {isActive ? "Active" : "Inactive"}
        </span>
    );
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

export default function UsersPage() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState("");
    const [deletingId, setDeletingId] = useState("");

    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const currentUser = JSON.parse(
        localStorage.getItem("medicare_user") || "{}"
    );

    const currentUserId = currentUser._id || currentUser.id;

    const fetchUsers = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/users");
            setUsers(response.data.users || []);
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to load users."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const activeCount = users.filter((user) => user.isActive).length;
    const inactiveCount = users.length - activeCount;

    const filteredUsers = useMemo(() => {
        return users.filter((user) => {
            const searchText = [
                user.name,
                user.email,
                user.phone,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const matchesSearch = searchText.includes(search.toLowerCase());

            const matchesRole =
                roleFilter === "All" || user.role === roleFilter;

            const matchesStatus =
                statusFilter === "All" ||
                (statusFilter === "Active" && user.isActive) ||
                (statusFilter === "Inactive" && !user.isActive);

            return matchesSearch && matchesRole && matchesStatus;
        });
    }, [users, search, roleFilter, statusFilter]);

    // Activate / Deactivate account
    const handleStatusChange = async (targetUser) => {
        const nextStatus = !targetUser.isActive;

        const confirmed = window.confirm(
            `Are you sure you want to ${nextStatus ? "activate" : "deactivate"
            } ${targetUser.name}'s account?`
        );

        if (!confirmed) return;

        try {
            setUpdatingId(targetUser._id);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/users/${targetUser._id}/status`,
                { isActive: nextStatus }
            );

            const updatedUser = response.data.user;

            setUsers((previous) =>
                previous.map((user) =>
                    user._id === targetUser._id
                        ? { ...user, ...updatedUser }
                        : user
                )
            );

            setSuccess(
                response.data.message ||
                `Account ${nextStatus ? "activated" : "deactivated"} successfully.`
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update user account status."
            );
        } finally {
            setUpdatingId("");
        }
    };

    // Remove Patient / Doctor account from the management list
    const handleDelete = async (targetUser) => {
        if (!["patient", "doctor"].includes(targetUser.role)) {
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to remove ${targetUser.name}'s ${targetUser.role} account?\n\n` +
            "The account will be deactivated. Previous appointments and bills will be preserved.\n\n" +
            "The account will no longer be able to log in."
        );

        if (!confirmed) return;

        try {
            setDeletingId(targetUser._id);
            setError("");
            setSuccess("");

            const response = await api.delete(
                `/users/${targetUser._id}`
            );

            if (response.data.success) {
                // Remove the row immediately from the frontend list
                setUsers((previous) =>
                    previous.filter(
                        (user) => user._id !== targetUser._id
                    )
                );

                setSuccess(
                    response.data.message ||
                    `${targetUser.role} account removed successfully.`
                );
            } else {
                setError(
                    response.data.message || "Unable to remove this account."
                );
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to remove this account."
            );
        } finally {
            setDeletingId("");
        }
    };

    return (
        <div className="space-y-6">

            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        User Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage hospital accounts, roles and account access.
                    </p>
                </div>

                <button
                    onClick={fetchUsers}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw
                        size={17}
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* Alerts */}
            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <p>{error}</p>
                    <button
                        onClick={() => setError("")}
                        className="ml-auto"
                        aria-label="Dismiss error"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                    <p>{success}</p>
                    <button
                        onClick={() => setSuccess("")}
                        className="ml-auto"
                        aria-label="Dismiss success"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard
                    title="Total Users"
                    value={users.length}
                    icon={Users}
                    color="bg-blue-50 text-blue-600"
                />

                <StatCard
                    title="Active Users"
                    value={activeCount}
                    icon={UserCheck}
                    color="bg-emerald-50 text-emerald-600"
                />

                <StatCard
                    title="Inactive Users"
                    value={inactiveCount}
                    icon={UserX}
                    color="bg-red-50 text-red-600"
                />
            </div>

            {/* Filters */}
            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="relative">
                        <Search
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search name, email or phone..."
                            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <select
                        value={roleFilter}
                        onChange={(event) => setRoleFilter(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                    >
                        {ROLES.map((role) => (
                            <option key={role} value={role}>
                                {role === "All"
                                    ? "All Roles"
                                    : role.charAt(0).toUpperCase() + role.slice(1)}
                            </option>
                        ))}
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                    >
                        {STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {status === "All" ? "All Statuses" : status}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Users Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                        <h2 className="font-bold text-slate-900">
                            Hospital Users
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                            {filteredUsers.length} user(s) found
                        </p>
                    </div>

                    <Users size={22} className="text-slate-400" />
                </div>

                {loading ? (
                    <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500">
                        <LoaderCircle
                            size={22}
                            className="animate-spin text-blue-600"
                        />
                        Loading users...
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
                        <Users size={34} className="text-slate-300" />
                        <h3 className="mt-4 font-semibold text-slate-800">
                            No users found
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                            Try changing your search or filters.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[1050px] text-left">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="px-5 py-4 font-semibold">User</th>
                                    <th className="px-5 py-4 font-semibold">Contact</th>
                                    <th className="px-5 py-4 font-semibold">Role</th>
                                    <th className="px-5 py-4 font-semibold">Status</th>
                                    <th className="px-5 py-4 font-semibold">Joined</th>
                                    <th className="px-5 py-4 font-semibold">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredUsers.map((user) => {
                                    const isCurrentUser =
                                        String(user._id) === String(currentUserId);

                                    const isProtected =
                                        isCurrentUser || user.role === "admin";

                                    const isBusy =
                                        updatingId === user._id ||
                                        deletingId === user._id;

                                    return (
                                        <tr
                                            key={user._id}
                                            className="hover:bg-slate-50/70"
                                        >
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                                        <UserRound size={19} />
                                                    </div>

                                                    <div>
                                                        <p className="font-semibold text-slate-800">
                                                            {user.name || "Unnamed User"}

                                                            {isCurrentUser && (
                                                                <span className="ml-2 text-xs font-medium text-blue-600">
                                                                    You
                                                                </span>
                                                            )}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-400">
                                                            ID: {user._id?.slice(-8)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="space-y-1.5">
                                                    <p className="flex items-center gap-2 text-sm text-slate-600">
                                                        <Mail size={14} className="text-slate-400" />
                                                        {user.email || "No email"}
                                                    </p>

                                                    <p className="flex items-center gap-2 text-xs text-slate-500">
                                                        <Phone size={13} className="text-slate-400" />
                                                        {user.phone || "No phone"}
                                                    </p>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                <RoleBadge role={user.role} />
                                            </td>

                                            <td className="px-5 py-4">
                                                <StatusBadge isActive={user.isActive} />
                                            </td>

                                            <td className="px-5 py-4 text-sm text-slate-600">
                                                {formatDate(user.createdAt)}
                                            </td>

                                            <td className="px-5 py-4">
                                                {isProtected ? (
                                                    <span className="text-xs font-medium text-slate-400">
                                                        Protected
                                                    </span>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => handleStatusChange(user)}
                                                            disabled={isBusy}
                                                            title={user.isActive ? "Deactivate account" : "Activate account"}
                                                            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${user.isActive
                                                                    ? "bg-red-50 text-red-700 hover:bg-red-100"
                                                                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                                }`}
                                                        >
                                                            {updatingId === user._id ? (
                                                                <LoaderCircle size={14} className="animate-spin" />
                                                            ) : (
                                                                <Power size={14} />
                                                            )}

                                                            {user.isActive ? "Deactivate" : "Activate"}
                                                        </button>

                                                        {["patient", "doctor"].includes(user.role) && (
                                                            <button
                                                                onClick={() => handleDelete(user)}
                                                                disabled={isBusy}
                                                                title="Remove account"
                                                                className="inline-flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                            >
                                                                {deletingId === user._id ? (
                                                                    <LoaderCircle size={14} className="animate-spin" />
                                                                ) : (
                                                                    <Trash2 size={14} />
                                                                )}

                                                                Delete
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <p className="text-xs text-slate-400">
                Note: Delete deactivates the account and removes it from this list.
                Existing appointments and billing records are preserved.
            </p>
        </div>
    );
}
