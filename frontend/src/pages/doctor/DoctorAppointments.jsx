
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./DoctorAppointments.css";

const DoctorAppointments = () => {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/appointments");

      setAppointments(response.data.appointments || []);
    } catch (err) {
      console.error("Error fetching appointments:", err);

      setError(
        err.response?.data?.detail ||
        "Unable to load appointments. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePatientClick = (appointment) => {
    navigate(
      `/doctor/consultation/${appointment.appointment_id}`,
      {
        state: {
          appointment: {
            ...appointment,
            patient_id: appointment.patient_id,
            appointment_id: appointment.appointment_id,
          },
        },
      }
    );
  };

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appointment) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        !searchValue ||
        String(appointment.appointment_id).includes(searchValue) ||
        (appointment.patient_name || "")
          .toLowerCase()
          .includes(searchValue) ||
        (appointment.doctor_name || "")
          .toLowerCase()
          .includes(searchValue);

      const matchesStatus =
        statusFilter === "All" ||
        (appointment.status || "").toLowerCase() ===
          statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [appointments, search, statusFilter]);

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (time) => {
    if (!time) return "—";

    const [hours, minutes] = String(time).split(":");
    const date = new Date();

    date.setHours(Number(hours), Number(minutes), 0);

    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <div className="doctor-appointments">

      {/* Header */}
      <div className="appointments-header">
        <div>
          <h1>Appointments</h1>
        </div>

        <button
          className="appointments-refresh"
          onClick={fetchAppointments}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="appointments-summary">

        <div className="appointment-summary-card">
          <span>Total Appointments</span>
          <strong>{appointments.length}</strong>
        </div>

        <div className="appointment-summary-card">
          <span>Confirmed</span>
          <strong>
            {
              appointments.filter(
                (item) =>
                  (item.status || "").toLowerCase() === "confirmed"
              ).length
            }
          </strong>
        </div>

        <div className="appointment-summary-card">
          <span>Completed</span>
          <strong>
            {
              appointments.filter(
                (item) =>
                  (item.status || "").toLowerCase() === "completed"
              ).length
            }
          </strong>
        </div>

      </div>

      {/* Search and Status Filter */}
      <div className="appointments-toolbar">

        <input
          type="text"
          placeholder="Search by patient name or appointment ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses</option>
          <option value="Confirmed">Confirmed</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>

      </div>

      {/* Appointments Table */}
      {loading ? (
        <div className="appointments-message">
          Loading appointments...
        </div>
      ) : error ? (
        <div className="appointments-error">
          {error}

          <button onClick={fetchAppointments}>
            Try Again
          </button>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="appointments-empty">
          <h3>No appointments found</h3>

          <p>
            {search || statusFilter !== "All"
              ? "Try changing your search or filter."
              : "Your appointments will appear here."}
          </p>
        </div>
      ) : (
        <div className="appointment-table-container">

          <table className="appointment-table">

            <thead>
              <tr>
                <th>Appointment</th>
                <th>Patient</th>
                <th>Date & Time</th>
                <th>Type</th>
                <th>Reason</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredAppointments.map((appointment) => {
                const status = (
                  appointment.status || ""
                ).toLowerCase();

                const canStartConsultation = [
                  "confirmed",
                  "accepted",
                  "in progress",
                ].includes(status);

                return (
                  <tr key={appointment.appointment_id}>

                    <td>
                      <span className="appointment-id">
                        #{appointment.appointment_id}
                      </span>
                    </td>

                    <td>
                      <button
                        className="appointment-patient-link"
                        onClick={() =>
                          handlePatientClick(appointment)
                        }
                        title="Open patient consultation"
                      >
                        {appointment.patient_name || "Unknown Patient"}
                      </button>
                    </td>

                    <td>
                      <div className="appointment-datetime">
                        <strong>
                          {formatDate(appointment.appointment_date)}
                        </strong>

                        <span>
                          {formatTime(appointment.appointment_time)}
                        </span>
                      </div>
                    </td>

                    <td>
                      {appointment.appointment_type || "—"}
                    </td>

                    <td className="appointment-reason">
                      {appointment.reason || "—"}
                    </td>

                    <td>
                      {canStartConsultation ? (
                        <button
                          className="appointment-consult-button"
                          onClick={() =>
                            handlePatientClick(appointment)
                          }
                        >
                          {status === "in progress"
                            ? "Continue"
                            : "Consult"}
                        </button>
                      ) : (
                        <span className="appointment-no-action">
                          —
                        </span>
                      )}
                    </td>

                  </tr>
                );
              })}
            </tbody>

          </table>

        </div>
      )}

      {/* Footer */}
      <div className="appointments-footer">
        Showing {filteredAppointments.length} of{" "}
        {appointments.length} appointments
      </div>

    </div>
  );
};

export default DoctorAppointments;
