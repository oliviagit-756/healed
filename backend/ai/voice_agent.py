"""Healed AI agent: the LLM picks tools, the code enforces safety and privacy."""

import json
import logging
import re
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from langchain_core.messages import (
    AIMessage, HumanMessage, SystemMessage, ToolMessage
)
from sqlalchemy import text

from ai.llm import get_llm
from ai.appointment_tools import (
    get_available_dates, get_available_slots, book_appointment, normalize_time
)

logger = logging.getLogger(__name__)
IST = ZoneInfo("Asia/Kolkata")

# In-process memory: lost on restart and not shared between workers.
SESSIONS = {}
KEEP_TURNS = 8

RED_FLAGS = re.compile(
    r"chest (pain|ache|aching|tight|pressure)|pain in (my )?chest|chest is (hurting|aching|paining)|"
    r"heart (is )?(pain|ache|aching|hurt)|can'?t breathe|difficulty (in )?breathing|"
    r"short(ness)? of breath|unconscious|fainted|stroke|face is drooping|"
    r"slurred speech|severe bleeding|suicid|kill myself",
    re.IGNORECASE,
)

EMERGENCY_NOTE = (
    "This could be an emergency. Please call 108 or 112 now, or get someone "
    "to take you to the nearest emergency department. Don't drive yourself "
    "and don't wait for an appointment."
)


def tool(name, description, **params):
    """Build a tool schema. A parameter whose name ends in '_opt' is optional."""
    props, required = {}, []
    for key, kind in params.items():
        clean = key.removesuffix("_opt")
        props[clean] = {"type": kind}
        if clean == key:
            required.append(clean)
    return {"type": "function", "function": {
        "name": name, "description": description,
        "parameters": {"type": "object", "properties": props, "required": required},
    }}


TOOLS = [
    tool("find_doctors",
         "Find doctors by specialization or name, with their next free dates and times.",
         specialization_opt="string", name_opt="string"),
    tool("get_slots", "Free times for one doctor on one date (YYYY-MM-DD).",
         doctor_id="integer", date="string"),
    tool("prepare_booking",
         "Show the patient a booking summary to approve. Does NOT book. "
         "Time is HH:MM:SS. appointment_type: General Consultation, Follow-up or Emergency.",
         doctor_id="integer", date="string", time="string",
         appointment_type="string", reason="string"),
    tool("confirm_booking",
         "Submit the summary just shown. Call ONLY if the latest message clearly "
         "agrees with no changes. If anything changed, call prepare_booking again."),
    tool("show_my_appointments", "Show the patient their appointments.",
         upcoming_only="boolean"),
    tool("show_my_health_readings", "Show the patient their latest health readings.",
         count="integer"),
    tool("show_my_profile", "Show the patient's profile and assigned doctor."),
]


def nice_date(value):
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").strftime("%a, %d %b %Y")
    except ValueError:
        return str(value)


def nice_time(value):
    value = normalize_time(value)
    try:
        return datetime.strptime(value[:5], "%H:%M").strftime("%I:%M %p").lstrip("0")
    except ValueError:
        return value


def query(db, sql, **params):
    return [dict(r) for r in db.execute(text(sql), params).mappings().all()]


# ---------- Patient records: fixed SQL, shown directly, never sent to the LLM ----------

def show_my_appointments(db, patient_id, upcoming_only=True):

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
        specialization = row["specialization"] or "Not specified"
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


def show_my_health_readings(db, patient_id, count=1):
    rows = query(db, """
        SELECT systolic_bp, diastolic_bp, heart_rate, spo2, blood_glucose, recorded_at
        FROM health_readings WHERE patient_id = :patient_id
        ORDER BY recorded_at DESC LIMIT :n
    """, patient_id=patient_id, n=max(1, min(int(count or 1), 5)))

    if not rows:
        return "I found no health readings for you."
    lines = []
    for r in rows:
        values = []
        if r["systolic_bp"] is not None and r["diastolic_bp"] is not None:
            values.append(f"blood pressure {r['systolic_bp']}/{r['diastolic_bp']} mmHg")
        if r["heart_rate"] is not None:
            values.append(f"heart rate {r['heart_rate']} bpm")
        if r["spo2"] is not None:
            values.append(f"oxygen {r['spo2']}%")
        if r["blood_glucose"] is not None:
            values.append(f"blood glucose {r['blood_glucose']}")
        lines.append(f"On {r['recorded_at']}: {', '.join(values) or 'no values'}.")
    return "\n".join(lines)


def show_my_profile(db, patient_id):
    rows = query(db, """
        SELECT p.full_name, p.age, p.blood_group, d.full_name AS doctor
        FROM patients p LEFT JOIN doctors d ON d.doctor_id = p.doctor_id
        WHERE p.patient_id = :patient_id LIMIT 1
    """, patient_id=patient_id)
    if not rows:
        return "I couldn't find your profile."
    r = rows[0]
    return (f"Name: {r['full_name']}. Age: {r['age']}. Blood group: {r['blood_group']}. "
            f"Assigned doctor: {r['doctor'] or 'none yet'}.")


PRIVATE_TOOLS = {
    "show_my_appointments": show_my_appointments,
    "show_my_health_readings": show_my_health_readings,
    "show_my_profile": show_my_profile,
}


# ---------- Doctors and booking ----------

def find_doctors(db, specialization="", name=""):
    name = re.sub(r"^(dr\.?|doctor)\s+", "", (name or "").strip(), flags=re.I)
    doctors = query(db, """
        SELECT doctor_id, full_name, specialization FROM doctors
        WHERE LOWER(specialization) LIKE LOWER(:s) AND LOWER(full_name) LIKE LOWER(:n)
        ORDER BY full_name LIMIT 5
    """, s=f"%{(specialization or '').strip()}%", n=f"%{name}%")
    for d in doctors:
        dates = get_available_dates(db, d["doctor_id"], days_ahead=60, limit=3)
        d["next_free"] = [
            {"date": x["date"], "day": nice_date(x["date"]), "times": x["available_slots"][:6]}
            for x in dates
        ]
    return doctors


def prepare_booking(db, session, doctor_id, date, time, appointment_type, reason):
    """Return (summary, error). The summary is written by code, not the LLM."""
    doctor = query(db, "SELECT full_name FROM doctors WHERE doctor_id = :d", d=doctor_id)
    if not doctor:
        return None, "Unknown doctor_id. Call find_doctors."
    time = time + ":00" if len(time) == 5 else time
    if time not in get_available_slots(db, doctor_id, date):
        return None, "That slot is not free. Call get_slots and offer other times."
    if appointment_type not in ("General Consultation", "Follow-up", "Emergency"):
        return None, "Invalid appointment_type."
    if not str(reason).strip():
        return None, "Ask the patient for the reason for the visit."

    session["pending"] = {
        "turn": session["turn"],
        "doctor_id": doctor_id, "appointment_date": date, "appointment_time": time,
        "appointment_type": appointment_type, "reason": reason,
    }
    return (
        f"Please check this: {doctor[0]['full_name']}, {nice_date(date)} at "
        f"{nice_time(time)}. Type: {appointment_type}. Reason: {reason}. "
        "Shall I book it?"
    ), None


def confirm_booking(db, session, patient_id):
    """Return (reply, error). Only works on the turn right after the summary."""
    pending = session.get("pending")
    if not pending or session["turn"] != pending["turn"] + 1:
        return None, "No current summary. Call prepare_booking first."
    session.pop("pending")
    details = {k: v for k, v in pending.items() if k != "turn"}
    try:
        result = book_appointment(db=db, patient_id=patient_id, confirmed=True, **details)
    except HTTPException as exc:
        db.rollback()
        return None, f"Booking failed: {exc.detail}"
    except Exception:
        db.rollback()
        logger.exception("Booking failed")
        return ("I couldn't verify the booking. Please check your appointments "
                "before trying again."), None
    return (f"Your appointment has been successfully booked. "
            f"Your appointment ID is {result.get('appointment_id')}."), None


# ---------- Agent loop ----------

def system_prompt(db):
    specializations = [
        r["specialization"] for r in
        query(db, "SELECT DISTINCT specialization FROM doctors")
    ]
    now = datetime.now(IST)
    return f"""You are Healed AI, a hospital appointment assistant. Your replies are spoken aloud:
short, plain sentences, no markdown, at most three options, one question at a time.
Now: {now:%A, %Y-%m-%d %H:%M} IST.
Specializations in this hospital: {', '.join(map(str, specializations))}.

- Patients often don't know doctors or specializations. When they describe a problem, choose
  the closest specialization from the list yourself (heart problem: cardiology; unsure:
  general medicine) and call find_doctors at once. Never ask them to name one.
- If they say urgent or soon, offer the earliest free slot.
- Never ask again for something already said in this conversation. Use what they told you
  as the reason for the visit.
- Never invent doctors, dates or times. Use only tool results.
- Appointments are automatically booked after patient confirmation. No doctor approval is required.
- Doctor schedule approval is separate from appointment booking.
- When the patient changes doctor or specialization, discard the previous selection and search again.
- When you have doctor, date, time and reason, call prepare_booking.
- For their own appointments, readings or profile, call the matching show_my_ tool.
- Do not diagnose, interpret readings or advise on medicine.
- Never claim that appointments or health records have
  been displayed unless the corresponding tool was called.
- Never invent patient records.
- If a lookup fails, clearly tell the patient that the
  records could not be retrieved."""


def run_agent(message, patient_id, db, session):
    llm = get_llm().bind_tools(TOOLS)
    history = session["history"]
    history.append(HumanMessage(content=message))
    system = SystemMessage(content=system_prompt(db))

    def done(reply, remembered=None):
        history.append(AIMessage(content=remembered or reply))
        return reply

    for _ in range(5):
        response = llm.invoke([system] + history)
        if not response.tool_calls:
            return done(str(response.content).strip() or "Could you say that again?")

        history.append(response)
        direct, private = [], False

        # Every tool call needs a matching ToolMessage.
        for call in response.tool_calls:
            name, args = call["name"], call["args"]
            try:
                if name in PRIVATE_TOOLS:
                    direct.append(PRIVATE_TOOLS[name](db, patient_id, **args))
                    private, output = True, "Shown to the patient privately."
                elif name == "find_doctors":
                    output = find_doctors(db, **args)
                elif name == "get_slots":
                    output = get_available_slots(db, args["doctor_id"], args["date"])
                elif name in ("prepare_booking", "confirm_booking"):
                    if name == "prepare_booking":
                        reply, error = prepare_booking(db, session, **args)
                    else:
                        reply, error = None, "Show a fresh booking summary and wait for explicit patient confirmation."
                    if reply:
                        direct.append(reply)
                    output = error or reply
                else:
                    output = "Unknown tool."
            except Exception:
                db.rollback()
                logger.exception("Tool %s failed", name)
                output = "That lookup failed. Apologize briefly."
            history.append(ToolMessage(
                content=json.dumps(output, default=str), tool_call_id=call["id"]
            ))

        if direct:
            session["private"] = private
            reply = "\n".join(direct)
            return done(reply, "I showed the patient their records." if private else None)

    return done("I'm having trouble with that. Could you say it another way?")


def trim(history):
    """Keep whole turns, so tool calls are never separated from their results."""
    starts = [i for i, m in enumerate(history) if isinstance(m, HumanMessage)]
    if len(starts) > KEEP_TURNS:
        del history[:starts[-KEEP_TURNS]]


def process_message(message: str, patient_id: int, db) -> str:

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
        {"history": [], "turn": 0}
    )

    session["turn"] += 1
    session["private"] = False

    checkpoint = len(session["history"])

    # Emergency handling
    if RED_FLAGS.search(message):
        session.pop("pending", None)
        return EMERGENCY_NOTE

    # Explicit booking confirmation
    if session.get("pending"):

        pending = session["pending"]

        affirmative = re.fullmatch(
            r"(?:yes(?: please)?|confirm(?: it)?|"
            r"book it|go ahead|okay|ok|sure|"
            r"yes book it)[.! ]*",
            message,
            flags=re.I
        )

        if (
            affirmative
            and session["turn"] == pending["turn"] + 1
        ):
            reply, error = confirm_booking(
                db,
                session,
                patient_id
            )

            answer = (
                reply or error
                or "Booking could not be completed."
            )

            session["history"].extend([
                HumanMessage(content=message),
                AIMessage(content=answer)
            ])

            trim(session["history"])

            return answer

        session.pop("pending", None)

    normalized = message.lower()

    def private_reply(reply):

        session["private"] = True

        # Do not store patient record values
        # in the LLM conversation history.
        session["history"].extend([
            HumanMessage(
                content="The patient requested their own records."
            ),
            AIMessage(
                content="I answered the patient privately."
            )
        ])

        trim(session["history"])

        return reply

    # Detect common read-only appointment requests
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

            logger.error("Patient appointment lookup failed")

            return private_reply(
                "I couldn't retrieve your appointments "
                "right now. Please try again."
            )

    # Direct health-reading retrieval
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
                if count_match else 1
            )

            reply = show_my_health_readings(
                db,
                patient_id,
                count=count
            )

            return private_reply(reply)

        except Exception:
            db.rollback()

            logger.error("Patient health reading lookup failed")

            return private_reply(
                "I couldn't retrieve your health readings "
                "right now. Please try again."
            )

    # Existing AI agent for other requests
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

        del session["history"][checkpoint:]

        logger.error("Voice-agent processing failed")

        return (
            "Sorry, something went wrong. "
            "Please try again."
        )