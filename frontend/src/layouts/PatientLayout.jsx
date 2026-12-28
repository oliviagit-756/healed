import { Outlet } from "react-router-dom";
import PatientSidebar  from "../components/PatientSideBar";
import "./PatientLayout.css";

function PatientLayout() {
    return (
        <div className = "patient-layout">
            <PatientSidebar/>
            <main className = "patient-layout-content">
                <Outlet/>
            </main>
        </div>
    );
}
export default PatientLayout;