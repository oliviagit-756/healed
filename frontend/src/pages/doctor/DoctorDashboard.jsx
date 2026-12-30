import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import DoctorNewPatient from "./DoctorNewPatient";
import "./DoctorDashboard.css";

function formatTime(timeValue) {
    if (!timeValue) return "—";

    const [hours, minutes] = String(timeValue).substring(0, 5).split(":");
    if (hours === undefined || minutes === undefined) return timeValue;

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
    return `status-${String(status || "").toLowerCase().replace(/\s+/g, "-")}`;
}

function OverviewCard({ label, value }) {
    return (
        <div className="doctor-overview-card">
            <p>{label}</p>
            <h3>{value ?? 0}</h3>
        </div>
    );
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
                if (isMounted) setLoading(false);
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
                <button onClick={() => window.location.reload()}>Try Again</button>
            </div>
        );
    }

    const doctor = dashboard.doctor;
    const appointments = dashboard.today_appointment_list || [];
    const recentConsultations = dashboard.recent_consultations || [];

    return (
        <main className="doctor-dashboard">
            <section className="doctor-dashboard-welcome">
                <h1>Welcome, {doctor.full_name}</h1>
                <p className="doctor-specialization">
                    {doctor.specialization || doctor.department || "Doctor"}
                </p>
            </section>

            <section className="doctor-overview-grid">
                <OverviewCard label="Today's Appointments" value={dashboard.today_appointments} />
                <OverviewCard label="Completed Consultations" value={dashboard.completed_consultations} />
                <OverviewCard label="Upcoming Appointments" value={dashboard.upcoming_appointments} />
            </section>

            <section className="doctor-quick-actions">
                <button
                    type="button"
                    className="doctor-action-primary"
                    onClick={() => navigate("/doctor/appointments")}
                >
                    View Appointments
                </button>
                <button
                    type="button"
                    className="doctor-action-secondary"
                    onClick={() => setShowNewPatientForm(true)}
                >
                    Register New Patient
                </button>
            </section>

            <div className="doctor-wave-area">
                <svg className="doctor-wave" viewBox="0 0 1200 70" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0 0C350 35 800-10 1200 12V46C800 22 350 70 0 35Z" />
                </svg>

                <section className="doctor-dashboard-panel">
                    <div className="doctor-panel-heading">
                        <div>
                            <h2>Today's Appointments</h2>
                            <p>{appointments.length} active appointments scheduled for today.</p>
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
                                            <td>{appointment.patient_name}</td>
                                            <td>#{appointment.patient_id}</td>
                                            <td>{formatTime(appointment.appointment_time)}</td>
                                            <td>{appointment.department || doctor.department || "—"}</td>
                                            <td>{appointment.appointment_type || "Consultation"}</td>
                                            <td>
                                                <span className={`doctor-status ${getStatusClass(appointment.status)}`}>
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
                            <p>You don't have any active appointments scheduled for today.</p>
                        </div>
                    )}
                </section>
            </div>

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
                            <div className="doctor-recent-item" key={consultation.consultation_id}>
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
                                <span className={`doctor-status ${getStatusClass(consultation.status)}`}>
                                    {consultation.status}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="doctor-dashboard-empty compact">
                        <h3>No recent consultations</h3>
                        <p>Your completed consultations will appear here.</p>
                    </div>
                )}
            </section>

            {showNewPatientForm && (
                <DoctorNewPatient onClose={() => setShowNewPatientForm(false)} />
            )}
        </main>
    );
}

export default DoctorDashboard;