
import { useCallback, useEffect, useMemo, useState } from "react";

import {
    Activity,
    AlertCircle,
    CalendarDays,
    CheckCircle2,
    Download,
    Eye,
    FileImage,
    FileText,
    Filter,
    FolderOpen,
    LoaderCircle,
    Plus,
    RefreshCw,
    Search,
    Trash2,
    Upload,
    X,
} from "lucide-react";

import api from "../lib/api";
import { useAuth } from "../context/AuthContext";

const documentTypes = [
    "Lab Report",
    "X-Ray",
    "Scan",
    "Prescription",
    "Discharge Summary",
    "Other",
];

const today = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getList = (payload, key) => {
    if (Array.isArray(payload?.[key])) {
        return payload[key];
    }

    if (Array.isArray(payload?.data)) {
        return payload.data;
    }

    if (Array.isArray(payload)) {
        return payload;
    }

    return [];
};

const formatDate = (value) => {
    if (!value) return "Not available";

    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatFileSize = (bytes = 0) => {
    if (!bytes) return "Unknown size";

    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const emptyForm = {
    patient: "",
    title: "",
    documentType: "Lab Report",
    description: "",
    reportDate: today(),
};

export default function MedicalRecords() {
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";

    const [patients, setPatients] = useState([]);
    const [records, setRecords] = useState([]);

    const [selectedPatient, setSelectedPatient] = useState("");
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("All");

    const [form, setForm] = useState(emptyForm);
    const [selectedFile, setSelectedFile] = useState(null);

    const [loading, setLoading] = useState(true);
    const [patientsLoading, setPatientsLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [actionId, setActionId] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    const fetchPatients = useCallback(async () => {
        if (!isAdmin) return;

        setPatientsLoading(true);

        try {
            const response = await api.get("/patients");

            setPatients(
                getList(response.data, "patients")
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load patients."
            );
        } finally {
            setPatientsLoading(false);
        }
    }, [isAdmin]);

    const fetchRecords = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get("/medical-records", {
                params:
                    isAdmin && selectedPatient
                        ? { patientId: selectedPatient }
                        : {},
            });

            setRecords(
                getList(response.data, "records")
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load medical records."
            );
        } finally {
            setLoading(false);
        }
    }, [isAdmin, selectedPatient]);

    useEffect(() => {
        fetchPatients();
    }, [fetchPatients]);

    useEffect(() => {
        fetchRecords();
    }, [fetchRecords]);

    useEffect(() => {
        return () => {
            if (preview?.url) {
                URL.revokeObjectURL(preview.url);
            }
        };
    }, [preview]);

    const filteredRecords = useMemo(() => {
        return records.filter((record) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                (record.title || "").toLowerCase().includes(searchText) ||
                (record.fileName || "").toLowerCase().includes(searchText) ||
                (record.patient?.name || "").toLowerCase().includes(searchText) ||
                (record.description || "").toLowerCase().includes(searchText);

            const matchesType =
                typeFilter === "All" ||
                record.documentType === typeFilter;

            return matchesSearch && matchesType;
        });
    }, [records, search, typeFilter]);

    const updateForm = (field, value) => {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    };

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];

        setError("");
        setSuccess("");

        if (!file) {
            setSelectedFile(null);
            return;
        }

        const allowedTypes = [
            "application/pdf",
            "image/jpeg",
            "image/png",
        ];

        if (!allowedTypes.includes(file.type)) {
            setError("Only PDF, JPG and PNG files are allowed.");
            event.target.value = "";
            setSelectedFile(null);
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("File size must not exceed 5 MB.");
            event.target.value = "";
            setSelectedFile(null);
            return;
        }

        setSelectedFile(file);
    };

    const handleUpload = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!form.patient) {
            setError("Please select a patient.");
            return;
        }

        if (!form.title.trim()) {
            setError("Please enter a document title.");
            return;
        }

        if (!form.reportDate) {
            setError("Please select the report date.");
            return;
        }

        if (!selectedFile) {
            setError("Please select a PDF, JPG or PNG file.");
            return;
        }

        const formData = new FormData();

        formData.append("patient", form.patient);
        formData.append("title", form.title.trim());
        formData.append("documentType", form.documentType);
        formData.append("description", form.description.trim());
        formData.append("reportDate", form.reportDate);
        formData.append("document", selectedFile);

        setUploading(true);

        try {
            await api.post("/medical-records", formData);

            setSuccess("Medical document uploaded successfully.");
            setForm({
                ...emptyForm,
                patient: "",
                reportDate: today(),
            });
            setSelectedFile(null);
            setShowForm(false);

            const fileInput = document.getElementById("medical-record-file");

            if (fileInput) {
                fileInput.value = "";
            }

            await fetchRecords();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Document upload failed. Please try again."
            );
        } finally {
            setUploading(false);
        }
    };

    const handleDownload = async (record) => {
        setError("");
        setActionId(record._id);

        try {
            const response = await api.get(
                `/medical-records/${record._id}/download`,
                {
                    responseType: "blob",
                }
            );

            const blobUrl = URL.createObjectURL(response.data);
            const link = document.createElement("a");

            link.href = blobUrl;
            link.download = record.fileName || record.title || "medical-record";
            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(blobUrl);
        } catch (err) {
            setError(
                "Unable to download this document. Please try again."
            );
        } finally {
            setActionId("");
        }
    };

    const handlePreview = async (record) => {
        setError("");
        setPreviewLoading(true);
        setActionId(record._id);

        try {
            const response = await api.get(
                `/medical-records/${record._id}/download`,
                {
                    responseType: "blob",
                }
            );

            const blobUrl = URL.createObjectURL(response.data);

            setPreview({
                url: blobUrl,
                mimeType: record.mimeType,
                title: record.title,
                fileName: record.fileName,
            });
        } catch (err) {
            setError(
                "Unable to preview this document. Please try downloading it."
            );
        } finally {
            setPreviewLoading(false);
            setActionId("");
        }
    };

    const closePreview = () => {
        if (preview?.url) {
            URL.revokeObjectURL(preview.url);
        }

        setPreview(null);
    };

    const handleDelete = async (record) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${record.title}"?`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");
        setActionId(record._id);

        try {
            await api.delete(`/medical-records/${record._id}`);

            setRecords((previous) =>
                previous.filter((item) => item._id !== record._id)
            );

            setSuccess("Medical document deleted successfully.");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete this document."
            );
        } finally {
            setActionId("");
        }
    };

    const totalDocuments = records.length;

    const pdfCount = records.filter(
        (record) => record.mimeType === "application/pdf"
    ).length;

    const imageCount = records.filter(
        (record) => record.mimeType?.startsWith("image/")
    ).length;

    return (
        <div className="space-y-6">

            {/* Page heading */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                            <FolderOpen size={23} />
                        </div>

                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">
                                Medical Records
                            </h1>

                            <p className="mt-1 text-sm text-slate-500">
                                Securely manage medical documents and reports.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={fetchRecords}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
                    >
                        <RefreshCw
                            size={17}
                            className={loading ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>

                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => {
                                setShowForm(!showForm);
                                setError("");
                                setSuccess("");
                            }}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
                        >
                            {showForm ? <X size={17} /> : <Plus size={17} />}
                            {showForm ? "Close Form" : "Upload Document"}
                        </button>
                    )}
                </div>
            </div>

            {/* Notifications */}
            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <p>{error}</p>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        className="ml-auto"
                        aria-label="Dismiss error"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={19} />
                    <p>{success}</p>

                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                        className="ml-auto"
                        aria-label="Dismiss message"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Summary cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-slate-500">
                                Total Documents
                            </p>

                            <h3 className="mt-2 text-3xl font-extrabold text-slate-800">
                                {totalDocuments}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                            <FolderOpen size={23} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-slate-500">
                                PDF Documents
                            </p>

                            <h3 className="mt-2 text-3xl font-extrabold text-slate-800">
                                {pdfCount}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-red-50 p-3 text-red-600">
                            <FileText size={23} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-slate-500">
                                Image Documents
                            </p>

                            <h3 className="mt-2 text-3xl font-extrabold text-slate-800">
                                {imageCount}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-teal-50 p-3 text-teal-600">
                            <FileImage size={23} />
                        </div>
                    </div>
                </div>
            </div>

            {/* Upload form */}
            {isAdmin && showForm && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                        <h2 className="text-lg font-bold text-slate-800">
                            Upload Medical Document
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Add a document to a patient's medical history.
                        </p>
                    </div>

                    <form
                        onSubmit={handleUpload}
                        className="space-y-5 p-5 sm:p-6"
                    >
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                            {/* Patient */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Select Patient *
                                </label>

                                <select
                                    value={form.patient}
                                    onChange={(event) =>
                                        updateForm("patient", event.target.value)
                                    }
                                    required
                                    disabled={patientsLoading}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                                >
                                    <option value="">
                                        {patientsLoading
                                            ? "Loading patients..."
                                            : "Choose a patient"}
                                    </option>

                                    {patients.map((patient) => (
                                        <option
                                            key={patient._id}
                                            value={patient._id}
                                        >
                                            {patient.name} ({patient.email})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Title */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Document Title *
                                </label>

                                <input
                                    type="text"
                                    value={form.title}
                                    onChange={(event) =>
                                        updateForm("title", event.target.value)
                                    }
                                    placeholder="e.g. Blood Test Report"
                                    maxLength={150}
                                    required
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                                />
                            </div>

                            {/* Document type */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Document Type *
                                </label>

                                <select
                                    value={form.documentType}
                                    onChange={(event) =>
                                        updateForm("documentType", event.target.value)
                                    }
                                    required
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                                >
                                    {documentTypes.map((type) => (
                                        <option key={type} value={type}>
                                            {type}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Report date */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Report Date *
                                </label>

                                <input
                                    type="date"
                                    value={form.reportDate}
                                    max={today()}
                                    onChange={(event) =>
                                        updateForm("reportDate", event.target.value)
                                    }
                                    required
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                                />
                            </div>

                            {/* Description */}
                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Description
                                </label>

                                <textarea
                                    value={form.description}
                                    onChange={(event) =>
                                        updateForm("description", event.target.value)
                                    }
                                    placeholder="Enter additional information about this document..."
                                    rows={3}
                                    maxLength={1000}
                                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                                />
                            </div>

                            {/* File upload */}
                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Upload File *
                                </label>

                                <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
                                    <Upload
                                        size={30}
                                        className="mx-auto text-blue-600"
                                    />

                                    <p className="mt-3 text-sm font-semibold text-slate-700">
                                        Select a medical document
                                    </p>

                                    <p className="mt-1 text-xs text-slate-500">
                                        PDF, JPG or PNG · Maximum 5 MB
                                    </p>

                                    <input
                                        id="medical-record-file"
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                        onChange={handleFileChange}
                                        className="mt-4 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-blue-700"
                                    />

                                    {selectedFile && (
                                        <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm text-slate-700 shadow-sm">
                                            <FileText
                                                size={17}
                                                className="text-blue-600"
                                            />

                                            <span className="max-w-[220px] truncate">
                                                {selectedFile.name}
                                            </span>

                                            <span className="text-xs text-slate-400">
                                                {formatFileSize(selectedFile.size)}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowForm(false);
                                    setForm(emptyForm);
                                    setSelectedFile(null);
                                }}
                                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={uploading || patientsLoading}
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {uploading ? (
                                    <>
                                        <LoaderCircle
                                            size={17}
                                            className="animate-spin"
                                        />
                                        Uploading...
                                    </>
                                ) : (
                                    <>
                                        <Upload size={17} />
                                        Upload Document
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Records list */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                        <h2 className="text-lg font-bold text-slate-800">
                            Medical Documents
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            {filteredRecords.length} document(s) found
                        </p>
                    </div>

                    {isAdmin && (
                        <div className="w-full sm:max-w-[260px]">
                            <select
                                value={selectedPatient}
                                onChange={(event) =>
                                    setSelectedPatient(event.target.value)
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            >
                                <option value="">All Patients</option>

                                {patients.map((patient) => (
                                    <option
                                        key={patient._id}
                                        value={patient._id}
                                    >
                                        {patient.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {/* Search and filter */}
                <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-[1fr_220px]">
                    <div className="relative">
                        <Search
                            size={18}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search documents, patients..."
                            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="relative">
                        <Filter
                            size={17}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <select
                            value={typeFilter}
                            onChange={(event) =>
                                setTypeFilter(event.target.value)
                            }
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="All">All Document Types</option>

                            {documentTypes.map((type) => (
                                <option key={type} value={type}>
                                    {type}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Loading */}
                {loading ? (
                    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3">
                        <LoaderCircle
                            size={32}
                            className="animate-spin text-blue-600"
                        />

                        <p className="text-sm text-slate-500">
                            Loading medical records...
                        </p>
                    </div>
                ) : filteredRecords.length === 0 ? (
                    <div className="flex min-h-[280px] flex-col items-center justify-center px-5 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <FolderOpen size={30} />
                        </div>

                        <h3 className="mt-4 text-base font-bold text-slate-700">
                            No medical documents found
                        </h3>

                        <p className="mt-1 max-w-sm text-sm text-slate-400">
                            {search || typeFilter !== "All" || selectedPatient
                                ? "Try changing your search or filters."
                                : "Medical documents uploaded for this account will appear here."}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left">
                            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="px-5 py-4">Document</th>

                                    {isAdmin && (
                                        <th className="px-5 py-4">Patient</th>
                                    )}

                                    <th className="px-5 py-4">Type</th>
                                    <th className="px-5 py-4">Report Date</th>
                                    <th className="px-5 py-4">File Size</th>
                                    <th className="px-5 py-4 text-right">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredRecords.map((record) => (
                                    <tr
                                        key={record._id}
                                        className="transition hover:bg-slate-50/70"
                                    >
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                                    {record.mimeType === "application/pdf" ? (
                                                        <FileText size={20} />
                                                    ) : (
                                                        <FileImage size={20} />
                                                    )}
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="max-w-[220px] truncate text-sm font-bold text-slate-800">
                                                        {record.title}
                                                    </p>

                                                    <p className="mt-1 max-w-[220px] truncate text-xs text-slate-400">
                                                        {record.fileName}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        {isAdmin && (
                                            <td className="px-5 py-4">
                                                <p className="text-sm font-semibold text-slate-700">
                                                    {record.patient?.name || "Patient"}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-400">
                                                    {record.patient?.email || ""}
                                                </p>
                                            </td>
                                        )}

                                        <td className="px-5 py-4">
                                            <span className="inline-flex rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700">
                                                {record.documentType}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2 text-sm text-slate-600">
                                                <CalendarDays
                                                    size={15}
                                                    className="text-slate-400"
                                                />

                                                {formatDate(record.reportDate)}
                                            </div>
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-500">
                                            {formatFileSize(record.fileSize)}
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    type="button"
                                                    title="Preview document"
                                                    onClick={() => handlePreview(record)}
                                                    disabled={actionId === record._id}
                                                    className="rounded-lg p-2 text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
                                                >
                                                    {previewLoading && actionId === record._id ? (
                                                        <LoaderCircle
                                                            size={17}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Eye size={17} />
                                                    )}
                                                </button>

                                                <button
                                                    type="button"
                                                    title="Download document"
                                                    onClick={() => handleDownload(record)}
                                                    disabled={actionId === record._id}
                                                    className="rounded-lg p-2 text-teal-600 transition hover:bg-teal-50 disabled:opacity-50"
                                                >
                                                    <Download size={17} />
                                                </button>

                                                {isAdmin && (
                                                    <button
                                                        type="button"
                                                        title="Delete document"
                                                        onClick={() => handleDelete(record)}
                                                        disabled={actionId === record._id}
                                                        className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 disabled:opacity-50"
                                                    >
                                                        <Trash2 size={17} />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Security note */}
            <div className="flex items-start gap-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-4">
                <ShieldIcon />

                <div>
                    <p className="text-sm font-bold text-teal-900">
                        Secure Medical Documents
                    </p>

                    <p className="mt-1 text-xs leading-5 text-teal-800/80">
                        Medical documents are accessed through authenticated API requests.
                        Only authorized accounts can view or manage the records permitted to them.
                    </p>
                </div>
            </div>

            {/* Preview modal */}
            {preview && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6">
                    <div className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
                            <div className="min-w-0">
                                <h3 className="truncate text-base font-bold text-slate-800">
                                    {preview.title}
                                </h3>

                                <p className="mt-1 truncate text-xs text-slate-400">
                                    {preview.fileName}
                                </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const link = document.createElement("a");
                                        link.href = preview.url;
                                        link.download = preview.fileName || "medical-record";
                                        link.click();
                                    }}
                                    className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                                    title="Download"
                                >
                                    <Download size={18} />
                                </button>

                                <button
                                    type="button"
                                    onClick={closePreview}
                                    className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                                    aria-label="Close preview"
                                >
                                    <X size={19} />
                                </button>
                            </div>
                        </div>

                        <div className="min-h-[300px] flex-1 overflow-auto bg-slate-100 p-3 sm:p-5">
                            {preview.mimeType === "application/pdf" ? (
                                <iframe
                                    src={preview.url}
                                    title={preview.title}
                                    className="h-[70vh] w-full rounded-lg border border-slate-200 bg-white"
                                />
                            ) : (
                                <img
                                    src={preview.url}
                                    alt={preview.title}
                                    className="mx-auto max-h-[70vh] max-w-full rounded-lg object-contain"
                                />
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function ShieldIcon() {
    return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <Activity size={19} />
        </div>
    );
}
