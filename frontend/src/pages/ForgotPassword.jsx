
import { useState } from "react";
import { Link } from "react-router-dom";
import {
    Activity,
    ArrowLeft,
    Mail,
    Send,
    ShieldCheck,
    CheckCircle2,
} from "lucide-react";

import api from "../lib/api";

export default function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");
        setLoading(true);

        try {
            const response = await api.post(
                "/auth/forgot-password",
                { email }
            );

            setSuccess(
                response.data.message ||
                "If an active account exists, reset instructions will be sent."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to process your request. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12">
            <div className="w-full max-w-md">

                <Link
                    to="/login"
                    className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-blue-600"
                >
                    <ArrowLeft size={18} />
                    Back to Login
                </Link>

                <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-xl shadow-slate-200/60 sm:p-10">

                    <div className="mb-7 flex items-center gap-3">
                        <div className="rounded-xl bg-blue-600 p-3 text-white shadow-lg shadow-blue-600/20">
                            <Activity size={25} />
                        </div>

                        <span className="text-2xl font-bold text-slate-900">
                            MediCare
                        </span>
                    </div>

                    <div className="mb-7">
                        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                            <Mail size={27} />
                        </div>

                        <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">
                            Account Recovery
                        </p>

                        <h1 className="mt-2 text-3xl font-bold text-slate-900">
                            Forgot Password?
                        </h1>

                        <p className="mt-3 leading-7 text-slate-500">
                            Enter your registered email address. If your
                            account is eligible, we will send you a password
                            reset link.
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

                    {success && (
                        <div
                            role="status"
                            className="mb-5 flex gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
                        >
                            <CheckCircle2
                                size={20}
                                className="shrink-0"
                            />

                            <p>{success}</p>
                        </div>
                    )}

                    <form
                        onSubmit={handleSubmit}
                        className="space-y-5"
                    >
                        <div>
                            <label
                                htmlFor="forgot-email"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Email address
                            </label>

                            <div className="relative">
                                <Mail
                                    size={19}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    id="forgot-email"
                                    type="email"
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        setError("");
                                        setSuccess("");
                                    }}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? (
                                "Sending..."
                            ) : (
                                <>
                                    Send Reset Link
                                    <Send size={18} />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400">
                        <ShieldCheck size={16} />
                        Secure password recovery
                    </div>
                </div>

                <p className="mt-6 text-center text-xs text-slate-400">
                    © {new Date().getFullYear()} MediCare. All rights reserved.
                </p>
            </div>
        </div>
    );
}
