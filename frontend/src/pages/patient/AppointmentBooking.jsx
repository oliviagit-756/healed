
import { useEffect, useState } from "react";
import api from "../../services/api";
import "./AppointmentBooking.css";

const emptyForm = {
    doctor_id: "",
    appointment_date: "",
    appointment_time: "",
    appointment_type: "Consultation",
    reason: ""
};

function getToday() {
    const now = new Date();

    return `${now.getFullYear()}-${String(
        now.getMonth() + 1
    ).padStart(2, "0")}-${String(
        now.getDate()
    ).padStart(2, "0")}`;
}

function formatTime(time) {
    const [hours, minutes] = time.split(":");
    const hour = Number(hours);

    return `${hour % 12 || 12}:${minutes} ${
        hour >= 12 ? "PM" : "AM"
    }`;
}

function AppointmentBooking() {
    const [doctors, setDoctors] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [slots, setSlots] = useState([]);
    const [formData, setFormData] = useState(emptyForm);

    const [loading, setLoading] = useState(true);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [rescheduleId, setRescheduleId] = useState(null);

    const fetchAppointments = async () => {
        const response = await api.get("/patient/appointments");

        setAppointments(response.data.appointments || []);
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await api.get("/doctors");

                setDoctors(
                    Array.isArray(response.data)
                        ? response.data
                        : response.data.doctors || []
                );

                await fetchAppointments();
            } catch (err) {
                setError(
                    err.response?.data?.detail ||
                    "Unable to load appointment details."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    useEffect(() => {
        let active = true;

        setSlots([]);
        setLoadingSlots(false);

        if (!formData.doctor_id || !formData.appointment_date) {
            return;
        }

        const fetchSlots = async () => {
            setLoadingSlots(true);

            try {
                const response = await api.get(
                    `/available-slots/${formData.doctor_id}/${formData.appointment_date}`
                );

                if (active) {
                    setSlots(response.data.available_slots || []);
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.detail ||
                        "Unable to load available slots."
                    );
                }
            } finally {
                if (active) setLoadingSlots(false);
            }
        };

        fetchSlots();

        return () => {
            active = false;
        };
    }, [formData.doctor_id, formData.appointment_date]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setError("");
        setSuccess("");

        setFormData(prev => ({
            ...prev,
            [name]: value,
            ...(
                name === "doctor_id" ||
                name === "appointment_date"
                    ? { appointment_time: "" }
                    : {}
            )
        }));
    };

    const resetForm = () => {
        setFormData({ ...emptyForm });
        setRescheduleId(null);
        setSlots([]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        if (!formData.appointment_time) {
            setError("Please select an available time slot.");
            return;
        }

        setSubmitting(true);

        try {
            let response;

            if (rescheduleId !== null) {
                response = await api.patch(
                    `/patient/appointments/${rescheduleId}/reschedule`,
                    {
                        appointment_date: formData.appointment_date,
                        appointment_time: formData.appointment_time
                    }
                );
            } else {
                response = await api.post(
                    "/patient/appointments",
                    {
                        ...formData,
                        doctor_id: Number(formData.doctor_id)
                    }
                );
            }

            setSuccess(response.data.message);

            resetForm();

            await fetchAppointments();

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to save appointment."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleReschedule = (appointment) => {
        setError("");
        setSuccess("");

        setRescheduleId(appointment.appointment_id);

        setFormData({
            doctor_id: String(appointment.doctor_id),
            appointment_date: "",
            appointment_time: "",
            appointment_type: appointment.appointment_type,
            reason: appointment.reason || ""
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleCancel = async (appointmentId) => {
        const confirmed = window.confirm(
            "Are you sure you want to cancel this appointment?"
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");
        setSubmitting(true);

        try {
            const response = await api.patch(
                `/patient/appointments/${appointmentId}/cancel`
            );

            setSuccess(response.data.message);

            if (rescheduleId === appointmentId) {
                resetForm();
            }

            await fetchAppointments();

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to cancel appointment."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const canModify = (appointment) => {
        const appointmentDateTime = new Date(
            `${appointment.appointment_date}T${appointment.appointment_time}`
        );

        return (
            ["Pending", "Accepted", "Confirmed"].includes(
                appointment.status
            ) &&
            appointmentDateTime > new Date()
        );
    };

    if (loading) {
        return <p>Loading appointments...</p>;
    }

    return (
        <div className="appointment-page">

            <header className="appointment-header">
                <h1>Appointments</h1>
                <p>Book and manage your doctor appointments.</p>
            </header>

            {error && (
                <p className="appointment-error">
                    {typeof error === "string"
                        ? error
                        : "Please check the appointment details."}
                </p>
            )}

            {success && (
                <p className="appointment-success">
                    {success}
                </p>
            )}

            <section className="appointment-section">

                <h2>
                    {rescheduleId !== null
                        ? "Reschedule Appointment"
                        : "Book New Appointment"}
                </h2>

                <form onSubmit={handleSubmit}>

                    <div className="appointment-form-grid">

                        <div className="appointment-field">
                            <label>Select Doctor</label>

                            <select
                                name="doctor_id"
                                value={formData.doctor_id}
                                onChange={handleChange}
                                disabled={rescheduleId !== null || submitting}
                                required
                            >
                                <option value="">Choose a doctor</option>

                                {doctors.map(doctor => (
                                    <option
                                        key={doctor.doctor_id}
                                        value={doctor.doctor_id}
                                    >
                                        {doctor.full_name}
                                        {doctor.specialization
                                            ? ` - ${doctor.specialization}`
                                            : ""}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="appointment-field">
                            <label>Appointment Date</label>

                            <input
                                type="date"
                                name="appointment_date"
                                min={getToday()}
                                value={formData.appointment_date}
                                onChange={handleChange}
                                required
                            />
                        </div>

                    </div>

                    <div className="appointment-field">
                        <label>Available Time Slots</label>

                        {!formData.doctor_id ||
                        !formData.appointment_date ? (
                            <p>Select a doctor and date first.</p>
                        ) : loadingSlots ? (
                            <p>Loading available slots...</p>
                        ) : slots.length === 0 ? (
                            <p>No available slots on this date.</p>
                        ) : (
                            <div className="appointment-slots">

                                {slots.map(slot => (
                                    <button
                                        type="button"
                                        key={slot}
                                        className={
                                            formData.appointment_time === slot
                                                ? "slot-button selected"
                                                : "slot-button"
                                        }
                                        onClick={() =>
                                            setFormData(prev => ({
                                                ...prev,
                                                appointment_time: slot
                                            }))
                                        }
                                    >
                                        {formatTime(slot)}
                                    </button>
                                ))}

                            </div>
                        )}
                    </div>

                    {rescheduleId === null && (
                        <>
                            <div className="appointment-field">
                                <label>Appointment Type</label>

                                <select
                                    name="appointment_type"
                                    value={formData.appointment_type}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="Consultation">
                                        Consultation
                                    </option>

                                    <option value="Follow-up">
                                        Follow-up
                                    </option>

                                    <option value="General Checkup">
                                        General Checkup
                                    </option>
                                </select>
                            </div>

                            <div className="appointment-field">
                                <label>Reason for Appointment</label>

                                <textarea
                                    name="reason"
                                    value={formData.reason}
                                    onChange={handleChange}
                                    placeholder="Enter your reason for visiting..."
                                    rows="4"
                                    required
                                />
                            </div>
                        </>
                    )}

                    <div className="appointment-actions">

                        <button
                            type="submit"
                            className="appointment-primary-btn"
                            disabled={
                                submitting ||
                                loadingSlots ||
                                !formData.appointment_time
                            }
                        >
                            {submitting
                                ? "Please wait..."
                                : rescheduleId !== null
                                    ? "Confirm Reschedule"
                                    : "Book Appointment"}
                        </button>

                        {rescheduleId !== null && (
                            <button
                                type="button"
                                className="appointment-secondary-btn"
                                onClick={resetForm}
                                disabled={submitting}
                            >
                                Discard Changes
                            </button>
                        )}

                    </div>

                </form>

            </section>

            <section className="appointment-section">

                <h2>My Appointments</h2>

                {appointments.length === 0 ? (
                    <p>No appointments booked yet.</p>
                ) : (
                    <div className="appointment-list">

                        {appointments.map(appointment => (
                            <div
                                className="appointment-card"
                                key={appointment.appointment_id}
                            >

                                <div className="appointment-card-header">

                                    <div>
                                        <h3>{appointment.doctor_name}</h3>
                                        <p>{appointment.appointment_type}</p>
                                    </div>

                                    <span className={
                                        `appointment-status ${
                                            appointment.status.toLowerCase()
                                        }`
                                    }>
                                        {appointment.status}
                                    </span>

                                </div>

                                <div className="appointment-details">

                                    <div>
                                        <span>Date</span>
                                        <strong>
                                            {appointment.appointment_date}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Time</span>
                                        <strong>
                                            {formatTime(
                                                appointment.appointment_time
                                            )}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Appointment ID</span>
                                        <strong>
                                            #{appointment.appointment_id}
                                        </strong>
                                    </div>

                                </div>

                                <p className="appointment-reason">
                                    <strong>Reason: </strong>
                                    {appointment.reason}
                                </p>

                                {canModify(appointment) && (
                                    <div className="appointment-actions">

                                        <button
                                            className="appointment-secondary-btn"
                                            disabled={submitting}
                                            onClick={() =>
                                                handleReschedule(appointment)
                                            }
                                        >
                                            Reschedule
                                        </button>

                                        <button
                                            className="appointment-cancel-btn"
                                            disabled={submitting}
                                            onClick={() =>
                                                handleCancel(
                                                    appointment.appointment_id
                                                )
                                            }
                                        >
                                            Cancel Appointment
                                        </button>

                                    </div>
                                )}

                            </div>
                        ))}

                    </div>
                )}

            </section>

        </div>
    );
}

export default AppointmentBooking;
