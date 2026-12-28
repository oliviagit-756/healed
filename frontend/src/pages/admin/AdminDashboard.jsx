
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./AdminDashboard.css";

function AdminDashboard() {
    const navigate = useNavigate();

    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Today's date in YYYY-MM-DD format
    const today = (() => {
        const date = new Date();

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    })();

    // Fetch all appointments
    useEffect(() => {
        const fetchAppointments = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await api.get("/appointments");

                setAppointments(response.data.appointments || []);

            } catch (error) {
                console.error("Appointment Fetch Error:", error);
                setError("Unable to fetch appointments. Please try again.");

            } finally {
                setLoading(false);
            }
        };

        fetchAppointments();
    }, []);

    // Filter today's appointments
    const todaysAppointments = appointments.filter(
        (appointment) =>
            String(appointment.appointment_date).slice(0, 10) === today
    );

    // Format appointment time
    const formatTime = (time) => {
        if (!time) return "-";

        const parts = String(time).split(":");
        const hours = Number(parts[0]);
        const minutes = parts[1] || "00";

        const period = hours >= 12 ? "PM" : "AM";
        const formattedHours = hours % 12 || 12;

        return `${formattedHours}:${minutes} ${period}`;
    };

    // Format appointment status
    const getStatusClass = (status) => {
        return String(status || "")
            .toLowerCase()
            .replace(/\s+/g, "-");
    };

    return (
        <div className="admin-dashboard">

            {/* Page Header */}
            <div className="admin-dashboard-header">
                <div>
                    <h1>Administrator Dashboard</h1>
                    <p>Overview of hospital appointments and operations.</p>
                </div>
            </div>

            {/* Navigation Actions */}
            <div className="admin-dashboard-actions">

                <button
                    className="admin-action-btn"
                    onClick={() => navigate("/admin/schedules")}
                >
                    <span className="admin-action-icon">📅</span>
                    <span>
                        <strong>Doctor Schedules</strong>
                        <small>Manage doctor availability</small>
                    </span>
                    <span className="admin-action-arrow">→</span>
                </button>

                <button
                    className="admin-action-btn"
                    onClick={() => navigate("/admin/book-appointment")}
                >
                    <span className="admin-action-icon">➕</span>
                    <span>
                        <strong>Book Appointment</strong>
                        <small>Schedule for a patient</small>
                    </span>
                    <span className="admin-action-arrow">→</span>
                </button>

            </div>

            {/* Summary Cards */}
            <div className="admin-summary">

                <div className="admin-summary-card total-card">
                    <div className="admin-summary-icon">📋</div>

                    <div>
                        <h2>{loading ? "..." : appointments.length}</h2>
                        <p>Total Appointments</p>
                    </div>
                </div>

                <div className="admin-summary-card today-card">
                    <div className="admin-summary-icon">🗓️</div>

                    <div>
                        <h2>{loading ? "..." : todaysAppointments.length}</h2>
                        <p>Today's Appointments</p>
                    </div>
                </div>

            </div>

            {/* Today's Appointments */}
            <div className="admin-appointments-section">

                <div className="admin-section-header">
                    <div>
                        <h2>Today's Appointments</h2>
                        <p>Appointments scheduled for today</p>
                    </div>

                    <span className="admin-today-date">
                        {new Date().toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric"
                        })}
                    </span>
                </div>

                {error && (
                    <div className="admin-error-message">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="admin-loading">
                        Loading appointments...
                    </div>
                ) : todaysAppointments.length === 0 ? (
                    <div className="admin-empty-state">
                        <span>📭</span>
                        <h3>No appointments today</h3>
                        <p>There are no appointments scheduled for today.</p>
                    </div>
                ) : (
                    <div className="admin-table-container">

                        <table className="admin-appointments-table">
                            <thead>
                                <tr>
                                    <th>Patient Name</th>
                                    <th>Doctor Name</th>
                                    <th>Time</th>
                                    <th>Reason</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {todaysAppointments.map((appointment) => (
                                    <tr key={appointment.appointment_id}>

                                        <td className="admin-patient-name">
                                            {appointment.patient_name || "-"}
                                        </td>

                                        <td>
                                            {appointment.doctor_name || "-"}
                                        </td>

                                        <td>
                                            {formatTime(appointment.appointment_time)}
                                        </td>

                                        <td className="admin-reason">
                                            {appointment.reason || "-"}
                                        </td>

                                        <td>
                                            <span
                                                className={`admin-status-badge ${getStatusClass(appointment.status)}`}
                                            >
                                                {appointment.status || "Unknown"}
                                            </span>
                                        </td>

                                    </tr>
                                ))}
                            </tbody>
                        </table>

                    </div>
                )}

            </div>

        </div>
    );
}

export default AdminDashboard;
