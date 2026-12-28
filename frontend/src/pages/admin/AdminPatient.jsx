
import { useState, useEffect } from "react";
import api from "../../services/api";
import "./AdminPatient.css";

const initialAppointment = {
    patient_id: "",
    doctor_id: "",
    appointment_date: "",
    appointment_time: "",
    appointment_type: "",
    reason: ""
};

function AdminPatient() {

    const [patients, setPatients] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [availableSlots, setAvailableSlots] = useState([]);

    const [loading, setLoading] = useState(true);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [appointment, setAppointment] = useState(
        initialAppointment
    );

    const now = new Date();

    const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
    ].join("-");

    // Fetch patients and doctors
    useEffect(() => {

        const fetchData = async () => {
            try {

                const [patientResponse, doctorResponse] =
                    await Promise.all([
                        api.get("/patients"),
                        api.get("/doctors")
                    ]);

                setPatients(patientResponse.data.patients || []);
                setDoctors(doctorResponse.data.doctors || []);

            } catch (error) {

                console.error("Fetch Error:", error);
                setError("Unable to fetch patient or doctor details");

            } finally {

                setLoading(false);

            }
        };

        fetchData();

    }, []);

    // Handle form changes
    const handleChange = (e) => {

        const { name, value } = e.target;

        setError("");
        setSuccess("");

        const resetSlots =
            name === "doctor_id" ||
            name === "appointment_date";

        if (resetSlots) {
            setAvailableSlots([]);
        }

        setAppointment((prev) => ({
            ...prev,
            [name]: value,
            ...(resetSlots ? { appointment_time: "" } : {})
        }));

    };

    // Fetch available slots
    useEffect(() => {

        let active = true;

        setAvailableSlots([]);
        setLoadingSlots(false);

        if (
            !appointment.doctor_id ||
            !appointment.appointment_date
        ) {
            return;
        }

        const fetchSlots = async () => {

            setLoadingSlots(true);

            try {

                const response = await api.get(
                    `/available-slots/${appointment.doctor_id}/${appointment.appointment_date}`
                );

                if (active) {
                    setAvailableSlots(
                        response.data.available_slots || []
                    );
                }

            } catch (error) {

                if (active) {
                    console.error("Slot Fetch Error:", error);
                    setError("Unable to fetch available slots");
                }

            } finally {

                if (active) {
                    setLoadingSlots(false);
                }

            }

        };

        fetchSlots();

        return () => {
            active = false;
        };

    }, [appointment.doctor_id, appointment.appointment_date]);

    // Format time into AM / PM
    const formatTime = (time) => {

        const [hours, minutes] = time.split(":");
        const hour = Number(hours);
        const period = hour >= 12 ? "PM" : "AM";

        return `${hour % 12 || 12}:${minutes} ${period}`;

    };

    // Submit appointment
    const handleSubmit = async (e) => {

        e.preventDefault();

        if (submitting) return;

        setError("");
        setSuccess("");

        if (!availableSlots.includes(appointment.appointment_time)) {
            setError("Please select an available time slot.");
            return;
        }

        if (!appointment.reason.trim()) {
            setError("Please enter a reason for the appointment.");
            return;
        }

        setSubmitting(true);

        try {

            const response = await api.post("/appointments", {
                ...appointment,
                patient_id: Number(appointment.patient_id),
                doctor_id: Number(appointment.doctor_id),
                reason: appointment.reason.trim()
            });

            setSuccess(
                response.data.message ||
                "Appointment booked successfully!"
            );

            setAppointment(initialAppointment);
            setAvailableSlots([]);

        } catch (error) {

            console.error("Appointment Booking Error:", error);

            const detail = error.response?.data?.detail;

            setError(
                typeof detail === "string"
                    ? detail
                    : "Unable to book appointment"
            );

        } finally {

            setSubmitting(false);

        }

    };

    return (

        <div className="admin-patient-page">

            <div className="admin-patient-header">
                <h1>Book Appointment for Patient</h1>
                <p>
                    Schedule an appointment on behalf of a registered patient.
                </p>
            </div>

            {error && (
                <div className="admin-patient-error" role="alert">
                    {error}
                </div>
            )}

            {success && (
                <div className="admin-patient-success" role="status">
                    {success}
                </div>
            )}

            {loading ? (

                <p>Loading patients and doctors...</p>

            ) : (

                <form
                    className="admin-patient-form"
                    onSubmit={handleSubmit}
                >

                    <fieldset disabled={submitting}>

                        <div className="admin-patient-grid">

                            {/* Patient Selection */}
                            <div className="admin-patient-field">

                                <label htmlFor="patient_id">
                                    Select Patient
                                </label>

                                <select
                                    id="patient_id"
                                    name="patient_id"
                                    value={appointment.patient_id}
                                    onChange={handleChange}
                                    required
                                >

                                    <option value="">
                                        Select a Patient
                                    </option>

                                    {patients.map((patient) => (
                                        <option
                                            key={patient.patient_id}
                                            value={patient.patient_id}
                                        >
                                            {patient.patient_id} - {patient.full_name}
                                        </option>
                                    ))}

                                </select>

                            </div>

                            {/* Doctor Selection */}
                            <div className="admin-patient-field">

                                <label htmlFor="doctor_id">
                                    Select Doctor
                                </label>

                                <select
                                    id="doctor_id"
                                    name="doctor_id"
                                    value={appointment.doctor_id}
                                    onChange={handleChange}
                                    required
                                >

                                    <option value="">
                                        Select a Doctor
                                    </option>

                                    {doctors.map((doctor) => (
                                        <option
                                            key={doctor.doctor_id}
                                            value={doctor.doctor_id}
                                        >
                                            {doctor.full_name} - {doctor.specialization}
                                        </option>
                                    ))}

                                </select>

                            </div>

                            {/* Appointment Date */}
                            <div className="admin-patient-field">

                                <label htmlFor="appointment_date">
                                    Appointment Date
                                </label>

                                <input
                                    id="appointment_date"
                                    type="date"
                                    name="appointment_date"
                                    min={today}
                                    value={appointment.appointment_date}
                                    onChange={handleChange}
                                    required
                                />

                            </div>

                            {/* Appointment Type */}
                            <div className="admin-patient-field">

                                <label htmlFor="appointment_type">
                                    Appointment Type
                                </label>

                                <select
                                    id="appointment_type"
                                    name="appointment_type"
                                    value={appointment.appointment_type}
                                    onChange={handleChange}
                                    required
                                >

                                    <option value="">
                                        Select Appointment Type
                                    </option>

                                    <option value="General Consultation">
                                        General Consultation
                                    </option>

                                    <option value="Follow-up">
                                        Follow-up
                                    </option>

                                    <option value="Emergency">
                                        Emergency
                                    </option>

                                </select>

                            </div>

                        </div>

                        {/* Available Time Slots */}
                        <div className="admin-patient-field">

                            <label>Available Time Slots</label>

                            {!appointment.doctor_id ||
                            !appointment.appointment_date ? (

                                <div className="admin-patient-hint">
                                    Select a doctor and appointment date
                                    to view available slots.
                                </div>

                            ) : loadingSlots ? (

                                <div className="admin-patient-hint">
                                    Loading available slots...
                                </div>

                            ) : availableSlots.length === 0 ? (

                                <div className="admin-patient-hint">
                                    No available slots for this date.
                                </div>

                            ) : (

                                <div className="admin-patient-slots">

                                    {availableSlots.map((slot) => (

                                        <button
                                            type="button"
                                            key={slot}
                                            aria-pressed={
                                                appointment.appointment_time === slot
                                            }
                                            className={
                                                appointment.appointment_time === slot
                                                    ? "admin-patient-slot selected"
                                                    : "admin-patient-slot"
                                            }
                                            onClick={() => {

                                                setError("");

                                                setAppointment((prev) => ({
                                                    ...prev,
                                                    appointment_time: slot
                                                }));

                                            }}
                                        >
                                            {formatTime(slot)}
                                        </button>

                                    ))}

                                </div>

                            )}

                        </div>

                        {/* Reason */}
                        <div className="admin-patient-field">

                            <label htmlFor="reason">
                                Reason for Appointment
                            </label>

                            <textarea
                                id="reason"
                                name="reason"
                                value={appointment.reason}
                                onChange={handleChange}
                                placeholder="Enter reason for appointment..."
                                rows="4"
                                required
                            />

                        </div>

                        <button
                            type="submit"
                            className="admin-patient-submit"
                            disabled={
                                submitting ||
                                loadingSlots ||
                                !appointment.appointment_time
                            }
                        >

                            {submitting
                                ? "Booking Appointment..."
                                : "Book Appointment"}

                        </button>

                    </fieldset>

                </form>

            )}

        </div>

    );

}

export default AdminPatient;
