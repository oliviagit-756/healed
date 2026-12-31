
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

// Authentication
import { AuthProvider, useAuth } from "./context/AuthContext";
// Home Page 
import Home from "./pages/Home";

// Layouts
import PatientLayout from "./layouts/PatientLayout";
import DoctorLayout from "./layouts/DoctorLayout";
import AdminLayout from "./layouts/AdminLayout";

// Authentication Pages
import Login from "./pages/Login";
import Register from "./pages/Register";

// Patient Pages
import PatientDashboard from "./pages/patient/PatientDashboard";
import PatientMedicalRecords from "./pages/patient/PatientMedicalRecords";
import AppointmentBooking from "./pages/patient/AppointmentBooking";
import PatientProfile from "./pages/patient/PatientProfile";
// Doctor Pages
import DoctorDashboard from "./pages/doctor/DoctorDashboard";
import DoctorPatients from "./pages/doctor/DoctorPatients";
import DoctorAppointments from "./pages/doctor/DoctorAppointments";
import DoctorNotification from "./pages/doctor/DoctorNotification";
import DoctorSchedule from "./pages/doctor/DoctorSchedule";
import DoctorConsultation from "./pages/doctor/DoctorConsultation";
// Admin Pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminSchedules from "./pages/admin/AdminSchedule";
import AdminPatient from "./pages/admin/AdminPatient";

//Voice Assistant
import VoiceAssistant from "./pages/patient/VoiceAssistant";

// Redirect based on user role
function RoleRedirect() {
    const { user, loading } = useAuth();

    if (loading) {
        return <div>Loading...</div>;
    }

    if (!user) {
        return <Home />;
    }

    switch (user.role) {
        case "patient":
            return <Navigate to="/patient/dashboard" replace />;

        case "doctor":
            return <Navigate to="/doctor/dashboard" replace />;

        case "admin":
            return <Navigate to="/admin/dashboard" replace />;

        default:
            return <div>Unauthorized user role.</div>;
    }
}


// Protect role-based routes
function ProtectedRoute({ children, allowedRoles }) {
    const { user, loading } = useAuth();

    if (loading) {
        return <div>Loading...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (!allowedRoles.includes(user.role)) {
        return <Navigate to="/" replace />;
    }

    return children;
}


// Prevent logged-in users from accessing login/register
function PublicRoute({ children }) {
    const { user, loading } = useAuth();

    if (loading) {
        return <div>Loading...</div>;
    }

    if (user) {
        return <RoleRedirect />;
    }

    return children;
}


// Application Routes
function AppRoutes() {
    return (
        <Routes>

            {/* Default Route */}
            <Route path="/" element={<RoleRedirect />} />

            {/* Authentication Routes */}
            <Route
                path="/login"
                element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                }
            />

            <Route
                path="/register"
                element={
                    <PublicRoute>
                        <Register />
                    </PublicRoute>
                }
            />

            {/* Patient Routes */}
            <Route
                path="/patient"
                element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                        <PatientLayout />
                    </ProtectedRoute>
                }
            >
                <Route
                    index
                    element={<Navigate to="dashboard" replace />}
                />

                <Route
                    path="dashboard"
                    element={<PatientDashboard />}
                />

                <Route
                    path="medical-records"
                    element={<PatientMedicalRecords />}
                />

                <Route
                    path="appointments"
                    element={<AppointmentBooking />}
                />

                <Route
    path="profile"
    element={<PatientProfile />}
/>
            </Route>


            {/* Doctor Routes */}
            <Route
                path="/doctor"
                element={
                    <ProtectedRoute allowedRoles={["doctor"]}>
                        <DoctorLayout />
                    </ProtectedRoute>
                }
            >
                <Route
                    index
                    element={<Navigate to="dashboard" replace />}
                />

                <Route
                    path="dashboard"
                    element={<DoctorDashboard />}
                />

                <Route
                    path="patients"
                    element={<DoctorPatients />}
                />

                <Route
                    path="appointments"
                    element={<DoctorAppointments />}
                />

                <Route
                    path="notifications"
                    element={<DoctorNotification />}
                />

                <Route
                    path="schedule"
                    element={<DoctorSchedule />}
                />
                <Route
  path="/doctor/consultation/:appointmentId"
  element={<DoctorConsultation />}
/>
            </Route>

            {/* Admin Routes */}
            <Route
                path="/admin"
                element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminLayout />
                    </ProtectedRoute>
                }
            >
                <Route
                    index
                    element={<Navigate to="dashboard" replace />}
                />

                <Route
                    path="dashboard"
                    element={<AdminDashboard />}
                />

                <Route
                    path="schedules"
                    element={<AdminSchedules />}
                />

                <Route
                    path="book-appointment"
                    element={<AdminPatient />}
                />
            </Route>

            {/* Invalid Routes */}
            <Route
                path="*"
                element={<Navigate to="/" replace />}
            />
            
            
            {/*Voice Assistant*/}
            <Route
    path="/voice-assistant"
    element={
        <ProtectedRoute allowedRoles={["patient"]}>
            <VoiceAssistant />
        </ProtectedRoute>
    }
/>

        </Routes>
    );
}


// Main Application
function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <AppRoutes />
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
