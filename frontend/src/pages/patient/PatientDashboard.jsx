import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import AIBubble from "../../components/AIBubble";
import api from "../../services/api";

import "./PatientDashboard.css";

const DEPARTMENTS = [
  "General Medicine",
  "Pediatrics",
  "Dermatology",
  "Ophthalmology",
  "Dentistry",
];

const DEPARTMENT_METRICS = {
  "General Medicine": [
    ["systolic_bp", "Systolic BP", "mmHg"],
    ["diastolic_bp", "Diastolic BP", "mmHg"],
    ["heart_rate", "Heart Rate", "bpm"],
    ["spo2", "SpO2", "%"],
    ["blood_glucose", "Blood Glucose", "mg/dL"],
    ["temperature", "Temperature", "°C"],
    ["respiratory_rate", "Respiratory Rate", "/min"],
    ["weight_kg", "Weight", "kg"],
    ["height_cm", "Height", "cm"],
    ["bmi", "BMI", "kg/m²"],
  ],

  Pediatrics: [
    ["height_cm", "Height", "cm"],
    ["weight_kg", "Weight", "kg"],
    ["head_circumference_cm", "Head Circumference", "cm"],
    ["bmi", "BMI", "kg/m²"],
    ["temperature", "Temperature", "°C"],
    ["heart_rate", "Heart Rate", "bpm"],
    ["respiratory_rate", "Respiratory Rate", "/min"],
    ["spo2", "SpO2", "%"],
    ["systolic_bp", "Systolic BP", "mmHg"],
    ["diastolic_bp", "Diastolic BP", "mmHg"],
  ],

  Dermatology: [
    ["lesion_size_mm", "Lesion Size", "mm"],
    ["itching_severity", "Itching Severity", "/10"],
    ["pain_severity", "Pain Severity", "/10"],
  ],

  Ophthalmology: [
    ["left_iop", "Left Eye Pressure", "mmHg"],
    ["right_iop", "Right Eye Pressure", "mmHg"],
    ["left_sphere", "Left Sphere", "D"],
    ["right_sphere", "Right Sphere", "D"],
    ["left_cylinder", "Left Cylinder", "D"],
    ["right_cylinder", "Right Cylinder", "D"],
  ],

  Dentistry: [
    ["pain_severity", "Pain Severity", "/10"],
  ],
};

const DEPARTMENT_DESCRIPTIONS = {
  "General Medicine": "General health and vital readings",
  Pediatrics: "Child health and growth records",
  Dermatology: "Skin health and treatment records",
  Ophthalmology: "Eye health and vision records",
  Dentistry: "Dental and oral health records",
};

const FIELD_LABELS = {
  spo2: "SpO2",
  bmi: "BMI",
  left_iop: "Left Intraocular Pressure",
  right_iop: "Right Intraocular Pressure",
  systolic_bp: "Systolic Blood Pressure",
  diastolic_bp: "Diastolic Blood Pressure",
  blood_glucose: "Blood Glucose",
  glucose_type: "Glucose Test Type",
  xray_url: "X-Ray",
  image_url: "Clinical Image",
};

const HIDDEN_FIELDS = [
  "record_id",
  "consultation_id",
  "recorded_at",
  "created_at",
  "updated_at",
  "image_url",
  "xray_url",
];

function DepartmentIcon({ department }) {
  const paths = {
    "General Medicine": (
      <>
        <path d="M6 3v7a5 5 0 0 0 10 0V3" />
        <path d="M4 3h4M14 3h4M11 15v2a4 4 0 0 0 8 0v-2" />
        <circle cx="19" cy="12" r="3" />
      </>
    ),

    Pediatrics: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M9 15c2 2 4 2 6 0M12 4c-3 0-3 4 0 4" />
        <path d="M9 11h.01M15 11h.01" />
      </>
    ),

    Dermatology: (
      <>
        <path d="M12 3c-5 0-8 4-8 9s3 9 8 9 8-4 8-9-3-9-8-9Z" />
        <path d="M8 10h.01M16 10h.01M9 16c2 1 4 1 6 0" />
      </>
    ),

    Ophthalmology: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),

    Dentistry: (
      <path d="M12 5C8 1 3 4 4 10c1 5 3 11 5 11 2 0 1-7 3-7s1 7 3 7c2 0 4-6 5-11 1-6-4-9-8-5Z" />
    ),
  };

  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[department]}
    </svg>
  );
}

function formatDate(value) {
  if (!value) return "Not available";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatField(key) {
  return (
    FIELD_LABELS[key] ||
    key
      .split("_")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() + word.slice(1)
      )
      .join(" ")
  );
}

function hasValue(value) {
  return (
    value !== null &&
    value !== undefined &&
    value !== ""
  );
}

function getRecords(consultation) {
  return Array.isArray(consultation?.records)
    ? consultation.records
    : [];
}

export default function PatientDashboard() {
  const navigate = useNavigate();

  const [patient, setPatient] = useState(null);
  const [consultations, setConsultations] = useState([]);
  const [departmentSummary, setDepartmentSummary] = useState([]);

  const [selectedDepartment, setSelectedDepartment] =
    useState("General Medicine");

  const [selectedMetric, setSelectedMetric] =
    useState("systolic_bp");

  const [selectedConsultation, setSelectedConsultation] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchDashboard() {
      try {
        setLoading(true);
        setError("");

        const [
          dashboardResponse,
          consultationsResponse,
          summaryResponse,
        ] = await Promise.all([
          api.get("/patient/dashboard"),
          api.get("/patient/consultations"),
          api.get("/patient/department-summary"),
        ]);

        if (!active) return;

        setPatient(dashboardResponse.data.patient || null);

        const consultationData =
          consultationsResponse.data.consultations;

        setConsultations(
          Array.isArray(consultationData)
            ? consultationData
            : []
        );

        const summaryData =
          summaryResponse.data.departments;

        setDepartmentSummary(
          Array.isArray(summaryData) ? summaryData : []
        );
      } catch (err) {
        if (!active) return;

        console.error("Patient dashboard error:", err);

        setError(
          typeof err.response?.data?.detail === "string"
            ? err.response.data.detail
            : "Unable to load your medical records."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDashboard();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedConsultation) return;

    function handleEscape(event) {
      if (event.key === "Escape") {
        setSelectedConsultation(null);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedConsultation]);

  const departmentConsultations = consultations.filter(
    (item) => item.department === selectedDepartment
  );

  const metrics =
    DEPARTMENT_METRICS[selectedDepartment] || [];

  const activeMetric = metrics.find(
    ([key]) => key === selectedMetric
  );

  const allDepartmentRecords = departmentConsultations
    .flatMap((consultation) =>
      getRecords(consultation).map((record) => ({
        ...record,
        visitDate:
          record.recorded_at ||
          consultation.consultation_date,
        doctorName: consultation.doctor_name,
      }))
    )
    .sort(
      (a, b) =>
        new Date(a.visitDate) - new Date(b.visitDate)
    );

  const chartData = allDepartmentRecords
    .filter(
      (record) =>
        hasValue(record[selectedMetric]) &&
        Number.isFinite(Number(record[selectedMetric]))
    )
    .map((record, index) => ({
      visit: index + 1,
      date: formatDate(record.visitDate),
      value: Number(record[selectedMetric]),
      doctor: record.doctorName,
    }));

  const latestReading =
    allDepartmentRecords[allDepartmentRecords.length - 1];

  const latestMetrics = metrics
    .filter(
      ([key]) =>
        latestReading && hasValue(latestReading[key])
    )
    .slice(0, 4);

  const totalDepartments = DEPARTMENTS.filter(
    (department) =>
      consultations.some(
        (item) => item.department === department
      )
  ).length;

  const latestConsultation = [...consultations].sort(
    (a, b) =>
      new Date(b.consultation_date) -
      new Date(a.consultation_date)
  )[0];

  function getDepartmentCount(department) {
    const summary = departmentSummary.find(
      (item) => item.department === department
    );

    return (
      summary?.total_consultations ??
      consultations.filter(
        (item) => item.department === department
      ).length
    );
  }

  function handleDepartmentChange(department) {
    setSelectedDepartment(department);

    setSelectedMetric(
      DEPARTMENT_METRICS[department]?.[0]?.[0] || ""
    );
  }

  if (loading) {
    return (
      <div className="pd-loading">
        <div className="pd-spinner" />
        <p>Loading your health dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pd-error">
        <h2>Unable to load dashboard</h2>
        <p>{error}</p>

        <button
          className="pd-primary-btn"
          onClick={() => window.location.reload()}
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="pd-dashboard">
      {/* WELCOME HEADER */}

      <header className="pd-header">
        <div>
          <span className="pd-eyebrow">
            MY HEALTH DASHBOARD
          </span>

          <h1>
            Welcome, {patient?.full_name || "Patient"}
          </h1>

          <p>
            Access your medical history, clinical readings
            and treatment records.
          </p>
        </div>

        <button
          className="pd-primary-btn"
          onClick={() => navigate("/patient/appointments")}
        >
          + Book Appointment
        </button>
      </header>

      {/* OVERVIEW */}

      <section className="pd-overview">
        <div className="pd-overview-card">
          <span>Total Consultations</span>
          <h2>{consultations.length}</h2>
          <p>Completed medical visits</p>
        </div>

        <div className="pd-overview-card">
          <span>Departments Visited</span>
          <h2>{totalDepartments}</h2>
          <p>Across {DEPARTMENTS.length} departments</p>
        </div>

        <div className="pd-overview-card">
          <span>Last Consultation</span>

          <h2 className="pd-date-value">
            {latestConsultation
              ? formatDate(
                  latestConsultation.consultation_date
                )
              : "No visits"}
          </h2>

          <p>
            {latestConsultation?.department ||
              "No consultation history"}
          </p>
        </div>
      </section>

      {/* DEPARTMENTS */}

      <section className="pd-section">
        <div className="pd-section-heading">
          <h2>Medical Departments</h2>
          <p>
            Select a department to explore your health
            records.
          </p>
        </div>

        <div className="pd-department-grid">
          {DEPARTMENTS.map((department) => (
            <button
              key={department}
              type="button"
              aria-pressed={
                selectedDepartment === department
              }
              className={`pd-department-card ${
                selectedDepartment === department
                  ? "pd-active"
                  : ""
              }`}
              onClick={() =>
                handleDepartmentChange(department)
              }
            >
              <div className="pd-department-icon">
                <DepartmentIcon department={department} />
              </div>

              <h3>{department}</h3>

              <p>{DEPARTMENT_DESCRIPTIONS[department]}</p>

              <div className="pd-department-footer">
                <span>
                  {getDepartmentCount(department)} visits
                </span>

                <span aria-hidden="true">→</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SELECTED DEPARTMENT */}

      <div className="pd-selected-heading">
        <DepartmentIcon department={selectedDepartment} />

        <div>
          <h2>{selectedDepartment}</h2>
          <p>Clinical records and consultation history</p>
        </div>
      </div>

      {/* LATEST CLINICAL READINGS */}

      <section className="pd-section">
        <div className="pd-section-heading">
          <h2>Latest Clinical Readings</h2>

          {latestReading && (
            <p>
              Recorded on{" "}
              {formatDate(latestReading.visitDate)}
            </p>
          )}
        </div>

        {latestMetrics.length > 0 ? (
          <div className="pd-readings-grid">
            {latestMetrics.map(([key, label, unit]) => (
              <div className="pd-reading-card" key={key}>
                <span>{label}</span>

                <div className="pd-reading-value">
                  {latestReading[key]}
                  <small>{unit}</small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="pd-empty">
            No numerical readings available for the
            latest visit.
          </div>
        )}
      </section>

      {/* CLINICAL GRAPH */}

      <section className="pd-panel">
        <div className="pd-section-heading">
          <h2>Clinical Reading Trends</h2>
          <p>
            Track recorded clinical measurements across
            your visits.
          </p>
        </div>

        <div className="pd-metric-tabs">
          {metrics.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={selectedMetric === key}
              className={
                selectedMetric === key
                  ? "pd-metric-active"
                  : ""
              }
              onClick={() => setSelectedMetric(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {chartData.length > 0 ? (
          <>
            <div className="pd-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <LineChart
                  data={chartData}
                  margin={{
                    top: 15,
                    right: 20,
                    left: 5,
                    bottom: 10,
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e5ebe5"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                  />

                  <YAxis
                    domain={["auto", "auto"]}
                    tick={{ fontSize: 12 }}
                  />

                  <Tooltip
                    formatter={(value) => [
                      `${value} ${activeMetric?.[2] || ""}`,
                      activeMetric?.[1] || "Reading",
                    ]}
                  />

                  <Line
                    type="linear"
                    dataKey="value"
                    stroke="#348a43"
                    strokeWidth={3}
                    dot={{
                      r: 5,
                      fill: "#348a43",
                    }}
                    activeDot={{ r: 7 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {chartData.length === 1 && (
              <p className="pd-chart-note">
                One reading is available. Future readings
                will appear here as a trend.
              </p>
            )}
          </>
        ) : (
          <div className="pd-empty">
            No recorded values for this measurement yet.
          </div>
        )}
      </section>

      {/* CONSULTATION HISTORY */}

      <section className="pd-panel">
        <div className="pd-section-heading">
          <h2>Consultation History</h2>

          <p>
            {departmentConsultations.length} completed
            consultations in {selectedDepartment}
          </p>
        </div>

        {departmentConsultations.length > 0 ? (
          <div className="pd-table-wrapper">
            <table className="pd-table">
              <thead>
                <tr>
                  <th>Consultation ID</th>
                  <th>Date</th>
                  <th>Doctor</th>
                  <th>Chief Complaint</th>
                  <th>Diagnosis</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {departmentConsultations.map(
                  (consultation) => (
                    <tr
                      key={consultation.consultation_id}
                    >
                      <td>
                        #{consultation.consultation_id}
                      </td>

                      <td>
                        {formatDate(
                          consultation.consultation_date
                        )}
                      </td>

                      <td>
                        {consultation.doctor_name || "—"}
                      </td>

                      <td>
                        {consultation.chief_complaint ||
                          "—"}
                      </td>

                      <td>
                        {consultation.diagnosis || "—"}
                      </td>

                      <td>
                        <button
                          className="pd-view-btn"
                          onClick={() =>
                            setSelectedConsultation(
                              consultation
                            )
                          }
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pd-empty">
            <h3>No consultation history</h3>

            <p>
              You haven't completed any consultations in
              this department.
            </p>

            <button
              className="pd-primary-btn"
              onClick={() =>
                navigate("/patient/appointments")
              }
            >
              Book Appointment
            </button>
          </div>
        )}
      </section>

      {/* CONSULTATION DETAILS MODAL */}

      {selectedConsultation && (
        <div
          className="pd-modal-overlay"
          onClick={() => setSelectedConsultation(null)}
        >
          <div
            className="pd-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pd-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pd-modal-header">
              <div>
                <h2 id="pd-modal-title">
                  Consultation Details
                </h2>

                <p>
                  Consultation #
                  {selectedConsultation.consultation_id}
                </p>
              </div>

              <button
                className="pd-close-btn"
                aria-label="Close consultation details"
                autoFocus
                onClick={() =>
                  setSelectedConsultation(null)
                }
              >
                ×
              </button>
            </div>

            <div className="pd-modal-body">
              <div className="pd-visit-info">
                <div>
                  <span>Doctor</span>
                  <strong>
                    {selectedConsultation.doctor_name ||
                      "—"}
                  </strong>
                </div>

                <div>
                  <span>Department</span>
                  <strong>
                    {selectedConsultation.department}
                  </strong>
                </div>

                <div>
                  <span>Consultation Date</span>
                  <strong>
                    {formatDate(
                      selectedConsultation.consultation_date
                    )}
                  </strong>
                </div>

                <div>
                  <span>Follow-up Date</span>
                  <strong>
                    {selectedConsultation.follow_up_date
                      ? formatDate(
                          selectedConsultation.follow_up_date
                        )
                      : "Not scheduled"}
                  </strong>
                </div>
              </div>

              {[
                ["Chief Complaint", "chief_complaint"],
                ["Diagnosis", "diagnosis"],
                ["Prescription", "prescription"],
                ["Treatment Plan", "treatment_plan"],
              ].map(([label, key]) => (
                <div
                  className="pd-detail-section"
                  key={key}
                >
                  <h3>{label}</h3>

                  <p>
                    {selectedConsultation[key] ||
                      "Not recorded"}
                  </p>
                </div>
              ))}

              <div className="pd-detail-section">
                <h3>Clinical Records</h3>

                {getRecords(selectedConsultation).length >
                0 ? (
                  getRecords(selectedConsultation).map(
                    (record, index) => (
                      <div
                        className="pd-clinical-record"
                        key={record.record_id || index}
                      >
                        <h4>
                          Record {index + 1}
                        </h4>

                        <p className="pd-record-date">
                          {formatDate(record.recorded_at)}
                        </p>

                        <div className="pd-record-grid">
                          {Object.entries(record)
                            .filter(
                              ([key, value]) =>
                                !HIDDEN_FIELDS.includes(
                                  key
                                ) &&
                                hasValue(value) &&
                                typeof value !== "object"
                            )
                            .map(([key, value]) => (
                              <div
                                className="pd-record-field"
                                key={key}
                              >
                                <span>
                                  {formatField(key)}
                                </span>

                                <strong>
                                  {String(value)}
                                </strong>
                              </div>
                            ))}
                        </div>
                      </div>
                    )
                  )
                ) : (
                  <p>No clinical records available.</p>
                )}
              </div>
            </div>

            <div className="pd-modal-footer">
              <button
                className="pd-primary-btn"
                onClick={() =>
                  setSelectedConsultation(null)
                }
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI VOICE ASSISTANT */}

      <AIBubble />
    </div>
  );
}