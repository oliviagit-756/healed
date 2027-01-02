
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi import HTTPException


IST = ZoneInfo("Asia/Kolkata")


def normalize_time(value):
    """Convert MySQL TIME values into HH:MM:SS strings."""

    if isinstance(value, timedelta):
        seconds = int(value.total_seconds())
        return (
            f"{seconds // 3600:02d}:"
            f"{(seconds % 3600) // 60:02d}:"
            f"{seconds % 60:02d}"
        )

    raw = str(value).strip()
    for fmt in ("%H:%M:%S", "%H:%M", "%H:%M:%S.%f"):
        try:
            return datetime.strptime(raw, fmt).strftime("%H:%M:%S")
        except ValueError:
            continue
    return raw


def search_doctors(db: Session, specialization: str):
    """Find doctors by specialization."""

    specialization = specialization.strip()

    if not specialization:
        return []

    result = db.execute(
        text("""
            SELECT doctor_id, full_name, specialization
            FROM doctors
            WHERE LOWER(specialization) LIKE LOWER(:specialization)
            ORDER BY full_name
            LIMIT 10
        """),
        {"specialization": f"%{specialization}%"}
    ).mappings().all()

    return [dict(row) for row in result]

def search_doctors_by_name(db: Session, doctor_name: str):
    """Find doctors by full or partial name."""

    doctor_name = doctor_name.strip()

    if not doctor_name:
        return []

    result = db.execute(
        text("""
            SELECT doctor_id, full_name, specialization
            FROM doctors
            WHERE LOWER(full_name) LIKE LOWER(:doctor_name)
            ORDER BY full_name
            LIMIT 10
        """),
        {"doctor_name": f"%{doctor_name}%"}
    ).mappings().all()

    return [dict(row) for row in result]

def get_available_slots(
    db: Session,
    doctor_id: int,
    schedule_date: str
):
    """Return genuinely available slots from accepted schedules."""

    try:
        selected_date = datetime.strptime(
            schedule_date, "%Y-%m-%d"
        ).date()

    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid date. Use YYYY-MM-DD."
        )

    now = datetime.now(IST)
    today = now.date()

    if selected_date < today:
        return []

    schedules = db.execute(
        text("""
            SELECT start_time, end_time, slot_duration
            FROM doctor_schedules
            WHERE doctor_id = :doctor_id
            AND schedule_date = :schedule_date
            AND approval_status = 'Accepted'
        """),
        {
            "doctor_id": doctor_id,
            "schedule_date": schedule_date
        }
    ).mappings().all()

    if not schedules:
        return []

    booked = db.execute(
        text("""
            SELECT appointment_time
            FROM appointments
            WHERE doctor_id = :doctor_id
            AND appointment_date = :schedule_date
            AND status IN ('Pending', 'Accepted', 'Confirmed', 'Booked', 'In Progress', 'Completed')
        """),
        {
            "doctor_id": doctor_id,
            "schedule_date": schedule_date
        }
    ).mappings().all()

    booked_times = {
        normalize_time(row["appointment_time"])
        for row in booked
    }

    available_slots = []

    for schedule in schedules:
        start = datetime.strptime(
            f"{schedule_date} {normalize_time(schedule['start_time'])}",
            "%Y-%m-%d %H:%M:%S"
        )

        end = datetime.strptime(
            f"{schedule_date} {normalize_time(schedule['end_time'])}",
            "%Y-%m-%d %H:%M:%S"
        )

        duration = schedule["slot_duration"]

        if not duration or duration <= 0:
            continue

        current = start

        while current + timedelta(minutes=duration) <= end:
            slot = current.strftime("%H:%M:%S")

            # Compare in IST, not the server's local timezone.
            slot_time = current.replace(tzinfo=IST)

            if slot_time > now and slot not in booked_times:
                available_slots.append(slot)

            current += timedelta(minutes=duration)

    return sorted(set(available_slots))


def get_available_dates(
    db: Session,
    doctor_id: int,
    days_ahead: int = 60,
    limit: int = 10
):
    """
    Find future dates where the doctor has at least one
    genuinely available appointment slot.

    Only Accepted schedules are considered.
    """

    if days_ahead < 1 or days_ahead > 90:
        raise ValueError("days_ahead must be between 1 and 90.")

    if limit < 1 or limit > 30:
        raise ValueError("limit must be between 1 and 30.")

    today = datetime.now(IST).date()
    last_date = today + timedelta(days=days_ahead)

    schedules = db.execute(
        text("""
            SELECT DISTINCT schedule_date
            FROM doctor_schedules
            WHERE doctor_id = :doctor_id
            AND approval_status = 'Accepted'
            AND schedule_date >= :today
            AND schedule_date <= :last_date
            ORDER BY schedule_date
        """),
        {
            "doctor_id": doctor_id,
            "today": today.isoformat(),
            "last_date": last_date.isoformat()
        }
    ).mappings().all()

    available_dates = []

    for row in schedules:
        schedule_date = row["schedule_date"]

        # MySQL DATE may be returned as date or string.
        if hasattr(schedule_date, "isoformat"):
            date_string = schedule_date.isoformat()
        else:
            date_string = str(schedule_date)

        slots = get_available_slots(
            db,
            doctor_id,
            date_string
        )

        if slots:
            available_dates.append({
                "date": date_string,
                "available_slots": slots
            })

        if len(available_dates) >= limit:
            break

    return available_dates


def book_appointment(
    db: Session,
    patient_id: int,
    doctor_id: int,
    appointment_date: str,
    appointment_time: str,
    appointment_type: str,
    reason: str,
    confirmed: bool
):
    """Submit an appointment after explicit confirmation."""

    if confirmed is not True:
        raise HTTPException(
            status_code=400,
            detail="Patient confirmation is required."
        )

    allowed_types = [
        "General Consultation",
        "Follow-up",
        "Emergency"
    ]

    if appointment_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Invalid appointment type."
        )

    from main import PatientAppointmentCreate, save_appointment

    appointment = PatientAppointmentCreate(
        doctor_id=doctor_id,
        appointment_date=appointment_date,
        appointment_time=appointment_time,
        appointment_type=appointment_type,
        reason=reason
    )

    return save_appointment(
        db,
        patient_id,
        appointment
    )
