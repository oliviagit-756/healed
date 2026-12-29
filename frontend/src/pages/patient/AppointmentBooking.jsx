
import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./AppointmentBooking.css";

const emptyForm = {
    doctor_id: "",
    appointment_date: "",
    appointment_time: "",
    appointment_type: "Consultation",
    reason: ""
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseDate(value) {
    if (!value) return null;
    const parts = String(value).slice(0, 10).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatDate(value) {
    const date = parseDate(value);
    if (!date) return "Date unavailable";
    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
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

                if (active) {
                    setSlots(response.data.available_slots || []);
                }
            } catch (err) {
                if (active) {
                    setSlots([]);
                    setError(
                        err.response?.data?.detail ||
                        "Unable to load available time slots."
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

    const calendarDays = useMemo(() => {
        const year = calendarMonth.getFullYear();
        const month = calendarMonth.getMonth();
        const firstDay = new Date(year, month, 1);
        const mondayOffset = (firstDay.getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;

        return Array.from({ length: totalCells }, (_, index) => {
            const dayNumber = index - mondayOffset + 1;
            const date = new Date(year, month, dayNumber);

            return {
                date,
                key: dateKey(date),
                inMonth: date.getMonth() === month,
                day: date.getDate()
            };
        });
    }, [calendarMonth]);

    const groupedSlots = useMemo(() => {
        const groups = {
            Morning: [],
            Afternoon: [],
            Evening: []
        };

        slots.forEach(slot => {
            const hour = Number(String(slot).split(":")[0]);

            if (hour < 12) groups.Morning.push(slot);
            else if (hour < 17) groups.Afternoon.push(slot);
            else groups.Evening.push(slot);
        });

        return groups;
    }, [slots]);

    const handleDoctorSelect = (doctor) => {
        setError("");
        setSuccess("");
        setFormData(prev => ({
            ...prev,
            doctor_id: String(doctor.doctor_id),
            appointment_date: "",
            appointment_time: ""
        }));
        setSlots([]);
    };

    const handleDateSelect = (date) => {
        if (date < getToday()) return;

        setError("");
        setSuccess("");
        setFormData(prev => ({
            ...prev,
            appointment_date: date,
            appointment_time: ""
        }));
    };

    const handleMonthChange = (direction) => {
        setCalendarMonth(prev =>
            new Date(
                prev.getFullYear(),
                prev.getMonth() + direction,
                1
            )
        );
    };

    const handleTimeSelect = (slot) => {
        setFormData(prev => ({
            ...prev,
            appointment_time: slot
        }));
        setError("");
        setSuccess("");
    };

    const handleReasonChange = (event) => {
        setFormData(prev => ({
            ...prev,
            reason: event.target.value
        }));
    };

    const handleTypeSelect = (type) => {
        setFormData(prev => ({
            ...prev,
            appointment_type: type
        }));
    };

    const resetForm = () => {
        setFormData({ ...emptyForm });
        setRescheduleId(null);
        setSlots([]);
        setError("");
        setSuccess("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");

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
                response = await api.patch(
                    `/patient/appointments/${rescheduleId}/reschedule`,
                    {
                        appointment_date: formData.appointment_date,
                        appointment_time: formData.appointment_time
                    }
                );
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
            appointment_type: appointment.appointment_type || "Consultation",
            reason: appointment.reason || ""
        });

        setCalendarMonth(new Date(
            new Date().getFullYear(),
            new Date().getMonth(),
            1
        ));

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

            setSuccess(response.data.message || "Appointment cancelled.");
            if (rescheduleId === appointmentId) resetForm();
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

    const filteredAppointments = appointments.filter(appointment => {
        const date = parseDate(appointment.appointment_date);
        const isUpcoming = date && dateKey(date) >= today &&
            !["Completed", "Cancelled", "Rejected"].includes(appointment.status);

        if (activeTab === "upcoming") return isUpcoming;
        if (activeTab === "completed") return appointment.status === "Completed";
        return ["Cancelled", "Rejected"].includes(appointment.status);
    });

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
                <div>
                    <h1>Appointments</h1>
                    <p>Choose your doctor, date and preferred time.</p>
                </div>
              
            </header>

            {error && <div className="appointment-alert error">{error}</div>}
            {success && <div className="appointment-alert success">{success}</div>}

            <section className="booking-panel">
                <div className="booking-panel-heading">
                    <div>
                        <h2>
                            {rescheduleId ? "Reschedule appointment" : "Book an appointment"}
                        </h2>
                        <p>Follow the steps below to reserve your visit.</p>
                    </div>
                    {rescheduleId && (
                        <button className="text-button" type="button" onClick={resetForm}>
                            Discard changes
                        </button>
                    )}
                </div>

                <div className="booking-step">
                    <div className="step-heading">
                        <span className="step-number">1</span>
                        <div>
                            <h3>Choose your doctor</h3>
                            <p>Select the specialist you would like to consult.</p>
                        </div>
                    </div>

                    <div className="doctor-selection">
                        {doctors.map(doctor => {
                            const selected =
                                String(doctor.doctor_id) === String(formData.doctor_id);

                            return (
                                <button
                                    type="button"
                                    key={doctor.doctor_id}
                                    className={`doctor-choice ${selected ? "selected" : ""}`}
                                    onClick={() => handleDoctorSelect(doctor)}
                                    disabled={rescheduleId !== null || submitting}
                                >
                                    <span className="doctor-avatar">
                                        {(doctor.full_name || "D")
                                            .replace(/^Dr\.?\s*/i, "")
                                            .charAt(0)
                                            .toUpperCase()}
                                    </span>
                                    <span className="doctor-choice-info">
                                        <strong>{doctor.full_name}</strong>
                                        <small>
                                            {doctor.specialization || doctor.department || "Medical Specialist"}
                                        </small>
                                    </span>
                                    <span className="doctor-check">
                                        {selected ? "✓" : "+"}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {doctors.length === 0 && (
                        <p className="calendar-hint">No doctors are available at the moment.</p>
                    )}
                </div>

                <div className="booking-divider" />

                <div className="booking-step">
                    <div className="step-heading">
                        <span className="step-number">2</span>
                        <div>
                            <h3>Select a date</h3>
                            <p>
                                {selectedDoctor
                                    ? `Choose a date for your visit with ${selectedDoctor.full_name}.`
                                    : "Select a doctor first to view the calendar."}
                            </p>
                        </div>
                    </div>

                    <div className={`calendar-layout ${!selectedDoctor ? "locked" : ""}`}>
                        <div className="calendar-card">
                            <div className="calendar-top">
                                <div>
                                    <strong>
                                        {calendarMonth.toLocaleDateString("en-IN", {
                                            month: "long",
                                            year: "numeric"
                                        })}
                                    </strong>
                                    <small>Choose your preferred day</small>
                                </div>
                                <div className="calendar-navigation">
                                    <button
                                        type="button"
                                        aria-label="Previous month"
                                        onClick={() => handleMonthChange(-1)}
                                        disabled={
                                            !selectedDoctor ||
                                            new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1) <=
                                            new Date(new Date().getFullYear(), new Date().getMonth(), 1)
                                        }
                                    >
                                        ‹
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Next month"
                                        onClick={() => handleMonthChange(1)}
                                        disabled={!selectedDoctor}
                                    >
                                        ›
                                    </button>
                                </div>
                            </div>

                            <div className="calendar-grid weekday-row">
                                {WEEKDAYS.map(day => (
                                    <span key={day}>{day}</span>
                                ))}
                            </div>

                            <div className="calendar-grid date-grid">
                                {calendarDays.map(item => {
                                    const isPast = item.key < today;
                                    const isToday = item.key === today;
                                    const isSelected =
                                        item.key === formData.appointment_date;

                                    return (
                                        <button
                                            type="button"
                                            key={item.key}
                                            className={[
                                                "calendar-date",
                                                !item.inMonth ? "outside-month" : "",
                                                isPast ? "past-date" : "",
                                                isToday ? "today-date" : "",
                                                isSelected ? "selected-date" : ""
                                            ].join(" ")}
                                            disabled={!selectedDoctor || isPast || !item.inMonth}
                                            onClick={() => handleDateSelect(item.key)}
                                        >
                                            {item.day}
                                            {isToday && <i />}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="calendar-legend">
                                <span><i className="legend-today" /> Today</span>
                                <span><i className="legend-selected" /> Selected</span>
                            </div>
                        </div>

                        
                    </div>
                </div>

                <div className="booking-divider" />

                <div className="booking-step">
                    <div className="step-heading">
                        <span className="step-number">3</span>
                        <div>
                            <h3>Choose a time slot</h3>
                            <p>Available slots are displayed based on the selected doctor's schedule.</p>
                        </div>
                    </div>

                    {!selectedDoctor ? (
                        <div className="slot-placeholder">
                            Select a doctor to continue.
                        </div>
                    ) : !formData.appointment_date ? (
                        <div className="slot-placeholder">
                            <span>◷</span>
                            Select a date on the calendar to view available time slots.
                        </div>
                    ) : loadingSlots ? (
                        <div className="slot-placeholder">
                            <div className="appointment-spinner small" />
                            Checking available time slots...
                        </div>
                    ) : slots.length === 0 ? (
                        <div className="slot-placeholder">
                            <span>◷</span>
                            No available slots for this date. Please choose another date.
                        </div>
                    ) : (
                        <div className="time-slot-groups">
                            {Object.entries(groupedSlots).map(([period, periodSlots]) =>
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
                            )}
                        </div>
                    )}
                </div>

                <div className="booking-divider" />

                <form onSubmit={handleSubmit}>
                    <div className="booking-step">
                        <div className="step-heading">
                            <span className="step-number">4</span>
                            <div>
                                <h3>Appointment details</h3>
                                <p>Tell us a little about the purpose of your visit.</p>
                            </div>
                        </div>

                        {rescheduleId === null && (
                            <>
                                <div className="appointment-type-grid">
                                    {[
                                        { value: "Consultation", title: "Consultation", description: "Discuss a health concern", icon: "＋" },
                                        { value: "Follow-up", title: "Follow-up", description: "Review an earlier visit", icon: "↻" },
                                        { value: "General Checkup", title: "General checkup", description: "Routine health visit", icon: "♡" }
                                    ].map(type => (
                                        <button
                                            type="button"
                                            key={type.value}
                                            className={`appointment-type-card ${formData.appointment_type === type.value ? "selected" : ""}`}
                                            onClick={() => handleTypeSelect(type.value)}
                                        >
                                            <span className="type-icon">{type.icon}</span>
                                            <strong>{type.title}</strong>
                                            <small>{type.description}</small>
                                        </button>
                                    ))}
                                </div>

                                <label className="reason-label" htmlFor="appointment-reason">
                                    Reason for appointment
                                </label>
                                <textarea
                                    id="appointment-reason"
                                    className="reason-input"
                                    value={formData.reason}
                                    onChange={handleReasonChange}
                                    placeholder="Briefly describe the reason for your visit..."
                                    rows={3}
                                    required
                                />
                            </>
                        )}

                        <div className="booking-confirmation">
                            <div className="confirmation-summary">
                                <span className="confirmation-icon">✓</span>
                                <div>
                                    <strong>
                                        {formData.appointment_time
                                            ? `${formatDate(formData.appointment_date)} · ${formatTime(formData.appointment_time)}`
                                            : "Your appointment summary"}
                                    </strong>
                                    <small>
                                        {selectedDoctor
                                            ? `${selectedDoctor.full_name} · ${selectedDoctor.specialization || selectedDoctor.department || "Doctor"}`
                                            : "Select a doctor, date and time"}
                                    </small>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="appointment-primary-btn"
                                disabled={
                                    submitting ||
                                    loadingSlots ||
                                    !formData.doctor_id ||
                                    !formData.appointment_date ||
                                    !formData.appointment_time
                                }
                            >
                                {submitting
                                    ? "Please wait..."
                                    : rescheduleId !== null
                                        ? "Confirm new time"
                                        : "Confirm appointment"}
                                <span>→</span>
                            </button>
                        </div>
                    </div>
                </form>
            </section>

            <section className="my-appointments-section">
                <div className="my-appointments-heading">
                    <div>
                        <h2>My appointments</h2>
                        <p>Keep track of your visits and appointment history.</p>
                    </div>
                    <span className="appointment-count">
                        {appointments.length} total
                    </span>
                </div>

                <div className="appointment-tabs">
                    {[
                        { key: "upcoming", label: "Upcoming" },
                        { key: "completed", label: "Completed" },
                        { key: "cancelled", label: "Cancelled" }
                    ].map(tab => (
                        <button
                            type="button"
                            key={tab.key}
                            className={activeTab === tab.key ? "active" : ""}
                            onClick={() => setActiveTab(tab.key)}
                        >
                            {tab.label}
                            <span>
                                {appointments.filter(appointment => {
                                    const date = parseDate(appointment.appointment_date);
                                    const upcoming = date && dateKey(date) >= today &&
                                        !["Completed", "Cancelled", "Rejected"].includes(appointment.status);
                                    if (tab.key === "upcoming") return upcoming;
                                    if (tab.key === "completed") return appointment.status === "Completed";
                                    return ["Cancelled", "Rejected"].includes(appointment.status);
                                }).length}
                            </span>
                        </button>
                    ))}
                </div>

                {filteredAppointments.length === 0 ? (
                    <div className="appointments-empty">
                        <span>▦</span>
                        <h3>No {activeTab} appointments</h3>
                        <p>
                            {activeTab === "upcoming"
                                ? "Your upcoming bookings will appear here."
                                : "Your appointment history will appear here."}
                        </p>
                    </div>
                ) : (
                    <div className="appointment-history-list">
                        {filteredAppointments.map(appointment => (
                            <article className="history-appointment-card" key={appointment.appointment_id}>
                                <div className="history-date">
                                    <strong>
                                        {parseDate(appointment.appointment_date)?.getDate() || "--"}
                                    </strong>
                                    <span>
                                        {parseDate(appointment.appointment_date)?.toLocaleDateString("en-IN", { month: "short" }) || ""}
                                    </span>
                                </div>

                                <div className="history-appointment-info">
                                    <h3>{appointment.doctor_name || "Doctor"}</h3>
                                    <p>{appointment.department || appointment.specialization || appointment.appointment_type}</p>
                                    <div className="history-meta">
                                        <span>◷ {formatTime(appointment.appointment_time)}</span>
                                        <span>#{appointment.appointment_id}</span>
                                    </div>
                                    {appointment.reason && (
                                        <p className="history-reason">{appointment.reason}</p>
                                    )}
                                </div>

                                <div className="history-actions">
    {canModify(appointment) && (
        <div className="history-action-buttons">
            <button
                type="button"
                className="history-reschedule"
                disabled={submitting}
                onClick={() => handleReschedule(appointment)}
            >
                Reschedule
            </button>

            <button
                type="button"
                className="history-cancel"
                disabled={submitting}
                onClick={() => handleCancel(appointment.appointment_id)}
            >
                Cancel
            </button>
        </div>
    )}
</div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default AppointmentBooking;
