import { useState, useEffect } from "react";
import api from "../../services/api";
import "./DoctorAppointments.css";
function DoctorAppointments() {

    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatingId, setUpdatingId] = useState(null);

    // Fetch appointments
    const fetchAppointments = async () => {

        try {

            const response = await api.get("/appointments");

            setAppointments(response.data.appointments);

        } catch (error) {

            console.error(error);
            setError("Unable to fetch appointments");

        } finally {

            setLoading(false);

        }
    };

    useEffect(() => {
        fetchAppointments();
    }, []);

    // Accept or Reject appointment
    const handleStatusUpdate = async (appointmentId, status) => {

        setUpdatingId(appointmentId);
        setError("");

        try {

            const response = await api.patch(
                `/appointments/${appointmentId}/status`,
                {
                    status: status
                }
            );

            alert(response.data.message);

            // Refresh appointment list
            await fetchAppointments();

        } catch (error) {

            console.error(error);

            setError(
                error.response?.data?.detail ||
                "Unable to update appointment status"
            );

        } finally {

            setUpdatingId(null);

        }
    };

    if (loading) {
        return <p className="appointment-loading">Loading appointments...</p>;
    }

    return (

        <div className="doctor-appointments">

            <h1>Doctor Appointments</h1>

            <div className="appointment-count">Total Appointments: {appointments.length}</div>

            {error && <p className="appointment-error">{error}</p>}

            {appointments.length === 0 ? (

                <p className="appointment-empty">No appointments found.</p>

            ) : (

                <div className="appointment-table-container">
                <table className="appointment-table">

                    <thead>

                        <tr>
                            <th>Appointment ID</th>
                            <th>Patient Name</th>
                            <th>Doctor Name</th>
                            <th>Date</th>
                            <th>Time</th>
                            <th>Type</th>
                            <th>Reason</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>

                    </thead>

                    <tbody>

                        {appointments.map((appointment) => (

                            <tr key={appointment.appointment_id}>

                                <td>{appointment.appointment_id}</td>

                                <td>{appointment.patient_name}</td>

                                <td>{appointment.doctor_name}</td>

                                <td>{appointment.appointment_date}</td>

                                <td>{appointment.appointment_time}</td>

                                <td>{appointment.appointment_type}</td>

                                <td>{appointment.reason}</td>

                                <td>
                                    <span className={`appointment-status ${appointment.status.toLowerCase()}`}>
                                        {appointment.status}
                                    </span>
                                </td>

                                <td>

                                    {appointment.status === "Pending" ? (

                                        <div className="appointment-actions">
                                            <button
                                                className="appointment-accept"
                                                disabled={updatingId !== null}
                                                onClick={() =>
                                                    handleStatusUpdate(
                                                        appointment.appointment_id,
                                                        "Accepted"
                                                    )
                                                }
                                            >
                                                {updatingId === appointment.appointment_id
                                                    ? "Updating..."
                                                    : "Accept"}
                                            </button>

                                            <button
                                                className="appointment-reject"
                                                disabled={updatingId !== null}
                                                onClick={() =>
                                                    handleStatusUpdate(
                                                        appointment.appointment_id,
                                                        "Rejected"
                                                    )
                                                }
                                            >
                                                {updatingId === appointment.appointment_id
                                                    ? "Updating..."
                                                    : "Reject"}
                                            </button>
                                        </div>

                                    ) : (

                                        <span>No Actions</span>

                                    )}

                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table>
                </div>

            )}

        </div>

    );
}

export default DoctorAppointments;