
import logging

from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import get_db
from auth import require_roles

from schemas import (
    WalkInPatientCreate,
    ConsultationCreate,
    ConsultationUpdate,
    GeneralMedicineRecord,
    DermatologyRecord,
    OphthalmologyRecord,
    DentistryRecord,
    PediatricsRecord
)


router = APIRouter(tags=["Consultations"])
logger = logging.getLogger(__name__)

IST = ZoneInfo("Asia/Kolkata")


DEPARTMENT_CONFIG = {
    "General Medicine": (
        "general_medicine_records",
        GeneralMedicineRecord
    ),
    "Dermatology": (
        "dermatology_records",
        DermatologyRecord
    ),
    "Ophthalmology": (
        "ophthalmology_records",
        OphthalmologyRecord
    ),
    "Dentistry": (
        "dentistry_records",
        DentistryRecord
    ),
    "Pediatrics": (
        "pediatrics_records",
        PediatricsRecord
    )
}


# =====================================================
# HELPERS
# =====================================================

def now_ist():
    return datetime.now(IST).replace(tzinfo=None)


def fetch_all(db, query, params=None):
    return [
        dict(row)
        for row in db.execute(
            text(query), params or {}
        ).mappings().all()
    ]


def fetch_one(db, query, params=None):
    row = db.execute(
        text(query), params or {}
    ).mappings().first()

    return dict(row) if row else None


def fail(db, error):
    db.rollback()

    if isinstance(error, HTTPException):
        raise error

    logger.error(
        "Consultation database operation failed: %s",
        type(error).__name__
    )

    raise HTTPException(
        status_code=500,
        detail="Unable to complete the operation."
    )


def get_doctor(db, user, lock=False):

    query = """
        SELECT doctor_id, full_name, specialization
        FROM doctors
        WHERE doctor_id = :doctor_id
    """

    if lock:
        query += " FOR UPDATE"

    doctor = fetch_one(
        db, query,
        {"doctor_id": user["doctor_id"]}
    )

    if not doctor:
        raise HTTPException(403, "Doctor profile not found.")

    if doctor["specialization"] not in DEPARTMENT_CONFIG:
        raise HTTPException(409, "Invalid doctor department.")

    return doctor


def get_owned_consultation(
    db, consultation_id, doctor_id, lock=False
):

    query = """
        SELECT *
        FROM consultations
        WHERE consultation_id = :consultation_id
        AND doctor_id = :doctor_id
    """

    if lock:
        query += " FOR UPDATE"

    consultation = fetch_one(db, query, {
        "consultation_id": consultation_id,
        "doctor_id": doctor_id
    })

    if not consultation:
        raise HTTPException(404, "Consultation not found.")

    return consultation


def require_open(consultation):
    if consultation["status"] != "In Progress":
        raise HTTPException(
            409, "This consultation is no longer editable."
        )


def get_department_config(department):

    config = DEPARTMENT_CONFIG.get(department)

    if not config:
        raise HTTPException(
            409, "Unsupported consultation department."
        )

    return config


def attach_records(db, consultation):

    table, _ = get_department_config(
        consultation["department"]
    )

    consultation["records"] = fetch_all(
        db,
        f"""
            SELECT *
            FROM {table}
            WHERE consultation_id = :consultation_id
            ORDER BY recorded_at DESC, record_id DESC
        """,
        {
            "consultation_id":
                consultation["consultation_id"]
        }
    )

    return consultation


# =====================================================
# REGISTER WALK-IN PATIENT
# =====================================================

@router.post("/doctor/patients", status_code=201)
def register_walk_in_patient(
    patient: WalkInPatientCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    try:

        doctor = get_doctor(db, user)

        data = patient.model_dump()

        data["email"] = (
            str(patient.email).strip().lower()
            if patient.email else None
        )

        if data["email"]:

            existing = fetch_one(db, """
                SELECT patient_id
                FROM patients
                WHERE LOWER(TRIM(email)) = :email
                LIMIT 1
            """, {"email": data["email"]})

            existing_user = fetch_one(db, """
                SELECT user_id
                FROM users
                WHERE email = :email
            """, {"email": data["email"]})

            if existing or existing_user:
                raise HTTPException(
                    409,
                    "Email already registered. "
                    "Search for the existing patient."
                )

        existing = fetch_one(db, """
            SELECT patient_id
            FROM patients
            WHERE LOWER(TRIM(full_name)) = LOWER(:full_name)
            AND phone_number = :phone_number
            LIMIT 1
        """, data)

        if existing:
            raise HTTPException(
                409,
                "Possible duplicate patient. "
                "Search existing patients first."
            )

        data["registered_by_doctor_id"] = doctor["doctor_id"]
        data["registration_date"] = now_ist().isoformat()

        result = db.execute(text("""
            INSERT INTO patients (
                full_name,
                age,
                gender,
                phone_number,
                email,
                address,
                blood_group,
                registration_date,
                account_status,
                registration_source,
                registered_by_doctor_id
            )
            VALUES (
                :full_name,
                :age,
                :gender,
                :phone_number,
                :email,
                :address,
                :blood_group,
                :registration_date,
                'Active',
                'Walk-in',
                :registered_by_doctor_id
            )
        """), data)

        patient_id = result.lastrowid

        db.commit()

        return {
            "message": "Patient registered successfully.",
            "patient_id": patient_id,
            "login_account_created": False
        }

    except Exception as error:
        fail(db, error)


# =====================================================
# SEARCH EXISTING PATIENTS
# =====================================================

@router.get("/doctor/patients/search")
def search_existing_patients(
    search: str,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    get_doctor(db, user)

    search = search.strip()

    if not search or len(search) > 100:
        raise HTTPException(400, "Enter a valid search value.")

    query = """
        SELECT patient_id, full_name, age, gender
        FROM patients
        WHERE
    """

    if search.isdigit():

        query += " patient_id = :patient_id"
        params = {"patient_id": int(search)}

    else:

        if len(search) < 3:
            raise HTTPException(
                400, "Enter at least three characters."
            )

        query += """
            LOCATE(LOWER(:search), LOWER(full_name)) > 0
        """

        params = {"search": search}

    query += " ORDER BY full_name LIMIT 30"

    patients = fetch_all(db, query, params)

    return {
        "total_patients": len(patients),
        "patients": patients
    }


# =====================================================
# START OR RESUME CONSULTATION
# =====================================================

@router.post("/consultations", status_code=201)
def start_consultation(
    payload: ConsultationCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    try:

        doctor = get_doctor(db, user, lock=True)

        params = {
            "patient_id": payload.patient_id,
            "doctor_id": doctor["doctor_id"],
            "department": doctor["specialization"],
            "appointment_id": payload.appointment_id,
            "chief_complaint": payload.chief_complaint,
            "consultation_date": now_ist()
        }

        patient = fetch_one(db, """
            SELECT patient_id
            FROM patients
            WHERE patient_id = :patient_id
            FOR UPDATE
        """, params)

        if not patient:
            raise HTTPException(404, "Patient not found.")

        if payload.appointment_id is not None:

            appointment = fetch_one(db, """
                SELECT *
                FROM appointments
                WHERE appointment_id = :appointment_id
                AND patient_id = :patient_id
                AND doctor_id = :doctor_id
                FOR UPDATE
            """, params)

            if not appointment:
                raise HTTPException(404, "Appointment not found.")

            if appointment["department"] != params["department"]:
                raise HTTPException(
                    409,
                    "Appointment department does not match "
                    "the doctor's current department."
                )

            if appointment["status"] == "In Progress":

                existing = fetch_one(db, """
                    SELECT consultation_id, department, status
                    FROM consultations
                    WHERE appointment_id = :appointment_id
                    AND patient_id = :patient_id
                    AND doctor_id = :doctor_id
                    AND department = :department
                    AND status = 'In Progress'
                    LIMIT 1
                """, params)

                if not existing:
                    raise HTTPException(
                        409, "Appointment status is inconsistent."
                    )

                db.commit()

                return {
                    "message": "Consultation resumed.",
                    **existing
                }

            if appointment["status"] not in ("Confirmed", "Booked", "Accepted"):
                raise HTTPException(409, "Appointment is not booked.")

            try:
                scheduled_at = datetime.fromisoformat(
                    f"{appointment['appointment_date']}T{appointment['appointment_time']}"
                )
                if scheduled_at.tzinfo is not None:
                    scheduled_at = scheduled_at.astimezone(IST).replace(tzinfo=None)
            except (ValueError, TypeError):
                raise HTTPException(409, "Invalid appointment date or time.")

            current_time = now_ist()
            if scheduled_at.date() != current_time.date():
                raise HTTPException(409, "Consultation must start on the appointment date.")
            if current_time < scheduled_at:
                raise HTTPException(409, "The scheduled appointment time has not arrived.")

            params["consultation_type"] = "Appointment"

        else:

            params["consultation_type"] = "Walk-in"

        existing = fetch_one(db, """
            SELECT consultation_id, department,
                   appointment_id, status
            FROM consultations
            WHERE patient_id = :patient_id
            AND doctor_id = :doctor_id
            AND status = 'In Progress'
            LIMIT 1
        """, params)

        if existing:

            if (
                payload.appointment_id is None
                and existing["appointment_id"] is None
                and existing["department"] == params["department"]
            ):

                db.commit()

                return {
                    "message": "Consultation resumed.",
                    "consultation_id": existing["consultation_id"],
                    "department": existing["department"],
                    "status": existing["status"]
                }

            raise HTTPException(
                409, "Another open consultation already exists."
            )

        result = db.execute(text("""
            INSERT INTO consultations (
                patient_id,
                doctor_id,
                appointment_id,
                department,
                consultation_type,
                consultation_date,
                chief_complaint,
                status
            )
            VALUES (
                :patient_id,
                :doctor_id,
                :appointment_id,
                :department,
                :consultation_type,
                :consultation_date,
                :chief_complaint,
                'In Progress'
            )
        """), params)

        consultation_id = result.lastrowid

        if payload.appointment_id is not None:

            db.execute(text("""
                UPDATE appointments
                SET status = 'In Progress',
                    consultation_started_at = :consultation_date,
                    updated_at = :consultation_date
                WHERE appointment_id = :appointment_id
            """), params)

        db.commit()

        return {
            "message": "Consultation started.",
            "consultation_id": consultation_id,
            "department": params["department"],
            "status": "In Progress"
        }

    except Exception as error:
        fail(db, error)


# =====================================================
# VIEW CONSULTATION
# =====================================================

@router.get("/consultations/{consultation_id}")
def view_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    consultation = get_owned_consultation(
        db, consultation_id, user["doctor_id"]
    )

    return {
        "consultation": attach_records(db, consultation)
    }


# =====================================================
# UPDATE COMMON CLINICAL DETAILS
# =====================================================

@router.patch("/consultations/{consultation_id}")
def update_consultation(
    consultation_id: int,
    payload: ConsultationUpdate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    try:

        consultation = get_owned_consultation(
            db, consultation_id, user["doctor_id"],
            lock=True
        )

        require_open(consultation)

        data = payload.model_dump(exclude_unset=True)

        if not data:
            raise HTTPException(400, "No changes provided.")

        assignments = ", ".join(
            f"{field} = :{field}"
            for field in data
        )

        data["consultation_id"] = consultation_id

        db.execute(text(f"""
            UPDATE consultations
            SET {assignments}
            WHERE consultation_id = :consultation_id
        """), data)

        db.commit()

        return {"message": "Consultation updated."}

    except Exception as error:
        fail(db, error)


# =====================================================
# SAVE DEPARTMENT-SPECIFIC RECORD
# =====================================================

@router.post(
    "/consultations/{consultation_id}/records",
    status_code=201
)
def save_clinical_record(
    consultation_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    try:

        doctor = get_doctor(db, user, lock=True)

        consultation = get_owned_consultation(
            db, consultation_id, user["doctor_id"],
            lock=True
        )

        require_open(consultation)

        if doctor["specialization"] != consultation["department"]:
            raise HTTPException(403, "Department mismatch.")

        table, schema = get_department_config(
            consultation["department"]
        )

        try:

            validated = schema.model_validate(payload)

        except ValidationError as error:

            raise HTTPException(
                422,
                detail=error.errors(
                    include_context=False,
                    include_input=False,
                    include_url=False
                )
            )

        data = validated.model_dump(exclude_none=True)

        data = {
            key: value
            for key, value in data.items()
            if value != ""
        }

        if not data:
            raise HTTPException(400, "Enter clinical readings.")

        # Calculate BMI for Pediatrics.
        # General Medicine retains its existing DB behavior.

        if consultation["department"] == "Pediatrics":

            height = data.get("height_cm")
            weight = data.get("weight_kg")

            if height and weight:

                bmi = round(
                    weight / ((height / 100) ** 2),
                    2
                )

                if bmi > 9999.99:
                    raise HTTPException(
                        422, "Calculated BMI exceeds storage range."
                    )

                data["bmi"] = bmi

        data["consultation_id"] = consultation_id
        data["recorded_at"] = now_ist()

        columns = ", ".join(data.keys())

        values = ", ".join(
            f":{field}"
            for field in data
        )

        result = db.execute(text(f"""
            INSERT INTO {table} ({columns})
            VALUES ({values})
        """), data)

        record_id = result.lastrowid

        db.commit()

        return {
            "message": "Clinical record saved.",
            "record_id": record_id,
            "department": consultation["department"]
        }

    except Exception as error:
        fail(db, error)


# =====================================================
# COMPLETE CONSULTATION
# =====================================================

@router.patch("/consultations/{consultation_id}/complete")
def complete_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    try:

        doctor = get_doctor(db, user, lock=True)

        consultation = get_owned_consultation(
            db, consultation_id, user["doctor_id"],
            lock=True
        )

        require_open(consultation)

        if doctor["specialization"] != consultation["department"]:
            raise HTTPException(403, "Department mismatch.")

        table, _ = get_department_config(
            consultation["department"]
        )

        record = fetch_one(db, f"""
            SELECT record_id
            FROM {table}
            WHERE consultation_id = :consultation_id
            LIMIT 1
        """, {"consultation_id": consultation_id})

        if not record:
            raise HTTPException(
                409, "Save clinical records before completing."
            )

        if not (consultation["diagnosis"] or "").strip():
            raise HTTPException(
                409, "Enter a diagnosis or clinical assessment."
            )

        params = {
            "consultation_id": consultation_id,
            "appointment_id": consultation["appointment_id"],
            "completed_at": now_ist()
        }

        if consultation["appointment_id"] is not None:

            result = db.execute(text("""
                UPDATE appointments
                SET status = 'Completed',
                    completed_at = :completed_at,
                    updated_at = :completed_at
                WHERE appointment_id = :appointment_id
                AND status = 'In Progress'
            """), params)

            if result.rowcount != 1:
                raise HTTPException(
                    409, "Appointment status is inconsistent."
                )

        db.execute(text("""
            UPDATE consultations
            SET status = 'Completed',
                completed_at = :completed_at
            WHERE consultation_id = :consultation_id
        """), params)

        db.commit()

        return {
            "message": "Consultation completed successfully.",
            "consultation_id": consultation_id,
            "status": "Completed"
        }

    except Exception as error:
        fail(db, error)


# =====================================================
# DOCTOR PATIENT HISTORY
# =====================================================

@router.get("/doctor/patients/{patient_id}/history")
def doctor_patient_history(
    patient_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("doctor"))
):

    doctor = get_doctor(db, user)

    params = {
        "patient_id": patient_id,
        "doctor_id": doctor["doctor_id"],
        "department": doctor["specialization"]
    }

    access = fetch_one(db, """
        SELECT consultation_id
        FROM consultations
        WHERE patient_id = :patient_id
        AND doctor_id = :doctor_id
        AND department = :department
        AND status = 'In Progress'
        LIMIT 1
    """, params)

    if not access:
        raise HTTPException(
            403, "An active consultation is required."
        )

    consultations = fetch_all(db, """
        SELECT c.*, d.full_name AS doctor_name
        FROM consultations c
        JOIN doctors d ON c.doctor_id = d.doctor_id
        WHERE c.patient_id = :patient_id
        AND c.department = :department
        AND c.status = 'Completed'
        ORDER BY c.consultation_date DESC
    """, params)

    return {
        "department": doctor["specialization"],
        "total_consultations": len(consultations),
        "consultations": [
            attach_records(db, item)
            for item in consultations
        ]
    }


# =====================================================
# PATIENT CONSULTATION HISTORY
# =====================================================

@router.get("/patient/consultations")
def patient_consultations(
    department: str | None = None,
    doctor_id: int | None = None,
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("patient"))
):

    if not user["patient_id"]:
        raise HTTPException(403, "Patient profile not linked.")

    if department and department not in DEPARTMENT_CONFIG:
        raise HTTPException(400, "Invalid department.")

    query = """
        SELECT c.*, d.full_name AS doctor_name
        FROM consultations c
        JOIN doctors d ON c.doctor_id = d.doctor_id
        WHERE c.patient_id = :patient_id
        AND c.status = 'Completed'
    """

    params = {"patient_id": user["patient_id"]}

    if department:
        query += " AND c.department = :department"
        params["department"] = department

    if doctor_id is not None:
        query += " AND c.doctor_id = :doctor_id"
        params["doctor_id"] = doctor_id

    query += " ORDER BY c.consultation_date DESC"

    consultations = fetch_all(db, query, params)

    return {
        "total_consultations": len(consultations),
        "consultations": [
            attach_records(db, item)
            for item in consultations
        ]
    }


# =====================================================
# PATIENT DEPARTMENT SUMMARY
# =====================================================

@router.get("/patient/department-summary")
def patient_department_summary(
    db: Session = Depends(get_db),
    user: dict = Depends(require_roles("patient"))
):

    if not user["patient_id"]:
        raise HTTPException(403, "Patient profile not linked.")

    rows = fetch_all(db, """
        SELECT department, COUNT(*) AS total
        FROM consultations
        WHERE patient_id = :patient_id
        AND status = 'Completed'
        GROUP BY department
    """, {"patient_id": user["patient_id"]})

    counts = {
        row["department"]: row["total"]
        for row in rows
    }

    return {
        "departments": [
            {
                "department": department,
                "total_consultations": counts.get(department, 0)
            }
            for department in DEPARTMENT_CONFIG
        ]
    }
