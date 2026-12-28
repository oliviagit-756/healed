import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./DoctorSidebar.css";
function DoctorSidebar() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    function handleLogout() {
        logout();
        navigate("/login");
    }

    return (
        <aside className="doctor-sidebar">
            <div className="sidebar-brand">
                <span className="sidebar-logo">H</span>
                <h2>Healed</h2>
            </div>

            <nav>
                <NavLink to="/doctor/dashboard">
                    <span className="sidebar-icon">▦</span>
                    Dashboard
                </NavLink>

                <NavLink to="/doctor/notifications">
                    <span className="sidebar-icon">◉</span>
                    Notifications
                </NavLink>

                <NavLink to="/doctor/appointments">
                    <span className="sidebar-icon">▣</span>
                    Appointments
                </NavLink>

                <NavLink to="/doctor/schedule">
    <span className="sidebar-icon">▤</span>
    <span>Schedule</span>
</NavLink>
            </nav>

            <button onClick={handleLogout}>
                <span className="sidebar-icon">↪</span>
                Logout
            </button>
        </aside>
    );
}

export default DoctorSidebar;