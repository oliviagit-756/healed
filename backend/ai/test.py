
from text_to_speech import generate_speech

audio = generate_speech(
    "Hello! How can I help you today?"
)

with open("test_voice.mp3", "wb") as file:
    file.write(audio)

print("Audio generated successfully!")
