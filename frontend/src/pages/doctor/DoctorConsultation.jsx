
import { useEffect, useState } from "react";
import {
  useNavigate,
  useLocation,
  useParams,
} from "react-router-dom";

import api from "../../services/api";
import "./DoctorConsultation.css";

// =====================================================
// DEPARTMENT FIELD CONFIGURATION
// =====================================================

const DEPARTMENT_FIELDS = {
  "General Medicine": [
    { key: "systolic_bp", label: "Systolic BP (mmHg)", type: "number", min: 1, step: 1 },
    { key: "diastolic_bp", label: "Diastolic BP (mmHg)", type: "number", min: 1, step: 1 },
    { key: "heart_rate", label: "Heart Rate (bpm)", type: "number", min: 1, step: 1 },
    { key: "spo2", label: "SpO2 (%)", type: "number", min: 0, max: 100 },
    { key: "blood_glucose", label: "Blood Glucose (mg/dL)", type: "number", min: 0 },
    {
      key: "glucose_type",
      label: "Glucose Type",
      type: "select",
      options: ["Fasting", "Random", "Postprandial"],
    },
    { key: "temperature", label: "Temperature", type: "number", min: 0 },
    { key: "respiratory_rate", label: "Respiratory Rate", type: "number", min: 1, step: 1 },
    { key: "height_cm", label: "Height (cm)", type: "number", min: 0 },
    { key: "weight_kg", label: "Weight (kg)", type: "number", min: 0 },
    { key: "notes", label: "Clinical Record Notes", type: "textarea" },
  ],

  Dermatology: [
    { key: "affected_area", label: "Affected Area" },
    { key: "skin_condition", label: "Skin Condition" },
    { key: "lesion_size_mm", label: "Lesion Size (mm)", type: "number", min: 0 },
    { key: "lesion_appearance", label: "Lesion Appearance", type: "textarea" },
    { key: "itching_severity", label: "Itching Severity (0–10)", type: "number", min: 0, max: 10, step: 1 },
    { key: "pain_severity", label: "Pain Severity (0–10)", type: "number", min: 0, max: 10, step: 1 },
    { key: "symptom_duration", label: "Symptom Duration" },
    { key: "skin_type", label: "Skin Type" },
    { key: "allergies", label: "Allergies", type: "textarea" },
    { key: "image_url", label: "Clinical Image Reference" },
    { key: "notes", label: "Clinical Record Notes", type: "textarea" },
  ],

  Ophthalmology: [
    { key: "left_visual_acuity", label: "Left Visual Acuity" },
    { key: "right_visual_acuity", label: "Right Visual Acuity" },
    { key: "left_iop", label: "Left Eye Pressure (mmHg)", type: "number", min: 0 },
    { key: "right_iop", label: "Right Eye Pressure (mmHg)", type: "number", min: 0 },
    { key: "left_sphere", label: "Left Sphere", type: "number" },
    { key: "right_sphere", label: "Right Sphere", type: "number" },
    { key: "left_cylinder", label: "Left Cylinder", type: "number" },
    { key: "right_cylinder", label: "Right Cylinder", type: "number" },
    { key: "left_axis", label: "Left Axis", type: "number", min: 0, max: 180, step: 1 },
    { key: "right_axis", label: "Right Axis", type: "number", min: 0, max: 180, step: 1 },
    { key: "left_pupil_response", label: "Left Pupil Response" },
    { key: "right_pupil_response", label: "Right Pupil Response" },
    { key: "eye_condition", label: "Eye Condition", type: "textarea" },
    { key: "notes", label: "Clinical Record Notes", type: "textarea" },
  ],

  Dentistry: [
    { key: "tooth_number", label: "Tooth Number" },
    { key: "tooth_condition", label: "Tooth Condition" },
    { key: "gum_condition", label: "Gum Condition" },
    { key: "pain_severity", label: "Pain Severity (0–10)", type: "number", min: 0, max: 10, step: 1 },
    {
      key: "oral_hygiene",
      label: "Oral Hygiene",
      type: "select",
      options: ["Good", "Fair", "Poor"],
    },
    { key: "procedure_performed", label: "Procedure Performed", type: "textarea" },
    { key: "recommended_treatment", label: "Recommended Treatment", type: "textarea" },
    { key: "xray_url", label: "X-Ray Reference" },
    { key: "notes", label: "Clinical Record Notes", type: "textarea" },
  ],

  Pediatrics: [
    { key: "age_months", label: "Age (Months)", type: "number", min: 0, step: 1 },
    { key: "height_cm", label: "Height (cm)", type: "number", min: 0 },
    { key: "weight_kg", label: "Weight (kg)", type: "number", min: 0 },
    { key: "head_circumference_cm", label: "Head Circumference (cm)", type: "number", min: 0 },
    { key: "temperature", label: "Temperature", type: "number", min: 0 },
    { key: "heart_rate", label: "Heart Rate (bpm)", type: "number", min: 1, step: 1 },
    { key: "respiratory_rate", label: "Respiratory Rate", type: "number", min: 1, step: 1 },
    { key: "spo2", label: "SpO2 (%)", type: "number", min: 0, max: 100 },
    { key: "systolic_bp", label: "Systolic BP (mmHg)", type: "number", min: 1, step: 1 },
    { key: "diastolic_bp", label: "Diastolic BP (mmHg)", type: "number", min: 1, step: 1 },
    { key: "developmental_milestones", label: "Developmental Milestones", type: "textarea" },
    { key: "vaccination_status", label: "Vaccination Status", type: "textarea" },
    { key: "nutritional_status", label: "Nutritional Status", type: "textarea" },
    { key: "feeding_pattern", label: "Feeding Pattern", type: "textarea" },
    { key: "allergies", label: "Allergies", type: "textarea" },
    { key: "notes", label: "Clinical Record Notes", type: "textarea" },
  ],
};

const COMMON_FIELDS = [
  { key: "chief_complaint", label: "Chief Complaint", type: "textarea" },
  { key: "diagnosis", label: "Diagnosis / Clinical Assessment", type: "textarea" },
  { key: "prescription", label: "Prescription / Medicines", type: "textarea" },
  { key: "treatment_plan", label: "Treatment Plan", type: "textarea" },
  { key: "clinical_notes", label: "Clinical Notes", type: "textarea" },
  { key: "follow_up_date", label: "Follow-up Date", type: "date" },
];

const EMPTY_COMMON = {
  chief_complaint: "",
  diagnosis: "",
  prescription: "",
  treatment_plan: "",
  clinical_notes: "",
  follow_up_date: "",
};

const formatLabel = (key) =>
  key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN");
};

const getErrorMessage = (error) => {
  const detail = error.response?.data?.detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = item.loc?.join(".") || "Field";
        return `${field}: ${item.msg}`;
      })
      .join("; ");
  }

  return typeof detail === "string"
    ? detail
    : "Unable to complete the operation. Please try again.";
};

// =====================================================
// APPOINTMENT VALIDATION
// =====================================================

function canOpenAppointment(appointment) {
  if (!appointment) return false;

  const status = String(appointment.status || "")
    .trim()
    .toLowerCase();

  if (status === "in progress") return true;

  if (!["confirmed", "accepted", "booked"].includes(status)) {
    return false;
  }

  const date = String(appointment.appointment_date || "").slice(0, 10);
  const time = String(appointment.appointment_time || "").trim();

  const scheduled = Date.parse(
    `${date}T${time.length === 5 ? time + ":00" : time}+05:30`
  );

  return Number.isFinite(scheduled) && Date.now() >= scheduled;
}

// =====================================================
// COUNT COMPLETED CLINICAL FIELDS
// =====================================================

const isFilled = (value) =>
  value !== undefined &&
  value !== null &&
  String(value).trim() !== "";

const countFilledFields = (object, excludedKeys = []) =>
  Object.entries(object || {}).filter(
    ([key, value]) =>
      !excludedKeys.includes(key) && isFilled(value)
  ).length;

const RECORD_METADATA_KEYS = [
  "record_id",
  "consultation_id",
  "recorded_at",
];

// =====================================================
// MAIN COMPONENT
// =====================================================

function DoctorConsultation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { appointmentId } = useParams();

  const appointment = location.state?.appointment;

  const patientId =
    appointment?.patient_id ||
    location.state?.walkInPatientId ||
    location.state?.patientId;

  const patientName =
    appointment?.patient_name ||
    location.state?.patientName ||
    "Patient";

  const rawAppointmentId =
    appointment?.appointment_id || appointmentId;

  const actualAppointmentId =
    rawAppointmentId &&
    /^\d+$/.test(String(rawAppointmentId))
      ? Number(rawAppointmentId)
      : null;

  const [consultation, setConsultation] = useState(null);
  const [commonForm, setCommonForm] = useState(EMPTY_COMMON);
  const [recordForm, setRecordForm] = useState({});
  const [records, setRecords] = useState([]);
  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [success, setSuccess] = useState("");

  // =====================================================
  // INITIALIZE CONSULTATION
  // =====================================================

  useEffect(() => {
    let active = true;

    const initializeConsultation = async () => {
      try {
        setLoading(true);
        setError("");

        if (!patientId) {
          throw new Error(
            "Patient information is missing. Open the consultation from the dashboard or appointments page."
          );
        }

        if (
          actualAppointmentId &&
          !canOpenAppointment(appointment)
        ) {
          throw new Error(
            "Consultation is not available yet. Open an eligible appointment from the appointments page."
          );
        }

        const response = await api.post("/consultations", {
          patient_id: Number(patientId),
          appointment_id: actualAppointmentId,
          chief_complaint:
            appointment?.reason?.trim() || "Not yet recorded",
        });

        const consultationId = response.data.consultation_id;

        const consultationResponse = await api.get(
          `/consultations/${consultationId}`
        );

        if (!active) return;

        const data = consultationResponse.data.consultation;

        setConsultation(data);
        setRecords(data.records || []);

        setCommonForm({
          chief_complaint:
            data.chief_complaint === "Not yet recorded"
              ? ""
              : data.chief_complaint || "",
          diagnosis: data.diagnosis || "",
          prescription: data.prescription || "",
          treatment_plan: data.treatment_plan || "",
          clinical_notes: data.clinical_notes || "",
          follow_up_date: data.follow_up_date
            ? String(data.follow_up_date).slice(0, 10)
            : "",
        });

        try {
          const historyResponse = await api.get(
            `/doctor/patients/${patientId}/history`
          );

          if (active) {
            setHistory(
              historyResponse.data.consultations || []
            );
          }
        } catch (err) {
          if (active) {
            setHistoryError(getErrorMessage(err));
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err.response
              ? getErrorMessage(err)
              : err.message || "Unable to open consultation."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    initializeConsultation();

    return () => {
      active = false;
    };
  }, [patientId, actualAppointmentId, appointment?.reason]);

  // =====================================================
  // DEPARTMENT CONFIGURATION
  // =====================================================

  const department = consultation?.department;
  const fields = DEPARTMENT_FIELDS[department] || [];

  const isCompleted =
    consultation?.status === "Completed";

  const height = Number(recordForm.height_cm);
  const weight = Number(recordForm.weight_kg);

  const calculatedBMI =
    height > 0 && weight > 0
      ? (weight / Math.pow(height / 100, 2)).toFixed(2)
      : "";

  // =====================================================
  // FORM HANDLERS
  // =====================================================

  const handleCommonChange = (key, value) => {
    setCommonForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setError("");
    setSuccess("");
  };

  const handleRecordChange = (key, value) => {
    setRecordForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setError("");
    setSuccess("");
  };

  const buildCommonPayload = () => ({
    chief_complaint: commonForm.chief_complaint.trim(),
    diagnosis: commonForm.diagnosis.trim() || null,
    prescription: commonForm.prescription.trim() || null,
    treatment_plan: commonForm.treatment_plan.trim() || null,
    clinical_notes: commonForm.clinical_notes.trim() || null,
    follow_up_date: commonForm.follow_up_date || null,
  });

  const buildRecordPayload = () => {
    const payload = {};

    fields.forEach((field) => {
      const value = recordForm[field.key];

      if (!isFilled(value)) return;

      if (field.type === "number") {
        const number = Number(value);

        if (!Number.isFinite(number)) {
          throw new Error(`${field.label} must be a valid number.`);
        }

        if (
          field.min !== undefined &&
          number < field.min
        ) {
          throw new Error(
            `${field.label} is below the allowed minimum.`
          );
        }

        if (
          field.max !== undefined &&
          number > field.max
        ) {
          throw new Error(
            `${field.label} exceeds the allowed maximum.`
          );
        }

        if (
          field.step === 1 &&
          !Number.isInteger(number)
        ) {
          throw new Error(
            `${field.label} must be a whole number.`
          );
        }

        payload[field.key] = number;
      } else {
        payload[field.key] = String(value).trim();
      }
    });

    return payload;
  };

  // =====================================================
  // SAVE CONSULTATION DETAILS
  // All common fields are optional.
  // =====================================================

  const saveConsultationDetails = async () => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await api.patch(
        `/consultations/${consultation.consultation_id}`,
        buildCommonPayload()
      );

      setSuccess("Consultation details saved successfully.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // SAVE CLINICAL RECORD
  // At least one field is needed for an individual record.
  // =====================================================

  const saveClinicalRecord = async () => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = buildRecordPayload();

      if (Object.keys(payload).length === 0) {
        setError("Enter at least one clinical record field to save.");
        return;
      }

      await api.post(
        `/consultations/${consultation.consultation_id}/records`,
        payload
      );

      setRecordForm({});

      const response = await api.get(
        `/consultations/${consultation.consultation_id}`
      );

      setRecords(
        response.data.consultation.records || []
      );

      setSuccess("Clinical record saved successfully.");
    } catch (err) {
      setError(
        err.response
          ? getErrorMessage(err)
          : err.message
      );
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // COMPLETE CONSULTATION
  // Minimum TWO fields across the whole consultation.
  // =====================================================

  const completeConsultation = async () => {
    try {
      setError("");
      setSuccess("");

      const pendingRecord = buildRecordPayload();

      const commonFieldCount = countFilledFields(commonForm);

      const pendingRecordCount = countFilledFields(pendingRecord);

      const savedRecordCount = records.reduce(
        (total, record) =>
          total +
          countFilledFields(record, RECORD_METADATA_KEYS),
        0
      );

      const totalFilledFields =
        commonFieldCount +
        pendingRecordCount +
        savedRecordCount;

      if (totalFilledFields < 2) {
        setError(
          `Please fill at least two fields to complete this consultation. Currently filled: ${totalFilledFields}/2. You can choose any two fields.`
        );
        return;
      }

      const confirmed = window.confirm(
        "Complete this consultation? Completed consultations cannot be edited."
      );

      if (!confirmed) return;

      setSaving(true);

      // Save common details, even when some fields are empty.
      await api.patch(
        `/consultations/${consultation.consultation_id}`,
        buildCommonPayload()
      );

      // Save any unsaved department-specific clinical details.
      if (Object.keys(pendingRecord).length > 0) {
        await api.post(
          `/consultations/${consultation.consultation_id}/records`,
          pendingRecord
        );

        setRecordForm({});

        const response = await api.get(
          `/consultations/${consultation.consultation_id}`
        );

        setRecords(
          response.data.consultation.records || []
        );
      }

      // Complete consultation.
      await api.patch(
        `/consultations/${consultation.consultation_id}/complete`
      );

      setConsultation((previous) => ({
        ...previous,
        status: "Completed",
      }));

      setSuccess("Consultation completed successfully.");
    } catch (err) {
      setError(
        err.response
          ? getErrorMessage(err)
          : err.message
      );
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // RENDER INPUT FIELD
  // =====================================================

  const renderField = (field, value, onChange) => (
    <div
      key={field.key}
      className="consultation-field"
    >
      <label htmlFor={field.key}>
        {field.label}
      </label>

      {field.type === "textarea" ? (
        <textarea
          id={field.key}
          rows={4}
          value={value ?? ""}
          disabled={saving || isCompleted}
          onChange={(event) =>
            onChange(field.key, event.target.value)
          }
        />
      ) : field.type === "select" ? (
        <select
          id={field.key}
          value={value ?? ""}
          disabled={saving || isCompleted}
          onChange={(event) =>
            onChange(field.key, event.target.value)
          }
        >
          <option value="">Select</option>

          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={field.key}
          type={field.type || "text"}
          value={value ?? ""}
          min={field.min}
          max={field.max}
          step={
            field.type === "number"
              ? field.step || "any"
              : undefined
          }
          disabled={saving || isCompleted}
          onChange={(event) =>
            onChange(field.key, event.target.value)
          }
        />
      )}
    </div>
  );

  // =====================================================
  // RENDER SAVED RECORD
  // =====================================================

  const renderSavedRecord = (record) => (
    <div
      className="consultation-patient-card"
      key={record.record_id}
    >
      <h4>Record #{record.record_id}</h4>

      <p>{formatDate(record.recorded_at)}</p>

      <div className="consultation-form-grid">
        {Object.entries(record)
          .filter(
            ([key, value]) =>
              !RECORD_METADATA_KEYS.includes(key) &&
              value !== null &&
              value !== ""
          )
          .map(([key, value]) => (
            <div
              className="consultation-field"
              key={key}
            >
              <strong>{formatLabel(key)}</strong>
              <p>{String(value)}</p>
            </div>
          ))}
      </div>
    </div>
  );

  // =====================================================
  // LOADING AND ERROR
  // =====================================================

  if (loading) {
    return (
      <div className="doctor-consultation">
        <div className="consultation-loading">
          Loading consultation...
        </div>
      </div>
    );
  }

  if (!consultation) {
    return (
      <div className="doctor-consultation">
        <div className="consultation-error">
          <h2>Unable to open consultation</h2>

          <p>{error}</p>

          <button
            onClick={() =>
              navigate("/doctor/appointments")
            }
          >
            Back to Appointments
          </button>
        </div>
      </div>
    );
  }

  // =====================================================
  // MAIN UI
  // =====================================================

  return (
    <main className="doctor-consultation">

      <div className="consultation-header">
        <div>
          <h1>Patient Consultation</h1>
          <p>{department}</p>
        </div>

        <button
          disabled={saving}
          onClick={() =>
            navigate("/doctor/appointments")
          }
        >
          Back to Appointments
        </button>
      </div>

      {/* Patient Information */}

      <section className="consultation-patient-card">
        <h2>{patientName}</h2>

        <p>Patient ID: #{patientId}</p>

        <p>
          Consultation ID: #{consultation.consultation_id}
        </p>

        <p>
          Consultation Type: {consultation.consultation_type}
        </p>

        <p>Status: {consultation.status}</p>
      </section>

      {error && (
        <div className="consultation-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="consultation-success" role="status">
          {success}
        </div>
      )}

      {/* Previous Consultation History */}

      <section className="consultation-section">
        <h2>Previous Consultations</h2>

        {historyError ? (
          <p>{historyError}</p>
        ) : history.length === 0 ? (
          <p>No previous consultations in this department.</p>
        ) : (
          history.map((visit) => (
            <details key={visit.consultation_id}>
              <summary>
                {formatDate(visit.consultation_date)}
                {" — "}
                {visit.doctor_name}
              </summary>

              <p>
                <strong>Chief Complaint:</strong>{" "}
                {visit.chief_complaint || "—"}
              </p>

              <p>
                <strong>Diagnosis:</strong>{" "}
                {visit.diagnosis || "—"}
              </p>

              <p>
                <strong>Prescription:</strong>{" "}
                {visit.prescription || "—"}
              </p>

              <p>
                <strong>Treatment Plan:</strong>{" "}
                {visit.treatment_plan || "—"}
              </p>

              <p>
                <strong>Clinical Notes:</strong>{" "}
                {visit.clinical_notes || "—"}
              </p>

              {(visit.records || []).map(renderSavedRecord)}
            </details>
          ))
        )}
      </section>

      {/* Common Consultation Details */}

      <section className="consultation-section">
        <h2>Consultation Details</h2>

        <div className="consultation-form-grid">
          {COMMON_FIELDS.map((field) =>
            renderField(
              field,
              commonForm[field.key],
              handleCommonChange
            )
          )}
        </div>

        {!isCompleted && (
          <div className="consultation-actions">
            <button
              type="button"
              disabled={saving}
              onClick={saveConsultationDetails}
            >
              Save Consultation Details
            </button>
          </div>
        )}
      </section>

      {/* Department Specific Clinical Records */}

      {!isCompleted && (
        <section className="consultation-section">
          <h2>{department} Clinical Records</h2>

          {fields.length === 0 ? (
            <p>Unsupported department.</p>
          ) : (
            <div className="consultation-form-grid">
              {fields.map((field) =>
                renderField(
                  field,
                  recordForm[field.key],
                  handleRecordChange
                )
              )}

              {["General Medicine", "Pediatrics"].includes(
                department
              ) && (
                <div className="consultation-field">
                  <label>Calculated BMI (kg/m²)</label>

                  <input
                    type="text"
                    value={calculatedBMI}
                    readOnly
                    placeholder="Calculated from height and weight"
                  />
                </div>
              )}
            </div>
          )}

          <div className="consultation-actions">
            <button
              type="button"
              disabled={saving || fields.length === 0}
              onClick={saveClinicalRecord}
            >
              Save Clinical Record
            </button>
          </div>
        </section>
      )}

      {/* Saved Clinical Records */}

      <section className="consultation-section">
        <h2>Saved Clinical Records</h2>

        {records.length === 0 ? (
          <p>No clinical records saved yet.</p>
        ) : (
          records.map(renderSavedRecord)
        )}
      </section>

      {/* Complete Consultation */}

      <div className="consultation-actions">
        {isCompleted ? (
          <button
            onClick={() =>
              navigate("/doctor/appointments")
            }
          >
            Return to Appointments
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={completeConsultation}
          >
            {saving ? "Saving..." : "Complete Consultation"}
          </button>
        )}
      </div>

    </main>
  );
}

export default DoctorConsultation;
