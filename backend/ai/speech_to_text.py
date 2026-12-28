from dotenv import load_dotenv
from groq import Groq
import os

load_dotenv()

def transcribe_audio (filename: str, audio_byte: bytes):
    client = Groq(api_key = os.getenv("GROQ_API_KEY"),
                  timeout = 30.0)
    transcriptions = client.audio.transcriptions.create(
        file = (filename, audio_byte),
        model = "whisper-large-v3-turbo",
        response_format = "json",
        temperature = 0.0
        
    )
    return transcriptions.text.strip()