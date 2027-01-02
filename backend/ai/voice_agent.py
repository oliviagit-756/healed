
"""Healed AI agent: LLM tool selection with backend-controlled booking."""

import json
import logging
import re
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from langchain_core.messages import (
    AIMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage
)
from sqlalchemy import text

from ai.llm import get_llm
from ai.appointment_tools import (
    get_available_dates,
    get_available_slots,
    book_appointment,
    normalize_time
)


logger = logging.getLogger(__name__)

IST = ZoneInfo("Asia/Kolkata")

SESSIONS = {}
KEEP_TURNS = 8


# =========================================================
# EMERGENCY HANDLING
# =========================================================

RED_FLAGS = re.compile(
    r"chest (pain|ache|aching|tight|pressure)|"
    r"pain in (my )?chest|"
    r"chest is (hurting|aching|paining)|"
    r"heart (is )?(pain|ache|aching|hurt)|"
    r"can'?t breathe|"
    r"difficulty (in )?breathing|"
    r"short(ness)? of breath|"
    r"unconscious|fainted|stroke|"
    r"face is drooping|slurred speech|"
    r"severe bleeding|suicid|kill myself",
    re.IGNORECASE
)

EMERGENCY_NOTE = (
    "This could be an emergency. Please call 108 or 112 now, "
    "or get someone to take you to the nearest emergency "
    "department. Don't drive yourself and don't wait "
    "for an appointment."
)


# =========================================================
# TOOL SCHEMA
# =========================================================

def tool(name, description, **params):

    props = {}
    required = []

    for key, kind in params.items():

        clean = key.removesuffix("_opt")

        props[clean] = {"type": kind}

        if clean == key:
            required.append(clean)

    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {
                "type": "object",
                "properties": props,
                "required": required
            }
        }
    }


TOOLS = [

    tool(
        "find_doctors",
        "Find doctors by specialization or name, "
        "including their next available dates and times.",
        specialization_opt="string",
        name_opt="string"
    ),

    tool(
        "get_slots",
        "Get available appointment times for a doctor "
        "on a specific date in YYYY-MM-DD format.",
        doctor_id="integer",
        date="string"
    ),

    tool(
        "prepare_booking",
        "Prepare a booking summary for patient confirmation. "
        "This does not book the appointment. "
        "Time must be HH:MM:SS. "
        "Appointment type must be General Consultation, "
        "Follow-up or Emergency.",
        doctor_id="integer",
        date="string",
        time="string",
        appointment_type="string",
        reason="string"
    ),

    tool(
        "show_my_appointments",
        "Show the patient's own appointments.",
        upcoming_only="boolean"
    ),

    tool(
        "show_my_health_readings",
        "Show the patient's latest health readings.",
        count="integer"
    ),

    tool(
        "show_my_profile",
        "Show the patient's profile and assigned doctor."
    )
]


# =========================================================
# HELPER FUNCTIONS
# =========================================================

def nice_date(value):

    try:
        return datetime.strptime(
            str(value),
            "%Y-%m-%d"
        ).strftime("%a, %d %b %Y")

    except ValueError:
        return str(value)


def nice_time(value):

    value = normalize_time(value)

    try:
        return datetime.strptime(
            value[:5],
            "%H:%M"
        ).strftime("%I:%M %p").lstrip("0")

    except ValueError:
        return value


def query(db, sql, **params):

    return [
        dict(row)
        for row in db.execute(
            text(sql),
            params
        ).mappings().all()
    ]


def normalize_message(message):

    normalized = message.lower().strip()

    normalized = re.sub(
        r"[^\w\s]",
        " ",
        normalized
    )

    normalized = re.sub(
        r"\s+",
        " ",
        normalized
    ).strip()

    return normalized


# =========================================================
# BOOKING CONFIRMATION DETECTION
# =========================================================

def is_booking_confirmation(message):

    normalized = normalize_message(message)

    confirmations = {

        "yes",
        "yeah",
        "yep",
        "okay",
        "ok",
        "sure",
        "alright",
        "correct",
        "yes please",
        "yeah please",
        "yes book it",
        "yes go ahead",
        "yes confirm",
        "yes confirm it",
        "yes confirm my appointment",
        "yes book the appointment",
        "yes book my appointment",
        "yes please book it",
        "yes please book the appointment",
        "yes please confirm",
        "confirm",
        "confirm it",
        "confirm booking",
        "confirm my appointment",
        "confirm the appointment",
        "book it",
        "book the appointment",
        "book my appointment",
        "go ahead",
        "go ahead and book it",
        "please book it",
        "please book the appointment",
        "please book my appointment",
        "please confirm my appointment",
        "okay book it",
        "ok book it",
        "okay confirm",
        "okay confirm my appointment",
        "okay book the appointment",
        "sure book it",
        "sure go ahead",
        "that is correct",
        "that s correct",
        "everything is correct",
        "yes that is correct",
        "yes that s correct",
        "yes everything is correct",
        "yes go ahead and book it"
    }

    return normalized in confirmations


def is_booking_rejection(message):

    normalized = normalize_message(message)

    return normalized in {

        "no",
        "no thanks",
        "no thank you",
        "cancel",
        "cancel booking",
        "cancel the booking",
        "don t book",
        "don t book it",
        "do not book",
        "do not book it",
        "stop",
        "not now",
        "never mind"
    }


# =========================================================
# PATIENT APPOINTMENTS
# =========================================================

def show_my_appointments(
    db,
    patient_id,
    upcoming_only=True
):

    now = datetime.now(IST)

    condition = """
        AND (
            a.appointment_date > :today
            OR (
                a.appointment_date = :today
                AND a.appointment_time >= :current_time
            )
        )
        AND LOWER(TRIM(COALESCE(a.status, '')))
        NOT IN (
            'cancelled',
            'canceled',
            'rejected',
            'completed'
        )
    """ if upcoming_only else ""

    order = "ASC" if upcoming_only else "DESC"

    rows = query(
        db,
        f"""
        SELECT
            d.full_name,
            d.specialization,
            a.appointment_date,
            a.appointment_time,
            a.status
        FROM appointments a
        LEFT JOIN doctors d
            ON d.doctor_id = a.doctor_id
        WHERE a.patient_id = :patient_id
        {condition}
        ORDER BY
            a.appointment_date {order},
            a.appointment_time {order}
        LIMIT 5
        """,
        patient_id=patient_id,
        today=now.date().isoformat(),
        current_time=now.strftime("%H:%M:%S")
    )

    if not rows:

        return (
            "You have no upcoming appointments."
            if upcoming_only
            else "I found no appointments for you."
        )

    heading = (
        "Here are your next upcoming appointments:"
        if upcoming_only
        else "Here are your recent appointments:"
    )

    lines = [heading]

    for index, row in enumerate(rows, start=1):

        doctor = row["full_name"] or "Unknown doctor"

        specialization = (
            row["specialization"] or "Not specified"
        )

        date = nice_date(row["appointment_date"])

        time = nice_time(row["appointment_time"])

        status = row["status"] or "Not specified"

        lines.append(
            f"{index}. {doctor}, {specialization}. "
            f"Date: {date}. "
            f"Time: {time}. "
            f"Status: {status}."
        )

    return "\n".join(lines)


# =========================================================
# PATIENT HEALTH READINGS
# =========================================================

def show_my_health_readings(
    db,
    patient_id,
    count=1
):

    rows = query(
        db,
        """
        SELECT
            systolic_bp,
            diastolic_bp,
            heart_rate,
            spo2,
            blood_glucose,
            recorded_at
        FROM health_readings
        WHERE patient_id = :patient_id
        ORDER BY recorded_at DESC
        LIMIT :n
        """,
        patient_id=patient_id,
        n=max(1, min(int(count or 1), 5))
    )

    if not rows:
        return "I found no health readings for you."

    lines = []

    for row in rows:

        values = []

        if (
            row["systolic_bp"] is not None
            and row["diastolic_bp"] is not None
        ):
            values.append(
                f"blood pressure "
                f"{row['systolic_bp']}/"
                f"{row['diastolic_bp']} mmHg"
            )

        if row["heart_rate"] is not None:

            values.append(
                f"heart rate {row['heart_rate']} bpm"
            )

        if row["spo2"] is not None:

            values.append(
                f"oxygen {row['spo2']}%"
            )

        if row["blood_glucose"] is not None:

            values.append(
                f"blood glucose {row['blood_glucose']}"
            )

        lines.append(
            f"On {row['recorded_at']}: "
            f"{', '.join(values) or 'no values'}."
        )

    return "\n".join(lines)


# =========================================================
# PATIENT PROFILE
# =========================================================

def show_my_profile(db, patient_id):

    rows = query(
        db,
        """
        SELECT
            p.full_name,
            p.age,
            p.blood_group,
            d.full_name AS doctor
        FROM patients p
        LEFT JOIN doctors d
            ON d.doctor_id = p.doctor_id
        WHERE p.patient_id = :patient_id
        LIMIT 1
        """,
        patient_id=patient_id
    )

    if not rows:
        return "I couldn't find your profile."

    row = rows[0]

    return (
        f"Name: {row['full_name']}. "
        f"Age: {row['age']}. "
        f"Blood group: {row['blood_group']}. "
        f"Assigned doctor: {row['doctor'] or 'none yet'}."
    )


PRIVATE_TOOLS = {

    "show_my_appointments": show_my_appointments,

    "show_my_health_readings": show_my_health_readings,

    "show_my_profile": show_my_profile
}


# =========================================================
# FIND DOCTORS
# =========================================================

def find_doctors(
    db,
    specialization="",
    name=""
):

    name = re.sub(
        r"^(dr\.?|doctor)\s+",
        "",
        (name or "").strip(),
        flags=re.I
    )

    doctors = query(
        db,
        """
        SELECT
            doctor_id,
            full_name,
            specialization
        FROM doctors
        WHERE LOWER(specialization) LIKE LOWER(:s)
        AND LOWER(full_name) LIKE LOWER(:n)
        ORDER BY full_name
        LIMIT 5
        """,
        s=f"%{(specialization or '').strip()}%",
        n=f"%{name}%"
    )

    for doctor in doctors:

        dates = get_available_dates(
            db,
            doctor["doctor_id"],
            days_ahead=60,
            limit=3
        )

        doctor["next_free"] = [

            {
                "date": item["date"],
                "day": nice_date(item["date"]),
                "times": item["available_slots"][:6]
            }

            for item in dates
        ]

    return doctors


# =========================================================
# PREPARE BOOKING
# =========================================================

def prepare_booking(
    db,
    session,
    doctor_id,
    date,
    time,
    appointment_type,
    reason
):

    doctor = query(
        db,
        """
        SELECT
            full_name,
            specialization
        FROM doctors
        WHERE doctor_id = :doctor_id
        """,
        doctor_id=doctor_id
    )

    if not doctor:

        return None, (
            "Unknown doctor. Call find_doctors."
        )

    time = normalize_time(time)

    available_slots = get_available_slots(
        db,
        doctor_id,
        date
    )

    if time not in available_slots:

        return None, (
            "That slot is not available. "
            "Call get_slots and offer another time."
        )

    allowed_types = {

        "General Consultation",
        "Follow-up",
        "Emergency"
    }

    if appointment_type not in allowed_types:

        return None, "Invalid appointment type."

    if not reason or not str(reason).strip():

        return None, (
            "Ask the patient for the reason for the visit."
        )

    session["pending"] = {

        "turn": session["turn"],

        "doctor_id": doctor_id,

        "appointment_date": date,

        "appointment_time": time,

        "appointment_type": appointment_type,

        "reason": reason.strip()
    }

    summary = (
        f"Please check this: "
        f"{doctor[0]['full_name']}, "
        f"{nice_date(date)} at {nice_time(time)}. "
        f"Type: {appointment_type}. "
        f"Reason: {reason}. "
        "Shall I book it?"
    )

    logger.info("Booking summary prepared successfully")

    return summary, None


# =========================================================
# CONFIRM AND BOOK APPOINTMENT
# =========================================================

def confirm_booking(
    db,
    session,
    patient_id
):

    pending = session.get("pending")

    if not pending:

        return None, (
            "There is no pending appointment to confirm."
        )

    if session["turn"] != pending["turn"] + 1:

        session.pop("pending", None)

        return None, (
            "The booking confirmation has expired. "
            "Please review the appointment again."
        )

    details = {

        key: value

        for key, value in pending.items()

        if key != "turn"
    }

    # Consume the confirmation before attempting the booking.
    session.pop("pending", None)

    try:

        # Recheck availability before submitting.
        available_slots = get_available_slots(
            db,
            details["doctor_id"],
            details["appointment_date"]
        )

        if details["appointment_time"] not in available_slots:

            return None, (
                "That appointment slot is no longer available. "
                "Please choose another time."
            )

        logger.info(
            "Submitting explicitly confirmed appointment"
        )

        result = book_appointment(
            db=db,
            patient_id=patient_id,
            confirmed=True,
            **details
        )

        if not isinstance(result, dict):

            logger.error(
                "Unexpected booking response type: %s",
                type(result).__name__
            )

            return None, (
                "I couldn't verify the booking result. "
                "Please check your appointments before trying again."
            )

        appointment_id = result.get("appointment_id")

        if not appointment_id:

            logger.error(
                "Booking response has no appointment ID"
            )

            return None, (
                "I couldn't verify your appointment ID. "
                "Please check your appointments before trying again."
            )

        logger.info("Appointment ID returned successfully")

        return (
            "Your appointment has been successfully booked. "
            f"Your appointment ID is {appointment_id}. "
            f"Your appointment is on "
            f"{nice_date(details['appointment_date'])} "
            f"at {nice_time(details['appointment_time'])}."
        ), None

    except HTTPException as exc:

        db.rollback()

        logger.warning(
            "Booking rejected with HTTP status %s",
            exc.status_code
        )

        return None, f"Booking failed: {exc.detail}"

    except Exception:

        db.rollback()

        logger.exception("Appointment booking failed")

        return None, (
            "I couldn't verify the booking. "
            "Please check your appointments before trying again."
        )


# =========================================================
# SYSTEM PROMPT
# =========================================================

def system_prompt(db):

    specializations = [

        row["specialization"]

        for row in query(
            db,
            """
            SELECT DISTINCT specialization
            FROM doctors
            """
        )
    ]

    now = datetime.now(IST)

    return f"""
You are Healed AI, a hospital appointment assistant.

CURRENT DATE AND TIME:
{now:%A, %Y-%m-%d %H:%M} IST.

AVAILABLE SPECIALIZATIONS:
{', '.join(map(str, specializations))}.

RESPONSE RULES:

- Your responses are spoken aloud.
- Use short, natural sentences.
- Do not use markdown.
- Give at most three options at a time.
- Ask only one question at a time.
- Never ask again for information already provided.

DOCTOR SELECTION:

- Patients may not know which doctor to choose.
- When appropriate, suggest a relevant department
  for appointment scheduling without diagnosing.
- If unsure, offer General Medicine.
- If symptoms may indicate an emergency, advise
  immediate emergency care instead of routine booking.
- Never invent doctors, dates or available times.
- Always use tool results.
- If the patient requests a different doctor by name,
  search using that name without retaining the old
  specialization unless explicitly requested.
- When the patient changes the doctor or specialization,
  discard the previous doctor, date and time selection.
- When the patient requests the earliest appointment,
  offer the earliest available slot.

BOOKING RULES:

- Collect the doctor, date, time, appointment type
  and reason for the visit.
- Use the reason already provided by the patient.
- Do not invent missing booking information.
- Valid appointment types are:
  General Consultation, Follow-up and Emergency.
- Emergency appointment type is not a substitute
  for emergency medical care.
- When all booking details are collected,
  call prepare_booking.
- After prepare_booking succeeds, stop and wait
  for the patient's explicit confirmation.
- The Python backend handles appointment confirmation.
- Do not attempt to confirm a booking using another tool.
- Do not repeatedly prepare the same booking summary
  unless the patient changes details or confirmation
  needs to be requested again.
- Never claim an appointment has been booked
  unless the backend reports successful booking.
- Doctor schedule approval is separate from
  patient appointment booking.

PATIENT RECORDS:

- For the patient's own appointments, use
  show_my_appointments.
- For health readings, use show_my_health_readings.
- For patient profile, use show_my_profile.
- Never invent patient records.
- Never disclose another patient's information.
- Never claim records were displayed unless the
  corresponding tool was successfully called.

MEDICAL SAFETY:

- Do not diagnose medical conditions.
- Do not interpret health readings.
- Do not recommend medicines or treatments.
- For possible medical emergencies, advise immediate
  emergency assistance.
"""


# =========================================================
# AGENT TOOL EXECUTION
# =========================================================

def run_agent(
    message,
    patient_id,
    db,
    session
):

    llm = get_llm().bind_tools(TOOLS)

    history = session["history"]

    history.append(
        HumanMessage(content=message)
    )

    system = SystemMessage(
        content=system_prompt(db)
    )

    def done(reply, remembered=None):

        history.append(
            AIMessage(
                content=remembered or reply
            )
        )

        return reply

    for _ in range(5):

        response = llm.invoke(
            [system] + history
        )

        if not response.tool_calls:

            reply = str(response.content).strip()

            return done(
                reply or "Could you say that again?"
            )

        history.append(response)

        direct = []

        private = False

        booking_prepared = False

        for call in response.tool_calls:

            name = call["name"]

            args = call["args"]

            logger.info(
                "Executing agent tool: %s",
                name
            )

            try:

                if name in PRIVATE_TOOLS:

                    reply = PRIVATE_TOOLS[name](
                        db,
                        patient_id,
                        **args
                    )

                    direct.append(reply)

                    private = True

                    output = (
                        "Shown to the patient privately."
                    )

                elif name == "find_doctors":

                    output = find_doctors(
                        db,
                        **args
                    )

                elif name == "get_slots":

                    output = get_available_slots(
                        db,
                        args["doctor_id"],
                        args["date"]
                    )

                elif name == "prepare_booking":

                    if booking_prepared:

                        output = (
                            "A booking summary has already "
                            "been prepared. Wait for confirmation."
                        )

                    else:

                        reply, error = prepare_booking(
                            db,
                            session,
                            **args
                        )

                        if reply:

                            direct.append(reply)

                            booking_prepared = True

                        output = error or reply

                else:

                    output = "Unknown tool."

            except Exception:

                db.rollback()

                logger.exception(
                    "Agent tool %s failed",
                    name
                )

                output = (
                    "That operation failed. "
                    "Explain that the request "
                    "could not be completed."
                )

            history.append(
                ToolMessage(
                    content=json.dumps(
                        output,
                        default=str
                    ),
                    tool_call_id=call["id"]
                )
            )

        if direct:

            session["private"] = private

            reply = "\n".join(direct)

            if private:

                remembered = (
                    "I answered the patient's "
                    "record request privately."
                )

                if booking_prepared:
                    remembered += (
                        " A booking summary was also shown."
                    )

                return done(reply, remembered)

            return done(reply)

    return done(
        "I'm having trouble completing that request. "
        "Could you say it another way?"
    )


# =========================================================
# CONVERSATION HISTORY
# =========================================================

def trim(history):

    starts = [

        index

        for index, message in enumerate(history)

        if isinstance(message, HumanMessage)
    ]

    if len(starts) > KEEP_TURNS:

        del history[:starts[-KEEP_TURNS]]


def remember_reply(
    session,
    message,
    reply
):

    session["history"].extend([

        HumanMessage(content=message),

        AIMessage(content=reply)
    ])

    trim(session["history"])

    return reply


# =========================================================
# MAIN MESSAGE PROCESSOR
# =========================================================

def process_message(
    message: str,
    patient_id: int,
    db
) -> str:

    if not message or not message.strip():

        return "Please say or type a message."

    if not patient_id:

        return (
            "I couldn't identify your patient account. "
            "Please log in again."
        )

    message = message.strip()

    session = SESSIONS.setdefault(

        patient_id,

        {
            "history": [],
            "turn": 0,
            "private": False
        }
    )

    session["turn"] += 1

    session["private"] = False

    checkpoint = len(session["history"])

    # -----------------------------------------------------
    # EMERGENCY CHECK
    # -----------------------------------------------------

    if RED_FLAGS.search(message):

        session.pop("pending", None)

        return EMERGENCY_NOTE

    # -----------------------------------------------------
    # DIRECT BOOKING CONFIRMATION
    # -----------------------------------------------------

    if session.get("pending"):

        pending = session["pending"]

        if (
            is_booking_confirmation(message)
            and session["turn"] == pending["turn"] + 1
        ):

            logger.info(
                "Explicit booking confirmation received"
            )

            reply, error = confirm_booking(
                db,
                session,
                patient_id
            )

            answer = (
                reply
                or error
                or "Booking could not be completed."
            )

            return remember_reply(
                session,
                message,
                answer
            )

        if is_booking_rejection(message):

            session.pop("pending", None)

            return remember_reply(
                session,
                message,
                "Okay. I have not booked the appointment."
            )

        # Any other response invalidates the old confirmation.
        # The agent can prepare a new summary if necessary.
        session.pop("pending", None)

        logger.info(
            "Previous booking confirmation invalidated"
        )

    elif is_booking_confirmation(message):

        # Do not submit an appointment without a pending
        # summary belonging to the current patient.
        if normalize_message(message) not in {
            "yes", "yeah", "yep", "okay", "ok", "sure",
            "alright", "correct", "yes please", "yeah please"
        }:

            return remember_reply(
                session,
                message,
                "There is no pending appointment to confirm. "
                "Please review the booking details first."
            )

    normalized = message.lower()

    # -----------------------------------------------------
    # PRIVATE RESPONSE HANDLER
    # -----------------------------------------------------

    def private_reply(reply):

        session["private"] = True

        session["history"].extend([

            HumanMessage(
                content=(
                    "The patient requested "
                    "their own records."
                )
            ),

            AIMessage(
                content=(
                    "I answered the patient privately."
                )
            )
        ])

        trim(session["history"])

        return reply

    # -----------------------------------------------------
    # APPOINTMENT LOOKUP DETECTION
    # -----------------------------------------------------

    appointment_request = re.search(
        r"\bappointments?\b",
        normalized
    ) and (

        re.search(
            r"\b(upcoming|next|scheduled|existing|"
            r"previous|past|history|booked)\b",
            normalized
        )

        or re.search(
            r"\b(show|list|read|check|what are|"
            r"do i have|tell me)\b.*\bmy\b",
            normalized
        )
    )

    mutation_request = re.search(
        r"\b(book|cancel|reschedule|change|delete|"
        r"update|create)\b",
        normalized
    )

    if appointment_request and not mutation_request:

        upcoming_only = not bool(

            re.search(
                r"\b(past|previous|history|all)\b",
                normalized
            )
        )

        try:

            reply = show_my_appointments(
                db,
                patient_id,
                upcoming_only=upcoming_only
            )

            return private_reply(reply)

        except Exception:

            db.rollback()

            logger.exception(
                "Patient appointment lookup failed"
            )

            return private_reply(
                "I couldn't retrieve your appointments "
                "right now. Please try again."
            )

    # -----------------------------------------------------
    # HEALTH READING LOOKUP DETECTION
    # -----------------------------------------------------

    health_request = re.search(
        r"\b(health readings?|health reading data|"
        r"vital signs|vitals|blood pressure|"
        r"heart rate|oxygen level|spo2|"
        r"blood glucose)\b",
        normalized
    ) and re.search(
        r"\b(my|latest|recent|last|show|read)\b",
        normalized
    )

    if health_request and not mutation_request:

        try:

            count_match = re.search(
                r"\b(?:last|latest|recent)\s+([1-5])\b",
                normalized
            )

            count = (
                int(count_match.group(1))
                if count_match
                else 1
            )

            reply = show_my_health_readings(
                db,
                patient_id,
                count=count
            )

            return private_reply(reply)

        except Exception:

            db.rollback()

            logger.exception(
                "Patient health reading lookup failed"
            )

            return private_reply(
                "I couldn't retrieve your health readings "
                "right now. Please try again."
            )

    # -----------------------------------------------------
    # LLM AGENT
    # -----------------------------------------------------

    try:

        reply = run_agent(
            message,
            patient_id,
            db,
            session
        )

        trim(session["history"])

        return reply

    except Exception:

        db.rollback()

        session.pop("pending", None)

        del session["history"][checkpoint:]

        logger.exception(
            "Voice-agent processing failed"
        )

        return (
            "Sorry, something went wrong. "
            "Please try again."
        )
