import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip
} from "recharts";
import AIBubble from "../../components/AIBubble";
import api from "../../services/api";
import "./PatientDashboard.css";
function PatientDashboard() {
    const navigate = useNavigate();

    const [patient, setPatient] = useState(null);
    const [latestReading, setLatestReading] = useState(null);
    const [readings, setReadings] = useState([]);
    const [selectedMetric, setSelectedMetric] = useState("blood_glucose");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const metrics = [
        { key: "blood_glucose", label: "Blood Glucose", unit: "mg/dL" },
        { key: "spo2", label: "SpO2", unit: "%" },
        { key: "heart_rate", label: "Heart Rate", unit: "bpm" },
        { key: "systolic_bp", label: "Systolic BP", unit: "mmHg" },
        { key: "diastolic_bp", label: "Diastolic BP", unit: "mmHg" }
    ];

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const [dashboardResponse, readingsResponse] = await Promise.all([
                    api.get("/patient/dashboard"),
                    api.get("/patient/health-readings")
                ]);

                setPatient(dashboardResponse.data.patient);
                setLatestReading(dashboardResponse.data.latest_reading);
const readingsData = readingsResponse.data;

const readingsArray = Array.isArray(readingsData)
    ? readingsData
    : readingsData["health-readings"] ||
      readingsData.health_readings ||
      readingsData.readings ||
      [];

setReadings(readingsArray);
            } catch (err) {
                setError(
                    err.response?.data?.detail || "Unable to load dashboard"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchDashboard();
    }, []);

    const selected = metrics.find(
        metric => metric.key === selectedMetric
    );

    const chartData = [...readings]
        .reverse()
        .map(reading => ({
            ...reading,
            recorded_at: new Date(reading.recorded_at).toLocaleDateString()
        }));

    if (loading) return <h2>Loading dashboard...</h2>;
    if (error) return <p>{error}</p>;

    return (
        <div className="patient-dashboard">

            <h1>
                Welcome, {patient?.full_name || "Patient"}!
            </h1>

            <p>Here's an overview of your health.</p>

            <button onClick={() => navigate("/patient/appointments")}>
                + New Appointment
            </button>

            <h2>Latest Health Readings</h2>

            {latestReading ? (
                <div className="health-metrics">

                    <div>
                        <h3>Blood Pressure</h3>
                        <p>
                            {latestReading.systolic_bp}/
                            {latestReading.diastolic_bp} mmHg
                        </p>
                    </div>

                    <div>
                        <h3>Heart Rate</h3>
                        <p>{latestReading.heart_rate} bpm</p>
                    </div>

                    <div>
                        <h3>SpO2</h3>
                        <p>{latestReading.spo2}%</p>
                    </div>

                    <div>
                        <h3>Blood Glucose</h3>
                        <p>{latestReading.blood_glucose} mg/dL</p>
                    </div>

                </div>
            ) : (
                <p>No health readings available yet.</p>
            )}

            <h2>Health History</h2>

            <div className="metric-buttons">
                {metrics.map(metric => (
                    <button
                        key={metric.key}
                        onClick={() => setSelectedMetric(metric.key)}
                        style={{
                            background:
                                selectedMetric === metric.key
                                    ? "#2563eb"
                                    : "#e5e7eb",
                            color:
                                selectedMetric === metric.key
                                    ? "white"
                                    : "black"
                        }}
                    >
                        {metric.label}
                    </button>
                ))}
            </div>

            {readings.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                    <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="recorded_at" />
                        <YAxis unit={selected.unit} />
                        <Tooltip />
                        <Line
                            type="monotone"
                            dataKey={selectedMetric}
                            stroke="#2563eb"
                            strokeWidth={3}
                            dot={{ r: 5 }}
                            activeDot={{ r: 7 }}
                            connectNulls
                        />
                    </LineChart>
                </ResponsiveContainer>
            ) : (
                <p>No historical readings available to display.</p>
            )}

            <p>
                Showing: {selected.label} ({selected.unit})
            </p>
<AIBubble />
        </div>
    );
}

export default PatientDashboard;
