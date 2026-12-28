
import { useState, useEffect } from "react";
import api from "../../services/api";
import "./DoctorNotification.css";

function DoctorNotifications() {

    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [unreadCount, setUnreadCount] = useState(0);
    const [updatingId, setUpdatingId] = useState(null);

    // Fetch doctor notifications
    const fetchNotifications = async () => {
        try {
            setError("");

            // Temporary doctor ID for testing
            const doctorId = 4;

            const response = await api.get(
                `/doctor-notifications/${doctorId}`
            );

            setNotifications(response.data.notifications || []);
            setUnreadCount(response.data.unread_count || 0);

        } catch (error) {
            console.error(error);

            setError(
                error.response?.data?.detail ||
                "Unable to fetch notifications."
            );

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
    }, []);

    // Mark notification as read
    const handleMarkAsRead = async (notificationId) => {
        try {
            setUpdatingId(notificationId);
            setError("");

            await api.patch(
                `/doctor-notifications/${notificationId}/read`
            );

            await fetchNotifications();

        } catch (error) {
            console.error(error);

            setError(
                error.response?.data?.detail ||
                "Unable to mark notification as read."
            );

        } finally {
            setUpdatingId(null);
        }
    };

    // Loading state
    if (loading) {
        return (
            <div className="notification-loading">
                Loading notifications...
            </div>
        );
    }

    return (

        <div className="doctor-notifications">

            <h1>Doctor Notifications</h1>

            {/* Notification Summary */}
            <div className="notification-summary">

                <div className="notification-summary-card">
                    <h3>Total Notifications</h3>
                    <p>{notifications.length}</p>
                </div>

                <div className="notification-summary-card">
                    <h3>Unread Notifications</h3>
                    <p>{unreadCount}</p>
                </div>

            </div>

            {/* Error Message */}
            {error && (
                <div className="notification-error">
                    {error}
                </div>
            )}

            {/* Empty State */}
            {notifications.length === 0 ? (

                <div className="notification-empty">
                    <h3>No notifications found</h3>
                    <p>
                        You are all caught up! New notifications will
                        appear here.
                    </p>
                </div>

            ) : (

                /* Notification List */
                <div className="notification-list">

                    {notifications.map((notification) => (

                        <div
                            key={notification.notification_id}
                            className={`notification-card ${
                                notification.is_read ? "read" : "unread"
                            }`}
                        >

                            {/* Notification Heading */}
                            <h3>
                                {notification.is_read
                                    ? "Notification"
                                    : "New Notification"}
                            </h3>

                            {/* Notification Message */}
                            <p className="notification-message">
                                {notification.message}
                            </p>

                            {/* Notification Details */}
                            <div className="notification-details">

                                <p>
                                    <strong>Patient:</strong>{" "}
                                    {notification.patient_name}
                                </p>

                                <p>
                                    <strong>Appointment Date:</strong>{" "}
                                    {notification.appointment_date}
                                </p>

                                <p>
                                    <strong>Appointment Time:</strong>{" "}
                                    {notification.appointment_time}
                                </p>

                                <p>
                                    <strong>Appointment Status:</strong>{" "}
                                    {notification.appointment_status}
                                </p>

                                <p>
                                    <strong>Created At:</strong>{" "}
                                    {notification.created_at}
                                </p>

                            </div>

                            {/* Read Status */}
                            <span
                                className={`notification-read-status ${
                                    notification.is_read ? "read" : "unread"
                                }`}
                            >
                                {notification.is_read ? "Read" : "Unread"}
                            </span>

                            {/* Mark as Read */}
                            {!notification.is_read && (

                                <button
                                    className="notification-read-button"
                                    disabled={updatingId !== null}
                                    onClick={() =>
                                        handleMarkAsRead(
                                            notification.notification_id
                                        )
                                    }
                                >
                                    {updatingId === notification.notification_id
                                        ? "Updating..."
                                        : "Mark as Read"}
                                </button>

                            )}

                        </div>

                    ))}

                </div>

            )}

        </div>
    );
}

export default DoctorNotifications;
