import { useEffect, useState } from "react";
import api from "../../services/api";
import "./PatientMedicalRecords.css";
 
function PatientMedicalRecords() {
    const [readings, setReadings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [formData, setFormData] = useState({
        systolic_bp: "",
        diastolic_bp: "",
        heart_rate: "",
        spo2: "",
        blood_glucose: "",
        notes: ""
    });

    const fetchReadings = async () => {
        try {
            const response = await api.get("/patient/health-readings");

            const data = response.data;

            const readingsArray = Array.isArray(data)
                ? data
                : data["health-readings"] ||
                  data.health_readings ||
                  data.readings ||
                  [];

            setReadings(readingsArray);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to fetch medical records."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReadings();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        const numericFields = [
            "systolic_bp",
            "diastolic_bp",
            "heart_rate",
            "spo2",
            "blood_glucose"
        ];

        for (const field of numericFields) {
            if (formData[field] === "" || Number(formData[field]) <= 0) {
                setError("Please enter valid values for all health readings.");
                return;
            }
        }

        if (Number(formData.spo2) > 100) {
            setError("SpO2 cannot be greater than 100%.");
            return;
        }

        setSubmitting(true);

        try {
            const payload = {
                ...formData,
                systolic_bp: Number(formData.systolic_bp),
                diastolic_bp: Number(formData.diastolic_bp),
                heart_rate: Number(formData.heart_rate),
                spo2: Number(formData.spo2),
                blood_glucose: Number(formData.blood_glucose)
            };

            await api.post("/patient/health-readings", payload);

            setSuccess("Your health reading has been saved successfully!");

            setFormData({
                systolic_bp: "",
                diastolic_bp: "",
                heart_rate: "",
                spo2: "",
                blood_glucose: "",
                notes: ""
            });

            await fetchReadings();

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to save your health reading."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="medical-records-page">

            <div className="medical-records-header">
                <h1>Medical Records</h1>
                <p>Record and monitor your health readings.</p>
            </div>

            <section className="reading-form-section">

                <h2>Add New Health Reading</h2>

                <form onSubmit={handleSubmit}>

                    <div className="reading-form-grid">

                        <div className="reading-input-group">
                            <label>Systolic BP (mmHg)</label>
                            <input
                                type="number"
                                name="systolic_bp"
                                value={formData.systolic_bp}
                                onChange={handleChange}
                                placeholder="e.g. 120"
                                min="1"
                                required
                            />
                        </div>

                        <div className="reading-input-group">
                            <label>Diastolic BP (mmHg)</label>
                            <input
                                type="number"
                                name="diastolic_bp"
                                value={formData.diastolic_bp}
                                onChange={handleChange}
                                placeholder="e.g. 80"
                                min="1"
                                required
                            />
                        </div>

                        <div className="reading-input-group">
                            <label>Heart Rate (bpm)</label>
                            <input
                                type="number"
                                name="heart_rate"
                                value={formData.heart_rate}
                                onChange={handleChange}
                                placeholder="e.g. 75"
                                min="1"
                                required
                            />
                        </div>

                        <div className="reading-input-group">
                            <label>SpO2 (%)</label>
                            <input
                                type="number"
                                name="spo2"
                                value={formData.spo2}
                                onChange={handleChange}
                                placeholder="e.g. 98"
                                min="1"
                                max="100"
                                required
                            />
                        </div>

                        <div className="reading-input-group">
                            <label>Blood Glucose (mg/dL)</label>
                            <input
                                type="number"
                                name="blood_glucose"
                                value={formData.blood_glucose}
                                onChange={handleChange}
                                placeholder="e.g. 100"
                                min="1"
                                required
                            />
                        </div>

                    </div>

                    <div className="reading-input-group notes-group">
                        <label>Additional Notes (Optional)</label>
                        <textarea
                            name="notes"
                            value={formData.notes}
                            onChange={handleChange}
                            placeholder="Enter any additional health information..."
                            rows="4"
                        />
                    </div>

                    {error && (
                        <p className="medical-error">{error}</p>
                    )}

                    {success && (
                        <p className="medical-success">{success}</p>
                    )}

                    <button
                        type="submit"
                        disabled={submitting}
                        className="submit-reading-btn"
                    >
                        {submitting ? "Saving..." : "Save Health Reading"}
                    </button>

                </form>
            </section>

            <section className="reading-history-section">

                <h2>Previous Health Readings</h2>

                {loading ? (
                    <p>Loading medical records...</p>
                ) : readings.length === 0 ? (
                    <p>No medical records available yet.</p>
                ) : (
                    <div className="reading-history-list">

                        {readings.map((reading, index) => (
                            <div
                                className="reading-history-card"
                                key={reading.reading_id || index}
                            >

                                <div className="reading-card-header">
                                    <h3>Health Reading #{index + 1}</h3>

                                    <span>
                                        {reading.recorded_at
                                            ? new Date(
                                                reading.recorded_at
                                              ).toLocaleString()
                                            : "Date unavailable"}
                                    </span>
                                </div>

                                <div className="reading-history-grid">

                                    <div>
                                        <span>Blood Pressure</span>
                                        <strong>
                                            {reading.systolic_bp}/
                                            {reading.diastolic_bp} mmHg
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Heart Rate</span>
                                        <strong>
                                            {reading.heart_rate} bpm
                                        </strong>
                                    </div>

                                    <div>
                                        <span>SpO2</span>
                                        <strong>{reading.spo2}%</strong>
                                    </div>

                                    <div>
                                        <span>Blood Glucose</span>
                                        <strong>
                                            {reading.blood_glucose} mg/dL
                                        </strong>
                                    </div>

                                </div>

                                {reading.notes && (
                                    <div className="reading-notes">
                                        <strong>Notes:</strong> {reading.notes}
                                    </div>
                                )}

                            </div>
                        ))}

                    </div>
                )}

            </section>

        </div>
    );
}

export default PatientMedicalRecords;
