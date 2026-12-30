import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import AIBubble from "../../components/AIBubble";
import "./PatientMedicalRecords.css";

const DEPARTMENTS = [
    "All Departments", "General Medicine", "Dermatology",
    "Pediatrics", "Ophthalmology", "Dentistry"
];

const FIELD_LABELS = {
    systolic_bp: "Systolic Blood Pressure",
    diastolic_bp: "Diastolic Blood Pressure",
    heart_rate: "Heart Rate",
    spo2: "Oxygen Saturation",
    blood_glucose: "Blood Glucose",
    glucose_type: "Glucose Type",
    temperature: "Temperature",
    respiratory_rate: "Respiratory Rate",
    height_cm: "Height",
    weight_kg: "Weight",
    bmi: "BMI",
    age_months: "Age in Months",
    head_circumference_cm: "Head Circumference",
    developmental_milestones: "Developmental Milestones",
    vaccination_status: "Vaccination Status",
    nutritional_status: "Nutritional Status",
    feeding_pattern: "Feeding Pattern",
    affected_area: "Affected Area",
    skin_condition: "Skin Condition",
    lesion_size_mm: "Lesion Size",
    lesion_appearance: "Lesion Appearance",
    itching_severity: "Itching Severity",
    pain_severity: "Pain Severity",
    symptom_duration: "Symptom Duration",
    skin_type: "Skin Type",
    allergies: "Allergies",
    left_visual_acuity: "Left Eye Visual Acuity",
    right_visual_acuity: "Right Eye Visual Acuity",
    left_iop: "Left Eye Pressure",
    right_iop: "Right Eye Pressure",
    left_sphere: "Left Sphere",
    right_sphere: "Right Sphere",
    left_cylinder: "Left Cylinder",
    right_cylinder: "Right Cylinder",
    left_axis: "Left Axis",
    right_axis: "Right Axis",
    left_pupil_response: "Left Pupil Response",
    right_pupil_response: "Right Pupil Response",
    eye_condition: "Eye Condition",
    tooth_number: "Tooth Number",
    tooth_condition: "Tooth Condition",
    gum_condition: "Gum Condition",
    oral_hygiene: "Oral Hygiene",
    procedure_performed: "Procedure Performed",
    recommended_treatment: "Recommended Treatment",
    notes: "Clinical Notes"
};

const HIDDEN_FIELDS = [
    "record_id", "consultation_id", "recorded_at", "created_at",
    "updated_at", "image_url", "xray_url"
];

function formatDate(value, includeTime = false) {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";

    const options = { day: "2-digit", month: "short", year: "numeric" };
    if (includeTime) {
        options.hour = "2-digit";
        options.minute = "2-digit";
    }
    return date.toLocaleString("en-IN", options);
}

function getFieldLabel(key) {
    return FIELD_LABELS[key] ||
        key.replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
}

function hasValue(value) {
    return value !== null && value !== undefined && value !== "";
}

function getRecords(consultation) {
    return Array.isArray(consultation?.records) ? consultation.records : [];
}

function PatientMedicalRecords() {
    const [consultations, setConsultations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [selectedDepartment, setSelectedDepartment] = useState("All Departments");
    const [selectedConsultation, setSelectedConsultation] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    useEffect(() => {
        let active = true;

        const fetchConsultations = async () => {
            try {
                setLoading(true);
                setError("");
                const response = await api.get("/patient/consultations");
                if (!active) return;
                const data = response.data;
                setConsultations(
                    Array.isArray(data.consultations) ? data.consultations : []
                );
            } catch (err) {
                if (!active) return;
                console.error("Medical records error:", err);
                setError(
                    err.response?.data?.detail ||
                    "Unable to fetch your medical records."
                );
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchConsultations();
        return () => { active = false; };
    }, []);

    useEffect(() => {
        const handleEscape = (event) => {
            if (event.key === "Escape") setSelectedConsultation(null);
        };
        window.addEventListener("keydown", handleEscape);
        return () => window.removeEventListener("keydown", handleEscape);
    }, []);

    const filteredConsultations = useMemo(() => {
        const query = search.trim().toLowerCase();

        return [...consultations]
            .filter(consultation => {
                if (
                    selectedDepartment !== "All Departments" &&
                    consultation.department !== selectedDepartment
                ) {
                    return false;
                }

                if (startDate) {
                    const date = new Date(consultation.consultation_date);
                    if (
                        Number.isNaN(date.getTime()) ||
                        date < new Date(`${startDate}T00:00:00`)
                    ) {
                        return false;
                    }
                }

                if (endDate) {
                    const date = new Date(consultation.consultation_date);
                    if (
                        Number.isNaN(date.getTime()) ||
                        date > new Date(`${endDate}T23:59:59`)
                    ) {
                        return false;
                    }
                }

                if (!query) return true;

                return [
                    consultation.consultation_id,
                    consultation.doctor_name,
                    consultation.department,
                    consultation.chief_complaint,
                    consultation.diagnosis,
                    consultation.prescription,
                    consultation.treatment_plan
                ]
                    .filter(hasValue)
                    .join(" ")
                    .toLowerCase()
                    .includes(query);
            })
            .sort((a, b) =>
                new Date(b.consultation_date) - new Date(a.consultation_date)
            );
    }, [consultations, search, selectedDepartment, startDate, endDate]);

    const resetFilters = () => {
        setSearch("");
        setSelectedDepartment("All Departments");
        setStartDate("");
        setEndDate("");
    };

    const closeModal = () => setSelectedConsultation(null);

    if (loading) {
        return (
            <div className="medical-records-page">
                <div className="mr-sheet mr-loading">
                    <div className="mr-spinner"></div>
                    <p>Loading your medical records...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="medical-records-page">
            <h1 className="mr-title">Medical Records</h1>

            <div className="mr-sheet">
                {error && <div className="mr-error">{error}</div>}

                <section className="mr-filter-section">
                    <div className="mr-section-title">
                        <h2>Find Medical Records</h2>
                        <p>Search and filter your completed consultations.</p>
                    </div>

                    <div className="mr-search-box">
                        <svg className="mr-search-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="10" cy="10" r="7" />
                            <path d="M15 15l6 6" />
                        </svg>
                        <input
                            type="text"
                            aria-label="Search medical records"
                            placeholder="Search doctor, diagnosis or consultation ID"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="mr-filter-grid">
                        <label className="mr-filter-group">
                            Department
                            <select
                                value={selectedDepartment}
                                onChange={e => setSelectedDepartment(e.target.value)}
                            >
                                {DEPARTMENTS.map(department => (
                                    <option key={department} value={department}>
                                        {department}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="mr-filter-group">
                            From Date
                            <input
                                type="date"
                                value={startDate}
                                max={endDate || undefined}
                                onChange={e => setStartDate(e.target.value)}
                            />
                        </label>
                        <label className="mr-filter-group">
                            To Date
                            <input
                                type="date"
                                value={endDate}
                                min={startDate || undefined}
                                onChange={e => setEndDate(e.target.value)}
                            />
                        </label>
                    </div>

                    <button type="button" className="mr-reset-btn" onClick={resetFilters}>
                        Reset Filters
                    </button>
                </section>

                <section>
                    <div className="mr-history-heading">
                        <h2>Consultation History</h2>
                        <p>{filteredConsultations.length} records found</p>
                    </div>

                    {filteredConsultations.length === 0 ? (
                        <div className="mr-empty">
                            <h3>No medical records found</h3>
                            <p>
                                {consultations.length === 0
                                    ? "Your completed doctor consultations will appear here."
                                    : "Try changing your search or filter criteria."}
                            </p>
                            {consultations.length > 0 && (
                                <button type="button" className="mr-reset-btn" onClick={resetFilters}>
                                    Clear Filters
                                </button>
                            )}
                        </div>
                    ) : (
                        filteredConsultations.map(consultation => (
                            <article className="mr-record" key={consultation.consultation_id}>
                                <div className="mr-record-top">
                                    <div>
                                        <h3>{consultation.department}</h3>
                                        <span>Consultation #{consultation.consultation_id}</span>
                                    </div>
                                    <span className="mr-completed-status">Completed</span>
                                </div>

                                <div className="mr-record-info">
                                    {[
                                        ["Consultation Date", formatDate(consultation.consultation_date)],
                                        ["Doctor", consultation.doctor_name || "—"],
                                        ["Chief Complaint", consultation.chief_complaint || "—"],
                                        ["Diagnosis", consultation.diagnosis || "—"]
                                    ].map(([label, value]) => (
                                        <div key={label}>
                                            <span>{label}</span>
                                            <strong>{value}</strong>
                                        </div>
                                    ))}
                                </div>

                                <div className="mr-record-footer">
                                    <span>{getRecords(consultation).length} clinical record(s)</span>
                                    <button
                                        type="button"
                                        className="mr-action-btn"
                                        onClick={() => setSelectedConsultation(consultation)}
                                    >
                                        View Full Record
                                    </button>
                                </div>
                            </article>
                        ))
                    )}
                </section>
            </div>

            {selectedConsultation && (
                <div className="mr-modal-overlay" onClick={closeModal}>
                    <div
                        className="mr-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="mr-modal-title"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="mr-modal-header">
                            <div>
                                <h2 id="mr-modal-title">{selectedConsultation.department}</h2>
                                <span>Consultation #{selectedConsultation.consultation_id}</span>
                            </div>
                            <button type="button" className="mr-close-btn" aria-label="Close" onClick={closeModal}>
                                ×
                            </button>
                        </div>

                        <div className="mr-modal-body">
                            <h3>Consultation Information</h3>
                            <div className="mr-detail-grid">
                                {[
                                    ["Doctor", selectedConsultation.doctor_name || "—"],
                                    ["Department", selectedConsultation.department],
                                    ["Consultation Date", formatDate(selectedConsultation.consultation_date, true)],
                                    ["Follow-up Date", selectedConsultation.follow_up_date
                                        ? formatDate(selectedConsultation.follow_up_date)
                                        : "Not scheduled"]
                                ].map(([label, value]) => (
                                    <div className="mr-detail-item" key={label}>
                                        <span>{label}</span>
                                        <strong>{value}</strong>
                                    </div>
                                ))}
                            </div>

                            <h3>Clinical Information</h3>
                            {[
                                ["Chief Complaint", "chief_complaint", "Not recorded"],
                                ["Diagnosis", "diagnosis", "Not recorded"],
                                ["Clinical Notes", "clinical_notes", "No clinical notes available"],
                                ["Prescription", "prescription", "No prescription recorded"],
                                ["Treatment Plan", "treatment_plan", "No treatment plan recorded"]
                            ].map(([label, key, fallback]) => (
                                <div className="mr-text-detail" key={key}>
                                    <span>{label}</span>
                                    <p>{selectedConsultation[key] || fallback}</p>
                                </div>
                            ))}

                            <h3>Specialty Clinical Records</h3>
                            {getRecords(selectedConsultation).length > 0 ? (
                                getRecords(selectedConsultation).map((record, index) => (
                                    <div className="mr-clinical-record" key={record.record_id || index}>
                                        <h4>Clinical Record {index + 1}</h4>
                                        <span>{formatDate(record.recorded_at, true)}</span>
                                        <div className="mr-detail-grid">
                                            {Object.entries(record)
                                                .filter(([key, value]) =>
                                                    !HIDDEN_FIELDS.includes(key) && hasValue(value)
                                                )
                                                .map(([key, value]) => (
                                                    <div className="mr-detail-item" key={key}>
                                                        <span>{getFieldLabel(key)}</span>
                                                        <strong>{String(value)}</strong>
                                                    </div>
                                                ))}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p>No specialty-specific measurements were recorded for this consultation.</p>
                            )}
                        </div>

                        <div className="mr-modal-footer">
                            <button type="button" className="mr-action-btn" onClick={closeModal}>
                                Close Record
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <AIBubble />
        </div>
    );
}

export default PatientMedicalRecords;