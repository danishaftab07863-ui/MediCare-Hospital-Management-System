
import { useCallback, useEffect, useState } from "react";

import {
    Link,
    NavLink,
    Outlet,
    useNavigate,
    useLocation,
} from "react-router-dom";

import {
    CalendarDays,
    ChevronDown,
    ChevronRight,
    CreditCard,
    LayoutDashboard,
    LogOut,
    Menu,
    Stethoscope,
    Users,
    UserRound,
    X,
    HeartPulse,
    ShieldCheck,
    FileText,
    ChartNoAxesCombined,
    FolderOpen,
    Bell,
    CheckCheck,
    Trash2,
    LoaderCircle,
    AlertCircle,
    Moon,
    Sun,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

const navigation = [
    {
        label: "Overview",
        path: "/dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "doctor", "patient"],
        description: "Your hospital overview",
    },
    {
        label: "Doctors",
        path: "/doctors",
        icon: Stethoscope,
        roles: ["admin", "doctor", "patient"],
        description: "Manage medical professionals",
    },
    {
        label: "Patients",
        path: "/patients",
        icon: UserRound,
        roles: ["admin"],
        description: "Patient information and records",
    },
    {
        label: "Medical Records",
        path: "/medical-records",
        icon: FolderOpen,
        roles: ["admin", "patient"],
        description: "Manage patient medical documents",
    },
    {
        label: "Appointments",
        path: "/appointments",
        icon: CalendarDays,
        roles: ["admin", "doctor", "patient"],
        description: "Manage appointments",
    },
    {
        label: "Prescriptions",
        path: "/prescriptions",
        icon: FileText,
        roles: ["admin", "doctor", "patient"],
        description: "Manage medical prescriptions",
    },
    {
        label: "Billing",
        path: "/bills",
        icon: CreditCard,
        roles: ["admin", "patient"],
        description: "Manage hospital billing",
    },
    {
        label: "User Management",
        path: "/users",
        icon: Users,
        roles: ["admin"],
        description: "Manage system users",
    },
    {
        label: "Reports & Analytics",
        path: "/reports",
        icon: ChartNoAxesCombined,
        roles: ["admin"],
        description: "Hospital reports and analytics",
    },
];

const notificationIcons = {
    appointment: CalendarDays,
    prescription: FileText,
    billing: CreditCard,
    system: ShieldCheck,
};

const notificationColors = {
    appointment: "bg-blue-50 text-blue-600",
    prescription: "bg-purple-50 text-purple-600",
    billing: "bg-emerald-50 text-emerald-600",
    system: "bg-amber-50 text-amber-600",
};

const formatNotificationDate = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "";
    }

    return parsedDate.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

export default function DashboardLayout() {
    const { user, logout } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    // Dark mode preference
    const [darkMode, setDarkMode] = useState(() => {
        try {
            return localStorage.getItem("medicare_theme") === "dark";
        } catch {
            return false;
        }
    });

    // Apply and save selected theme
    useEffect(() => {
        document.documentElement.classList.toggle("dark", darkMode);

        try {
            localStorage.setItem(
                "medicare_theme",
                darkMode ? "dark" : "light"
            );
        } catch (error) {
            console.warn(
                "Unable to save theme preference:",
                error
            );
        }
    }, [darkMode]);

    // Notification states
    const [notificationOpen, setNotificationOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationLoading, setNotificationLoading] = useState(false);
    const [notificationError, setNotificationError] = useState("");

    const visibleNavigation = navigation.filter((item) =>
        item.roles.includes(user?.role)
    );

    const currentPage = navigation.find(
        (item) => item.path === location.pathname
    );

    const pageTitle = currentPage?.label || "MediCare";

    const pageDescription =
        currentPage?.description ||
        "Welcome to your MediCare workspace";

    const initials = (user?.name || "User")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

    const roleLabel = {
        admin: "Administrator",
        doctor: "Medical Doctor",
        patient: "Patient Account",
    };

    // Fetch notifications
    const fetchNotifications = useCallback(async (showLoading = false) => {
        if (!user) return;

        try {
            if (showLoading) {
                setNotificationLoading(true);
            }

            const response = await api.get("/notifications");

            const data = response.data;

            setNotifications(
                Array.isArray(data.notifications)
                    ? data.notifications
                    : []
            );

            setUnreadCount(
                Number(data.unreadCount) || 0
            );

            setNotificationError("");
        } catch (error) {
            console.error(
                "Notification fetch error:",
                error
            );

            setNotificationError(
                error.response?.data?.message ||
                "Unable to load notifications"
            );
        } finally {
            if (showLoading) {
                setNotificationLoading(false);
            }
        }
    }, [user]);

    // Initial fetch and automatic refresh
    useEffect(() => {
        if (!user) return;

        fetchNotifications();

        const interval = setInterval(() => {
            fetchNotifications();
        }, 30000);

        return () => clearInterval(interval);
    }, [user, fetchNotifications]);

    // Open notification panel
    const handleNotificationToggle = () => {
        const nextState = !notificationOpen;

        setNotificationOpen(nextState);
        setProfileOpen(false);

        if (nextState) {
            fetchNotifications(true);
        }
    };

    // Mark one notification as read
    const handleMarkAsRead = async (notificationId) => {
        try {
            await api.patch(
                `/notifications/${notificationId}/read`
            );

            setNotifications((previous) =>
                previous.map((notification) =>
                    notification._id === notificationId
                        ? {
                            ...notification,
                            isRead: true,
                            readAt: new Date().toISOString(),
                        }
                        : notification
                )
            );

            setUnreadCount((previous) =>
                Math.max(0, previous - 1)
            );

            return true;
        } catch (error) {
            console.error(
                "Mark notification as read error:",
                error
            );

            setNotificationError(
                error.response?.data?.message ||
                "Unable to mark notification as read"
            );

            return false;
        }
    };

    // Mark all notifications as read
    const handleMarkAllAsRead = async () => {
        try {
            await api.patch("/notifications/read-all");

            setNotifications((previous) =>
                previous.map((notification) => ({
                    ...notification,
                    isRead: true,
                    readAt: notification.readAt ||
                        new Date().toISOString(),
                }))
            );

            setUnreadCount(0);
            setNotificationError("");
        } catch (error) {
            console.error(
                "Mark all notifications error:",
                error
            );

            setNotificationError(
                error.response?.data?.message ||
                "Unable to mark all notifications as read"
            );
        }
    };

    // Delete notification
    const handleDeleteNotification = async (
        event,
        notificationId
    ) => {
        event.stopPropagation();

        try {
            await api.delete(
                `/notifications/${notificationId}`
            );

            const deletedNotification = notifications.find(
                (item) => item._id === notificationId
            );

            setNotifications((previous) =>
                previous.filter(
                    (item) => item._id !== notificationId
                )
            );

            if (deletedNotification && !deletedNotification.isRead) {
                setUnreadCount((previous) =>
                    Math.max(0, previous - 1)
                );
            }

            setNotificationError("");
        } catch (error) {
            console.error(
                "Delete notification error:",
                error
            );

            setNotificationError(
                error.response?.data?.message ||
                "Unable to delete notification"
            );
        }
    };

    // Open notification's related page
    const handleOpenNotification = async (notification) => {
        if (!notification.isRead) {
            await handleMarkAsRead(notification._id);
        }

        setNotificationOpen(false);

        const targetPath =
            typeof notification.link === "string" &&
                notification.link.startsWith("/") &&
                !notification.link.startsWith("//")
                ? notification.link
                : "/dashboard";

        navigate(targetPath);
    };

    const handleLogout = () => {
        setProfileOpen(false);
        setNotificationOpen(false);
        setSidebarOpen(false);

        logout();

        navigate("/login", { replace: true });
    };

    return (
        <div className="min-h-screen bg-[#f5f8fc] text-slate-800">

            {/* Mobile backdrop */}
            {sidebarOpen && (
                <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
                />
            )}

            {/* SIDEBAR */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col bg-[#10243e] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0 ${sidebarOpen
                        ? "translate-x-0"
                        : "-translate-x-full"
                    }`}
            >
                {/* Brand */}
                <div className="flex h-[82px] items-center justify-between border-b border-white/10 px-6">
                    <Link
                        to="/dashboard"
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-3"
                    >
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-teal-400 shadow-lg shadow-blue-500/20">
                            <HeartPulse
                                size={25}
                                strokeWidth={2.3}
                            />
                        </div>

                        <div>
                            <h1 className="text-xl font-extrabold tracking-tight">
                                Medi
                                <span className="text-teal-400">
                                    Care
                                </span>
                            </h1>

                            <p className="text-[10px] font-medium tracking-[1.5px] text-slate-400">
                                HOSPITAL MANAGEMENT
                            </p>
                        </div>
                    </Link>

                    <button
                        type="button"
                        aria-label="Close sidebar"
                        onClick={() => setSidebarOpen(false)}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* User card */}
                <div className="mx-4 mt-6 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-400/15 text-sm font-bold text-teal-300">
                            {initials}
                        </div>

                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white">
                                {user?.name || "User"}
                            </p>

                            <p className="mt-0.5 text-xs capitalize text-slate-400">
                                {roleLabel[user?.role] || "Account"}
                            </p>
                        </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />

                        <span className="text-[11px] font-medium text-slate-400">
                            Account active
                        </span>
                    </div>
                </div>

                {/* Navigation */}
                <div className="flex-1 overflow-y-auto px-4 pb-4 pt-7 custom-scrollbar">
                    <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
                        Workspace
                    </p>

                    <nav className="space-y-1.5">
                        {visibleNavigation.map((item) => {
                            const Icon = item.icon;

                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    end={item.path === "/dashboard"}
                                    onClick={() => setSidebarOpen(false)}
                                    className={({ isActive }) =>
                                        `group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-semibold transition-all duration-200 ${isActive
                                            ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-950/30"
                                            : "text-slate-400 hover:bg-white/[0.07] hover:text-white"
                                        }`
                                    }
                                >
                                    {({ isActive }) => (
                                        <>
                                            {isActive && (
                                                <span className="absolute -left-4 h-7 w-1 rounded-r-full bg-teal-400" />
                                            )}

                                            <Icon
                                                size={19}
                                                strokeWidth={
                                                    isActive ? 2.4 : 1.9
                                                }
                                                className={
                                                    isActive
                                                        ? "text-white"
                                                        : "text-slate-400 transition group-hover:text-teal-300"
                                                }
                                            />

                                            <span className="flex-1">
                                                {item.label}
                                            </span>

                                            {isActive && (
                                                <ChevronRight
                                                    size={16}
                                                    className="text-blue-100"
                                                />
                                            )}
                                        </>
                                    )}
                                </NavLink>
                            );
                        })}
                    </nav>

                    {/* System information */}
                    <div className="mt-9">
                        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
                            System
                        </p>

                        <div className="rounded-2xl border border-teal-400/15 bg-teal-400/[0.07] p-4">
                            <div className="flex items-center gap-2 text-teal-300">
                                <ShieldCheck size={18} />

                                <span className="text-xs font-bold">
                                    MediCare Secure
                                </span>
                            </div>

                            <p className="mt-2 text-[11px] leading-5 text-slate-400">
                                Hospital operations and management in one workspace.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Sidebar footer */}
                <div className="border-t border-white/10 p-4">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-400 transition hover:bg-red-500/10 hover:text-red-300"
                    >
                        <LogOut size={19} />
                        Sign out
                    </button>

                    <p className="mt-3 text-center text-[10px] text-slate-600">
                        MediCare HMS · Management Portal
                    </p>
                </div>
            </aside>

            {/* MAIN CONTENT */}
            <div className="min-h-screen lg:pl-[264px]">

                {/* TOPBAR */}
                <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">

                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            aria-label="Open sidebar"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 lg:hidden"
                        >
                            <Menu size={20} />
                        </button>

                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <p className="hidden text-xs font-medium text-slate-400 sm:block">
                                    Workspace
                                </p>

                                <ChevronRight
                                    size={13}
                                    className="hidden text-slate-300 sm:block"
                                />

                                <span className="truncate text-xs font-semibold text-blue-600">
                                    {pageTitle}
                                </span>
                            </div>

                            <h2 className="truncate text-lg font-bold tracking-tight text-slate-800 sm:text-xl">
                                {pageTitle}
                            </h2>

                            <p className="hidden text-[11px] text-slate-400 sm:block">
                                {pageDescription}
                            </p>
                        </div>
                    </div>

                    {/* RIGHT TOPBAR ACTIONS */}
                    <div className="ml-2 flex shrink-0 items-center gap-2 sm:gap-3">

                        {/* DARK MODE TOGGLE */}
                        <button
                            type="button"
                            onClick={() =>
                                setDarkMode((previous) => !previous)
                            }
                            aria-label={
                                darkMode
                                    ? "Switch to light mode"
                                    : "Switch to dark mode"
                            }
                            aria-pressed={darkMode}
                            title={
                                darkMode
                                    ? "Switch to light mode"
                                    : "Switch to dark mode"
                            }
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
                        >
                            {darkMode ? (
                                <Sun size={19} />
                            ) : (
                                <Moon size={19} />
                            )}
                        </button>

                        {/* NOTIFICATION BELL */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={handleNotificationToggle}
                                aria-label={`Notifications, ${unreadCount} unread`}
                                aria-expanded={notificationOpen}
                                className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition ${notificationOpen
                                        ? "border-blue-200 bg-blue-50 text-blue-600"
                                        : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                                    }`}
                            >
                                <Bell size={20} />

                                {unreadCount > 0 && (
                                    <span className="absolute -right-1.5 -top-1.5 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[9px] font-bold text-white">
                                        {unreadCount > 99
                                            ? "99+"
                                            : unreadCount}
                                    </span>
                                )}
                            </button>

                            {notificationOpen && (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Close notifications"
                                        onClick={() =>
                                            setNotificationOpen(false)
                                        }
                                        className="fixed inset-0 z-40 cursor-default"
                                    />

                                    <div className="absolute right-0 top-14 z-50 flex max-h-[min(560px,80vh)] w-[min(370px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15">

                                        {/* Notification header */}
                                        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                                            <div>
                                                <h3 className="text-sm font-extrabold text-slate-800">
                                                    Notifications
                                                </h3>

                                                <p className="mt-1 text-[11px] text-slate-400">
                                                    {unreadCount} unread notifications
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-1">
                                                {unreadCount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={handleMarkAllAsRead}
                                                        title="Mark all as read"
                                                        className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold text-blue-600 transition hover:bg-blue-50"
                                                    >
                                                        <CheckCheck size={15} />
                                                        <span className="hidden sm:inline">
                                                            Mark all read
                                                        </span>
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setNotificationOpen(false)
                                                    }
                                                    aria-label="Close notifications"
                                                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                                >
                                                    <X size={17} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Error */}
                                        {notificationError && (
                                            <div className="flex items-start gap-2 border-b border-red-100 bg-red-50 px-4 py-3 text-xs text-red-600">
                                                <AlertCircle
                                                    size={15}
                                                    className="mt-0.5 shrink-0"
                                                />

                                                <span>
                                                    {notificationError}
                                                </span>
                                            </div>
                                        )}

                                        {/* Notification list */}
                                        <div className="min-h-0 flex-1 overflow-y-auto">

                                            {notificationLoading ? (
                                                <div className="flex flex-col items-center justify-center gap-3 py-12">
                                                    <LoaderCircle
                                                        size={27}
                                                        className="animate-spin text-blue-600"
                                                    />

                                                    <p className="text-xs text-slate-400">
                                                        Loading notifications...
                                                    </p>
                                                </div>
                                            ) : notifications.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                                                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                                        <Bell size={25} />
                                                    </div>

                                                    <h4 className="mt-4 text-sm font-bold text-slate-700">
                                                        All caught up!
                                                    </h4>

                                                    <p className="mt-1 text-xs text-slate-400">
                                                        You don't have any notifications yet.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="divide-y divide-slate-100">
                                                    {notifications.map(
                                                        (notification) => {
                                                            const Icon =
                                                                notificationIcons[
                                                                notification.type
                                                                ] || Bell;

                                                            const colorClass =
                                                                notificationColors[
                                                                notification.type
                                                                ] ||
                                                                "bg-slate-100 text-slate-600";

                                                            return (
                                                                <div
                                                                    key={notification._id}
                                                                    onClick={() =>
                                                                        handleOpenNotification(
                                                                            notification
                                                                        )
                                                                    }
                                                                    onKeyDown={(event) => {
                                                                        if (
                                                                            event.key === "Enter" ||
                                                                            event.key === " "
                                                                        ) {
                                                                            event.preventDefault();

                                                                            handleOpenNotification(
                                                                                notification
                                                                            );
                                                                        }
                                                                    }}
                                                                    role="button"
                                                                    tabIndex={0}
                                                                    className={`group flex cursor-pointer gap-3 px-4 py-4 text-left transition hover:bg-slate-50 ${!notification.isRead
                                                                            ? "bg-blue-50/40"
                                                                            : "bg-white"
                                                                        }`}
                                                                >
                                                                    <div
                                                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colorClass}`}
                                                                    >
                                                                        <Icon
                                                                            size={19}
                                                                        />
                                                                    </div>

                                                                    <div className="min-w-0 flex-1">
                                                                        <div className="flex items-start justify-between gap-2">
                                                                            <p
                                                                                className={`text-xs ${notification.isRead
                                                                                        ? "font-semibold text-slate-700"
                                                                                        : "font-extrabold text-slate-900"
                                                                                    }`}
                                                                            >
                                                                                {notification.title}
                                                                            </p>

                                                                            {!notification.isRead && (
                                                                                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                                                                            )}
                                                                        </div>

                                                                        <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-slate-500">
                                                                            {notification.message}
                                                                        </p>

                                                                        <p className="mt-2 text-[10px] text-slate-400">
                                                                            {formatNotificationDate(
                                                                                notification.createdAt
                                                                            )}
                                                                        </p>
                                                                    </div>

                                                                    <button
                                                                        type="button"
                                                                        title="Delete notification"
                                                                        aria-label="Delete notification"
                                                                        onClick={(event) =>
                                                                            handleDeleteNotification(
                                                                                event,
                                                                                notification._id
                                                                            )
                                                                        }
                                                                        className="self-center rounded-lg p-2 text-slate-300 opacity-100 transition hover:bg-red-50 hover:text-red-500 sm:opacity-0 sm:group-hover:opacity-100"
                                                                    >
                                                                        <Trash2
                                                                            size={15}
                                                                        />
                                                                    </button>
                                                                </div>
                                                            );
                                                        }
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Footer */}
                                        <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
                                            <p className="text-center text-[10px] font-medium text-slate-400">
                                                MediCare Notification Center
                                            </p>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* PROFILE DROPDOWN */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setProfileOpen(!profileOpen);
                                    setNotificationOpen(false);
                                }}
                                aria-expanded={profileOpen}
                                aria-label="Open profile menu"
                                className="flex items-center gap-2 rounded-xl border border-transparent p-1.5 transition hover:border-slate-200 hover:bg-slate-50 sm:gap-3 sm:p-2"
                            >
                                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-teal-100 text-sm font-extrabold text-blue-700">
                                    {initials}

                                    <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                                </div>

                                <div className="hidden text-left sm:block">
                                    <p className="max-w-36 truncate text-[13px] font-bold text-slate-800">
                                        {user?.name || "User"}
                                    </p>

                                    <p className="text-[11px] capitalize text-slate-400">
                                        {roleLabel[user?.role] || "Account"}
                                    </p>
                                </div>

                                <ChevronDown
                                    size={16}
                                    className={`hidden text-slate-400 transition ${profileOpen ? "rotate-180" : ""
                                        }`}
                                />
                            </button>

                            {profileOpen && (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Close profile menu"
                                        onClick={() =>
                                            setProfileOpen(false)
                                        }
                                        className="fixed inset-0 z-40 cursor-default"
                                    />

                                    <div className="absolute right-0 top-14 z-50 w-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10">
                                        <div className="bg-gradient-to-r from-[#10243e] to-[#1e4974] px-4 py-5 text-white">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-sm font-bold">
                                                    {initials}
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-bold">
                                                        {user?.name || "User"}
                                                    </p>

                                                    <p className="mt-0.5 truncate text-[11px] text-blue-100">
                                                        {user?.email}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-2">
                                            <div className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-slate-500">
                                                <ShieldCheck
                                                    size={16}
                                                    className="text-teal-600"
                                                />

                                                {roleLabel[user?.role] || "Account"}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={handleLogout}
                                                className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                                            >
                                                <LogOut size={17} />
                                                Sign out
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </header>

                {/* PAGE CONTENT */}
                <main className="min-h-[calc(100vh-76px)] p-4 sm:p-6 lg:p-8">
                    <div className="mx-auto w-full max-w-[1600px] animate-fade-in">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
