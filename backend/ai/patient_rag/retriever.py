import re
from ai.patient_rag.documents import DOCUMENTS


def tokenize(text):
    return set(re.findall(r"[a-zA-Z0-9_]+", text.lower()))


def retrieve_documents(question, top_k=4):
    question_words = tokenize(question)

    scored_documents = []

    for document in DOCUMENTS:
        content_words = tokenize(document["content"])
        overlap = question_words.intersection(content_words)

        if not overlap:
            continue

        score = len(overlap) / max(len(question_words), 1)

        scored_documents.append((score, document))

    scored_documents.sort(key=lambda item: item[0], reverse=True)

    return [
        document
        for score, document in scored_documents[:top_k]
        if score > 0
    ]