from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database import get_db

from schemas import (
    PatientRegister,
    LoginRequest,
    LoginResponse,
    UserResponse
)

from auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

DUMMY_HASH = hash_password(
    "dummy-password-not-used-for-login"
)


# PATIENT REGISTRATION

@router.post("/register", status_code=201)
def register_patient(
    patient: PatientRegister,
    db: Session = Depends(get_db)
):

    email = str(patient.email).strip().lower()
    full_name = patient.full_name.strip()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid full name"
        )

    # Check whether login account already exists
    existing_user = db.execute(
        text("""
            SELECT user_id
            FROM users
            WHERE email = :email
        """),
        {"email": email}
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Unable to register with this email"
        )

    # Prevent duplicate patient profiles
    existing_patient = db.execute(
        text("""
            SELECT patient_id
            FROM patients
            WHERE LOWER(TRIM(email)) = :email
        """),
        {"email": email}
    ).first()

    if existing_patient:
        raise HTTPException(
            status_code=409,
            detail="Unable to register with this email. Contact the hospital."
        )

    hashed_password = hash_password(patient.password)

    try:

        # Create patient profile
        patient_result = db.execute(
            text("""
                INSERT INTO patients (
                    full_name,
                    email,
                    registration_date,
                    account_status
                )
                VALUES (
                    :full_name,
                    :email,
                    :registration_date,
                    'Active'
                )
            """),
            {
                "full_name": full_name,
                "email": email,
                "registration_date": datetime.now().isoformat()
            }
        )

        patient_id = patient_result.lastrowid

        # Create corresponding login account
        user_result = db.execute(
            text("""
                INSERT INTO users (
                    username,
                    email,
                    password_hash,
                    role,
                    patient_id,
                    doctor_id,
                    is_active,
                    created_at
                )
                VALUES (
                    :username,
                    :email,
                    :password_hash,
                    'patient',
                    :patient_id,
                    NULL,
                    1,
                    CURRENT_TIMESTAMP
                )
            """),
            {
                "username": full_name,
                "email": email,
                "password_hash": hashed_password,
                "patient_id": patient_id
            }
        )

        user_id = user_result.lastrowid

        # Save both records together
        db.commit()

        return {
            "message": "Patient account created successfully",
            "user_id": user_id,
            "patient_id": patient_id,
            "role": "patient"
        }

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Unable to create account with these details"
        )

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Registration failed"
        )


# COMMON LOGIN

@router.post("/login", response_model=LoginResponse)
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db)
):

    email = str(credentials.email).strip().lower()

    query = text("""
        SELECT
            user_id,
            username,
            email,
            password_hash,
            role,
            patient_id,
            doctor_id,
            is_active
        FROM users
        WHERE email = :email
    """)

    user = db.execute(
        query,
        {"email": email}
    ).mappings().first()

    stored_hash = (
        user["password_hash"]
        if user and user["password_hash"]
        else DUMMY_HASH
    )

    try:
        valid_password = verify_password(
            credentials.password,
            stored_hash
        )
    except (ValueError, TypeError):
        valid_password = False

    if (
        not user
        or not user["password_hash"]
        or not valid_password
        or user["is_active"] != 1
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    access_token = create_access_token(
        user["user_id"]
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "user_id": user["user_id"],
            "username": user["username"],
            "email": user["email"],
            "role": user["role"],
            "patient_id": user["patient_id"],
            "doctor_id": user["doctor_id"]
        }
    }


# GET CURRENT USER

@router.get("/me", response_model=UserResponse)
def get_my_account(
    current_user: dict = Depends(get_current_user)
):

    return current_user