import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./PatientSidebar.css";

function PatientSidebar() {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <aside className="patient-sidebar">

            <div className="patient-sidebar-brand">
                <div className="patient-brand-logo">H</div>
                <span>Healed</span>
            </div>

            <div className="patient-sidebar-section">
                <p className="patient-sidebar-heading">MENU</p>

                <nav className="patient-sidebar-nav">

                    <NavLink
                        to="/patient/dashboard"
                        className={({ isActive }) =>
                            isActive ? "patient-nav-link active" : "patient-nav-link"
                        }
                    >
                        <span className="patient-nav-icon">▦</span>
                        Dashboard
                    </NavLink>

                    <NavLink
                        to="/patient/medical-records"
                        className={({ isActive }) =>
                            isActive ? "patient-nav-link active" : "patient-nav-link"
                        }
                    >
                        <span className="patient-nav-icon">▤</span>
                        Medical Records
                    </NavLink>

                    <NavLink
                        to="/patient/appointments"
                        className={({ isActive }) =>
                            isActive ? "patient-nav-link active" : "patient-nav-link"
                        }
                    >
                        <span className="patient-nav-icon">▣</span>
                        Appointments
                    </NavLink>

                </nav>
            </div>

            <div className="patient-sidebar-bottom">

                <p className="patient-sidebar-heading">ACCOUNT</p>

                <NavLink
    to="/patient/profile"
    className={({ isActive }) =>
        isActive
            ? "patient-nav-link active"
            : "patient-nav-link"
    }
>
    <span className="patient-nav-icon">♙</span>
    My Profile
</NavLink>

                <button
                    className="patient-nav-link patient-logout-button"
                    onClick={handleLogout}
                >
                    <span className="patient-nav-icon">↪</span>
                    Logout
                </button>

            </div>

        </aside>
    );
}

export default PatientSidebar;