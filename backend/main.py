# =====================================================
# IMPORTS
# =====================================================

import logging
from consultation_routes import router as consultation_router
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime, timedelta
from typing import Optional
from auth_routes import router as auth_router
from database import engine, get_db
from auth import get_current_user, require_roles
from ai.voice_routes import router as voice_router
logger = logging.getLogger(__name__)


# =====================================================
# APPLICATION CONFIGURATION
# =====================================================

app = FastAPI(
    title="Healed",
    description="Healthcare Management System API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://healed-eight.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(voice_router)
app.include_router(consultation_router)


# =====================================================
# PYDANTIC MODELS
# =====================================================

class PatientHealthReading(BaseModel):
    systolic_bp: int = Field(gt=0)
    diastolic_bp: int = Field(gt=0)
    heart_rate: int = Field(gt=0)
    spo2: int = Field(gt=0, le=100)
    blood_glucose: int = Field(gt=0)
    notes: str | None = None


class HealthReadings(PatientHealthReading):
    patient_id: int


class PatientAppointmentCreate(BaseModel):
    doctor_id: int
    appointment_date: str
    appointment_time: str
    appointment_type: str
    reason: str


class AppointmentCreate(PatientAppointmentCreate):
    patient_id: int


class AppointmentReschedule(BaseModel):
    appointment_date: str
    appointment_time: str


class AppointmentStatusUpdate(BaseModel):
    status: str


class DoctorSchedule(BaseModel):
    doctor_id: int
    schedule_date: str
    start_time: str
    end_time: str
    slot_duration: int


class ScheduleApprovalUpdate(BaseModel):
    approval_status: str

class RecurringDoctorSchedule(BaseModel):
    doctor_id: int
    start_date: str
    end_date: str
    weekdays: list[int]
    start_time: str
    end_time: str
    slot_duration: int

# =====================================================
# COMMON HELPER FUNCTIONS
# =====================================================

def normalize_time(value):

    if isinstance(value, timedelta):
        seconds = int(value.total_seconds())

        return (
            f"{seconds // 3600:02d}:"
            f"{(seconds % 3600) // 60:02d}:"
            f"{seconds % 60:02d}"
        )

    return str(value)


def fetch_rows(db, query, params=None):

    result = db.execute(
        text(query),
        params or {}
    )

    rows = [dict(row) for row in result.mappings().all()]

    # Convert MySQL TIME values into readable strings
    for row in rows:
        for key in row:
            if isinstance(row[key], timedelta):
                row[key] = normalize_time(row[key])

    return rows


def get_patient_id(current_user):

    patient_id = current_user["patient_id"]

    if patient_id is None:
        raise HTTPException(
            status_code=404,
            detail="Patient profile not found."
        )

    return patient_id


def check_doctor_access(current_user, doctor_id):

    if current_user["role"] == "doctor":

        if current_user["doctor_id"] != doctor_id:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission."
            )


def handle_db_error(db, error, message):

    db.rollback()

    if isinstance(error, HTTPException):
        raise error

    logger.exception(message)

    raise HTTPException(
        status_code=500,
        detail=message
    ) from error


# =====================================================
# HEALTH READING HELPER
# =====================================================

def save_health_reading(db, patient_id, reading):

    try:

        result = db.execute(
            text("""
                INSERT INTO health_readings (
                    patient_id,
                    systolic_bp,
                    diastolic_bp,
                    heart_rate,
                    spo2,
                    blood_glucose,
                    recorded_at,
                    notes
                )
                VALUES (
                    :patient_id,
                    :systolic_bp,
                    :diastolic_bp,
                    :heart_rate,
                    :spo2,
                    :blood_glucose,
                    NOW(),
                    :notes
                )
            """),
            {
                "patient_id": patient_id,
                "systolic_bp": reading.systolic_bp,
                "diastolic_bp": reading.diastolic_bp,
                "heart_rate": reading.heart_rate,
                "spo2": reading.spo2,
                "blood_glucose": reading.blood_glucose,
                "notes": reading.notes
            }
        )

        reading_id = result.lastrowid

        db.commit()

        return {
            "message": "Health reading submitted successfully.",
            "reading_id": reading_id
        }

    except Exception as e:
        handle_db_error(
            db, e, "Unable to save health reading."
        )


# =====================================================
# APPOINTMENT HELPER FUNCTIONS
# =====================================================

def lock_doctor(db, doctor_id):

    doctor = db.execute(
        text("""
            SELECT doctor_id
            FROM doctors
            WHERE doctor_id = :doctor_id
            FOR UPDATE
        """),
        {"doctor_id": doctor_id}
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=404,
            detail="Doctor not found."
        )


def validate_appointment_slot(
    db,
    doctor_id,
    appointment_date,
    appointment_time,
    exclude_id=None
):

    # Validate selected date and time
    try:

        selected = datetime.strptime(
            f"{appointment_date} {appointment_time}",
            "%Y-%m-%d %H:%M:%S"
        )

    except ValueError:

        raise HTTPException(
            status_code=400,
            detail="Invalid date or time format."
        )

    if selected <= datetime.now():

        raise HTTPException(
            status_code=400,
            detail="Cannot book a past appointment."
        )

    # Fetch approved schedules
    schedules = db.execute(
        text("""
            SELECT *
            FROM doctor_schedules
            WHERE doctor_id = :doctor_id
            AND schedule_date = :schedule_date
            AND approval_status = 'Accepted'
            FOR UPDATE
        """),
        {
            "doctor_id": doctor_id,
            "schedule_date": appointment_date
        }
    ).mappings().all()

    valid_slot = False

    for schedule in schedules:

        start = datetime.strptime(
            f"{appointment_date} "
            f"{normalize_time(schedule['start_time'])}",
            "%Y-%m-%d %H:%M:%S"
        )

        end = datetime.strptime(
            f"{appointment_date} "
            f"{normalize_time(schedule['end_time'])}",
            "%Y-%m-%d %H:%M:%S"
        )

        duration = schedule["slot_duration"]

        if not duration or duration <= 0:
            continue

        if selected < start:
            continue

        if selected + timedelta(minutes=duration) > end:
            continue

        difference = (selected - start).total_seconds()

        if difference % (duration * 60) == 0:

            valid_slot = True
            break

    if not valid_slot:

        raise HTTPException(
            status_code=400,
            detail="Selected appointment slot is unavailable."
        )

    # Check existing bookings
    existing = db.execute(
        text("""
            SELECT appointment_id
            FROM appointments
            WHERE doctor_id = :doctor_id
            AND appointment_date = :appointment_date
            AND appointment_time = :appointment_time
            AND status IN ('Pending', 'Accepted', 'Confirmed')
            AND (
                :exclude_id IS NULL
                OR appointment_id != :exclude_id
            )
            FOR UPDATE
        """),
        {
            "doctor_id": doctor_id,
            "appointment_date": appointment_date,
            "appointment_time": appointment_time,
            "exclude_id": exclude_id
        }
    ).first()

    if existing:

        raise HTTPException(
            status_code=409,
            detail="This appointment slot is already booked."
        )


def notify_doctor(
    db,
    doctor_id,
    appointment_id,
    message
):

    db.execute(
        text("""
            INSERT INTO doctor_notifications (
                doctor_id,
                appointment_id,
                message
            )
            VALUES (
                :doctor_id,
                :appointment_id,
                :message
            )
        """),
        {
            "doctor_id": doctor_id,
            "appointment_id": appointment_id,
            "message": message
        }
    )


def save_appointment(db, patient_id, appointment):

    try:

        # Check patient exists
        patient = db.execute(
            text("""
                SELECT patient_id
                FROM patients
                WHERE patient_id = :patient_id
            """),
            {"patient_id": patient_id}
        ).first()

        if not patient:

            raise HTTPException(
                status_code=404,
                detail="Patient not found."
            )

        # Lock doctor to serialize appointment bookings
        lock_doctor(db, appointment.doctor_id)

        validate_appointment_slot(
            db,
            appointment.doctor_id,
            appointment.appointment_date,
            appointment.appointment_time
        )

        # Create appointment
        result = db.execute(
            text("""
                INSERT INTO appointments (
                    patient_id,
                    doctor_id,
                    appointment_date,
                    appointment_time,
                    appointment_type,
                    booking_date,
                    reason,
                    status,
                    updated_at
                )
                VALUES (
                    :patient_id,
                    :doctor_id,
                    :appointment_date,
                    :appointment_time,
                    :appointment_type,
                    NOW(),
                    :reason,
                    'Pending',
                    NOW()
                )
            """),
            {
                "patient_id": patient_id,
                "doctor_id": appointment.doctor_id,
                "appointment_date": appointment.appointment_date,
                "appointment_time": appointment.appointment_time,
                "appointment_type": appointment.appointment_type,
                "reason": appointment.reason
            }
        )

        appointment_id = result.lastrowid

        # Create doctor notification
        notify_doctor(
            db,
            appointment.doctor_id,
            appointment_id,
            f"New appointment request received for "
            f"{appointment.appointment_date} at "
            f"{appointment.appointment_time}."
        )

        db.commit()

        return {
            "message": "Appointment booked successfully!",
            "appointment_id": appointment_id,
            "doctor_notification": "Created successfully"
        }

    except Exception as e:

        handle_db_error(
            db, e, "Unable to book appointment."
        )


# =====================================================
# SYSTEM APIs
# =====================================================

@app.get("/")
def home():

    return {
        "message": "Welcome to Healed!",
        "status": "Backend is running"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "application": "Healed"
    }


@app.get("/db-test")
def test_database():

    try:

        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "message": "Healed database connected successfully!"
        }

    except Exception:

        logger.exception("Database connection failed")

        raise HTTPException(
            status_code=500,
            detail="Database connection failed."
        )


# =====================================================
# GENERAL PATIENT AND DOCTOR APIs
# =====================================================

@app.get("/patients")
def get_patients(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles("admin"))
):
    patients = db.execute(
        text("SELECT * FROM patients")
    ).mappings().all()

    return {
        "total_patients": len(patients),
        "patients": patients
    }

@app.get("/doctors")
def get_doctors(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    doctors = fetch_rows(
        db,
        """
            SELECT doctor_id, full_name, specialization
            FROM doctors
        """
    )

    return {
        "total_doctors": len(doctors),
        "doctors": doctors
    }


# =====================================================
# GENERAL APPOINTMENT APIs
# =====================================================

@app.get("/appointments")
def get_appointments(
    current_user: dict = Depends(require_roles("admin", "doctor")),
    db: Session = Depends(get_db)
):

    query = """
        SELECT
            a.appointment_id,
            a.patient_id,
            p.full_name AS patient_name,
            a.doctor_id,
            d.full_name AS doctor_name,
            a.appointment_date,
            a.appointment_time,
            a.appointment_type,
            a.reason,
            a.status,
            a.booking_date
        FROM appointments a
        JOIN patients p
            ON a.patient_id = p.patient_id
        JOIN doctors d
            ON a.doctor_id = d.doctor_id
    """

    params = {}

    if current_user["role"] == "doctor":

        query += """
            WHERE a.doctor_id = :doctor_id
        """

        params["doctor_id"] = current_user["doctor_id"]

    query += """
        ORDER BY
            a.appointment_date DESC,
            a.appointment_time DESC
    """

    appointments = fetch_rows(db, query, params)

    return {
        "total_appointments": len(appointments),
        "appointments": appointments
    }


# Admin books appointment for a patient
@app.post("/appointments")
def create_appointment(
    appointment: AppointmentCreate,
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    return save_appointment(
        db,
        appointment.patient_id,
        appointment
    )


# =====================================================
# AVAILABLE APPOINTMENT SLOTS
# =====================================================

@app.get("/available-slots/{doctor_id}/{schedule_date}")
def get_available_slots(
    doctor_id: int,
    schedule_date: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    try:

        datetime.strptime(
            schedule_date,
            "%Y-%m-%d"
        )

    except ValueError:

        raise HTTPException(
            status_code=400,
            detail="Invalid date format. Use YYYY-MM-DD."
        )

    # Fetch approved schedules
    schedules = fetch_rows(
        db,
        """
            SELECT *
            FROM doctor_schedules
            WHERE doctor_id = :doctor_id
            AND schedule_date = :schedule_date
            AND approval_status = 'Accepted'
        """,
        {
            "doctor_id": doctor_id,
            "schedule_date": schedule_date
        }
    )

    if not schedules:

        return {
            "doctor_id": doctor_id,
            "schedule_date": schedule_date,
            "total_slots": 0,
            "message": "No approved schedule found",
            "available_slots": []
        }

    # Fetch booked appointments
    booked_appointments = fetch_rows(
        db,
        """
            SELECT appointment_time
            FROM appointments
            WHERE doctor_id = :doctor_id
            AND appointment_date = :schedule_date
            AND status IN ('Pending', 'Accepted', 'Confirmed')
        """,
        {
            "doctor_id": doctor_id,
            "schedule_date": schedule_date
        }
    )

    booked_times = {
        normalize_time(appointment["appointment_time"])
        for appointment in booked_appointments
    }

    available_slots = []
    now = datetime.now()

    for schedule in schedules:

        try:

            start = datetime.strptime(
                f"{schedule_date} "
                f"{normalize_time(schedule['start_time'])}",
                "%Y-%m-%d %H:%M:%S"
            )

            end = datetime.strptime(
                f"{schedule_date} "
                f"{normalize_time(schedule['end_time'])}",
                "%Y-%m-%d %H:%M:%S"
            )

        except (ValueError, TypeError):

            raise HTTPException(
                status_code=500,
                detail="Invalid time format in doctor schedule."
            )

        duration = schedule["slot_duration"]

        if not duration or duration <= 0:

            raise HTTPException(
                status_code=500,
                detail="Invalid slot duration in doctor schedule."
            )

        current_time = start

        while current_time + timedelta(minutes=duration) <= end:

            slot_time = current_time.strftime("%H:%M:%S")

            if (
                slot_time not in booked_times
                and current_time > now
            ):

                available_slots.append(slot_time)

            current_time += timedelta(minutes=duration)

    available_slots = sorted(set(available_slots))

    return {
        "doctor_id": doctor_id,
        "schedule_date": schedule_date,
        "total_slots": len(available_slots),
        "available_slots": available_slots
    }


# =====================================================
# DOCTOR APPOINTMENT STATUS UPDATE
# =====================================================

@app.patch("/appointments/{appointment_id}/status")
def update_appointment_status(
    appointment_id: int,
    update: AppointmentStatusUpdate,
    current_user: dict = Depends(require_roles("doctor")),
    db: Session = Depends(get_db)
):

    if update.status not in ["Accepted", "Rejected"]:

        raise HTTPException(
            status_code=400,
            detail="Invalid appointment status."
        )

    try:

        appointment = db.execute(
            text("""
                SELECT status, doctor_id
                FROM appointments
                WHERE appointment_id = :appointment_id
                AND doctor_id = :doctor_id
                FOR UPDATE
            """),
            {
                "appointment_id": appointment_id,
                "doctor_id": current_user["doctor_id"]
            }
        ).mappings().first()

        if not appointment:

            raise HTTPException(
                status_code=404,
                detail="Appointment not found."
            )

        if appointment["status"] != "Pending":

            raise HTTPException(
                status_code=409,
                detail="Only pending appointments can be updated."
            )

        db.execute(
            text("""
                UPDATE appointments
                SET status = :status,
                    updated_at = NOW()
                WHERE appointment_id = :appointment_id
                AND doctor_id = :doctor_id
                AND status = 'Pending'
            """),
            {
                "status": update.status,
                "appointment_id": appointment_id,
                "doctor_id": current_user["doctor_id"]
            }
        )

        db.commit()

        return {
            "message": (
                f"Appointment {update.status.lower()} successfully"
            ),
            "appointment_id": appointment_id,
            "status": update.status
        }

    except Exception as e:

        handle_db_error(
            db, e, "Unable to update appointment."
        )


# =====================================================
# GENERAL HEALTH READING APIs
# =====================================================

@app.get("/health-readings")
def get_hr(
    current_user: dict = Depends(require_roles("doctor", "admin")),
    db: Session = Depends(get_db)
):

    if current_user["role"] == "doctor":

        readings = fetch_rows(
            db,
            """
                SELECT h.*
                FROM health_readings h
                JOIN patients p
                    ON h.patient_id = p.patient_id
                WHERE p.doctor_id = :doctor_id
                OR p.patient_id IN (
                    SELECT patient_id
                    FROM appointments
                    WHERE doctor_id = :doctor_id
                    AND status = 'Accepted'
                )
            """,
            {"doctor_id": current_user["doctor_id"]}
        )

    else:

        readings = fetch_rows(
            db,
            "SELECT * FROM health_readings"
        )

    return {
        "total_readings": len(readings),
        "health-readings": readings
    }


@app.post("/health-readings")
def create_health_reading(
    reading: HealthReadings,
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    return save_health_reading(
        db,
        reading.patient_id,
        reading
    )


# =====================================================
# ALERTS AND NOTIFICATIONS
# =====================================================

@app.get("/alerts")
def get_alerts(
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    alerts = fetch_rows(
        db,
        "SELECT * FROM patient_alerts"
    )

    return {
        "total_alerts": len(alerts),
        "alerts": alerts
    }


@app.get("/notifications")
def get_notifications(
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    notifications = fetch_rows(
        db,
        "SELECT * FROM notifications"
    )

    return {
        "total_notifications": len(notifications),
        "notifications": notifications
    }


# =====================================================
# ADMIN SCHEDULE APIs
# =====================================================

@app.get("/schedules")
def get_schedules(
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    schedules = fetch_rows(
        db,
        "SELECT * FROM doctor_schedules"
    )

    return {
        "total_schedules": len(schedules),
        "schedules": schedules
    }


@app.post("/schedules")
def create_schedule(
    schedule: DoctorSchedule,
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    # Validate date and time
    try:

        datetime.strptime(
            schedule.schedule_date,
            "%Y-%m-%d"
        )

        starting = datetime.strptime(
            schedule.start_time,
            "%H:%M:%S"
        )

        ending = datetime.strptime(
            schedule.end_time,
            "%H:%M:%S"
        )

    except ValueError:

        raise HTTPException(
            status_code=400,
            detail="Invalid date or time format."
        )

    if starting >= ending:

        raise HTTPException(
            status_code=400,
            detail="End time must be larger than start time."
        )

    if schedule.slot_duration <= 0:

        raise HTTPException(
            status_code=400,
            detail="Slot duration must be greater than zero."
        )

    if (
        ending - starting
    ).total_seconds() < schedule.slot_duration * 60:

        raise HTTPException(
            status_code=400,
            detail="Schedule must contain at least one complete slot."
        )

    try:

        lock_doctor(db, schedule.doctor_id)

        # Prevent overlapping active schedules
        overlapping = db.execute(
            text("""
                SELECT schedule_id
                FROM doctor_schedules
                WHERE doctor_id = :doctor_id
                AND schedule_date = :schedule_date
                AND approval_status IN ('Pending', 'Accepted')
                AND start_time < :end_time
                AND end_time > :start_time
                FOR UPDATE
            """),
            {
                "doctor_id": schedule.doctor_id,
                "schedule_date": schedule.schedule_date,
                "start_time": schedule.start_time,
                "end_time": schedule.end_time
            }
        ).first()

        if overlapping:

            raise HTTPException(
                status_code=409,
                detail="This schedule overlaps an existing schedule."
            )

        result = db.execute(
            text("""
                INSERT INTO doctor_schedules (
                    doctor_id,
                    schedule_date,
                    start_time,
                    end_time,
                    slot_duration,
                    approval_status
                )
                VALUES (
                    :doctor_id,
                    :schedule_date,
                    :start_time,
                    :end_time,
                    :slot_duration,
                    'Pending'
                )
            """),
            {
                "doctor_id": schedule.doctor_id,
                "schedule_date": schedule.schedule_date,
                "start_time": schedule.start_time,
                "end_time": schedule.end_time,
                "slot_duration": schedule.slot_duration
            }
        )

        schedule_id = result.lastrowid

        db.commit()

        return {
            "message": "Schedule submitted",
            "doctor_id": schedule.doctor_id,
            "schedule_id": schedule_id,
            "approval_status": "Pending"
        }

    except Exception as e:

        handle_db_error(
            db, e, "Unable to create schedule."
        )

# =====================================================
# DOCTOR DASHBOARD
# =====================================================

@app.get("/doctor/dashboard")
def doctor_dashboard(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles("doctor"))
):

    from consultation_routes import now_ist

    doctor_id = current_user["doctor_id"]

    params = {
        "doctor_id": doctor_id,
        "today": now_ist().date().isoformat()
    }

    doctor = db.execute(text("""
        SELECT doctor_id, full_name, specialization, department
        FROM doctors
        WHERE doctor_id = :doctor_id
    """), params).mappings().first()

    if not doctor:
        raise HTTPException(404, "Doctor not found.")

    today_appointments = fetch_rows(db, """
        SELECT
            a.appointment_id,
            a.patient_id,
            p.full_name AS patient_name,
            a.appointment_date,
            a.appointment_time,
            a.appointment_type,
            a.department,
            a.status
        FROM appointments a
        JOIN patients p ON a.patient_id = p.patient_id
        WHERE a.doctor_id = :doctor_id
        AND a.appointment_date = :today
        AND a.status IN (
            'Pending', 'Accepted', 'Confirmed', 'In Progress'
        )
        ORDER BY a.appointment_time
    """, params)

    completed = db.execute(text("""
        SELECT COUNT(*)
        FROM consultations
        WHERE doctor_id = :doctor_id
        AND status = 'Completed'
    """), params).scalar()

    total_consulted_patients = db.execute(text("""
        SELECT COUNT(DISTINCT patient_id)
        FROM consultations
        WHERE doctor_id = :doctor_id
        AND status = 'Completed'
    """), params).scalar()

    upcoming = db.execute(text("""
        SELECT COUNT(*)
        FROM appointments
        WHERE doctor_id = :doctor_id
        AND appointment_date > :today
        AND status IN ('Pending', 'Accepted', 'Confirmed')
    """), params).scalar()

    recent_consultations = fetch_rows(db, """
        SELECT
            c.consultation_id,
            c.patient_id,
            p.full_name AS patient_name,
            c.department,
            c.consultation_type,
            c.consultation_date,
            c.status
        FROM consultations c
        JOIN patients p ON c.patient_id = p.patient_id
        WHERE c.doctor_id = :doctor_id
        ORDER BY c.consultation_date DESC
        LIMIT 10
    """, params)

    return {
        "doctor": dict(doctor),
        "today_appointments": len(today_appointments),
        "today_appointment_list": today_appointments,
        "upcoming_appointments": upcoming,
        "completed_consultations": completed,
        "total_consulted_patients": total_consulted_patients,
        "recent_consultations": recent_consultations
    }

@app.post("/schedules/bulk")
def create_recurring_schedule(
    schedule: RecurringDoctorSchedule,
    current_user: dict = Depends(require_roles("admin")),
    db: Session = Depends(get_db)
):

    try:
        start_date = datetime.strptime(
            schedule.start_date, "%Y-%m-%d"
        ).date()

        end_date = datetime.strptime(
            schedule.end_date, "%Y-%m-%d"
        ).date()

        starting = datetime.strptime(
            schedule.start_time, "%H:%M:%S"
        )

        ending = datetime.strptime(
            schedule.end_time, "%H:%M:%S"
        )

    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid date or time format."
        )

    # Validate date range
    if start_date < datetime.now().date():
        raise HTTPException(
            status_code=400,
            detail="Start date cannot be in the past."
        )

    if end_date < start_date:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be before start date."
        )

    if (end_date - start_date).days >= 90:
        raise HTTPException(
            status_code=400,
            detail="Maximum scheduling range is 90 days."
        )

    # Validate weekdays
    weekdays = set(schedule.weekdays)

    if not weekdays or not weekdays.issubset(set(range(7))):
        raise HTTPException(
            status_code=400,
            detail="Select valid working days."
        )

    # Validate time
    if starting >= ending:
        raise HTTPException(
            status_code=400,
            detail="End time must be later than start time."
        )

    if schedule.slot_duration <= 0:
        raise HTTPException(
            status_code=400,
            detail="Slot duration must be greater than zero."
        )

    if (
        ending - starting
    ).total_seconds() < schedule.slot_duration * 60:

        raise HTTPException(
            status_code=400,
            detail="Schedule must contain at least one complete slot."
        )

    # Generate matching dates
    selected_dates = []
    current_date = start_date

    while current_date <= end_date:

        if current_date.weekday() in weekdays:
            selected_dates.append(
                current_date.isoformat()
            )

        current_date += timedelta(days=1)

    if not selected_dates:
        raise HTTPException(
            status_code=400,
            detail="No working days found in the selected range."
        )

    try:

        lock_doctor(db, schedule.doctor_id)

        created_schedules = []

        for schedule_date in selected_dates:

            params = {
                "doctor_id": schedule.doctor_id,
                "schedule_date": schedule_date,
                "start_time": schedule.start_time,
                "end_time": schedule.end_time,
                "slot_duration": schedule.slot_duration
            }

            # Check overlapping schedules
            overlapping = db.execute(
                text("""
                    SELECT schedule_id
                    FROM doctor_schedules
                    WHERE doctor_id = :doctor_id
                    AND schedule_date = :schedule_date
                    AND approval_status IN ('Pending', 'Accepted')
                    AND start_time < :end_time
                    AND end_time > :start_time
                    FOR UPDATE
                """),
                params
            ).first()

            if overlapping:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"An overlapping schedule exists "
                        f"on {schedule_date}. "
                        f"No new schedules were created."
                    )
                )

            # Insert schedule
            result = db.execute(
                text("""
                    INSERT INTO doctor_schedules (
                        doctor_id,
                        schedule_date,
                        start_time,
                        end_time,
                        slot_duration,
                        approval_status
                    )
                    VALUES (
                        :doctor_id,
                        :schedule_date,
                        :start_time,
                        :end_time,
                        :slot_duration,
                        'Pending'
                    )
                """),
                params
            )

            created_schedules.append({
                "schedule_id": result.lastrowid,
                "schedule_date": schedule_date
            })

        db.commit()

        return {
            "message": "Recurring schedules submitted successfully",
            "doctor_id": schedule.doctor_id,
            "total_created": len(created_schedules),
            "approval_status": "Pending",
            "schedules": created_schedules
        }

    except Exception as e:

        handle_db_error(
            db,
            e,
            "Unable to create recurring schedules."
        )

# =====================================================
# DOCTOR SCHEDULE APIs
# =====================================================

@app.get("/doctor/schedules")
def get_doctor_schedules(
    current_user: dict = Depends(require_roles("doctor")),
    db: Session = Depends(get_db)
):
    doctor_id = current_user["doctor_id"]

    if doctor_id is None:
        raise HTTPException(
            status_code=403,
            detail="Doctor profile is not linked to this account."
        )

    schedules = fetch_rows(
        db,
        """
            SELECT
                schedule_id,
                doctor_id,
                schedule_date,
                start_time,
                end_time,
                slot_duration,
                approval_status
            FROM doctor_schedules
            WHERE doctor_id = :doctor_id
            ORDER BY schedule_date ASC, start_time ASC
        """,
        {"doctor_id": doctor_id}
    )

    return {
        "doctor_id": doctor_id,
        "total_schedules": len(schedules),
        "schedules": schedules
    }


@app.patch("/doctor/schedules/{schedule_id}/approval")
def update_schedule_approval(
    schedule_id: int,
    update: ScheduleApprovalUpdate,
    current_user: dict = Depends(require_roles("doctor")),
    db: Session = Depends(get_db)
):
    doctor_id = current_user["doctor_id"]

    if doctor_id is None:
        raise HTTPException(
            status_code=403,
            detail="Doctor profile is not linked to this account."
        )

    if update.approval_status not in ["Accepted", "Rejected"]:
        raise HTTPException(
            status_code=400,
            detail="Approval status must be Accepted or Rejected."
        )

    try:
        lock_doctor(db, doctor_id)

        schedule = db.execute(
            text("""
                SELECT *
                FROM doctor_schedules
                WHERE schedule_id = :schedule_id
                AND doctor_id = :doctor_id
                FOR UPDATE
            """),
            {
                "schedule_id": schedule_id,
                "doctor_id": doctor_id
            }
        ).mappings().first()

        if not schedule:
            raise HTTPException(
                status_code=404,
                detail="Schedule not found."
            )

        if schedule["approval_status"] != "Pending":
            raise HTTPException(
                status_code=409,
                detail="Only pending schedules can be updated."
            )

        if update.approval_status == "Rejected":
            existing_booking = db.execute(
                text("""
                    SELECT appointment_id
                    FROM appointments
                    WHERE doctor_id = :doctor_id
                    AND appointment_date = :schedule_date
                    AND appointment_time >= :start_time
                    AND appointment_time < :end_time
                    AND status IN (
                        'Pending',
                        'Accepted',
                        'Confirmed'
                    )
                    LIMIT 1
                    FOR UPDATE
                """),
                {
                    "doctor_id": doctor_id,
                    "schedule_date": schedule["schedule_date"],
                    "start_time": normalize_time(
                        schedule["start_time"]
                    ),
                    "end_time": normalize_time(
                        schedule["end_time"]
                    )
                }
            ).first()

            if existing_booking:
                raise HTTPException(
                    status_code=409,
                    detail="This schedule has existing appointments and cannot be rejected."
                )

        if update.approval_status == "Accepted":
            overlapping = db.execute(
                text("""
                    SELECT schedule_id
                    FROM doctor_schedules
                    WHERE doctor_id = :doctor_id
                    AND schedule_date = :schedule_date
                    AND schedule_id != :schedule_id
                    AND approval_status = 'Accepted'
                    AND start_time < :end_time
                    AND end_time > :start_time
                    LIMIT 1
                    FOR UPDATE
                """),
                {
                    "doctor_id": doctor_id,
                    "schedule_date": schedule["schedule_date"],
                    "schedule_id": schedule_id,
                    "start_time": normalize_time(
                        schedule["start_time"]
                    ),
                    "end_time": normalize_time(
                        schedule["end_time"]
                    )
                }
            ).first()

            if overlapping:
                raise HTTPException(
                    status_code=409,
                    detail="This schedule overlaps an already accepted schedule."
                )

        result = db.execute(
            text("""
                UPDATE doctor_schedules
                SET approval_status = :approval_status
                WHERE schedule_id = :schedule_id
                AND doctor_id = :doctor_id
                AND approval_status = 'Pending'
            """),
            {
                "approval_status": update.approval_status,
                "schedule_id": schedule_id,
                "doctor_id": doctor_id
            }
        )

        if result.rowcount != 1:
            raise HTTPException(
                status_code=409,
                detail="Schedule was already updated. Please refresh."
            )

        db.commit()

        return {
            "message": (
                f"Schedule {update.approval_status.lower()} successfully."
            ),
            "schedule_id": schedule_id,
            "doctor_id": doctor_id,
            "approval_status": update.approval_status
        }

    except Exception as e:
        handle_db_error(
            db, e, "Unable to update schedule."
        )

# =====================================================
# DOCTOR NOTIFICATION APIs
# =====================================================

@app.get("/doctor-notifications/{doctor_id}")
def get_doctor_notifications(
    doctor_id: int,
    current_user: dict = Depends(require_roles("doctor")),
    db: Session = Depends(get_db)
):

    check_doctor_access(current_user, doctor_id)

    notifications = fetch_rows(
        db,
        """
            SELECT
                n.notification_id,
                n.doctor_id,
                n.appointment_id,
                n.message,
                n.is_read,
                n.created_at,
                a.patient_id,
                p.full_name AS patient_name,
                a.appointment_date,
                a.appointment_time,
                a.status AS appointment_status
            FROM doctor_notifications n
            JOIN appointments a
                ON n.appointment_id = a.appointment_id
            JOIN patients p
                ON a.patient_id = p.patient_id
            WHERE n.doctor_id = :doctor_id
            ORDER BY n.created_at DESC
        """,
        {"doctor_id": doctor_id}
    )

    unread_count = sum(
        1 for notification in notifications
        if not notification["is_read"]
    )

    return {
        "total_notifications": len(notifications),
        "unread_count": unread_count,
        "notifications": notifications
    }


@app.patch("/doctor-notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    current_user: dict = Depends(require_roles("doctor")),
    db: Session = Depends(get_db)
):

    try:

        notification = db.execute(
            text("""
                SELECT notification_id
                FROM doctor_notifications
                WHERE notification_id = :notification_id
                AND doctor_id = :doctor_id
                FOR UPDATE
            """),
            {
                "notification_id": notification_id,
                "doctor_id": current_user["doctor_id"]
            }
        ).first()

        if not notification:

            raise HTTPException(
                status_code=404,
                detail="Notification not found."
            )

        db.execute(
            text("""
                UPDATE doctor_notifications
                SET is_read = TRUE
                WHERE notification_id = :notification_id
                AND doctor_id = :doctor_id
            """),
            {
                "notification_id": notification_id,
                "doctor_id": current_user["doctor_id"]
            }
        )

        db.commit()

        return {
            "message": "Notification marked as read successfully."
        }

    except Exception as e:

        handle_db_error(
            db, e, "Unable to update notification."
        )


# =====================================================
# DOCTOR PATIENT SEARCH
# =====================================================

@app.get("/doctor/patients")
def search_patients(
    search: str = "",
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles("doctor"))
):
    doctor_id = current_user["doctor_id"]

    if doctor_id is None:
        raise HTTPException(
            status_code=403,
            detail="Doctor profile not linked"
        )

    search = search.strip()

    query = """
        SELECT
            patient_id,
            full_name,
            age,
            gender,
            phone_number,
            email,
            address,
            blood_group,
            doctor_id
        FROM patients
        WHERE doctor_id = :doctor_id
    """

    params = {"doctor_id": doctor_id}

    if search:
        if search.isdigit():
            query += " AND patient_id = :patient_id"
            params["patient_id"] = int(search)
        else:
            query += " AND full_name LIKE :search"
            params["search"] = f"%{search}%"

    query += " ORDER BY full_name"

    result = db.execute(
        text(query), params
    ).mappings().all()

    patients = [dict(row) for row in result]

    if search:
        for patient in patients:
            readings = db.execute(text("""
                SELECT *
                FROM health_readings
                WHERE patient_id = :patient_id
                ORDER BY recorded_at DESC
            """), {
                "patient_id": patient["patient_id"]
            }).mappings().all()

            patient["health_readings"] = [
                dict(row) for row in readings
            ]

    return {
        "total_patients": len(patients),
        "patients": patients
    }

# =====================================================
# PATIENT PROFILE APIs
# =====================================================

class PatientProfileUpdate(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True
    )

    full_name: str = Field(min_length=2, max_length=100)
    age: Optional[int] = Field(default=None, ge=0, le=120)
    gender: Optional[str] = Field(default=None, max_length=50)
    phone_number: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = Field(default=None, max_length=500)
    blood_group: Optional[str] = None


def fetch_patient_profile(db, patient_id):

    patient = db.execute(
        text("""
            SELECT
                p.patient_id,
                p.full_name,
                p.age,
                p.gender,
                p.phone_number,
                p.email,
                p.address,
                p.blood_group,
                p.doctor_id,
                p.registration_date,
                p.account_status,
                d.full_name AS doctor_name,
                d.specialization AS doctor_specialization
            FROM patients p
            LEFT JOIN doctors d
                ON p.doctor_id = d.doctor_id
            WHERE p.patient_id = :patient_id
        """),
        {"patient_id": patient_id}
    ).mappings().first()

    if not patient:
        raise HTTPException(
            status_code=404,
            detail="Patient profile not found."
        )

    return dict(patient)


@app.get("/patient/profile")
def get_patient_profile(
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    return {
        "patient": fetch_patient_profile(db, patient_id)
    }


@app.patch("/patient/profile")
def update_patient_profile(
    profile: PatientProfileUpdate,
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    valid_blood_groups = {
        "A+", "A-", "B+", "B-",
        "AB+", "AB-", "O+", "O-"
    }

    if (
        profile.blood_group
        and profile.blood_group not in valid_blood_groups
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid blood group."
        )

    try:

        fetch_patient_profile(db, patient_id)

        db.execute(
            text("""
                UPDATE patients
                SET
                    full_name = :full_name,
                    age = :age,
                    gender = :gender,
                    phone_number = :phone_number,
                    address = :address,
                    blood_group = :blood_group
                WHERE patient_id = :patient_id
            """),
            {
                "full_name": profile.full_name,
                "age": profile.age,
                "gender": profile.gender or None,
                "phone_number": profile.phone_number or None,
                "address": profile.address or None,
                "blood_group": profile.blood_group or None,
                "patient_id": patient_id
            }
        )

        # Keep the login account name synchronized
        db.execute(
            text("""
                UPDATE users
                SET username = :username
                WHERE user_id = :user_id
                AND patient_id = :patient_id
                AND role = 'patient'
            """),
            {
                "username": profile.full_name,
                "user_id": current_user["user_id"],
                "patient_id": patient_id
            }
        )

        updated_patient = fetch_patient_profile(
            db, patient_id
        )

        db.commit()

        return {
            "message": "Profile updated successfully.",
            "patient": updated_patient
        }

    except Exception as e:

        handle_db_error(
            db,
            e,
            "Unable to update patient profile."
        )
        
# =====================================================
# PATIENT DASHBOARD API
# =====================================================

@app.get("/patient/dashboard")
def get_patient_dashboard(
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    patient = db.execute(
        text("""
            SELECT
                patient_id,
                full_name,
                age,
                gender,
                phone_number,
                email,
                address,
                blood_group,
                doctor_id
            FROM patients
            WHERE patient_id = :patient_id
        """),
        {"patient_id": patient_id}
    ).mappings().first()

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient profile not found."
        )

    latest_reading = db.execute(
        text("""
            SELECT
                systolic_bp,
                diastolic_bp,
                heart_rate,
                spo2,
                blood_glucose,
                recorded_at,
                notes
            FROM health_readings
            WHERE patient_id = :patient_id
            ORDER BY recorded_at DESC
            LIMIT 1
        """),
        {"patient_id": patient_id}
    ).mappings().first()

    return {
        "patient": dict(patient),
        "latest_reading": (
            dict(latest_reading)
            if latest_reading else None
        )
    }


# =====================================================
# PATIENT MEDICAL RECORD APIs
# =====================================================

@app.get("/patient/health-readings")
def get_patient_health_readings(
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    readings = fetch_rows(
        db,
        """
            SELECT
                reading_id,
                patient_id,
                systolic_bp,
                diastolic_bp,
                heart_rate,
                spo2,
                blood_glucose,
                recorded_at,
                notes
            FROM health_readings
            WHERE patient_id = :patient_id
            ORDER BY recorded_at DESC
        """,
        {"patient_id": patient_id}
    )

    return {
        "total_readings": len(readings),
        "health_readings": readings
    }


@app.post("/patient/health-readings")
def create_patient_health_reading(
    reading: PatientHealthReading,
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    return save_health_reading(
        db,
        patient_id,
        reading
    )


# =====================================================
# PATIENT APPOINTMENT APIs
# =====================================================

# Get logged-in patient's appointments

@app.get("/patient/appointments")
def get_patient_appointments(
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    appointments = fetch_rows(
        db,
        """
            SELECT
                a.appointment_id,
                a.patient_id,
                a.doctor_id,
                d.full_name AS doctor_name,
                a.appointment_date,
                a.appointment_time,
                a.appointment_type,
                a.reason,
                a.status,
                a.booking_date,
                a.updated_at
            FROM appointments a
            JOIN doctors d
                ON a.doctor_id = d.doctor_id
            WHERE a.patient_id = :patient_id
            ORDER BY
                a.appointment_date DESC,
                a.appointment_time DESC
        """,
        {"patient_id": patient_id}
    )

    return {
        "total_appointments": len(appointments),
        "appointments": appointments
    }


# Patient books a new appointment

@app.post("/patient/appointments")
def create_patient_appointment(
    appointment: PatientAppointmentCreate,
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    return save_appointment(
        db,
        patient_id,
        appointment
    )


# =====================================================
# PATIENT APPOINTMENT RESCHEDULE
# =====================================================

@app.patch("/patient/appointments/{appointment_id}/reschedule")
def reschedule_patient_appointment(
    appointment_id: int,
    appointment: AppointmentReschedule,
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    try:

        # Find appointment belonging to this patient
        existing = db.execute(
            text("""
                SELECT doctor_id
                FROM appointments
                WHERE appointment_id = :appointment_id
                AND patient_id = :patient_id
            """),
            {
                "appointment_id": appointment_id,
                "patient_id": patient_id
            }
        ).mappings().first()

        if not existing:

            raise HTTPException(
                status_code=404,
                detail="Appointment not found."
            )

        doctor_id = existing["doctor_id"]

        lock_doctor(db, doctor_id)

        existing = db.execute(
            text("""
                SELECT *
                FROM appointments
                WHERE appointment_id = :appointment_id
                AND patient_id = :patient_id
                FOR UPDATE
            """),
            {
                "appointment_id": appointment_id,
                "patient_id": patient_id
            }
        ).mappings().first()

        if not existing:

            raise HTTPException(
                status_code=404,
                detail="Appointment not found."
            )

        # Check current appointment status
        if existing["status"] not in [
            "Pending",
            "Accepted",
            "Confirmed"
        ]:

            raise HTTPException(
                status_code=400,
                detail="This appointment cannot be rescheduled."
            )

        old_datetime = datetime.strptime(
            f"{existing['appointment_date']} "
            f"{normalize_time(existing['appointment_time'])}",
            "%Y-%m-%d %H:%M:%S"
        )

        if old_datetime <= datetime.now():

            raise HTTPException(
                status_code=400,
                detail="Appointment is already in the past."
            )

        # Validate new appointment slot
        validate_appointment_slot(
            db,
            doctor_id,
            appointment.appointment_date,
            appointment.appointment_time,
            exclude_id=appointment_id
        )

        # Update appointment
        db.execute(
            text("""
                UPDATE appointments
                SET appointment_date = :appointment_date,
                    appointment_time = :appointment_time,
                    status = 'Pending',
                    updated_at = NOW()
                WHERE appointment_id = :appointment_id
                AND patient_id = :patient_id
            """),
            {
                "appointment_date": appointment.appointment_date,
                "appointment_time": appointment.appointment_time,
                "appointment_id": appointment_id,
                "patient_id": patient_id
            }
        )

        # Notify doctor
        notify_doctor(
            db,
            doctor_id,
            appointment_id,
            f"Appointment #{appointment_id} rescheduled to "
            f"{appointment.appointment_date} at "
            f"{appointment.appointment_time}."
        )

        db.commit()

        return {
            "message": "Appointment rescheduled successfully!",
            "appointment_id": appointment_id,
            "status": "Pending"
        }

    except Exception as e:

        handle_db_error(
            db, e, "Unable to reschedule appointment."
        )


# =====================================================
# PATIENT APPOINTMENT CANCELLATION
# =====================================================

@app.patch("/patient/appointments/{appointment_id}/cancel")
def cancel_patient_appointment(
    appointment_id: int,
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):

    patient_id = get_patient_id(current_user)

    try:

        appointment = db.execute(
            text("""
                SELECT *
                FROM appointments
                WHERE appointment_id = :appointment_id
                AND patient_id = :patient_id
                FOR UPDATE
            """),
            {
                "appointment_id": appointment_id,
                "patient_id": patient_id
            }
        ).mappings().first()

        if not appointment:

            raise HTTPException(
                status_code=404,
                detail="Appointment not found."
            )

        if appointment["status"] not in [
            "Pending",
            "Accepted",
            "Confirmed"
        ]:

            raise HTTPException(
                status_code=400,
                detail="This appointment cannot be cancelled."
            )

        appointment_datetime = datetime.strptime(
            f"{appointment['appointment_date']} "
            f"{normalize_time(appointment['appointment_time'])}",
            "%Y-%m-%d %H:%M:%S"
        )

        if appointment_datetime <= datetime.now():

            raise HTTPException(
                status_code=400,
                detail="Appointment is already in the past."
            )

        # Cancel appointment without deleting the record
        db.execute(
            text("""
                UPDATE appointments
                SET status = 'Cancelled',
                    updated_at = NOW()
                WHERE appointment_id = :appointment_id
                AND patient_id = :patient_id
            """),
            {
                "appointment_id": appointment_id,
                "patient_id": patient_id
            }
        )

        # Notify doctor
        notify_doctor(
            db,
            appointment["doctor_id"],
            appointment_id,
            f"Appointment #{appointment_id} has been cancelled."
        )

        db.commit()

        return {
            "message": "Appointment cancelled successfully!",
            "appointment_id": appointment_id,
            "status": "Cancelled"
        }

    except Exception as e:

        handle_db_error(
            db, e, "Unable to cancel appointment."
        )