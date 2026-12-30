import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./AdminSidebar.css";

function AdminSidebar() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <aside className="admin-sidebar">
            <nav className="admin-sidebar-menu">
                <NavLink to="/admin/dashboard" end>Dashboard</NavLink>
                <NavLink to="/admin/book-appointment">Patient Appointment</NavLink>
                <NavLink to="/admin/schedules">Doctor Schedules</NavLink>
            </nav>

            <button type="button" className="admin-sidebar-logout" onClick={handleLogout}>
                Logout
            </button>
        </aside>
    );
}

export default AdminSidebar;