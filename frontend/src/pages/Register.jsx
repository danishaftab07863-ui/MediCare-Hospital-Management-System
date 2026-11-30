import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, LockKeyhole, Mail, Phone, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Register() {
    const { register } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        password: "",
    });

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

        if (form.password.length < 8) {
            setError("Password must contain at least 8 characters.");
            return;
        }

        setLoading(true);

        try {
            await register(form);
            navigate("/dashboard", { replace: true });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to create account. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    const fields = [
        {
            name: "name",
            label: "Full name",
            placeholder: "Enter your full name",
            type: "text",
            icon: User,
            autoComplete: "name",
        },
        {
            name: "email",
            label: "Email address",
            placeholder: "you@example.com",
            type: "email",
            icon: Mail,
            autoComplete: "email",
        },
        {
            name: "phone",
            label: "Phone number",
            placeholder: "Enter phone number",
            type: "tel",
            icon: Phone,
            autoComplete: "tel",
        },
        {
            name: "password",
            label: "Password",
            placeholder: "Minimum 8 characters",
            type: "password",
            icon: LockKeyhole,
            autoComplete: "new-password",
        },
    ];

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10">
            <div className="w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-10">
                <Link to="/login" className="mb-8 flex items-center gap-3">
                    <div className="rounded-xl bg-blue-600 p-3 text-white">
                        <Activity size={25} />
                    </div>
                    <span className="text-2xl font-bold text-slate-900">MediCare</span>
                </Link>

                <div className="mb-7">
                    <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">
                        Patient registration
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-slate-900">
                        Create your account
                    </h1>
                    <p className="mt-2 text-slate-500">
                        Register to access your MediCare patient account.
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
                    {fields.map((field) => {
                        const Icon = field.icon;

                        return (
                            <div key={field.name}>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    {field.label}
                                </label>

                                <div className="relative">
                                    <Icon
                                        size={19}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type={field.type}
                                        name={field.name}
                                        value={form[field.name]}
                                        onChange={handleChange}
                                        placeholder={field.placeholder}
                                        autoComplete={field.autoComplete}
                                        minLength={field.name === "password" ? 8 : undefined}
                                        required={field.name !== "phone"}
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                                    />
                                </div>
                            </div>
                        );
                    })}

                    <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Creating account..." : "Create patient account"}
                        {!loading && <ArrowRight size={19} />}
                    </button>
                </form>

                <p className="mt-7 text-center text-sm text-slate-500">
                    Already registered?{" "}
                    <Link to="/login" className="font-semibold text-blue-600">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}