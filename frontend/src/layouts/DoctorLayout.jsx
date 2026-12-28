import { Outlet } from "react-router-dom";
import DoctorSidebar from "../components/DoctorSidebar";
import "./DoctorLayout.css";
function DoctorLayout() {
    return (
        <div className="doctor-layout">
            <DoctorSidebar />

            <main className="doctor-main-content">
                <Outlet />
            </main>
        </div>
    );
}

export default DoctorLayout;