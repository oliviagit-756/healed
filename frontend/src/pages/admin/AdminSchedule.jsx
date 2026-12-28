
import { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import "./AdminSchedules.css";

function AdminSchedules() {
    const [schedules, setSchedules] = useState([]);
    const [doctors, setDoctors] = useState([]);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Scheduling mode
    const [scheduleMode, setScheduleMode] = useState("single");

    // Recurring schedule fields
    const [endDate, setEndDate] = useState("");

    const [weekdays, setWeekdays] = useState([
        0, 1, 2, 3, 4
    ]);

    const weekdayOptions = [
        { label: "Mon", value: 0 },
        { label: "Tue", value: 1 },
        { label: "Wed", value: 2 },
        { label: "Thu", value: 3 },
        { label: "Fri", value: 4 },
        { label: "Sat", value: 5 },
        { label: "Sun", value: 6 }
    ];

    const [formData, setFormData] = useState({
        doctor_id: "",
        schedule_date: "",
        start_time: "",
        end_time: "",
        slot_duration: 30
    });

    // Today's date in local YYYY-MM-DD format
    const today = (() => {
        const date = new Date();

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    })();

    // Fetch schedules
    const fetchSchedules = useCallback(async () => {
        try {
            const response = await api.get("/schedules");

            setSchedules(response.data.schedules || []);

            return true;

        } catch (error) {
            console.error("Schedule Fetch Error:", error);

            setError("Unable to fetch doctor schedules.");

            return false;
        }
    }, []);

    // Initial data loading
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [scheduleResponse, doctorResponse] =
                    await Promise.all([
                        api.get("/schedules"),
                        api.get("/doctors")
                    ]);

                setSchedules(
                    scheduleResponse.data.schedules || []
                );

                setDoctors(
                    doctorResponse.data.doctors || []
                );

            } catch (error) {
                console.error("Admin Schedule API Error:", error);

                setError(
                    "Unable to load schedules or doctor details."
                );

            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // Handle form changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));

        setError("");
        setSuccess("");
    };

    // Toggle working days
    const toggleWeekday = (day) => {
        setWeekdays((previous) =>
            previous.includes(day)
                ? previous.filter((item) => item !== day)
                : [...previous, day]
        );

        setError("");
        setSuccess("");
    };

    // Calculate recurring schedule count
    const calculateScheduleCount = () => {
        if (scheduleMode === "single") {
            return formData.schedule_date ? 1 : 0;
        }

        if (!formData.schedule_date || !endDate) {
            return 0;
        }

        const start = new Date(
            formData.schedule_date + "T00:00:00Z"
        );

        const end = new Date(
            endDate + "T00:00:00Z"
        );

        const days = (end - start) / 86400000;

        if (
            !Number.isFinite(days) ||
            days < 0 ||
            days >= 90
        ) {
            return 0;
        }

        let count = 0;

        while (start <= end) {
            const weekday = (start.getUTCDay() + 6) % 7;

            if (weekdays.includes(weekday)) {
                count++;
            }

            start.setUTCDate(start.getUTCDate() + 1);
        }

        return count;
    };

    const scheduleCount = calculateScheduleCount();

    // Format time to 12-hour format
    const formatTime = (time) => {
        if (!time) return "-";

        const [hours, minutes] = String(time).split(":");

        const hour = Number(hours);

        const period = hour >= 12 ? "PM" : "AM";

        const formattedHour = hour % 12 || 12;

        return `${formattedHour}:${minutes || "00"} ${period}`;
    };

    // Format date
    const formatDate = (date) => {
        if (!date) return "-";

        const datePart = String(date).slice(0, 10);

        const [year, month, day] = datePart.split("-");

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        ).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    // Find doctor name using doctor_id
    const getDoctorName = (doctorId) => {
        const doctor = doctors.find(
            (item) =>
                Number(item.doctor_id) === Number(doctorId)
        );

        return doctor
            ? doctor.full_name
            : `Doctor #${doctorId}`;
    };

    // Status styling
    const getStatusClass = (status) => {
        return String(status || "")
            .toLowerCase()
            .replace(/\s+/g, "-");
    };

    // Refresh schedules
    const handleRefresh = async () => {
        setRefreshing(true);
        setError("");

        await fetchSchedules();

        setRefreshing(false);
    };

    // Reset form after successful submission
    const resetForm = () => {
        setFormData({
            doctor_id: "",
            schedule_date: "",
            start_time: "",
            end_time: "",
            slot_duration: 30
        });

        setEndDate("");

        setWeekdays([0, 1, 2, 3, 4]);
    };

    // Submit new schedule
    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        // Validate doctor
        if (!formData.doctor_id) {
            setError("Please select a doctor.");
            return;
        }

        // Validate start date
        if (!formData.schedule_date) {
            setError("Please select a start date.");
            return;
        }

        if (formData.schedule_date < today) {
            setError(
                "Please select today or a future date."
            );
            return;
        }

        // Validate time
        if (
            !formData.start_time ||
            !formData.end_time
        ) {
            setError("Please select start and end times.");
            return;
        }

        if (
            formData.start_time >= formData.end_time
        ) {
            setError(
                "End time must be later than start time."
            );
            return;
        }

        if (Number(formData.slot_duration) <= 0) {
            setError(
                "Slot duration must be greater than zero."
            );
            return;
        }

        // Validate recurring schedule
        if (scheduleMode === "recurring") {
            if (!endDate) {
                setError("Please select an end date.");
                return;
            }

            if (endDate < formData.schedule_date) {
                setError(
                    "End date cannot be before start date."
                );
                return;
            }

            const start = new Date(
                formData.schedule_date + "T00:00:00Z"
            );

            const end = new Date(
                endDate + "T00:00:00Z"
            );

            const range = (end - start) / 86400000;

            if (range >= 90) {
                setError(
                    "Maximum scheduling range is 90 days."
                );
                return;
            }

            if (weekdays.length === 0) {
                setError(
                    "Please select at least one working day."
                );
                return;
            }

            if (scheduleCount === 0) {
                setError(
                    "No matching working days found in this date range."
                );
                return;
            }
        }

        try {
            setSubmitting(true);

            const commonData = {
                doctor_id: Number(formData.doctor_id),

                start_time:
                    formData.start_time + ":00",

                end_time:
                    formData.end_time + ":00",

                slot_duration:
                    Number(formData.slot_duration)
            };

            // Single-day schedule
            if (scheduleMode === "single") {
                await api.post("/schedules", {
                    ...commonData,

                    schedule_date:
                        formData.schedule_date
                });

                setSuccess(
                    "Doctor schedule added successfully!"
                );
            }

            // Recurring schedule
            else {
                const response = await api.post(
                    "/schedules/bulk",
                    {
                        ...commonData,

                        start_date:
                            formData.schedule_date,

                        end_date: endDate,

                        weekdays: weekdays
                    }
                );

                setSuccess(
                    `${response.data.total_created} schedules created successfully! All schedules are pending doctor approval.`
                );
            }

            resetForm();

            await fetchSchedules();

        } catch (error) {
            console.error(
                "Schedule Creation Error:",
                error
            );

            const detail =
                error.response?.data?.detail;

            setError(
                Array.isArray(detail)
                    ? detail.map((item) => item.msg).join(", ")
                    : typeof detail === "string"
                        ? detail
                        : "Unable to create doctor schedules."
            );

        } finally {
            setSubmitting(false);
        }
    };

    // Summary counts
    const pendingCount = schedules.filter(
        (item) => item.approval_status === "Pending"
    ).length;

    const acceptedCount = schedules.filter(
        (item) => item.approval_status === "Accepted"
    ).length;

    const rejectedCount = schedules.filter(
        (item) => item.approval_status === "Rejected"
    ).length;

    return (
        <div className="admin-schedules-page">

            {/* Header */}
            <div className="admin-schedules-header">
                <div>
                    <h1>Doctor Schedule Management</h1>

                    <p>
                        Create doctor schedules and monitor their approval status.
                    </p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="schedule-summary-grid">

                <div className="schedule-summary-card">
                    <div className="schedule-summary-icon total-icon">
                        <span>📅</span>
                    </div>

                    <div>
                        <h2>
                            {loading ? "..." : schedules.length}
                        </h2>

                        <p>Total Schedules</p>
                    </div>
                </div>

                <div className="schedule-summary-card">
                    <div className="schedule-summary-icon pending-icon">
                        <span>⏳</span>
                    </div>

                    <div>
                        <h2>
                            {loading ? "..." : pendingCount}
                        </h2>

                        <p>Pending Approval</p>
                    </div>
                </div>

                <div className="schedule-summary-card">
                    <div className="schedule-summary-icon accepted-icon">
                        <span>✓</span>
                    </div>

                    <div>
                        <h2>
                            {loading ? "..." : acceptedCount}
                        </h2>

                        <p>Accepted Schedules</p>
                    </div>
                </div>

                <div className="schedule-summary-card">
                    <div className="schedule-summary-icon rejected-icon">
                        <span>✕</span>
                    </div>

                    <div>
                        <h2>
                            {loading ? "..." : rejectedCount}
                        </h2>

                        <p>Rejected Schedules</p>
                    </div>
                </div>

            </div>

            {/* Messages */}
            {success && (
                <div className="schedule-success-message">
                    <span>✓</span> {success}
                </div>
            )}

            {error && (
                <div className="schedule-error-message">
                    <span>!</span> {error}
                </div>
            )}

            {/* Add Schedule Form */}
            <section className="admin-schedule-form-section">

                <div className="schedule-section-heading">
                    <div>
                        <h2>Add Doctor Schedule</h2>

                        <p>
                            Enter the doctor's availability details.
                        </p>
                    </div>

                    <span className="schedule-heading-icon">
                        ＋
                    </span>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="admin-schedule-form"
                >

                    {/* Scheduling Mode */}
                    <div className="schedule-mode-switch">

                        <button
                            type="button"
                            disabled={submitting}
                            className={
                                scheduleMode === "single"
                                    ? "active"
                                    : ""
                            }
                            onClick={() => {
                                setScheduleMode("single");
                                setError("");
                                setSuccess("");
                            }}
                        >
                            Single Day
                        </button>

                        <button
                            type="button"
                            disabled={submitting}
                            className={
                                scheduleMode === "recurring"
                                    ? "active"
                                    : ""
                            }
                            onClick={() => {
                                setScheduleMode("recurring");
                                setError("");
                                setSuccess("");
                            }}
                        >
                            Recurring Schedule
                        </button>

                    </div>

                    {/* Form Fields */}
                    <div className="schedule-form-grid">

                        {/* Select Doctor */}
                        <div className="schedule-form-group">
                            <label>Select Doctor</label>

                            <select
                                name="doctor_id"
                                value={formData.doctor_id}
                                onChange={handleChange}
                                required
                            >
                                <option value="">
                                    Choose a doctor
                                </option>

                                {doctors.map((doctor) => (
                                    <option
                                        key={doctor.doctor_id}
                                        value={doctor.doctor_id}
                                    >
                                        {doctor.full_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Start Date */}
                        <div className="schedule-form-group">
                            <label>
                                {scheduleMode === "single"
                                    ? "Schedule Date"
                                    : "Start Date"}
                            </label>

                            <input
                                type="date"
                                name="schedule_date"
                                min={today}
                                value={formData.schedule_date}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* End Date - Recurring Only */}
                        {scheduleMode === "recurring" && (
                            <div className="schedule-form-group">
                                <label>End Date</label>

                                <input
                                    type="date"
                                    min={formData.schedule_date || today}
                                    value={endDate}
                                    onChange={(e) => {
                                        setEndDate(e.target.value);
                                        setError("");
                                        setSuccess("");
                                    }}
                                    required
                                />
                            </div>
                        )}

                        {/* Start Time */}
                        <div className="schedule-form-group">
                            <label>Start Time</label>

                            <input
                                type="time"
                                name="start_time"
                                value={formData.start_time}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* End Time */}
                        <div className="schedule-form-group">
                            <label>End Time</label>

                            <input
                                type="time"
                                name="end_time"
                                value={formData.end_time}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Slot Duration */}
                        <div className="schedule-form-group">
                            <label>Slot Duration</label>

                            <select
                                name="slot_duration"
                                value={formData.slot_duration}
                                onChange={handleChange}
                                required
                            >
                                <option value={15}>
                                    15 Minutes
                                </option>

                                <option value={30}>
                                    30 Minutes
                                </option>

                                <option value={45}>
                                    45 Minutes
                                </option>

                                <option value={60}>
                                    60 Minutes
                                </option>
                            </select>
                        </div>

                    </div>

                    {/* Recurring Schedule Options */}
                    {scheduleMode === "recurring" && (
                        <div className="recurring-schedule-options">

                            <label>Working Days</label>

                            <div className="weekday-selector">

                                {weekdayOptions.map((day) => (
                                    <button
                                        key={day.value}
                                        type="button"
                                        aria-pressed={weekdays.includes(day.value)}
                                        disabled={submitting}
                                        className={
                                            weekdays.includes(day.value)
                                                ? "weekday-btn selected"
                                                : "weekday-btn"
                                        }
                                        onClick={() =>
                                            toggleWeekday(day.value)
                                        }
                                    >
                                        {day.label}
                                    </button>
                                ))}

                            </div>

                            {/* Schedule Preview */}
                            <div className="schedule-preview">

                                <strong>
                                    {scheduleCount}
                                </strong>{" "}

                                {scheduleCount === 1
                                    ? "schedule"
                                    : "schedules"}{" "}

                                will be submitted for doctor approval.

                            </div>

                        </div>
                    )}

                    {/* Form Footer */}
                    <div className="schedule-form-footer">

                        <p>
                            New schedules will be sent to the selected doctor
                            for approval.
                        </p>

                        <button
                            type="submit"
                            className="add-schedule-btn"
                            disabled={
                                submitting ||
                                (scheduleMode === "recurring" &&
                                    scheduleCount === 0)
                            }
                        >
                            {submitting
                                ? "Creating Schedules..."
                                : scheduleMode === "single"
                                    ? "+ Add Schedule"
                                    : `+ Create ${scheduleCount} Schedules`}
                        </button>

                    </div>

                </form>
            </section>

            {/* Existing Schedules */}
            <section className="admin-existing-schedules">

                <div className="schedule-section-heading existing-heading">

                    <div>
                        <h2>Existing Doctor Schedules</h2>

                        <p>
                            View all schedules and their current approval status.
                        </p>
                    </div>

                    <button
                        className="schedule-refresh-btn"
                        onClick={handleRefresh}
                        disabled={refreshing}
                    >
                        ↻ {refreshing ? "Refreshing..." : "Refresh"}
                    </button>

                </div>

                {loading ? (
                    <div className="schedule-loading">
                        Loading schedules...
                    </div>
                ) : schedules.length === 0 ? (
                    <div className="schedule-empty-state">
                        <span>📭</span>

                        <h3>No schedules available</h3>

                        <p>
                            Create a new doctor schedule using the form above.
                        </p>
                    </div>
                ) : (
                    <div className="admin-schedule-table-wrapper">

                        <table className="admin-schedule-table">

                            <thead>
                                <tr>
                                    <th>Schedule ID</th>
                                    <th>Doctor</th>
                                    <th>Date</th>
                                    <th>Start Time</th>
                                    <th>End Time</th>
                                    <th>Slot Duration</th>
                                    <th>Approval Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {schedules.map((schedule) => (
                                    <tr key={schedule.schedule_id}>

                                        <td className="schedule-id-cell">
                                            #{schedule.schedule_id}
                                        </td>

                                        <td className="schedule-doctor-cell">
                                            {getDoctorName(schedule.doctor_id)}
                                        </td>

                                        <td>
                                            {formatDate(schedule.schedule_date)}
                                        </td>

                                        <td>
                                            {formatTime(schedule.start_time)}
                                        </td>

                                        <td>
                                            {formatTime(schedule.end_time)}
                                        </td>

                                        <td>
                                            {schedule.slot_duration} min
                                        </td>

                                        <td>
                                            <span
                                                className={`schedule-status-badge ${getStatusClass(schedule.approval_status)}`}
                                            >
                                                {schedule.approval_status}
                                            </span>
                                        </td>

                                    </tr>
                                ))}
                            </tbody>

                        </table>

                    </div>
                )}

            </section>

        </div>
    );
}

export default AdminSchedules;
