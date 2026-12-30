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
            <nav>
                <NavLink to="/doctor/dashboard">Dashboard</NavLink>
                <NavLink to="/doctor/appointments">Appointments</NavLink>
                <NavLink to="/doctor/schedule">Schedule</NavLink>
            </nav>

            <button type="button" onClick={handleLogout}>Logout</button>
        </aside>
    );
}

export default DoctorSidebar;