import { useEffect, useState } from "react";
import api from "../../services/api";
import "./PatientProfile.css";

const editableFields = [
    "full_name",
    "age",
    "gender",
    "phone_number",
    "address",
    "blood_group"
];

const bloodGroups = [
    "A+", "A-", "B+", "B-",
    "AB+", "AB-", "O+", "O-"
];

function getFormData(patient) {
    return Object.fromEntries(
        editableFields.map((field) => [
            field,
            patient[field] ?? ""
        ])
    );
}

function PatientProfile() {

    const [patient, setPatient] = useState(null);
    const [form, setForm] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {

        const fetchProfile = async () => {

            try {

                const response = await api.get(
                    "/patient/profile"
                );

                const data = response.data.patient;

                setPatient(data);
                setForm(getFormData(data));

            } catch {

                setError("Unable to load your profile.");

            } finally {

                setLoading(false);

            }
        };

        fetchProfile();

    }, []);

    const handleChange = (e) => {

        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleEdit = () => {

        setForm(getFormData(patient));
        setSuccess("");
        setError("");
        setEditing(true);
    };

    const handleCancel = () => {

        setForm(getFormData(patient));
        setEditing(false);
        setError("");
    };

    const handleSave = async (e) => {

        e.preventDefault();

        setSaving(true);
        setError("");
        setSuccess("");

        try {

            const payload = {
                full_name: form.full_name.trim(),
                age: form.age === ""
                    ? null
                    : Number(form.age),
                gender: form.gender || null,
                phone_number: form.phone_number.trim() || null,
                address: form.address.trim() || null,
                blood_group: form.blood_group || null
            };

            const response = await api.patch(
                "/patient/profile",
                payload
            );

            setPatient(response.data.patient);
            setForm(getFormData(response.data.patient));
            setEditing(false);
            setSuccess("Your profile has been updated successfully.");

        } catch (err) {

            const detail = err.response?.data?.detail;

            setError(
                typeof detail === "string"
                    ? detail
                    : "Unable to save. Please check your details."
            );

        } finally {

            setSaving(false);

        }
    };

    const displayValue = (value) => {

        if (value === null || value === undefined || value === "") {
            return "Not provided";
        }

        return value;
    };

    const formatDate = (value) => {

        if (!value) return "Not available";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return value;

        return date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    };

    if (loading) {
        return (
            <div className="pp-loading">
                Loading your profile...
            </div>
        );
    }

    if (!patient) {
        return (
            <div className="pp-error" role="alert">
                {error || "Patient profile not found."}
            </div>
        );
    }

    const initials = (patient.full_name || "Patient")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase();

    const renderField = (
        label,
        name,
        type = "text"
    ) => (

        <div className="pp-field">

            <label htmlFor={`pp-${name}`}>
                {label}
            </label>

            {editing ? (

                <input
                    id={`pp-${name}`}
                    type={type}
                    name={name}
                    value={form[name] ?? ""}
                    onChange={handleChange}
                    required={name === "full_name"}
                    min={name === "age" ? 0 : undefined}
                    max={name === "age" ? 120 : undefined}
                    minLength={name === "full_name" ? 2 : undefined}
                    maxLength={
                        name === "full_name" ? 100 :
                        name === "phone_number" ? 20 :
                        undefined
                    }
                    disabled={saving}
                />

            ) : (

                <p>{displayValue(patient[name])}</p>

            )}

        </div>
    );

    return (

        <div className="pp-page">

            <div className="pp-header">

                <div>
                    <span className="pp-eyebrow">
                        ACCOUNT SETTINGS
                    </span>

                    <h1>My Profile</h1>

                    <p>
                        Manage your personal and healthcare information.
                    </p>
                </div>

                {!editing && (
                    <button
                        className="pp-primary-button"
                        onClick={handleEdit}
                    >
                        Edit Profile
                    </button>
                )}

            </div>

            {error && (
                <div className="pp-error" role="alert">
                    {error}
                </div>
            )}

            {success && (
                <div className="pp-success" role="status">
                    {success}
                </div>
            )}

            {/* PROFILE OVERVIEW */}

            <section className="pp-overview">

                <div className="pp-avatar">
                    {initials}
                </div>

                <div className="pp-identity">

                    <h2>
                        {patient.full_name || "Patient"}
                    </h2>

                    <p>
                        Patient ID: PT-
                        {String(patient.patient_id).padStart(3, "0")}
                    </p>

                    <span className={
                        patient.account_status?.toLowerCase() === "active"
                            ? "pp-status pp-status-active"
                            : "pp-status"
                    }>
                        {patient.account_status || "Status unavailable"}
                    </span>

                </div>

                <div className="pp-member">

                    <span>Member since</span>

                    <strong>
                        {formatDate(patient.registration_date)}
                    </strong>

                </div>

            </section>

            <form onSubmit={handleSave}>

                {/* PERSONAL INFORMATION */}

                <section className="pp-card">

                    <div className="pp-card-heading">

                        <h2>Personal Information</h2>

                        <p>Your basic account and contact details.</p>

                    </div>

                    <div className="pp-grid">

                        {renderField("Full Name", "full_name")}

                        <div className="pp-field">

                            <label>Email Address</label>

                            <p>{displayValue(patient.email)}</p>

                            {editing && (
                                <small>
                                    Your login email cannot be changed here.
                                </small>
                            )}

                        </div>

                        {renderField("Age", "age", "number")}

                        <div className="pp-field">

                            <label htmlFor="pp-gender">
                                Gender
                            </label>

                            {editing ? (

                                <input
                                    id="pp-gender"
                                    name="gender"
                                    value={form.gender}
                                    onChange={handleChange}
                                    maxLength={50}
                                    disabled={saving}
                                    placeholder="Enter gender"
                                />

                            ) : (

                                <p>
                                    {displayValue(patient.gender)}
                                </p>

                            )}

                        </div>

                        {renderField(
                            "Phone Number",
                            "phone_number",
                            "tel"
                        )}

                        <div className="pp-field">

                            <label htmlFor="pp-blood-group">
                                Blood Group
                            </label>

                            {editing ? (

                                <select
                                    id="pp-blood-group"
                                    name="blood_group"
                                    value={form.blood_group}
                                    onChange={handleChange}
                                    disabled={saving}
                                >

                                    <option value="">
                                        Not provided
                                    </option>

                                    {bloodGroups.map((group) => (

                                        <option
                                            key={group}
                                            value={group}
                                        >
                                            {group}
                                        </option>

                                    ))}

                                </select>

                            ) : (

                                <p>
                                    {displayValue(patient.blood_group)}
                                </p>

                            )}

                            <small>
                                Patient-reported, not clinically verified.
                            </small>

                        </div>

                        <div className="pp-field pp-full-width">

                            <label htmlFor="pp-address">
                                Address
                            </label>

                            {editing ? (

                                <textarea
                                    id="pp-address"
                                    name="address"
                                    value={form.address}
                                    onChange={handleChange}
                                    rows={3}
                                    maxLength={500}
                                    disabled={saving}
                                    placeholder="Enter your address"
                                />

                            ) : (

                                <p>
                                    {displayValue(patient.address)}
                                </p>

                            )}

                        </div>

                    </div>

                    {editing && (

                        <div className="pp-actions">

                            <button
                                type="button"
                                className="pp-secondary-button"
                                onClick={handleCancel}
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="pp-primary-button"
                                disabled={saving}
                            >
                                {saving ? "Saving..." : "Save Changes"}
                            </button>

                        </div>

                    )}

                </section>

            </form>

            {/* HEALTHCARE INFORMATION */}

            <section className="pp-card">

                <div className="pp-card-heading">

                    <h2>Healthcare Information</h2>

                    <p>Your hospital and care-related details.</p>

                </div>

                <div className="pp-grid">

                    <div className="pp-field">

                        <label>Assigned Doctor</label>

                        <p>
                            {patient.doctor_name || "Not assigned"}
                        </p>

                    </div>

                    <div className="pp-field">

                        <label>Specialization</label>

                        <p>
                            {patient.doctor_specialization || "Not assigned"}
                        </p>

                    </div>

                    <div className="pp-field">

                        <label>Registration Date</label>

                        <p>
                            {formatDate(patient.registration_date)}
                        </p>

                    </div>

                    <div className="pp-field">

                        <label>Account Status</label>

                        <p>
                            {displayValue(patient.account_status)}
                        </p>

                    </div>

                </div>

            </section>

            <div className="pp-privacy">

                <strong>Privacy & Security</strong>

                <p>
                    Your profile is accessible to you and authorized
                    healthcare personnel. Contact the hospital to
                    change restricted account information.
                </p>

            </div>

        </div>
    );
}

export default PatientProfile;