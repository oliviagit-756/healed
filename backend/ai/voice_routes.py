import logging

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    Depends,
    HTTPException
)
from groq import GroqError

from auth import require_roles
from ai.speech_to_text import transcribe_audio
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from database import get_db
from ai.voice_agent import process_message, SESSIONS
from fastapi.responses import Response
from ai.text_to_speech import generate_speech

class VoiceChatRequest(BaseModel):
    message: str = Field(min_length= 1, max_length= 2000)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/ai",
    tags=["Voice AI"]
)

MAX_AUDIO_SIZE = 10 * 1024 * 1024

ALLOWED_EXTENSIONS = (
    ".wav", ".mp3", ".webm",
    ".m4a", ".ogg", ".mp4", ".flac"
)

class TTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)

@router.post("/transcribe")
def transcribe(
    audio: UploadFile = File(...),
    current_user: dict = Depends(require_roles("patient"))
):

    try:
        filename = audio.filename or ""

        if not filename.lower().endswith(ALLOWED_EXTENSIONS):
            raise HTTPException(
                status_code=400,
                detail="Unsupported audio format"
            )

        audio_bytes = audio.file.read(MAX_AUDIO_SIZE + 1)

        if not audio_bytes:
            raise HTTPException(
                status_code=400,
                detail="Audio file is empty"
            )

        if len(audio_bytes) > MAX_AUDIO_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Audio file exceeds 10 MB"
            )

        transcript = transcribe_audio(
            filename,
            audio_bytes
        )

        if not transcript:
            raise HTTPException(
                status_code=422,
                detail="No speech could be transcribed"
            )

        return {
            "success": True,
            "data": {
                "transcript": transcript
            }
        }

    except GroqError:
        logger.warning("Speech transcription service failed")

        raise HTTPException(
            status_code=502,
            detail="Speech transcription service unavailable"
        )

    finally:
        audio.file.close()


@router.post("/chat")
def voice_chat(
    request: VoiceChatRequest,
    current_user: dict = Depends(require_roles("patient")),
    db: Session = Depends(get_db)
):
    patient_id = current_user.get("patient_id")

    if not patient_id:
        raise HTTPException(
            status_code=403,
            detail="Patient profile is not linked to this account."
        )

    try:
        response = process_message(
            message=request.message,
            patient_id=patient_id,
            db=db
        )

        return {
            "success": True,
            "data": {
                "message": request.message,
                "response": response,
                # True when the reply contains patient records.
                "private": SESSIONS.get(patient_id, {}).get("private", False)
            }
        }

    except Exception:
        logger.exception("Voice AI workflow failed")

        raise HTTPException(
            status_code=502,
            detail="AI appointment assistant is currently unavailable."
        )
@router.post("/tts")
def text_to_speech(
    request: TTSRequest,
    current_user: dict = Depends(require_roles("patient"))
):
    try:
        audio = generate_speech(request.text)

        return Response(
            content=audio,
            media_type="audio/mpeg",
            headers={"Cache-Control": "no-store"}
        )

    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Text is not approved for external speech synthesis"
        )

    except Exception:
        logger.warning("Text to speech service failed")

        raise HTTPException(
            status_code=502,
            detail="Voice generation unavailable"
        )

        