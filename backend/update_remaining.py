"""Run from the Healed backend root. Patches the three original files, with backups."""
from pathlib import Path
import ast
import shutil

root = Path.cwd()
changes = {}

def load(path):
    return (root / path).read_text(encoding='utf-8-sig')

def replace(source, old, new):
    if source.count(old) != 1:
        raise RuntimeError(f'Expected exactly one match: {old[:100]!r}. No files changed.')
    return source.replace(old, new, 1)

p = 'consultation_routes.py'
s = load(p)
s = replace(s, '''            if appointment["status"] not in (
                "Accepted", "Confirmed"
            ):
                raise HTTPException(
                    409, "Appointment is not confirmed."
                )

            if str(appointment["appointment_date"]) != (
                now_ist().date().isoformat()
            ):
                raise HTTPException(
                    409,
                    "Consultation must start on the appointment date."
                )''', '''            if appointment["status"] not in ("Confirmed", "Booked", "Accepted"):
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
                raise HTTPException(409, "The scheduled appointment time has not arrived.")''')
changes[p] = s

p = 'ai/appointment_tools.py'
s = load(p)
s = replace(s, "AND status IN ('Pending', 'Accepted', 'Confirmed')", "AND status IN ('Pending', 'Accepted', 'Confirmed', 'Booked', 'In Progress', 'Completed')")
s = replace(s, '    return str(value)\n', '''    raw = str(value).strip()
    for fmt in ("%H:%M:%S", "%H:%M", "%H:%M:%S.%f"):
        try:
            return datetime.strptime(raw, fmt).strftime("%H:%M:%S")
        except ValueError:
            continue
    return raw
''')
changes[p] = s

p = 'ai/voice_agent.py'
s = load(p)
s = replace(s, '''    return (f"Your appointment request is submitted. ID {result.get('appointment_id')}. "
            "It is pending doctor approval."), None''', '''    return (f"Your appointment has been successfully booked. "
            f"Your appointment ID is {result.get('appointment_id')}."), None''')
s = replace(s, '- Never invent doctors, dates or times. Use only tool results.', '''- Never invent doctors, dates or times. Use only tool results.
- Appointments are automatically booked after patient confirmation. No doctor approval is required.
- Doctor schedule approval is separate from appointment booking.
- When the patient changes doctor or specialization, discard the previous selection and search again.''')
s = replace(s, '''    urgent = bool(RED_FLAGS.search(message))''', '''    urgent = bool(RED_FLAGS.search(message))
    if urgent:
        session.pop("pending", None)
        return EMERGENCY_NOTE

    # Only a clear, standalone confirmation can authorize a booking.
    if session.get("pending"):
        pending = session["pending"]
        affirmative = re.fullmatch(
            r"(?:yes(?: please)?|confirm(?: it)?|book it|go ahead|okay|ok|sure|yes book it)[.! ]*",
            message.strip(), flags=re.I
        )
        if affirmative and session["turn"] == pending["turn"] + 1:
            reply, error = confirm_booking(db, session, patient_id)
            answer = reply or error or "Booking could not be completed."
            session["history"].extend([HumanMessage(content=message), AIMessage(content=answer)])
            trim(session["history"])
            return answer
        session.pop("pending", None)''')
s = replace(s, 'reply, error = confirm_booking(db, session, patient_id)\n                    if reply:', 'reply, error = None, "Show a fresh booking summary and wait for explicit patient confirmation."\n                    if reply:')
changes[p] = s

for p, s in changes.items():
    ast.parse(s, filename=p)
    if (root / (p + '.bak')).exists():
        raise RuntimeError(f'Backup already exists: {p}.bak. Restore or move it before retrying.')
for p, s in changes.items():
    target = root / p
    shutil.copy2(target, root / (p + '.bak'))
    target.write_text(s, encoding='utf-8')
    print(f'Updated {p}; original saved as {p}.bak')
