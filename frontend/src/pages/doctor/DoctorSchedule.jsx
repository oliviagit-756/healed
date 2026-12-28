
import { useState, useEffect } from "react";
import api from "../../services/api";
import "./DoctorSchedule.css";

function DoctorSchedule() {
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [dateFilter, setDateFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    // Fetch all schedules assigned to the logged-in doctor
    const fetchSchedules = async () => {
        try {
            setError("");

            const response = await api.get("/doctor/schedules");

            setSchedules(response.data.schedules || []);
        } catch (error) {
            console.error("Schedule Fetch Error:", error);

            setError(
                error.response?.data?.detail ||
                "Unable to load your schedules."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSchedules();
    }, []);

    // Accept or reject a pending schedule
    const handleApproval = async (scheduleId, approvalStatus) => {
        setError("");
        setSuccess("");
        setUpdatingId(scheduleId);

        try {
            const response = await api.patch(
                `/doctor/schedules/${scheduleId}/approval`,
                {
                    approval_status: approvalStatus
                }
            );

            setSuccess(
                response.data.message ||
                `Schedule ${approvalStatus.toLowerCase()} successfully.`
            );

            await fetchSchedules();
        } catch (error) {
            console.error("Schedule Approval Error:", error);

            const detail = error.response?.data?.detail;

            setError(
                Array.isArray(detail)
                    ? detail.map(item => item.msg).join(", ")
                    : typeof detail === "string"
                        ? detail
                        : "Unable to update schedule."
            );
        } finally {
            setUpdatingId(null);
        }
    };

    // Format time for display
    const formatTime = (time) => {
        if (!time) return "-";

        const [hours, minutes] = time.split(":");

        const date = new Date();
        date.setHours(Number(hours), Number(minutes), 0, 0);

        return date.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    };

    // Format date for display
    const formatDate = (dateString) => {
        if (!dateString) return "-";

        const [year, month, day] = dateString.split("-");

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

    // Apply filters
    const filteredSchedules = schedules.filter((schedule) => {
        const matchesDate =
            !dateFilter || schedule.schedule_date === dateFilter;

        const matchesStatus =
            statusFilter === "All" ||
            schedule.approval_status === statusFilter;

        return matchesDate && matchesStatus;
    });

    const pendingCount = schedules.filter(
        schedule => schedule.approval_status === "Pending"
    ).length;

    const acceptedCount = schedules.filter(
        schedule => schedule.approval_status === "Accepted"
    ).length;

    const rejectedCount = schedules.filter(
        schedule => schedule.approval_status === "Rejected"
    ).length;

    return (
        <div className="doctor-schedule-page">

            <div className="doctor-schedule-header">
                <div>
                    <h1>My Schedule</h1>
                    <p>
                        View and manage the schedules assigned to you.
                    </p>
                </div>

                <button
                    className="schedule-refresh-button"
                    onClick={fetchSchedules}
                    disabled={loading}
                >
                    Refresh
                </button>
            </div>

            {/* Schedule Summary */}
            <div className="schedule-summary">

                <div className="schedule-summary-card">
                    <span>Total Schedules</span>
                    <h2>{schedules.length}</h2>
                </div>

                <div className="schedule-summary-card pending-summary">
                    <span>Pending</span>
                    <h2>{pendingCount}</h2>
                </div>

                <div className="schedule-summary-card accepted-summary">
                    <span>Accepted</span>
                    <h2>{acceptedCount}</h2>
                </div>

                <div className="schedule-summary-card rejected-summary">
                    <span>Rejected</span>
                    <h2>{rejectedCount}</h2>
                </div>

            </div>

            {/* Feedback Messages */}
            {success && (
                <div className="schedule-success-message">
                    {success}
                </div>
            )}

            {error && (
                <div className="schedule-error-message">
                    {error}
                </div>
            )}

            {/* Filters */}
            <div className="schedule-filter-section">

                <div className="schedule-filter-group">
                    <label htmlFor="schedule-date-filter">
                        Filter by Date
                    </label>

                    <input
                        id="schedule-date-filter"
                        type="date"
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                    />
                </div>

                <div className="schedule-filter-group">
                    <label htmlFor="schedule-status-filter">
                        Filter by Status
                    </label>

                    <select
                        id="schedule-status-filter"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="All">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Accepted">Accepted</option>
                        <option value="Rejected">Rejected</option>
                    </select>
                </div>

                <button
                    className="schedule-clear-filter"
                    onClick={() => {
                        setDateFilter("");
                        setStatusFilter("All");
                    }}
                >
                    Clear Filters
                </button>

            </div>

            {/* Schedule Table */}
            <div className="doctor-schedule-table-section">

                <div className="schedule-table-heading">
                    <h2>Assigned Schedules</h2>
                    <span>{filteredSchedules.length} schedules</span>
                </div>

                {loading ? (
                    <div className="schedule-loading">
                        Loading schedules...
                    </div>
                ) : filteredSchedules.length === 0 ? (
                    <div className="schedule-empty">
                        <h3>No schedules found</h3>
                        <p>
                            There are no schedules matching your selected filters.
                        </p>
                    </div>
                ) : (

                    <div className="schedule-table-wrapper">
                        <table className="doctor-schedule-table">

                            <thead>
                                <tr>
                                    <th>Schedule ID</th>
                                    <th>Date</th>
                                    <th>Start Time</th>
                                    <th>End Time</th>
                                    <th>Slot Duration</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredSchedules.map((schedule) => (
                                    <tr key={schedule.schedule_id}>

                                        <td>
                                            #{schedule.schedule_id}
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
                                            {schedule.slot_duration} minutes
                                        </td>

                                        <td>
                                            <span
                                                className={`schedule-status-badge ${
                                                    schedule.approval_status?.toLowerCase()
                                                }`}
                                            >
                                                {schedule.approval_status}
                                            </span>
                                        </td>

                                        <td>
                                            {schedule.approval_status === "Pending" ? (

                                                <div className="schedule-action-buttons">

                                                    <button
                                                        className="schedule-accept-button"
                                                        onClick={() =>
                                                            handleApproval(
                                                                schedule.schedule_id,
                                                                "Accepted"
                                                            )
                                                        }
                                                        disabled={updatingId !== null}
                                                    >
                                                        {updatingId === schedule.schedule_id
                                                            ? "Updating..."
                                                            : "Accept"}
                                                    </button>

                                                    <button
                                                        className="schedule-reject-button"
                                                        onClick={() =>
                                                            handleApproval(
                                                                schedule.schedule_id,
                                                                "Rejected"
                                                            )
                                                        }
                                                        disabled={updatingId !== null}
                                                    >
                                                        Reject
                                                    </button>

                                                </div>

                                            ) : (
                                                <span className="schedule-no-action">
                                                    No action required
                                                </span>
                                            )}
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

export default DoctorSchedule;
