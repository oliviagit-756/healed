
from datetime import date
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict


# =====================================================
# BASE MODEL
# =====================================================

class StrictModel(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        allow_inf_nan=False
    )


# =====================================================
# AUTHENTICATION
# =====================================================

class PatientRegister(StrictModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(StrictModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    user_id: int
    username: str
    email: EmailStr
    role: str
    patient_id: int | None = None
    doctor_id: int | None = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# =====================================================
# WALK-IN PATIENT REGISTRATION
# =====================================================

class WalkInPatientCreate(StrictModel):
    full_name: str = Field(min_length=2, max_length=100)
    age: int = Field(ge=0, le=120)
    gender: str = Field(min_length=1, max_length=50)
    phone_number: str = Field(min_length=7, max_length=20)
    email: EmailStr | None = None
    address: str | None = Field(default=None, max_length=500)

    blood_group: Literal[
        "A+", "A-", "B+", "B-",
        "AB+", "AB-", "O+", "O-"
    ] | None = None


# =====================================================
# CONSULTATIONS
# =====================================================

Department = Literal[
    "General Medicine",
    "Dermatology",
    "Ophthalmology",
    "Dentistry",
    "Pediatrics"
]


class ConsultationCreate(StrictModel):
    patient_id: int = Field(gt=0)
    appointment_id: int | None = Field(default=None, gt=0)
    chief_complaint: str = Field(
        min_length=1,
        max_length=5000
    )


class ConsultationUpdate(StrictModel):
    chief_complaint: str | None = Field(
        default=None, max_length=5000
    )
    diagnosis: str | None = Field(
        default=None, max_length=5000
    )
    prescription: str | None = Field(
        default=None, max_length=10000
    )
    treatment_plan: str | None = Field(
        default=None, max_length=10000
    )
    clinical_notes: str | None = Field(
        default=None, max_length=10000
    )
    follow_up_date: date | None = None


# =====================================================
# GENERAL MEDICINE
# =====================================================

class GeneralMedicineRecord(StrictModel):

    systolic_bp: int | None = Field(default=None, gt=0)
    diastolic_bp: int | None = Field(default=None, gt=0)
    heart_rate: int | None = Field(default=None, gt=0)
    spo2: float | None = Field(default=None, ge=0, le=100)

    blood_glucose: float | None = Field(
        default=None, ge=0, le=99999.99
    )

    glucose_type: Literal[
        "Fasting", "Random", "Postprandial"
    ] | None = None

    temperature: float | None = Field(
        default=None, gt=0, le=999.99
    )

    respiratory_rate: int | None = Field(default=None, gt=0)

    height_cm: float | None = Field(
        default=None, gt=0, le=999.99
    )

    weight_kg: float | None = Field(
        default=None, gt=0, le=9999.99
    )

    notes: str | None = Field(default=None, max_length=5000)


# =====================================================
# DERMATOLOGY
# =====================================================

class DermatologyRecord(StrictModel):

    affected_area: str | None = Field(
        default=None, max_length=255
    )

    skin_condition: str | None = Field(
        default=None, max_length=255
    )

    lesion_size_mm: float | None = Field(
        default=None, ge=0, le=999999.99
    )

    lesion_appearance: str | None = None

    itching_severity: int | None = Field(
        default=None, ge=0, le=10
    )

    pain_severity: int | None = Field(
        default=None, ge=0, le=10
    )

    symptom_duration: str | None = Field(
        default=None, max_length=100
    )

    skin_type: str | None = Field(
        default=None, max_length=100
    )

    allergies: str | None = None

    image_url: str | None = Field(
        default=None, max_length=255
    )

    notes: str | None = None


# =====================================================
# OPHTHALMOLOGY
# =====================================================

class OphthalmologyRecord(StrictModel):

    left_visual_acuity: str | None = Field(
        default=None, max_length=30
    )

    right_visual_acuity: str | None = Field(
        default=None, max_length=30
    )

    left_iop: float | None = Field(
        default=None, ge=0, le=999.99
    )

    right_iop: float | None = Field(
        default=None, ge=0, le=999.99
    )

    left_sphere: float | None = Field(
        default=None, ge=-999.99, le=999.99
    )

    right_sphere: float | None = Field(
        default=None, ge=-999.99, le=999.99
    )

    left_cylinder: float | None = Field(
        default=None, ge=-999.99, le=999.99
    )

    right_cylinder: float | None = Field(
        default=None, ge=-999.99, le=999.99
    )

    left_axis: int | None = Field(default=None, ge=0, le=180)
    right_axis: int | None = Field(default=None, ge=0, le=180)

    left_pupil_response: str | None = Field(
        default=None, max_length=100
    )

    right_pupil_response: str | None = Field(
        default=None, max_length=100
    )

    eye_condition: str | None = None
    notes: str | None = None


# =====================================================
# DENTISTRY
# =====================================================

class DentistryRecord(StrictModel):

    tooth_number: str | None = Field(
        default=None, max_length=20
    )

    tooth_condition: str | None = Field(
        default=None, max_length=255
    )

    gum_condition: str | None = Field(
        default=None, max_length=255
    )

    pain_severity: int | None = Field(
        default=None, ge=0, le=10
    )

    oral_hygiene: Literal[
        "Good", "Fair", "Poor"
    ] | None = None

    procedure_performed: str | None = None
    recommended_treatment: str | None = None

    xray_url: str | None = Field(
        default=None, max_length=255
    )

    notes: str | None = None


# =====================================================
# PEDIATRICS
# =====================================================

class PediatricsRecord(StrictModel):

    age_months: int | None = Field(
        default=None, ge=0
    )

    height_cm: float | None = Field(
        default=None, gt=0, le=999.99
    )

    weight_kg: float | None = Field(
        default=None, gt=0, le=9999.99
    )

    head_circumference_cm: float | None = Field(
        default=None, gt=0, le=999.99
    )

    temperature: float | None = Field(
        default=None, gt=0, le=999.99
    )

    heart_rate: int | None = Field(
        default=None, gt=0
    )

    respiratory_rate: int | None = Field(
        default=None, gt=0
    )

    spo2: float | None = Field(
        default=None, ge=0, le=100
    )

    systolic_bp: int | None = Field(
        default=None, gt=0
    )

    diastolic_bp: int | None = Field(
        default=None, gt=0
    )

    developmental_milestones: str | None = None
    vaccination_status: str | None = None
    nutritional_status: str | None = None
    feeding_pattern: str | None = None
    allergies: str | None = None
    notes: str | None = None
