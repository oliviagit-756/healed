
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import DoctorNewPatient from "./DoctorNewPatient";
import "./DoctorDashboard.css";

function formatTime(timeValue) {
    if (!timeValue) return "—";

    const time = String(timeValue).substring(0, 5);
    const [hours, minutes] = time.split(":");

    if (hours === undefined || minutes === undefined) {
        return timeValue;
    }

    const date = new Date();
    date.setHours(Number(hours), Number(minutes), 0, 0);

    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}

function formatDateTime(dateValue) {
    if (!dateValue) return "—";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return dateValue;

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function getStatusClass(status) {
    const normalized = String(status || "")
        .toLowerCase()
        .replace(/\s+/g, "-");

    return `status-${normalized}`;
}

function DoctorDashboard() {
    const navigate = useNavigate();

    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showNewPatientForm, setShowNewPatientForm] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function fetchDashboard() {
            try {
                const response = await api.get("/doctor/dashboard");

                if (isMounted) {
                    setDashboard(response.data);
                    setError("");
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err.response?.data?.detail ||
                        "Unable to load your dashboard. Please try again."
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        }

        fetchDashboard();

        return () => {
            isMounted = false;
        };
    }, []);

    if (loading) {
        return (
            <div className="doctor-dashboard-state">
                <div className="dashboard-loader"></div>
                <p>Loading your dashboard...</p>
            </div>
        );
    }

    if (error || !dashboard || !dashboard.doctor) {
        return (
            <div className="doctor-dashboard-state error">
                <h2>Dashboard unavailable</h2>
                <p>{error || "Doctor information could not be loaded."}</p>

                <button onClick={() => window.location.reload()}>
                    Try Again
                </button>
            </div>
        );
    }

    const doctor = dashboard.doctor;
    const appointments = dashboard.today_appointment_list || [];
    const recentConsultations = dashboard.recent_consultations || [];

    return (
        <main className="doctor-dashboard">

            {/* Welcome Section */}

            <section className="doctor-dashboard-welcome">
                <div className="doctor-welcome-info">
                    <h1>Welcome, {doctor.full_name}</h1>

                    <p className="doctor-specialization">
                        {doctor.specialization || doctor.department || "Doctor"}
                    </p>
                </div>
            </section>

            {/* Overview Cards */}

            <section className="doctor-overview-section">
                <div className="doctor-overview-grid">

                    {/* Today's Appointments */}

                    <div className="doctor-overview-card">
                        <div className="overview-card-top">
                            <span className="overview-icon">
                                <svg viewBox="0 0 24 24">
                                    <rect x="3" y="5" width="18" height="16" rx="2" />
                                    <path d="M16 3v4M8 3v4M3 10h18" />
                                </svg>
                            </span>
                        </div>

                        <h3>{dashboard.today_appointments ?? 0}</h3>
                        <p>Today's Appointments</p>
                    </div>

                    {/* Completed Consultations */}

                    <div className="doctor-overview-card">
                        <div className="overview-card-top">
                            <span className="overview-icon">
                                <svg viewBox="0 0 24 24">
                                    <path d="M20 7 10 17l-5-5" />
                                    <path d="M21 12a9 9 0 1 1-5.3-8.2" />
                                </svg>
                            </span>
                        </div>

                        <h3>{dashboard.completed_consultations ?? 0}</h3>
                        <p>Completed Consultations</p>
                    </div>

                    {/* Upcoming Appointments */}

                    <div className="doctor-overview-card">
                        <div className="overview-card-top">
                            <span className="overview-icon">
                                <svg viewBox="0 0 24 24">
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 7v5l3 2" />
                                </svg>
                            </span>
                        </div>

                        <h3>{dashboard.upcoming_appointments ?? 0}</h3>
                        <p>Upcoming Appointments</p>
                    </div>

                </div>
            </section>

            {/* Quick Actions */}

            <section className="doctor-quick-actions">

                <button
                    type="button"
                    className="doctor-action-primary"
                    onClick={() => navigate("/doctor/appointments")}
                >
                    <span>View Appointments</span>
                    <span className="action-arrow">→</span>
                </button>

                <button
                    type="button"
                    className="doctor-action-secondary"
                    onClick={() => setShowNewPatientForm(true)}
                >
                    <span>+ Register New Patient</span>
                </button>

            </section>

            {/* Today's Appointments */}

            <section className="doctor-dashboard-panel">

                <div className="doctor-panel-heading">
                    <div>
                        <h2>Today's Appointments</h2>

                        <p>
                            {appointments.length} active appointments
                            scheduled for today.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="doctor-text-button"
                        onClick={() => navigate("/doctor/appointments")}
                    >
                        View All →
                    </button>
                </div>

                {appointments.length > 0 ? (

                    <div className="doctor-dashboard-table-wrapper">
                        <table className="doctor-dashboard-table">

                            <thead>
                                <tr>
                                    <th>Patient</th>
                                    <th>Patient ID</th>
                                    <th>Time</th>
                                    <th>Department</th>
                                    <th>Appointment Type</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {appointments.map(appointment => (

                                    <tr key={appointment.appointment_id}>

                                        <td className="dashboard-patient-name">
                                            {appointment.patient_name}
                                        </td>

                                        <td>
                                            #{appointment.patient_id}
                                        </td>

                                        <td>
                                            {formatTime(appointment.appointment_time)}
                                        </td>

                                        <td>
                                            {appointment.department || doctor.department || "—"}
                                        </td>

                                        <td>
                                            {appointment.appointment_type || "Consultation"}
                                        </td>

                                        <td>
                                            <span
                                                className={`doctor-status ${getStatusClass(appointment.status)}`}
                                            >
                                                {appointment.status}
                                            </span>
                                        </td>

                                    </tr>

                                ))}
                            </tbody>

                        </table>
                    </div>

                ) : (

                    <div className="doctor-dashboard-empty">

                        <span className="empty-icon">
                            <svg viewBox="0 0 24 24">
                                <rect x="3" y="5" width="18" height="16" rx="2" />
                                <path d="M16 3v4M8 3v4M3 10h18" />
                            </svg>
                        </span>

                        <h3>No appointments today</h3>

                        <p>
                            You don't have any active appointments scheduled
                            for today.
                        </p>

                    </div>

                )}

            </section>

            {/* Recent Consultations */}

            <section className="doctor-dashboard-panel recent-activity-panel">

                <div className="doctor-panel-heading">
                    <div>
                        <h2>Recent Consultations</h2>
                        <p>Your latest patient consultation activity.</p>
                    </div>
                </div>

                {recentConsultations.length > 0 ? (

                    <div className="doctor-recent-list">

                        {recentConsultations.map(consultation => (

                            <div
                                className="doctor-recent-item"
                                key={consultation.consultation_id}
                            >

                                <div className="recent-activity-icon">
                                    <svg viewBox="0 0 24 24">
                                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                        <path d="M14 2v6h6M8 13h8M8 17h8" />
                                    </svg>
                                </div>

                                <div className="recent-consultation-info">

                                    <h3>{consultation.patient_name}</h3>

                                    <p>
                                        Patient ID: #{consultation.patient_id}

                                        <span>•</span>

                                        {consultation.department || "General Consultation"}
                                    </p>

                                    <small>
                                        {consultation.consultation_type || "Consultation"}
                                        {" · "}
                                        {formatDateTime(consultation.consultation_date)}
                                    </small>

                                </div>

                                <span
                                    className={`doctor-status ${getStatusClass(consultation.status)}`}
                                >
                                    {consultation.status}
                                </span>

                            </div>

                        ))}

                    </div>

                ) : (

                    <div className="doctor-dashboard-empty compact">
                        <h3>No recent consultations</h3>

                        <p>
                            Your completed consultations will appear here.
                        </p>
                    </div>

                )}

            </section>

            {/* New Patient Registration Modal */}

            {showNewPatientForm && (
                <DoctorNewPatient
                    onClose={() => setShowNewPatientForm(false)}
                />
            )}

        </main>
    );
}

export default DoctorDashboard;
