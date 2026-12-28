import { useEffect, useState } from "react";
import api from "../../services/api";
import "./DoctorPatients.css";
function DoctorPatients() {
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchPatients() {
            try {
                const response = await api.get("/doctor/patients");
                setPatients(response.data.patients);
            } catch (err) {
                setError("Unable to load assigned patients.");
            } finally {
                setLoading(false);
            }
        }

        fetchPatients();
    }, []);

    if (loading) {
        return <p>Loading patients...</p>;
    }

    if (error) {
        return <p>{error}</p>;
    }

    return (
        <div className="doctor-patients">

            <h1>Assigned Patients</h1>

            <p>Total Patients: {patients.length}</p>

            {patients.length === 0 ? (
                <p>No patients assigned.</p>
            ) : (
                <div className="patients-table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Patient ID</th>
                                <th>Full Name</th>
                                <th>Age</th>
                                <th>Gender</th>
                                <th>Blood Group</th>
                                <th>Phone</th>
                                <th>Email</th>
                                <th>Address</th>
                            </tr>
                        </thead>

                        <tbody>
                            {patients.map(patient => (
                                <tr key={patient.patient_id}>
                                    <td>{patient.patient_id}</td>
                                    <td>{patient.full_name}</td>
                                    <td>{patient.age}</td>
                                    <td>{patient.gender}</td>
                                    <td>{patient.blood_group}</td>
                                    <td>{patient.phone_number}</td>
                                    <td>{patient.email}</td>
                                    <td>{patient.address}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

        </div>
    );
}

export default DoctorPatients;