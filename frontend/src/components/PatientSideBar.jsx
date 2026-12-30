import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./PatientSidebar.css";

const linkClass = ({ isActive }) =>
    isActive ? "patient-nav-link active" : "patient-nav-link";

function PatientSidebar() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <aside className="patient-sidebar">
            <nav className="patient-sidebar-nav">
                <NavLink to="/patient/dashboard" className={linkClass}>Dashboard</NavLink>
                <NavLink to="/patient/medical-records" className={linkClass}>Medical Records</NavLink>
                <NavLink to="/patient/appointments" className={linkClass}>Appointments</NavLink>
            </nav>

            <div className="patient-sidebar-bottom">
                <NavLink to="/patient/profile" className={linkClass}>My Profile</NavLink>
                <button type="button" className="patient-nav-link patient-logout-button" onClick={handleLogout}>
                    Logout
                </button>
            </div>
        </aside>
    );
}

export default PatientSidebar;