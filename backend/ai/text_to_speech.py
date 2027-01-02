import os

from elevenlabs.client import ElevenLabs
from dotenv import load_dotenv

load_dotenv()

SAFE_PHRASES = {
    "Hello! How can I help you today?",
    "How can I help you today?",
    "Could you say that again?",
    "Please say or type a message.",
    "Sorry, something went wrong. Please try again.",
    "Thank you.",
    "You're welcome.",
    "Could you please repeat that?",
}


def generate_speech(text: str) -> bytes:

    text = text.strip()

    demo_mode = (
        os.getenv("TTS_DEMO_MODE", "false").lower()
        == "true"
    )

    if not demo_mode and text not in SAFE_PHRASES:
        raise ValueError(
            "Text is not approved for external speech synthesis"
        )

    if not text:
        raise ValueError("Speech text is empty")

    api_key = os.getenv("ELEVENLABS_API_KEY")
    voice_id = os.getenv("ELEVENLABS_VOICE_ID")

    model_id = os.getenv(
        "ELEVENLABS_MODEL_ID",
        "eleven_flash_v2_5"
    )

    if not api_key or not voice_id:
        raise RuntimeError(
            "ElevenLabs credentials are missing"
        )

    client = ElevenLabs(api_key=api_key)

    audio = client.text_to_speech.convert(
        text=text,
        voice_id=voice_id,
        model_id=model_id,
        output_format="mp3_44100_128",
        voice_settings={
            "stability": 0.5,
            "similarity_boost": 0.75,
            "speed": 0.95
        }
    )

    result = b"".join(audio)

    if not result:
        raise RuntimeError(
            "ElevenLabs returned empty audio"
        )

    return result