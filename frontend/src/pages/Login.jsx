
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    Activity,
    ArrowRight,
    Eye,
    EyeOff,
    LockKeyhole,
    Mail,
    ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [form, setForm] = useState({
        email: "",
        password: "",
    });

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleChange = (event) => {
        setForm({
            ...form,
            [event.target.name]: event.target.value,
        });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            await login(form);

            const destination =
                location.state?.from?.pathname || "/dashboard";

            navigate(destination, { replace: true });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to login. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen bg-white">
            {/* Left Section */}
            <div className="hidden w-1/2 flex-col justify-between bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950 p-12 text-white lg:flex">
                <Link to="/" className="flex items-center gap-3">
                    <div className="rounded-xl bg-white/15 p-3">
                        <Activity size={28} />
                    </div>

                    <span className="text-2xl font-bold tracking-tight">
                        MediCare
                    </span>
                </Link>

                <div className="max-w-lg">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm">
                        <ShieldCheck size={17} />
                        Hospital Management System
                    </div>

                    <h1 className="text-5xl font-bold leading-tight">
                        Better care.
                        <br />
                        Smarter management.
                    </h1>

                    <p className="mt-6 text-lg leading-8 text-blue-100">
                        A unified platform to manage doctors, patients,
                        appointments and hospital billing.
                    </p>

                    <div className="mt-12 grid grid-cols-3 gap-4">
                        {[
                            ["01", "Secure access"],
                            ["02", "Easy scheduling"],
                            ["03", "Centralized records"],
                        ].map(([number, label]) => (
                            <div
                                key={number}
                                className="border-l border-white/30 pl-4"
                            >
                                <p className="text-2xl font-bold">
                                    {number}
                                </p>

                                <p className="mt-1 text-sm text-blue-100">
                                    {label}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="text-sm text-blue-200">
                    © {new Date().getFullYear()} MediCare. All rights reserved.
                </p>
            </div>

            {/* Right Section */}
            <div className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
                <div className="w-full max-w-md">
                    <div className="mb-10 flex items-center gap-3 lg:hidden">
                        <div className="rounded-xl bg-blue-600 p-3 text-white">
                            <Activity size={25} />
                        </div>

                        <span className="text-2xl font-bold text-slate-900">
                            MediCare
                        </span>
                    </div>

                    <div className="mb-8">
                        <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">
                            Welcome back
                        </p>

                        <h2 className="mt-2 text-3xl font-bold text-slate-900">
                            Sign in to MediCare
                        </h2>

                        <p className="mt-2 text-slate-500">
                            Enter your account details to continue.
                        </p>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Email */}
                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                Email address
                            </label>

                            <div className="relative">
                                <Mail
                                    size={19}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <label className="block text-sm font-semibold text-slate-700">
                                    Password
                                </label>

                                <Link
                                    to="/forgot-password"
                                    className="text-sm font-semibold text-blue-600 transition hover:text-blue-700"
                                >
                                    Forgot Password?
                                </Link>
                            </div>

                            <div className="relative">
                                <LockKeyhole
                                    size={19}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-12 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                                />

                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword(!showPassword)
                                    }
                                    aria-label={
                                        showPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                >
                                    {showPassword ? (
                                        <EyeOff size={19} />
                                    ) : (
                                        <Eye size={19} />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? "Signing in..." : "Sign in"}

                            {!loading && <ArrowRight size={19} />}
                        </button>
                    </form>

                    <p className="mt-8 text-center text-sm text-slate-500">
                        New to MediCare?{" "}
                        <Link
                            to="/register"
                            className="font-semibold text-blue-600 hover:text-blue-700"
                        >
                            Create an account
                        </Link>
                    </p>

                    <p className="mt-8 text-center text-xs leading-5 text-slate-400">
                        Your account access is managed according to your assigned role.
                    </p>
                </div>
            </div>
        </div>
    );
}
