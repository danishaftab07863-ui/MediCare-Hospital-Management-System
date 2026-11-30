
import { useCallback, useEffect, useMemo, useState } from "react";

import {
    Activity,
    AlertCircle,
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    Eye,
    FileText,
    LoaderCircle,
    Pencil,
    Plus,
    Printer,
    RefreshCw,
    Search,
    Trash2,
    X,
} from "lucide-react";

import api from "../lib/api";

const emptyMedicine = () => ({
    name: "",
    dosage: "",
    frequency: "",
    duration: "",
    instructions: "",
});

const emptyForm = () => ({
    appointment: "",
    diagnosis: "",
    medicines: [emptyMedicine()],
    instructions: "",
    followUpDate: "",
});

const formatDate = (date) => {
    if (!date) return "Not specified";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Not specified";
    }

    return parsedDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const getPatientName = (prescription) =>
    prescription?.patient?.name || "Unknown patient";

const getDoctorName = (prescription) =>
    prescription?.doctor?.user?.name || "Unknown doctor";

const getAppointmentDate = (prescription) =>
    prescription?.appointment?.appointmentDate;

export default function Prescriptions() {
    let user = {};

    try {
        user = JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
        user = {};
    }

    const role = user?.role || "patient";

    const isAdmin = role === "admin";
    const isDoctor = role === "doctor";
    const canManage = isAdmin || isDoctor;

    const [prescriptions, setPrescriptions] = useState([]);
    const [appointments, setAppointments] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");

    // View and Print have separate states
    const [selectedPrescription, setSelectedPrescription] = useState(null);
    const [printPrescription, setPrintPrescription] = useState(null);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [form, setForm] = useState(emptyForm());
    const [deleteTarget, setDeleteTarget] = useState(null);

    // Load prescriptions and appointments
    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const prescriptionResponse = await api.get("/prescriptions");

            const prescriptionList =
                prescriptionResponse.data.prescriptions || [];

            setPrescriptions(prescriptionList);

            if (canManage) {
                const appointmentResponse = await api.get("/appointments");

                const appointmentList =
                    appointmentResponse.data.appointments || [];

                setAppointments(
                    appointmentList.filter(
                        (appointment) =>
                            appointment.status !== "Cancelled"
                    )
                );
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load prescriptions. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }, [canManage]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Search
    const filteredPrescriptions = useMemo(() => {
        const keyword = search.toLowerCase().trim();

        if (!keyword) return prescriptions;

        return prescriptions.filter((prescription) => {
            const patient = getPatientName(prescription).toLowerCase();
            const doctor = getDoctorName(prescription).toLowerCase();

            const diagnosis = (
                prescription.diagnosis || ""
            ).toLowerCase();

            const medicines = (prescription.medicines || [])
                .map((medicine) => medicine.name)
                .join(" ")
                .toLowerCase();

            return (
                patient.includes(keyword) ||
                doctor.includes(keyword) ||
                diagnosis.includes(keyword) ||
                medicines.includes(keyword)
            );
        });
    }, [prescriptions, search]);

    // Statistics
    const stats = useMemo(() => ({
        total: prescriptions.length,

        medicines: prescriptions.reduce(
            (total, item) =>
                total + (item.medicines?.length || 0),
            0
        ),

        followUps: prescriptions.filter(
            (item) => item.followUpDate
        ).length,
    }), [prescriptions]);

    // Messages
    const showMessage = (message, type = "success") => {
        if (type === "error") {
            setError(message);
            setSuccess("");
        } else {
            setSuccess(message);
            setError("");
        }

        window.setTimeout(() => {
            setSuccess("");
            setError("");
        }, 3500);
    };

    // Create form
    const openCreateForm = () => {
        setEditingId(null);
        setForm(emptyForm());
        setShowForm(true);
        setError("");
        setSuccess("");
    };

    // Edit form
    const openEditForm = (prescription) => {
        setEditingId(prescription._id);

        setForm({
            appointment: prescription.appointment?._id || "",

            diagnosis: prescription.diagnosis || "",

            medicines: prescription.medicines?.length
                ? prescription.medicines.map((medicine) => ({
                    name: medicine.name || "",
                    dosage: medicine.dosage || "",
                    frequency: medicine.frequency || "",
                    duration: medicine.duration || "",
                    instructions: medicine.instructions || "",
                }))
                : [emptyMedicine()],

            instructions: prescription.instructions || "",

            followUpDate: prescription.followUpDate
                ? new Date(prescription.followUpDate)
                    .toISOString()
                    .split("T")[0]
                : "",
        });

        setShowForm(true);
        setSelectedPrescription(null);
        setError("");
        setSuccess("");
    };

    // Close form
    const closeForm = () => {
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm());
    };

    // Update medicine field
    const updateMedicine = (index, field, value) => {
        setForm((previous) => ({
            ...previous,

            medicines: previous.medicines.map((medicine, i) =>
                i === index
                    ? { ...medicine, [field]: value }
                    : medicine
            ),
        }));
    };

    // Add medicine
    const addMedicine = () => {
        setForm((previous) => ({
            ...previous,
            medicines: [
                ...previous.medicines,
                emptyMedicine(),
            ],
        }));
    };

    // Remove medicine
    const removeMedicine = (index) => {
        if (form.medicines.length === 1) return;

        setForm((previous) => ({
            ...previous,

            medicines: previous.medicines.filter(
                (_, i) => i !== index
            ),
        }));
    };

    // Submit create/edit
    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!editingId && !form.appointment) {
            showMessage(
                "Please select an appointment.",
                "error"
            );
            return;
        }

        if (!form.diagnosis.trim()) {
            showMessage(
                "Please enter the diagnosis.",
                "error"
            );
            return;
        }

        const validMedicines = form.medicines.every(
            (medicine) =>
                medicine.name.trim() &&
                medicine.dosage.trim() &&
                medicine.frequency.trim() &&
                medicine.duration.trim()
        );

        if (!validMedicines) {
            showMessage(
                "Please complete all required medicine fields.",
                "error"
            );
            return;
        }

        const payload = {
            diagnosis: form.diagnosis.trim(),

            medicines: form.medicines.map((medicine) => ({
                name: medicine.name.trim(),
                dosage: medicine.dosage.trim(),
                frequency: medicine.frequency.trim(),
                duration: medicine.duration.trim(),
                instructions: medicine.instructions.trim(),
            })),

            instructions: form.instructions.trim(),

            followUpDate: form.followUpDate || null,
        };

        if (!editingId) {
            payload.appointment = form.appointment;
        }

        try {
            setSaving(true);
            setError("");

            if (editingId) {
                await api.put(
                    `/prescriptions/${editingId}`,
                    payload
                );

                showMessage(
                    "Prescription updated successfully."
                );
            } else {
                await api.post(
                    "/prescriptions",
                    payload
                );

                showMessage(
                    "Prescription created successfully."
                );
            }

            setShowForm(false);
            setEditingId(null);
            setForm(emptyForm());

            await loadData();
        } catch (err) {
            showMessage(
                err.response?.data?.message ||
                "Unable to save prescription.",
                "error"
            );
        } finally {
            setSaving(false);
        }
    };

    // Delete prescription
    const handleDelete = async () => {
        if (!deleteTarget || deleting) return;

        try {
            setDeleting(true);

            await api.delete(
                `/prescriptions/${deleteTarget._id}`
            );

            setPrescriptions((previous) =>
                previous.filter(
                    (item) => item._id !== deleteTarget._id
                )
            );

            setDeleteTarget(null);

            showMessage(
                "Prescription deleted successfully."
            );
        } catch (err) {
            showMessage(
                err.response?.data?.message ||
                "Unable to delete prescription.",
                "error"
            );
        } finally {
            setDeleting(false);
        }
    };

    // Print prescription / Save as PDF
    const handlePrint = (prescription) => {
        setPrintPrescription(prescription);

        window.setTimeout(() => {
            window.print();
        }, 300);
    };

    // Reset print state after print dialog closes
    useEffect(() => {
        const handleAfterPrint = () => {
            setPrintPrescription(null);
        };

        window.addEventListener("afterprint", handleAfterPrint);

        return () => {
            window.removeEventListener("afterprint", handleAfterPrint);
        };
    }, []);

    return (
        <div className="prescriptions-page">

            {/* Page Header */}
            <div className="prescription-header">
                <div>
                    <h2>Prescription Management</h2>

                    <p>
                        {isAdmin
                            ? "Manage and review hospital prescriptions."
                            : isDoctor
                                ? "Create and manage prescriptions for your appointments."
                                : "View your prescription history and medicine details."}
                    </p>
                </div>

                <div
                    style={{
                        display: "flex",
                        gap: 9,
                        flexWrap: "wrap",
                    }}
                >
                    <button
                        type="button"
                        className="prescription-btn prescription-secondary"
                        onClick={loadData}
                        disabled={loading}
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                    {canManage && (
                        <button
                            type="button"
                            className="prescription-btn prescription-primary"
                            onClick={openCreateForm}
                        >
                            <Plus size={17} />
                            Create Prescription
                        </button>
                    )}
                </div>
            </div>

            {/* Alerts */}
            {error && (
                <div className="prescription-alert error">
                    <AlertCircle size={17} />
                    {error}
                </div>
            )}

            {success && (
                <div className="prescription-alert success">
                    <CheckCircle2 size={17} />
                    {success}
                </div>
            )}

            {/* Statistics */}
            <div className="prescription-stats">

                <div className="prescription-stat">
                    <div className="prescription-stat-icon">
                        <FileText size={22} />
                    </div>

                    <div>
                        <strong>{stats.total}</strong>
                        <span>Total Prescriptions</span>
                    </div>
                </div>

                <div className="prescription-stat">
                    <div className="prescription-stat-icon">
                        <Activity size={22} />
                    </div>

                    <div>
                        <strong>{stats.medicines}</strong>
                        <span>Medicine Entries</span>
                    </div>
                </div>

                <div className="prescription-stat">
                    <div className="prescription-stat-icon">
                        <CalendarDays size={22} />
                    </div>

                    <div>
                        <strong>{stats.followUps}</strong>
                        <span>Scheduled Follow-ups</span>
                    </div>
                </div>

            </div>

            {/* Prescription Panel */}
            <div className="prescription-panel">

                {/* Toolbar */}
                <div className="prescription-toolbar">
                    <div>
                        <strong>All Prescriptions</strong>

                        <div className="prescription-muted">
                            {filteredPrescriptions.length} records found
                        </div>
                    </div>

                    <div className="prescription-search">
                        <Search size={16} />

                        <input
                            type="text"
                            placeholder="Search patient, doctor, diagnosis..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>
                </div>

                {/* Loading */}
                {loading ? (
                    <div className="prescription-loading">
                        <div>
                            <LoaderCircle size={32} />
                            <p>Loading prescriptions...</p>
                        </div>
                    </div>
                ) : filteredPrescriptions.length === 0 ? (

                    /* Empty State */
                    <div className="prescription-empty">
                        <ClipboardList size={45} />

                        <h3>No prescriptions found</h3>

                        <p>
                            {search
                                ? "Try another search term."
                                : "Prescriptions will appear here once they are created."}
                        </p>

                        {canManage && !search && (
                            <button
                                type="button"
                                className="prescription-btn prescription-primary"
                                style={{ marginTop: 16 }}
                                onClick={openCreateForm}
                            >
                                <Plus size={16} />
                                Create First Prescription
                            </button>
                        )}
                    </div>

                ) : (

                    /* Prescription Cards */
                    <div className="prescription-list">

                        {filteredPrescriptions.map((prescription) => (
                            <div
                                className="prescription-card"
                                key={prescription._id}
                            >

                                <div className="prescription-card-top">
                                    <div>
                                        <h3>
                                            {getPatientName(prescription)}
                                        </h3>

                                        <div className="prescription-muted">
                                            Prescription ID:{" "}
                                            {prescription._id
                                                .slice(-8)
                                                .toUpperCase()}
                                        </div>
                                    </div>

                                    <span className="prescription-tag">
                                        <CheckCircle2 size={12} />
                                        Issued
                                    </span>
                                </div>

                                <div className="prescription-info">

                                    <div>
                                        <small>Doctor</small>
                                        <strong>
                                            {getDoctorName(prescription)}
                                        </strong>
                                    </div>

                                    <div>
                                        <small>Appointment Date</small>
                                        <strong>
                                            {formatDate(
                                                getAppointmentDate(prescription)
                                            )}
                                        </strong>
                                    </div>

                                    <div>
                                        <small>Medicines</small>
                                        <strong>
                                            {prescription.medicines?.length || 0} items
                                        </strong>
                                    </div>

                                    <div>
                                        <small>Created</small>
                                        <strong>
                                            {formatDate(
                                                prescription.createdAt
                                            )}
                                        </strong>
                                    </div>

                                </div>

                                <div className="prescription-diagnosis">
                                    <small>Diagnosis</small>
                                    <p>{prescription.diagnosis}</p>
                                </div>

                                {/* Card Actions */}
                                <div className="prescription-card-actions">

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setSelectedPrescription(prescription)
                                        }
                                    >
                                        <Eye size={14} />
                                        View
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            handlePrint(prescription)
                                        }
                                    >
                                        <Printer size={14} />
                                        Print / PDF
                                    </button>

                                    {canManage && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openEditForm(prescription)
                                            }
                                        >
                                            <Pencil size={14} />
                                            Edit
                                        </button>
                                    )}

                                    {isAdmin && (
                                        <button
                                            type="button"
                                            className="delete-action"
                                            onClick={() =>
                                                setDeleteTarget(prescription)
                                            }
                                        >
                                            <Trash2 size={14} />
                                            Delete
                                        </button>
                                    )}

                                </div>
                            </div>
                        ))}

                    </div>
                )}
            </div>

            {/* CREATE / EDIT MODAL */}
            {showForm && (
                <div
                    className="prescription-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeForm();
                        }
                    }}
                >
                    <div className="prescription-modal">

                        <div className="prescription-modal-header">
                            <h3>
                                {editingId
                                    ? "Update Prescription"
                                    : "Create New Prescription"}
                            </h3>

                            <button
                                type="button"
                                className="prescription-close"
                                onClick={closeForm}
                                aria-label="Close form"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form
                            className="prescription-form"
                            onSubmit={handleSubmit}
                        >

                            {/* Appointment */}
                            {!editingId && (
                                <div className="prescription-field">
                                    <label>
                                        Select Appointment *
                                    </label>

                                    <select
                                        value={form.appointment}
                                        onChange={(event) =>
                                            setForm((previous) => ({
                                                ...previous,
                                                appointment: event.target.value,
                                            }))
                                        }
                                        required
                                    >
                                        <option value="">
                                            Select an appointment
                                        </option>

                                        {appointments.map((appointment) => (
                                            <option
                                                key={appointment._id}
                                                value={appointment._id}
                                            >
                                                {appointment.patient?.name || "Patient"}
                                                {" — "}
                                                {appointment.doctor?.user?.name || "Doctor"}
                                                {" — "}
                                                {formatDate(
                                                    appointment.appointmentDate
                                                )}
                                                {" ("}
                                                {appointment.status}
                                                {")"}
                                            </option>
                                        ))}
                                    </select>

                                    {appointments.length === 0 && (
                                        <p className="prescription-muted">
                                            No eligible appointments available.
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Diagnosis */}
                            <div className="prescription-field">
                                <label>Diagnosis *</label>

                                <textarea
                                    value={form.diagnosis}
                                    onChange={(event) =>
                                        setForm((previous) => ({
                                            ...previous,
                                            diagnosis: event.target.value,
                                        }))
                                    }
                                    placeholder="Enter the diagnosis recorded by the doctor"
                                    maxLength={1000}
                                    required
                                />
                            </div>

                            {/* Medicines */}
                            <div className="prescription-field">

                                <div className="prescription-medicine-heading">
                                    <strong>Medicines *</strong>

                                    <button
                                        type="button"
                                        className="prescription-btn prescription-secondary"
                                        onClick={addMedicine}
                                    >
                                        <Plus size={15} />
                                        Add Medicine
                                    </button>
                                </div>

                                {form.medicines.map((medicine, index) => (
                                    <div
                                        className="prescription-medicine-box"
                                        key={index}
                                    >

                                        <div className="prescription-medicine-heading">
                                            <strong>
                                                Medicine {index + 1}
                                            </strong>

                                            {form.medicines.length > 1 && (
                                                <button
                                                    type="button"
                                                    className="prescription-btn prescription-danger"
                                                    onClick={() =>
                                                        removeMedicine(index)
                                                    }
                                                >
                                                    <Trash2 size={14} />
                                                    Remove
                                                </button>
                                            )}
                                        </div>

                                        <div className="prescription-medicine-grid">

                                            <div className="prescription-field">
                                                <label>Medicine Name *</label>

                                                <input
                                                    value={medicine.name}
                                                    onChange={(event) =>
                                                        updateMedicine(
                                                            index,
                                                            "name",
                                                            event.target.value
                                                        )
                                                    }
                                                    placeholder="Medicine name"
                                                    maxLength={150}
                                                    required
                                                />
                                            </div>

                                            <div className="prescription-field">
                                                <label>Dosage *</label>

                                                <input
                                                    value={medicine.dosage}
                                                    onChange={(event) =>
                                                        updateMedicine(
                                                            index,
                                                            "dosage",
                                                            event.target.value
                                                        )
                                                    }
                                                    placeholder="As prescribed"
                                                    maxLength={100}
                                                    required
                                                />
                                            </div>

                                            <div className="prescription-field">
                                                <label>Frequency *</label>

                                                <input
                                                    value={medicine.frequency}
                                                    onChange={(event) =>
                                                        updateMedicine(
                                                            index,
                                                            "frequency",
                                                            event.target.value
                                                        )
                                                    }
                                                    placeholder="As prescribed"
                                                    maxLength={100}
                                                    required
                                                />
                                            </div>

                                            <div className="prescription-field">
                                                <label>Duration *</label>

                                                <input
                                                    value={medicine.duration}
                                                    onChange={(event) =>
                                                        updateMedicine(
                                                            index,
                                                            "duration",
                                                            event.target.value
                                                        )
                                                    }
                                                    placeholder="As prescribed"
                                                    maxLength={100}
                                                    required
                                                />
                                            </div>

                                        </div>

                                        <div
                                            className="prescription-field"
                                            style={{ marginBottom: 0 }}
                                        >
                                            <label>
                                                Medicine Instructions
                                            </label>

                                            <input
                                                value={medicine.instructions}
                                                onChange={(event) =>
                                                    updateMedicine(
                                                        index,
                                                        "instructions",
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Optional instructions entered by the doctor"
                                                maxLength={500}
                                            />
                                        </div>

                                    </div>
                                ))}
                            </div>

                            {/* General Instructions */}
                            <div className="prescription-field">
                                <label>General Instructions</label>

                                <textarea
                                    value={form.instructions}
                                    onChange={(event) =>
                                        setForm((previous) => ({
                                            ...previous,
                                            instructions: event.target.value,
                                        }))
                                    }
                                    placeholder="Additional instructions from the doctor"
                                    maxLength={2000}
                                />
                            </div>

                            {/* Follow-up Date */}
                            <div className="prescription-field">
                                <label>Follow-up Date</label>

                                <input
                                    type="date"
                                    value={form.followUpDate}
                                    onChange={(event) =>
                                        setForm((previous) => ({
                                            ...previous,
                                            followUpDate: event.target.value,
                                        }))
                                    }
                                />
                            </div>

                            {/* Form Footer */}
                            <div className="prescription-modal-footer">

                                <button
                                    type="button"
                                    className="prescription-btn prescription-secondary"
                                    onClick={closeForm}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="prescription-btn prescription-primary"
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <>
                                            <LoaderCircle size={16} />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={16} />
                                            {editingId
                                                ? "Update Prescription"
                                                : "Save Prescription"}
                                        </>
                                    )}
                                </button>

                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* VIEW PRESCRIPTION MODAL */}
            {selectedPrescription && (
                <div className="prescription-modal-backdrop">
                    <div className="prescription-modal">

                        <div className="prescription-modal-header">
                            <h3>Prescription Details</h3>

                            <button
                                type="button"
                                className="prescription-close"
                                onClick={() =>
                                    setSelectedPrescription(null)
                                }
                                aria-label="Close details"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="prescription-detail">

                            <div className="prescription-detail-section">
                                <h4>Patient Information</h4>

                                <p>
                                    <strong>Name:</strong>{" "}
                                    {getPatientName(selectedPrescription)}
                                    <br />

                                    <strong>Email:</strong>{" "}
                                    {selectedPrescription.patient?.email || "—"}
                                    <br />

                                    <strong>Phone:</strong>{" "}
                                    {selectedPrescription.patient?.phone || "—"}
                                </p>
                            </div>

                            <div className="prescription-detail-section">
                                <h4>Doctor Information</h4>

                                <p>
                                    <strong>Name:</strong>{" "}
                                    {getDoctorName(selectedPrescription)}
                                    <br />

                                    <strong>Specialization:</strong>{" "}
                                    {selectedPrescription.doctor?.specialization || "—"}
                                </p>
                            </div>

                            <div className="prescription-detail-section">
                                <h4>Diagnosis</h4>

                                <p>
                                    {selectedPrescription.diagnosis}
                                </p>
                            </div>

                            <div className="prescription-detail-section">
                                <h4>Medicines</h4>

                                {(selectedPrescription.medicines || []).map(
                                    (medicine, index) => (
                                        <div
                                            className="prescription-medicine-detail"
                                            key={index}
                                        >
                                            <strong>
                                                {index + 1}. {medicine.name}
                                            </strong>

                                            <p>
                                                Dosage: {medicine.dosage}
                                                <br />

                                                Frequency: {medicine.frequency}
                                                <br />

                                                Duration: {medicine.duration}

                                                {medicine.instructions && (
                                                    <>
                                                        <br />
                                                        Instructions:{" "}
                                                        {medicine.instructions}
                                                    </>
                                                )}
                                            </p>
                                        </div>
                                    )
                                )}
                            </div>

                            <div className="prescription-detail-section">
                                <h4>General Instructions</h4>

                                <p>
                                    {selectedPrescription.instructions ||
                                        "No additional instructions."}
                                </p>
                            </div>

                            <div className="prescription-detail-section">
                                <h4>Follow-up</h4>

                                <p>
                                    {formatDate(
                                        selectedPrescription.followUpDate
                                    )}
                                </p>
                            </div>

                            <div className="prescription-modal-footer">

                                <button
                                    type="button"
                                    className="prescription-btn prescription-secondary"
                                    onClick={() =>
                                        setSelectedPrescription(null)
                                    }
                                >
                                    Close
                                </button>

                                <button
                                    type="button"
                                    className="prescription-btn prescription-primary"
                                    onClick={() =>
                                        handlePrint(selectedPrescription)
                                    }
                                >
                                    <Printer size={16} />
                                    Print / Save PDF
                                </button>

                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ADMIN DELETE CONFIRMATION */}
            {deleteTarget && (
                <div className="prescription-modal-backdrop">
                    <div
                        className="prescription-modal"
                        style={{ maxWidth: 420 }}
                    >
                        <div className="prescription-detail">

                            <div style={{ textAlign: "center" }}>
                                <div
                                    style={{
                                        display: "grid",
                                        placeItems: "center",
                                        width: 54,
                                        height: 54,
                                        margin: "0 auto 15px",
                                        color: "#c53030",
                                        background: "#fff0f0",
                                        borderRadius: "50%",
                                    }}
                                >
                                    <Trash2 size={23} />
                                </div>

                                <h3 style={{ margin: "0 0 8px" }}>
                                    Delete Prescription?
                                </h3>

                                <p className="prescription-muted">
                                    This will permanently delete the selected
                                    prescription record. This action cannot
                                    be undone.
                                </p>
                            </div>

                            <div className="prescription-modal-footer">

                                <button
                                    type="button"
                                    className="prescription-btn prescription-secondary"
                                    onClick={() => setDeleteTarget(null)}
                                    disabled={deleting}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="prescription-btn prescription-danger"
                                    onClick={handleDelete}
                                    disabled={deleting}
                                >
                                    {deleting ? (
                                        <>
                                            <LoaderCircle size={15} />
                                            Deleting...
                                        </>
                                    ) : (
                                        <>
                                            <Trash2 size={15} />
                                            Delete
                                        </>
                                    )}
                                </button>

                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* PRINT-ONLY PRESCRIPTION */}
            {printPrescription && (
                <div className="prescription-print-area">

                    <div
                        style={{
                            textAlign: "center",
                            borderBottom: "2px solid #222",
                            paddingBottom: 15,
                        }}
                    >
                        <h1>MediCare Hospital</h1>
                        <p>Patient Prescription</p>
                    </div>

                    <h2>Patient Details</h2>

                    <p>
                        <strong>Patient:</strong>{" "}
                        {getPatientName(printPrescription)}
                    </p>

                    <p>
                        <strong>Email:</strong>{" "}
                        {printPrescription.patient?.email || "—"}
                    </p>

                    <p>
                        <strong>Phone:</strong>{" "}
                        {printPrescription.patient?.phone || "—"}
                    </p>

                    <p>
                        <strong>Doctor:</strong>{" "}
                        {getDoctorName(printPrescription)}
                    </p>

                    <p>
                        <strong>Appointment:</strong>{" "}
                        {formatDate(
                            getAppointmentDate(printPrescription)
                        )}
                    </p>

                    <h2>Diagnosis</h2>

                    <p>{printPrescription.diagnosis}</p>

                    <h2>Medicines</h2>

                    <table>
                        <thead>
                            <tr>
                                <th>Medicine</th>
                                <th>Dosage</th>
                                <th>Frequency</th>
                                <th>Duration</th>
                                <th>Instructions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {(printPrescription.medicines || []).map(
                                (medicine, index) => (
                                    <tr key={index}>
                                        <td>{medicine.name}</td>
                                        <td>{medicine.dosage}</td>
                                        <td>{medicine.frequency}</td>
                                        <td>{medicine.duration}</td>
                                        <td>
                                            {medicine.instructions || "—"}
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </table>

                    <h2>General Instructions</h2>

                    <p>
                        {printPrescription.instructions || "—"}
                    </p>

                    <h2>Follow-up Date</h2>

                    <p>
                        {formatDate(
                            printPrescription.followUpDate
                        )}
                    </p>

                    <div
                        style={{
                            marginTop: 65,
                            textAlign: "right",
                        }}
                    >
                        <p>________________________</p>
                        <p>Doctor's Signature</p>
                    </div>

                </div>
            )}

        </div>
    );
}
