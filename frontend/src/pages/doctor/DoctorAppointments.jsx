
import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./DoctorAppointments.css";

const statusOf = (appointment) => {
  const status = String(appointment.status || "")
    .trim()
    .toLowerCase();

  return ["accepted", "confirmed", "booked"].includes(status)
    ? "confirmed"
    : status;
};

const scheduledAt = (appointment) => {
  const date = String(appointment.appointment_date || "").slice(0, 10);
  const time = String(appointment.appointment_time || "").trim();

  return Date.parse(
    `${date}T${time.length === 5 ? time + ":00" : time}+05:30`
  );
};

const getISTDate = (timestamp) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp));

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
};

const canConsult = (appointment, now) => {
  const status = statusOf(appointment);

  if (status === "in progress") return true;

  const appointmentDate = String(
    appointment.appointment_date || ""
  ).slice(0, 10);

  const scheduled = scheduledAt(appointment);

  return (
    status === "confirmed" &&
    appointmentDate === getISTDate(now) &&
    Number.isFinite(scheduled) &&
    now >= scheduled
  );
};

const DoctorAppointments = () => {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [now, setNow] = useState(Date.now());

  // Fetch appointments
  const fetchAppointments = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);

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
  }, []);

  // Initial load and automatic refresh
  useEffect(() => {
    fetchAppointments();

    const refreshInterval = setInterval(() => {
      fetchAppointments(false);
    }, 30000);

    const clockInterval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      clearInterval(refreshInterval);
      clearInterval(clockInterval);
    };
  }, [fetchAppointments]);

  // Open consultation only when eligible
  const handlePatientClick = (appointment) => {
    if (!canConsult(appointment, Date.now())) {
      return;
    }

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

  // Search and filter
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
        statusOf(appointment) === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [appointments, search, statusFilter]);

  const formatDate = (date) => {
    if (!date) return "—";

    const parsed = new Date(
      `${String(date).slice(0, 10)}T00:00:00+05:30`
    );

    if (Number.isNaN(parsed.getTime())) return "—";

    return parsed.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (time) => {
    if (!time) return "—";

    const [hours, minutes] = String(time).split(":");

    const date = new Date(
      `2000-01-01T${hours.padStart(2, "0")}:${minutes}:00+05:30`
    );

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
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
          onClick={() => fetchAppointments()}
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
          <span>Booked</span>
          <strong>
            {
              appointments.filter(
                (item) => statusOf(item) === "confirmed"
              ).length
            }
          </strong>
        </div>

        <div className="appointment-summary-card">
          <span>Completed</span>
          <strong>
            {
              appointments.filter(
                (item) => statusOf(item) === "completed"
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
          <option value="confirmed">Booked</option>
          <option value="in progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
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

          <button onClick={() => fetchAppointments()}>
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
                const status = statusOf(appointment);

                const canStartConsultation = canConsult(
                  appointment,
                  now
                );

                const appointmentDate = String(
                  appointment.appointment_date || ""
                ).slice(0, 10);

                const isPastDate =
                  appointmentDate < getISTDate(now);

                const scheduled = scheduledAt(appointment);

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
                        disabled={!canStartConsultation}
                        title={
                          canStartConsultation
                            ? "Open patient consultation"
                            : "Consultation unavailable"
                        }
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
                      ) : status === "confirmed" ? (
                        <span className="appointment-no-action">
                          {!Number.isFinite(scheduled)
                            ? "Invalid schedule"
                            : isPastDate
                            ? "Missed"
                            : "Waiting for scheduled time"}
                        </span>
                      ) : status === "completed" ? (
                        <span className="appointment-no-action">
                          Completed
                        </span>
                      ) : status === "cancelled" ? (
                        <span className="appointment-no-action">
                          Cancelled
                        </span>
                      ) : (
                        <span className="appointment-no-action">
                          {appointment.status || "—"}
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
