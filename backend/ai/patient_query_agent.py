import json
import logging
import re
from datetime import date, datetime, time
from decimal import Decimal
from typing import Any

from sqlalchemy import text

from ai.patient_rag.retriever import retrieve_documents
from ai.patient_rag.sql_generator import generate_patient_sql


logger = logging.getLogger(__name__)


# Only these tables may be queried by the patient assistant.
ALLOWED_TABLES = {
    "patients",
    "doctors",
    "doctor_schedules",
    "appointments",
    "health_readings",
}

# These tables contain patient-specific records.
# Queries against them must be restricted to the authenticated patient.
PATIENT_OWNED_TABLES = {
    "patients",
    "appointments",
    "health_readings",
}


def parse_generated_sql(generated: Any) -> dict:
    """Normalize the output from generate_patient_sql()."""

    if isinstance(generated, dict):
        return generated

    if not isinstance(generated, str):
        raise ValueError("The SQL generator returned an invalid response.")

    content = generated.strip()

    content = re.sub(
        r"^```(?:json)?\s*",
        "",
        content
    )

    content = re.sub(
        r"\s*```$",
        "",
        content
    )

    try:
        parsed = json.loads(content)

        if isinstance(parsed, dict):
            return parsed

    except json.JSONDecodeError:
        pass

    match = re.search(
        r"\{.*\}",
        content,
        flags=re.DOTALL
    )

    if match:
        try:
            parsed = json.loads(match.group(0))

            if isinstance(parsed, dict):
                return parsed

        except json.JSONDecodeError:
            pass

    # If the generator returned plain SQL instead of JSON.
    if content.upper().startswith("SELECT"):
        return {
            "sql": content,
            "explanation": ""
        }

    raise ValueError("Could not read the SQL generator response.")


def extract_table_names(sql: str) -> set:
    """
    Extract table names used after FROM and JOIN.

    This is a conservative validation check, not a full SQL parser.
    """

    matches = re.findall(
        r"\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_]*)",
        sql,
        flags=re.IGNORECASE
    )

    return {name.lower() for name in matches}


def validate_patient_sql(sql: str) -> str:
    """
    Validate generated SQL before executing it.

    This is an additional safety layer, not a replacement for a
    read-only MySQL database account or a proper SQL parser.
    """

    if not isinstance(sql, str) or not sql.strip():
        raise ValueError("The generated SQL query is empty.")

    sql = sql.strip()

    # Only one SELECT statement is allowed.
    if not re.match(r"^\s*SELECT\b", sql, flags=re.IGNORECASE):
        raise ValueError("Only SELECT queries are allowed.")

    # Reject multiple statements.
    if ";" in sql:
        raise ValueError("Multiple SQL statements are not allowed.")

    # Reject SQL comments.
    if "--" in sql or "/*" in sql or "*/" in sql or "#" in sql:
        raise ValueError("SQL comments are not allowed.")

    # Reject dangerous SQL keywords and constructs.
    forbidden_keywords = [
        "INSERT",
        "UPDATE",
        "DELETE",
        "DROP",
        "ALTER",
        "CREATE",
        "TRUNCATE",
        "REPLACE",
        "GRANT",
        "REVOKE",
        "CALL",
        "EXEC",
        "EXECUTE",
        "INTO OUTFILE",
        "INTO DUMPFILE",
        "LOAD_FILE",
        "SLEEP",
        "BENCHMARK",
    ]

    for keyword in forbidden_keywords:
        if re.search(
            rf"\b{re.escape(keyword)}\b",
            sql,
            flags=re.IGNORECASE
        ):
            raise ValueError(
                f"The generated query contains a prohibited operation: "
                f"{keyword}."
            )

    # UNION is disallowed to keep the generated query simpler to inspect.
    if re.search(r"\bUNION\b", sql, flags=re.IGNORECASE):
        raise ValueError("UNION queries are not allowed.")

    tables = extract_table_names(sql)

    if not tables:
        raise ValueError("The query does not reference an allowed table.")

    unknown_tables = tables - ALLOWED_TABLES

    if unknown_tables:
        raise ValueError(
            "The query references a table that is not allowed."
        )

    # Patient-owned data must always be scoped to the logged-in patient.
    if tables.intersection(PATIENT_OWNED_TABLES):
        patient_filter = re.search(
            r"""
            (?:
                \b[a-zA-Z_][a-zA-Z0-9_]*\s*\.\s*
            )?
            \bpatient_id\b
            \s*=\s*:patient_id
            |
            :patient_id
            \s*=
            (?:
                \b[a-zA-Z_][a-zA-Z0-9_]*\s*\.\s*
            )?
            \bpatient_id\b
            """,
            sql,
            flags=re.IGNORECASE | re.VERBOSE
        )

        if not patient_filter:
            raise ValueError(
                "Patient-specific queries must filter by the "
                "authenticated patient ID."
            )

    # Require a LIMIT to prevent unexpectedly large result sets.
    if not re.search(r"\bLIMIT\s+\d+\b", sql, flags=re.IGNORECASE):
        sql = sql.rstrip() + " LIMIT 50"

    # Do not allow a generated query to request an excessive result set.
    limit_match = re.search(
        r"\bLIMIT\s+(\d+)\b",
        sql,
        flags=re.IGNORECASE
    )

    if limit_match and int(limit_match.group(1)) > 50:
        sql = re.sub(
            r"\bLIMIT\s+\d+\b",
            "LIMIT 50",
            sql,
            flags=re.IGNORECASE
        )

    return sql


def get_sql_parameters(sql: str, patient_id: int) -> dict:
    """Provide only the supported bind parameters."""

    parameters = {
        "patient_id": patient_id,
        "today": date.today().isoformat(),
        "limit": 50,
    }

    placeholders = set(
        re.findall(
            r":([a-zA-Z_][a-zA-Z0-9_]*)",
            sql
        )
    )

    unsupported = placeholders - set(parameters.keys())

    if unsupported:
        raise ValueError(
            "The generated query contains unsupported parameters."
        )

    return {
        name: parameters[name]
        for name in placeholders
    }


def serialize_value(value: Any) -> str:
    """Convert database values into readable text."""

    if value is None:
        return "Not available"

    if isinstance(value, datetime):
        return value.strftime("%d %B %Y, %I:%M %p")

    if isinstance(value, date):
        return value.strftime("%d %B %Y")

    if isinstance(value, time):
        return value.strftime("%I:%M %p")

    if isinstance(value, Decimal):
        return str(float(value))

    return str(value)


def format_database_results(rows: list) -> str:
    """Format database rows locally without sending patient data to an LLM."""

    if not rows:
        return (
            "I couldn't find any matching records in your account."
        )

    formatted_rows = []

    for index, row in enumerate(rows, start=1):
        row_data = dict(row)

        values = []

        for key, value in row_data.items():
            readable_key = key.replace("_", " ").strip().title()
            readable_value = serialize_value(value)

            values.append(
                f"{readable_key}: {readable_value}"
            )

        formatted_rows.append(
            f"{index}. " + "\n".join(values)
        )

    return "\n\n".join(formatted_rows)


def answer_patient_question(
    question: str,
    patient_id: int,
    db
) -> str:
    """
    Answer an authenticated patient's question using:

    1. Static RAG documents for schema and query guidance.
    2. LLM-generated SQL.
    3. SQL validation.
    4. A database query scoped to the authenticated patient.
    5. Local formatting of the result.

    Patient records are not sent to the LLM.
    """

    if not question or not question.strip():
        return "Please tell me what information you need."

    if not patient_id:
        return "I couldn't identify your patient account. Please log in again."

    try:
        # --------------------------------------------------
        # STEP 1: RETRIEVE STATIC RAG DOCUMENTS
        # --------------------------------------------------

        # These documents contain schema information and SQL examples.
        # They do not contain live patient records.
        retrieved_documents = retrieve_documents(
            question,
            top_k=4
        )

        if not retrieved_documents:
            return (
                "I couldn't identify the type of healthcare information "
                "you're asking for. Could you rephrase your question?"
            )

        # --------------------------------------------------
        # STEP 2: GENERATE SQL
        # --------------------------------------------------

        # generate_patient_sql() uses the RAG documents and the LLM
        # to generate a query. Only the patient's question and static
        # schema information should be sent to the LLM.
        generated = generate_patient_sql(question)

        parsed = parse_generated_sql(generated)

        sql = parsed.get("sql")

        if not sql:
            return (
                "I couldn't create a database query for that question. "
                "Could you try asking it another way?"
            )

        # --------------------------------------------------
        # STEP 3: VALIDATE SQL
        # --------------------------------------------------

        safe_sql = validate_patient_sql(sql)

        parameters = get_sql_parameters(
            safe_sql,
            patient_id
        )

        # --------------------------------------------------
        # STEP 4: EXECUTE SQL
        # --------------------------------------------------

        result = db.execute(
            text(safe_sql),
            parameters
        )

        rows = result.mappings().all()

        # --------------------------------------------------
        # STEP 5: FORMAT RESULTS LOCALLY
        # --------------------------------------------------

        # Do not pass rows or patient information to Groq.
        formatted_results = format_database_results(rows)

        return formatted_results

    except ValueError as exc:
        # Do not expose generated SQL or database internals to the patient.
        logger.warning(
            "Patient query validation failed: %s",
            str(exc)
        )

        return (
            "I couldn't safely process that database question. "
            "Could you rephrase it?"
        )

    except Exception:
        # Avoid logging SQL results or patient data.
        logger.error("Patient database query failed.")

        return (
            "I'm sorry, I couldn't retrieve your healthcare information "
            "right now. Please try again."
        )