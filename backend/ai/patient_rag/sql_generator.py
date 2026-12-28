import json
import re

from langchain_core.messages import SystemMessage, HumanMessage

from ai.llm import get_llm
from ai.patient_rag.retriever import retrieve_documents


def clean_json(text):
    text = text.strip()

    text = re.sub(r"^```json\s*", "", text)
    text = re.sub(r"^```\s*", "", text)
    text = re.sub(r"\s*```$", "", text)

    return text.strip()


def generate_patient_sql(question):
    documents = retrieve_documents(question)

    if not documents:
        return None

    knowledge = "\n\n".join(
        document["content"] for document in documents
    )

    system_prompt = """
You are the SQL query generator for the Healed healthcare application.

Generate exactly one MySQL SELECT query.

STRICT RULES:
1. Only generate SELECT statements.
2. Never generate INSERT, UPDATE, DELETE, DROP, ALTER, CREATE,
   TRUNCATE, GRANT, or other write operations.
3. Use only the five documented tables:
   patients, doctors, doctor_schedules, appointments, health_readings.
4. Never use SELECT *.
5. Use :patient_id for the authenticated patient's ID.
6. Every query that accesses patients, appointments, or
   health_readings must include a patient_id = :patient_id condition
   for the relevant patient-owned records.
7. Never invent a patient ID.
8. Use :today for today's date.
9. Use :limit for result limits.
10. Do not use multiple SQL statements.
11. Do not access tables or columns absent from the documentation.
12. If the requested information cannot be safely retrieved,
    return an empty SQL string.

Return only valid JSON in this format:
{
    "sql": "SELECT ...",
    "explanation": "Brief description"
}
"""

    human_prompt = f"""
DATABASE KNOWLEDGE:
{knowledge}

PATIENT QUESTION:
{question}

Generate the safest appropriate SQL query.
"""

    llm = get_llm()

    response = llm.invoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=human_prompt)
    ])

    content = response.content

    if isinstance(content, list):
        content = "".join(
            part.get("text", "") if isinstance(part, dict) else str(part)
            for part in content
        )

    try:
        result = json.loads(clean_json(content))
        return result

    except (json.JSONDecodeError, TypeError):
        return None