import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from "recharts";
import "./DoctorDashboard.css";
import api from "../../services/api";

function DoctorDashboard() {
    const navigate = useNavigate();

    const [dashboard, setDashboard] = useState(null);
    const [search, setSearch] = useState("");
    const [patients, setPatients] = useState([]);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [indicator, setIndicator] = useState("blood_glucose");

    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");
    const [searchError, setSearchError] = useState("");

    const indicators = [
        { key: "blood_glucose", label: "Blood Glucose", unit: "mg/dL" },
        { key: "spo2", label: "SpO2", unit: "%" },
        { key: "heart_rate", label: "Heart Rate", unit: "bpm" },
        { key: "systolic_bp", label: "Systolic BP", unit: "mmHg" },
        { key: "diastolic_bp", label: "Diastolic BP", unit: "mmHg" }
    ];

    useEffect(() => {
        async function fetchDashboard() {
            try {
                const response = await api.get("/doctor/dashboard");
                setDashboard(response.data);
            } catch (err) {
                setError("Unable to load doctor dashboard.");
            } finally {
                setLoading(false);
            }
        }

        fetchDashboard();
    }, []);

    async function handleSearch(event) {
        event.preventDefault();

        setSearchError("");
        setPatients([]);
        setSelectedPatient(null);

        if (!search.trim()) {
            setSearchError("Enter a patient ID or name.");
            return;
        }

        setSearching(true);

        try {
            const response = await api.get("/doctor/patients", {
                params: { search: search.trim() }
            });

            const results = response.data.patients;

            setPatients(results);

            if (results.length === 0) {
                setSearchError("No assigned patient found.");
            } else if (results.length === 1) {
                setSelectedPatient(results[0]);
            }

            setIndicator("blood_glucose");

        } catch (err) {
            setSearchError("Unable to search patients.");
        } finally {
            setSearching(false);
        }
    }

    const readings = selectedPatient?.health_readings || [];
    const latestReading = readings[0];

    const activeIndicator = indicators.find(
        item => item.key === indicator
    );

    const chartData = [...readings].reverse().map(reading => ({
        ...reading,
        date: new Date(reading.recorded_at).toLocaleString("en-IN")
    }));

    if (loading) {
        return <p>Loading dashboard...</p>;
    }

    if (error) {
        return <p>{error}</p>;
    }

    return (
        <div className="doctor-dashboard">

            {/* Welcome Section */}

            <section className="doctor-welcome">
                <h1>
                    Welcome, {dashboard.doctor.full_name}
                </h1>
                <p>Manage your patients and appointments.</p>
            </section>

            {/* Navigation Cards */}

            <section className="doctor-dashboard-actions">

                <button
                    onClick={() => navigate("/doctor/patients")}
                >
                    <h2>Patients</h2>
                    <p>{dashboard.total_patients} Assigned Patients</p>
                </button>

                <button
                    onClick={() => navigate("/doctor/appointments")}
                >
                    <h2>Appointments</h2>
                    <p>
                        {dashboard.today_appointments} Today's Appointments
                    </p>
                </button>

            </section>

            {/* Patient Search */}

            <section className="doctor-patient-search">

                <h2>Search Patient</h2>

                <form onSubmit={handleSearch}>
                    <input
                        type="text"
                        placeholder="Enter patient ID or name"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                    />

                    <button type="submit" disabled={searching}>
                        {searching ? "Searching..." : "Search"}
                    </button>
                </form>

                {searchError && <p>{searchError}</p>}

                {/* Multiple Matching Patients */}

                {patients.length > 1 && (
                    <div className="patient-search-results">
                        {patients.map(patient => (
                            <button
                                key={patient.patient_id}
                                onClick={() => {
                                    setSelectedPatient(patient);
                                    setIndicator("blood_glucose");
                                }}
                            >
                                {patient.full_name}
                                {" - ID: "}
                                {patient.patient_id}
                            </button>
                        ))}
                    </div>
                )}

            </section>

            {/* Patient Profile */}

            {selectedPatient && (
                <section className="doctor-patient-profile">

                    <h2>Patient Profile</h2>

                    <div className="patient-personal-details">
                        <h3>{selectedPatient.full_name}</h3>

                        <p>Patient ID: {selectedPatient.patient_id}</p>
                        <p>Age: {selectedPatient.age}</p>
                        <p>Gender: {selectedPatient.gender}</p>
                        <p>Blood Group: {selectedPatient.blood_group}</p>
                    </div>

                    {/* Latest Health Readings */}

<h2 className="latest-health-heading">
  Latest Health Readings
</h2>
                    {latestReading ? (
                        <>
                            <p>
                                Recorded at:{" "}
                                {new Date(
                                    latestReading.recorded_at
                                ).toLocaleString("en-IN")}
                            </p>

                            <div className="doctor-health-cards">

                                <div className="health-card">
                                    <h3>Blood Pressure</h3>
                                    <p>
                                        {latestReading.systolic_bp}/
                                        {latestReading.diastolic_bp} mmHg
                                    </p>
                                </div>

                                <div className="health-card">
                                    <h3>Heart Rate</h3>
                                    <p>{latestReading.heart_rate} bpm</p>
                                </div>

                                <div className="health-card">
                                    <h3>SpO2</h3>
                                    <p>{latestReading.spo2}%</p>
                                </div>

                                <div className="health-card">
                                    <h3>Blood Glucose</h3>
                                    <p>{latestReading.blood_glucose} mg/dL</p>
                                </div>

                            </div>

                            <p>
                                Notes: {latestReading.notes || "No notes"}
                            </p>
                        </>
                    ) : (
                        <p>No health readings available.</p>
                    )}

                    {/* Historical Health Graph */}

                    {readings.length > 0 && (
                        <section className="doctor-health-history">

                            <h2>Health History</h2>

                            <div className="indicator-buttons">
                                {indicators.map(item => (
                                    <button
                                        key={item.key}
                                        className={
                                            indicator === item.key
                                                ? "active"
                                                : ""
                                        }
                                        onClick={() => setIndicator(item.key)}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>

                            <h3>{activeIndicator.label}</h3>

                            <ResponsiveContainer width="100%" height={300}>
                                <LineChart data={chartData}>

                                    <CartesianGrid strokeDasharray="3 3" />

                                    <XAxis dataKey="date" />

                                    <YAxis unit={activeIndicator.unit} />

                                    <Tooltip />

                                    <Line
                                        type="linear"
                                        dataKey={indicator}
                                        name={activeIndicator.label}
                                        stroke="#27966b"
                                        strokeWidth={2}
                                    />

                                </LineChart>
                            </ResponsiveContainer>

                        </section>
                    )}

                </section>
            )}

        </div>
    );
}

export default DoctorDashboard;