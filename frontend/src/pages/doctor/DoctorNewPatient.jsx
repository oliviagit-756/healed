
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./DoctorNewPatient.css";

function DoctorNewPatient({ onClose }) {
    const navigate = useNavigate();

    const [form, setForm] = useState({
        full_name: "",
        age: "",
        gender: "",
        phone_number: "",
        email: "",
        address: "",
        blood_group: ""
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [registeredPatient, setRegisteredPatient] = useState(null);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (!form.full_name.trim() || !form.age ||
            !form.gender || !form.phone_number.trim()) {
            setError("Please complete all required fields.");
            return;
        }

        const age = Number(form.age);

        if (!Number.isInteger(age) || age < 0 || age > 120) {
            setError("Please enter a valid age between 0 and 120.");
            return;
        }

        setLoading(true);

        try {
            const payload = {
                full_name: form.full_name.trim(),
                age,
                gender: form.gender,
                phone_number: form.phone_number.trim(),
                email: form.email.trim() || null,
                address: form.address.trim() || null,
                blood_group: form.blood_group || null
            };

            const response = await api.post("/doctor/patients", payload);

            setRegisteredPatient({
                patient_id: response.data.patient_id,
                full_name: form.full_name.trim()
            });
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to register the patient. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }

    function startConsultation() {
        if (!registeredPatient) return;

        navigate("/doctor/consultation/walk-in", {
            state: {
                walkInPatientId: registeredPatient.patient_id,
                patientId: registeredPatient.patient_id,
                patientName: registeredPatient.full_name
            }
        });

        onClose();
    }

    return (
        <div
            className="new-patient-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                className="new-patient-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="new-patient-title"
            >
                <div className="new-patient-header">
                    <div>
                        <h2 id="new-patient-title">
                            {registeredPatient
                                ? "Patient Registered"
                                : "Register New Patient"}
                        </h2>

                        <p>
                            {registeredPatient
                                ? "The patient has been successfully registered."
                                : "Enter the patient's details to create a walk-in record."}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="new-patient-close"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        ×
                    </button>
                </div>

                {registeredPatient ? (
                    <div className="new-patient-success">
                        <div className="new-patient-success-icon">
                            <svg viewBox="0 0 24 24">
                                <path d="m5 12 4 4L19 6" />
                            </svg>
                        </div>

                        <h3>{registeredPatient.full_name}</h3>

                        <p>Patient registration completed successfully.</p>

                        <div className="new-patient-id">
                            <span>Patient ID</span>
                            <strong>#{registeredPatient.patient_id}</strong>
                        </div>

                        <div className="new-patient-success-actions">
                            <button
                                type="button"
                                className="new-patient-secondary"
                                onClick={onClose}
                            >
                                Close
                            </button>

                            <button
                                type="button"
                                className="new-patient-submit"
                                onClick={startConsultation}
                            >
                                Start Consultation →
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <div className="new-patient-form-body">

                            <div className="new-patient-form-section">
                                <h3>Personal Information</h3>

                                <div className="new-patient-form-grid">
                                    <div className="new-patient-field full-width">
                                        <label htmlFor="full_name">
                                            Full Name <span>*</span>
                                        </label>
                                        <input
                                            id="full_name"
                                            name="full_name"
                                            value={form.full_name}
                                            onChange={handleChange}
                                            placeholder="Enter patient's full name"
                                            maxLength={100}
                                            required
                                        />
                                    </div>

                                    <div className="new-patient-field">
                                        <label htmlFor="age">
                                            Age <span>*</span>
                                        </label>
                                        <input
                                            id="age"
                                            name="age"
                                            type="number"
                                            min="0"
                                            max="120"
                                            value={form.age}
                                            onChange={handleChange}
                                            placeholder="Enter age"
                                            required
                                        />
                                    </div>

                                    <div className="new-patient-field">
                                        <label htmlFor="gender">
                                            Gender <span>*</span>
                                        </label>
                                        <select
                                            id="gender"
                                            name="gender"
                                            value={form.gender}
                                            onChange={handleChange}
                                            required
                                        >
                                            <option value="">Select gender</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>

                                    <div className="new-patient-field">
                                        <label htmlFor="phone_number">
                                            Phone Number <span>*</span>
                                        </label>
                                        <input
                                            id="phone_number"
                                            name="phone_number"
                                            type="tel"
                                            value={form.phone_number}
                                            onChange={handleChange}
                                            placeholder="Enter phone number"
                                            minLength={7}
                                            maxLength={20}
                                            required
                                        />
                                    </div>

                                    <div className="new-patient-field">
                                        <label htmlFor="email">
                                            Email Address
                                        </label>
                                        <input
                                            id="email"
                                            name="email"
                                            type="email"
                                            value={form.email}
                                            onChange={handleChange}
                                            placeholder="Enter email address"
                                        />
                                    </div>

                                    <div className="new-patient-field">
                                        <label htmlFor="blood_group">
                                            Blood Group
                                        </label>
                                        <select
                                            id="blood_group"
                                            name="blood_group"
                                            value={form.blood_group}
                                            onChange={handleChange}
                                        >
                                            <option value="">Select blood group</option>
                                            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(group => (
                                                <option key={group} value={group}>
                                                    {group}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="new-patient-field full-width">
                                        <label htmlFor="address">
                                            Address
                                        </label>
                                        <textarea
                                            id="address"
                                            name="address"
                                            value={form.address}
                                            onChange={handleChange}
                                            placeholder="Enter patient's address"
                                            rows="3"
                                            maxLength={500}
                                        />
                                    </div>
                                </div>
                            </div>

                            {error && (
                                <div className="new-patient-error" role="alert">
                                    {error}
                                </div>
                            )}
                        </div>

                        <div className="new-patient-footer">
                            <button
                                type="button"
                                className="new-patient-secondary"
                                onClick={onClose}
                                disabled={loading}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="new-patient-submit"
                                disabled={loading}
                            >
                                {loading ? "Registering..." : "Register Patient"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

export default DoctorNewPatient;
