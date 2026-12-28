import re


ALLOWED_TABLES = {
    "patients",
    "doctors",
    "doctor_schedules",
    "appointments",
    "health_readings",
}

FORBIDDEN_KEYWORDS = {
    "insert", "update", "delete", "drop", "alter",
    "create", "truncate", "replace", "grant",
    "revoke", "call", "execute", "outfile",
    "dumpfile", "load_file", "sleep", "benchmark",
}


def validate_patient_sql(sql):
    if not isinstance(sql, str) or not sql.strip():
        return False, "No SQL query was generated."

    query = sql.strip()

    if len(query) > 5000:
        return False, "Query is too long."

    if ";" in query:
        return False, "Multiple statements are not allowed."

    if "--" in query or "/*" in query or "*/" in query or "#" in query:
        return False, "SQL comments are not allowed."

    if not re.match(r"^SELECT\b", query, re.IGNORECASE):
        return False, "Only SELECT queries are allowed."

    if re.search(r"\bselect\s+\*", query, re.IGNORECASE):
        return False, "SELECT * is not allowed."

    if re.search(
        r"\b(union|into|procedure|information_schema|mysql\.|performance_schema)\b",
        query,
        re.IGNORECASE
    ):
        return False, "Unsupported SQL operation."

    words = set(re.findall(r"\b[a-zA-Z_]+\b", query.lower()))

    if words.intersection(FORBIDDEN_KEYWORDS):
        return False, "A forbidden SQL keyword was detected."

    # Extract tables following FROM and JOIN.
    table_matches = re.findall(
        r"\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_]*)",
        query,
        re.IGNORECASE
    )

    if not table_matches:
        return False, "No valid table was found."

    if any(table.lower() not in ALLOWED_TABLES for table in table_matches):
        return False, "The query references an unauthorized table."

    # Patient-owned data must be scoped to the authenticated patient.
    patient_owned_tables = {
        table.lower() for table in table_matches
    }.intersection({
        "patients", "appointments", "health_readings"
    })

    if patient_owned_tables:
        if not re.search(
            r"\b(?:[a-zA-Z_][a-zA-Z0-9_]*\.)?patient_id\s*=\s*:patient_id\b",
            query,
            re.IGNORECASE
        ):
            return False, "Patient-specific filtering is required."

    # Only these named parameters are supported.
    parameters = set(
        re.findall(r":([a-zA-Z_][a-zA-Z0-9_]*)", query)
    )

    if not parameters.issubset({"patient_id", "today", "limit"}):
        return False, "Unsupported SQL parameter."

    if not re.search(r"\bLIMIT\b", query, re.IGNORECASE):
        return False, "A result limit is required."

    if "limit" not in parameters:
        return False, "The result limit must use :limit."

    return True, "SQL validation successful."