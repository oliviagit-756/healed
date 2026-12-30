import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import AIBubble from "../../components/AIBubble";
import "./AppointmentBooking.css";

const emptyForm = {
    doctor_id: "",
    appointment_date: "",
    appointment_time: "",
    appointment_type: "Consultation",
    reason: ""
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const TYPES = [
    { value: "Consultation", title: "Consultation", description: "Discuss a health concern", icon: "＋" },
    { value: "Follow-up", title: "Follow-up", description: "Review an earlier visit", icon: "↻" },
    { value: "General Checkup", title: "General checkup", description: "Routine health visit", icon: "♡" }
];

const TABS = [
    { key: "upcoming", label: "Upcoming" },
    { key: "completed", label: "Completed" },
    { key: "cancelled", label: "Cancelled" }
];

function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseDate(value) {
    if (!value) return null;
    const parts = String(value).slice(0, 10).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatTime(value) {
    if (!value) return "Time unavailable";
    const [hours, minutes] = String(value).split(":");
    const hour = Number(hours);
    return `${hour % 12 || 12}:${minutes || "00"} ${hour >= 12 ? "PM" : "AM"}`;
}

function getToday() {
    return dateKey(new Date());
}

function DateStack({ value }) {
    const date = parseDate(value);
    return (
        <div className="date-stack">
            <strong>{date ? date.getDate() : "--"}</strong>
            <b>{date ? date.toLocaleDateString("en-IN", { month: "short" }) : "---"}</b>
            <span>{date ? date.getFullYear() : "----"}</span>
        </div>
    );
}

function StepHeading({ number, title, text }) {
    return (
        <div className="step-heading">
            <span className="step-number">{number}</span>
            <div>
                <h3>{title}</h3>
                <p>{text}</p>
            </div>
        </div>
    );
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
    const [activeTab, setActiveTab] = useState("upcoming");
    const [calendarMonth, setCalendarMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });

    const selectedDoctor = doctors.find(
        doctor => String(doctor.doctor_id) === String(formData.doctor_id)
    );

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
                setError(err.response?.data?.detail || "Unable to load appointment details.");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    useEffect(() => {
        let active = true;
        setSlots([]);

        if (!formData.doctor_id || !formData.appointment_date) {
            setLoadingSlots(false);
            return undefined;
        }

        const fetchSlots = async () => {
            setLoadingSlots(true);
            setError("");
            try {
                const response = await api.get(
                    `/available-slots/${formData.doctor_id}/${formData.appointment_date}`
                );
                if (active) setSlots(response.data.available_slots || []);
            } catch (err) {
                if (active) {
                    setSlots([]);
                    setError(err.response?.data?.detail || "Unable to load available time slots.");
                }
            } finally {
                if (active) setLoadingSlots(false);
            }
        };

        fetchSlots();
        return () => { active = false; };
    }, [formData.doctor_id, formData.appointment_date]);

    const calendarDays = useMemo(() => {
        const year = calendarMonth.getFullYear();
        const month = calendarMonth.getMonth();
        const mondayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;

        return Array.from({ length: totalCells }, (_, index) => {
            const date = new Date(year, month, index - mondayOffset + 1);
            return {
                key: dateKey(date),
                inMonth: date.getMonth() === month,
                day: date.getDate()
            };
        });
    }, [calendarMonth]);

    const groupedSlots = useMemo(() => {
        const groups = { Morning: [], Afternoon: [], Evening: [] };
        slots.forEach(slot => {
            const hour = Number(String(slot).split(":")[0]);
            if (hour < 12) groups.Morning.push(slot);
            else if (hour < 17) groups.Afternoon.push(slot);
            else groups.Evening.push(slot);
        });
        return groups;
    }, [slots]);

    const clearMessages = () => {
        setError("");
        setSuccess("");
    };

    const updateForm = (changes) => setFormData(prev => ({ ...prev, ...changes }));

    const handleDoctorSelect = (doctor) => {
        clearMessages();
        updateForm({ doctor_id: String(doctor.doctor_id), appointment_date: "", appointment_time: "" });
        setSlots([]);
    };

    const handleDateSelect = (date) => {
        if (date < getToday()) return;
        clearMessages();
        updateForm({ appointment_date: date, appointment_time: "" });
    };

    const handleMonthChange = (direction) => {
        setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + direction, 1));
    };

    const handleTimeSelect = (slot) => {
        updateForm({ appointment_time: slot });
        clearMessages();
    };

    const resetForm = () => {
        setFormData({ ...emptyForm });
        setRescheduleId(null);
        setSlots([]);
        clearMessages();
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        clearMessages();

        if (!formData.doctor_id) {
            setError("Please select a doctor.");
            return;
        }
        if (!formData.appointment_date || !formData.appointment_time) {
            setError("Please select an appointment date and time.");
            return;
        }
        if (rescheduleId === null && !formData.reason.trim()) {
            setError("Please enter the reason for your appointment.");
            return;
        }

        setSubmitting(true);
        try {
            let response;
            if (rescheduleId !== null) {
                response = await api.patch(`/patient/appointments/${rescheduleId}/reschedule`, {
                    appointment_date: formData.appointment_date,
                    appointment_time: formData.appointment_time
                });
            } else {
                response = await api.post("/patient/appointments", {
                    ...formData,
                    doctor_id: Number(formData.doctor_id)
                });
            }
            setSuccess(response.data.message || "Appointment saved successfully.");
            resetForm();
            await fetchAppointments();
        } catch (err) {
            setError(err.response?.data?.detail || "Unable to save appointment.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleReschedule = (appointment) => {
        clearMessages();
        setRescheduleId(appointment.appointment_id);
        setFormData({
            doctor_id: String(appointment.doctor_id),
            appointment_date: "",
            appointment_time: "",
            appointment_type: appointment.appointment_type || "Consultation",
            reason: appointment.reason || ""
        });
        setCalendarMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleCancel = async (appointmentId) => {
        const confirmed = window.confirm("Are you sure you want to cancel this appointment?");
        if (!confirmed) return;

        clearMessages();
        setSubmitting(true);
        try {
            const response = await api.patch(`/patient/appointments/${appointmentId}/cancel`);
            setSuccess(response.data.message || "Appointment cancelled.");
            if (rescheduleId === appointmentId) resetForm();
            await fetchAppointments();
        } catch (err) {
            setError(err.response?.data?.detail || "Unable to cancel appointment.");
        } finally {
            setSubmitting(false);
        }
    };

    const canModify = (appointment) => {
        const appointmentDate = parseDate(appointment.appointment_date);
        if (!appointmentDate) return false;
        const [hours, minutes] = String(appointment.appointment_time || "00:00")
            .split(":")
            .map(Number);
        appointmentDate.setHours(hours || 0, minutes || 0, 0, 0);
        return (
            ["Pending", "Accepted", "Confirmed"].includes(appointment.status) &&
            appointmentDate > new Date()
        );
    };

    const today = getToday();

    const inTab = (appointment, tab) => {
        if (tab === "upcoming") {
            const date = parseDate(appointment.appointment_date);
            return date && dateKey(date) >= today &&
                !["Completed", "Cancelled", "Rejected"].includes(appointment.status);
        }
        if (tab === "completed") return appointment.status === "Completed";
        return ["Cancelled", "Rejected"].includes(appointment.status);
    };

    const filteredAppointments = appointments.filter(item => inTab(item, activeTab));
    const specialty = selectedDoctor?.specialization || selectedDoctor?.department || "Doctor";
    const isFirstMonth = calendarMonth <=
        new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    if (loading) {
        return (
            <div className="appointment-loading">
                <div className="appointment-spinner" />
                <p>Loading your appointments...</p>
            </div>
        );
    }

    return (
        <div className="appointment-page">
            <header className="appointment-header">
                <h1>{rescheduleId !== null ? "Reschedule Appointment" : "Book an Appointment"}</h1>
                <p>Follow the steps below to reserve your visit.</p>
                {rescheduleId !== null && (
                    <button type="button" className="discard-button" onClick={resetForm}>
                        Discard changes
                    </button>
                )}
            </header>

            <div className="appointment-sheet">
                {error && <div className="appointment-alert error">{error}</div>}
                {success && <div className="appointment-alert success">{success}</div>}

                <section className="booking-step">
                    <StepHeading number="1" title="Choose your doctor" text="Select the specialist you would like to consult." />
                    <div className="doctor-selection">
                        {doctors.map(doctor => {
                            const selected = String(doctor.doctor_id) === String(formData.doctor_id);
                            return (
                                <button
                                    type="button"
                                    key={doctor.doctor_id}
                                    className={`doctor-choice ${selected ? "selected" : ""}`}
                                    onClick={() => handleDoctorSelect(doctor)}
                                    disabled={rescheduleId !== null || submitting}
                                >
                                    <span className="doctor-avatar">
                                        {(doctor.full_name || "D").replace(/^Dr\.?\s*/i, "").charAt(0).toUpperCase()}
                                    </span>
                                    <span className="doctor-choice-info">
                                        <strong>{doctor.full_name}</strong>
                                        <small>{doctor.specialization || doctor.department || "Medical Specialist"}</small>
                                    </span>
                                    <span className="doctor-check">{selected ? "✓" : "+"}</span>
                                </button>
                            );
                        })}
                    </div>
                    {doctors.length === 0 && <p>No doctors are available at the moment.</p>}
                </section>

                <section className="booking-step">
                    <StepHeading
                        number="2"
                        title="Select Date"
                        text={selectedDoctor
                            ? `Choose a date for your visit with ${selectedDoctor.full_name}.`
                            : "Select a doctor first to view the calendar."}
                    />
                    <div className={`calendar-card ${!selectedDoctor ? "locked" : ""}`}>
                        <div className="calendar-top">
                            <div>
                                <strong>
                                    {calendarMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                                </strong>
                                <small>Choose your preferred day</small>
                            </div>
                            <div className="calendar-navigation">
                                <button type="button" aria-label="Previous month" onClick={() => handleMonthChange(-1)} disabled={!selectedDoctor || isFirstMonth}>‹</button>
                                <button type="button" aria-label="Next month" onClick={() => handleMonthChange(1)} disabled={!selectedDoctor}>›</button>
                            </div>
                        </div>

                        <div className="calendar-grid weekday-row">
                            {WEEKDAYS.map(day => <span key={day}>{day}</span>)}
                        </div>

                        <div className="calendar-grid">
                            {calendarDays.map(item => {
                                const isPast = item.key < today;
                                return (
                                    <button
                                        type="button"
                                        key={item.key}
                                        className={[
                                            "calendar-date",
                                            !item.inMonth ? "outside-month" : "",
                                            item.key === today ? "today-date" : "",
                                            item.key === formData.appointment_date ? "selected-date" : ""
                                        ].join(" ")}
                                        disabled={!selectedDoctor || isPast || !item.inMonth}
                                        onClick={() => handleDateSelect(item.key)}
                                    >
                                        {item.day}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="calendar-legend">
                            <span><i className="legend-today" /> Today</span>
                            <span><i className="legend-selected" /> Selected</span>
                        </div>
                    </div>
                </section>

                <section className="booking-step">
                    <StepHeading number="3" title="Time Slot" text="Available slots are displayed based on the selected doctor's schedule." />
                    {!selectedDoctor ? (
                        <p className="slot-placeholder">Select a doctor to continue.</p>
                    ) : !formData.appointment_date ? (
                        <p className="slot-placeholder">Select a date on the calendar to view available time slots.</p>
                    ) : loadingSlots ? (
                        <p className="slot-placeholder">Checking available time slots...</p>
                    ) : slots.length === 0 ? (
                        <p className="slot-placeholder">No available slots for this date. Please choose another date.</p>
                    ) : (
                        Object.entries(groupedSlots).map(([period, periodSlots]) =>
                            periodSlots.length > 0 && (
                                <div className="time-period" key={period}>
                                    <h4>{period}</h4>
                                    <div className="time-slot-grid">
                                        {periodSlots.map(slot => (
                                            <button
                                                type="button"
                                                key={slot}
                                                className={`time-slot ${formData.appointment_time === slot ? "selected" : ""}`}
                                                onClick={() => handleTimeSelect(slot)}
                                            >
                                                {formatTime(slot)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )
                        )
                    )}
                </section>

                <form className="booking-step" onSubmit={handleSubmit}>
                    <StepHeading number="4" title="Appointment Details" text="Tell us a little about the purpose of your visit." />

                    {rescheduleId === null && (
                        <>
                            <div className="appointment-type-grid">
                                {TYPES.map(type => (
                                    <button
                                        type="button"
                                        key={type.value}
                                        className={`appointment-type-card ${formData.appointment_type === type.value ? "selected" : ""}`}
                                        onClick={() => updateForm({ appointment_type: type.value })}
                                    >
                                        <span className="type-icon">{type.icon}</span>
                                        <strong>{type.title}</strong>
                                        <small>{type.description}</small>
                                    </button>
                                ))}
                            </div>
                            <label className="reason-label" htmlFor="appointment-reason">Reason for appointment</label>
                            <textarea
                                id="appointment-reason"
                                className="reason-input"
                                value={formData.reason}
                                onChange={event => updateForm({ reason: event.target.value })}
                                placeholder="Briefly describe the reason for your visit..."
                                rows={3}
                                required
                            />
                        </>
                    )}

                    <div className="booking-confirmation">
                        <DateStack value={formData.appointment_date} />
                        <strong className="confirmation-time">
                            {formData.appointment_time ? formatTime(formData.appointment_time) : "--:--"}
                        </strong>
                        <strong className="confirmation-doctor">
                            {selectedDoctor
                                ? <>{selectedDoctor.full_name},<br />{specialty}</>
                                : "Select a doctor, date and time"}
                        </strong>
                        <button
                            type="submit"
                            className="confirm-button"
                            disabled={
                                submitting || loadingSlots || !formData.doctor_id ||
                                !formData.appointment_date || !formData.appointment_time
                            }
                        >
                            {submitting
                                ? "Please wait..."
                                : rescheduleId !== null ? "Confirm New Time" : "Confirm Appointment"}
                        </button>
                    </div>
                </form>

                <section className="my-appointments-section">
                    <h2>My Appointments</h2>
                    <p>Keep track of your visits and appointment history.</p>

                    <div className="appointment-tabs">
                        {TABS.map(tab => (
                            <button
                                type="button"
                                key={tab.key}
                                className={activeTab === tab.key ? "active" : ""}
                                onClick={() => setActiveTab(tab.key)}
                            >
                                {tab.label}
                                <span>{appointments.filter(item => inTab(item, tab.key)).length}</span>
                            </button>
                        ))}
                    </div>

                    {filteredAppointments.length === 0 ? (
                        <p className="appointments-empty">
                            No {activeTab} appointments.{" "}
                            {activeTab === "upcoming"
                                ? "Your upcoming bookings will appear here."
                                : "Your appointment history will appear here."}
                        </p>
                    ) : (
                        filteredAppointments.map(appointment => (
                            <article className="history-appointment-card" key={appointment.appointment_id}>
                                <DateStack value={appointment.appointment_date} />
                                <div className="history-appointment-info">
                                    <h3>{appointment.doctor_name || "Doctor"}</h3>
                                    <h4>{appointment.department || appointment.specialization || appointment.appointment_type}</h4>
                                    <span>{formatTime(appointment.appointment_time)}</span>
                                    {appointment.reason && <p>{appointment.reason}</p>}
                                </div>
                                {canModify(appointment) && (
                                    <div className="history-actions">
                                        <button type="button" className="history-reschedule" disabled={submitting} onClick={() => handleReschedule(appointment)}>
                                            Reschedule
                                        </button>
                                        <button type="button" className="history-cancel" disabled={submitting} onClick={() => handleCancel(appointment.appointment_id)}>
                                            Cancel
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))
                    )}
                </section>
            </div>

            <AIBubble />
        </div>
    );
}

export default AppointmentBooking;