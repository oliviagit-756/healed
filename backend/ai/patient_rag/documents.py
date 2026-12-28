DOCUMENTS = [
    {
        "id": "patients_schema",
        "content": """
        TABLE patients:
        patient_id INT primary key.
        full_name TEXT, age INT, gender TEXT, phone_number TEXT,
        email TEXT, address TEXT, blood_group TEXT, doctor_id INT,
        registration_date TEXT, account_status TEXT.

        The doctor_id column links a patient to doctors.doctor_id.
        Patient profile queries must always be restricted to the
        authenticated patient's patient_id.
        """
    },
    {
        "id": "doctors_schema",
        "content": """
        TABLE doctors:
        doctor_id INT primary key, full_name TEXT, specialization TEXT,
        email TEXT, phone_number TEXT, department TEXT,
        experience_years INT, availability_status TEXT,
        consultation_duration INT.

        Doctor information can be shown to authenticated patients.
        """
    },
    {
        "id": "schedules_schema",
        "content": """
        TABLE doctor_schedules:
        schedule_id INT primary key, doctor_id INT, schedule_date TEXT,
        start_time TEXT, end_time TEXT, slot_duration INT,
        created_at TEXT, approval_status VARCHAR(20).

        Only schedules with approval_status Accepted are bookable.
        schedule_date is stored as text, normally YYYY-MM-DD.
        start_time and end_time are stored as text, normally HH:MM:SS.
        """
    },
    {
        "id": "appointments_schema",
        "content": """
        TABLE appointments:
        appointment_id INT primary key, patient_id INT, doctor_id INT,
        appointment_date TEXT, appointment_time TEXT,
        appointment_type TEXT, reason TEXT, status TEXT,
        booking_date TEXT, updated_at TEXT.

        Appointment records must always be restricted to the authenticated
        patient's patient_id. Pending, Accepted and Confirmed appointments
        occupy a slot. Cancelled and Rejected appointments do not.
        """
    },
    {
        "id": "health_readings_schema",
        "content": """
        TABLE health_readings:
        reading_id INT primary key, patient_id INT,
        systolic_bp INT, diastolic_bp INT, heart_rate INT,
        spo2 INT, blood_glucose INT, recorded_at TEXT, notes TEXT.

        Health readings must always be restricted to the authenticated
        patient's patient_id. Never retrieve another patient's readings.
        """
    },
    {
        "id": "upcoming_appointments_example",
        "content": """
        Question: Show my upcoming appointments.
        SQL:
        SELECT a.appointment_id, d.full_name AS doctor_name,
        a.appointment_date, a.appointment_time, a.appointment_type,
        a.reason, a.status
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.doctor_id
        WHERE a.patient_id = :patient_id
        AND a.appointment_date >= :today
        AND a.status NOT IN ('Cancelled', 'Rejected')
        ORDER BY a.appointment_date, a.appointment_time
        LIMIT :limit
        """
    },
    {
        "id": "appointment_history_example",
        "content": """
        Question: Show my appointment history.
        SQL:
        SELECT appointment_id, doctor_id, appointment_date,
        appointment_time, appointment_type, reason, status
        FROM appointments
        WHERE patient_id = :patient_id
        ORDER BY appointment_date DESC, appointment_time DESC
        LIMIT :limit
        """
    },
    {
        "id": "latest_reading_example",
        "content": """
        Question: Show my latest health reading.
        SQL:
        SELECT reading_id, systolic_bp, diastolic_bp, heart_rate,
        spo2, blood_glucose, recorded_at, notes
        FROM health_readings
        WHERE patient_id = :patient_id
        ORDER BY recorded_at DESC
        LIMIT 1
        """
    },
    {
        "id": "reading_history_example",
        "content": """
        Question: Show my recent health readings.
        SQL:
        SELECT reading_id, systolic_bp, diastolic_bp, heart_rate,
        spo2, blood_glucose, recorded_at, notes
        FROM health_readings
        WHERE patient_id = :patient_id
        ORDER BY recorded_at DESC
        LIMIT :limit
        """
    },
    {
        "id": "assigned_doctor_example",
        "content": """
        Question: Who is my assigned doctor?
        SQL:
        SELECT d.doctor_id, d.full_name, d.specialization,
        d.department, d.experience_years
        FROM patients p
        LEFT JOIN doctors d ON p.doctor_id = d.doctor_id
        WHERE p.patient_id = :patient_id
        LIMIT 1
        """
    },
    {
        "id": "doctors_today_example",
        "content": """
        Question: Which doctors have an accepted schedule today?
        SQL:
        SELECT DISTINCT d.doctor_id, d.full_name, d.specialization,
        d.department, s.start_time, s.end_time
        FROM doctors d
        JOIN doctor_schedules s ON d.doctor_id = s.doctor_id
        WHERE s.schedule_date = :today
        AND s.approval_status = 'Accepted'
        ORDER BY d.full_name
        LIMIT :limit

        This identifies doctors with accepted schedules. It does not
        guarantee that every time within the schedule is still available.
        """
    },
]