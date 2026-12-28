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

            <div className="admin-sidebar-brand">
                <span className="admin-sidebar-logo">H</span>
                <div>
                    <h2>Healed</h2>
                    <p>Administrator</p>
                </div>
            </div>

            <nav className="admin-sidebar-menu">

                <NavLink to="/admin/dashboard" end>
                    <span className="admin-sidebar-icon">▦</span>
                    Dashboard
                </NavLink>

                <NavLink to="/admin/schedules">
                    <span className="admin-sidebar-icon">▤</span>
                    Doctor Schedules
                </NavLink>

                <NavLink to="/admin/book-appointment">
                    <span className="admin-sidebar-icon">▣</span>
                    Book Appointment
                </NavLink>

            </nav>

            <button
                className="admin-sidebar-logout"
                onClick={handleLogout}
            >
                <span className="admin-sidebar-icon">↪</span>
                Logout
            </button>

        </aside>
    );
}

export default AdminSidebar;