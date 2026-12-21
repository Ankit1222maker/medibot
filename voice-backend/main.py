
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel
import requests
import tempfile
import os

app = FastAPI(title="AarogyaPath Voice Assistant")

# Load Whisper speech recognition model
whisper_model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)

# Allow requests from Next.js
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {"status": "AarogyaPath AI is running"}


# Language instructions for Gemma
def get_language_instruction(language):
    instructions = {
        "hi": (
            "Reply only in Hindi. "
            "Use Devanagari script, never Urdu script. "
            "Use simple Indian Hindi."
        ),
        "en": (
            "Reply only in English. "
            "Use simple and clear English."
        ),
        "bn": (
            "Reply only in Bengali. "
            "Use Bengali script, not Hindi or Urdu script."
        )
    }

    return instructions.get(
        language,
        "Reply in the same language as the user's question."
    )


# Common AI response function
def generate_answer(message, language="auto"):

    if not message.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter a question."
        )

    language_instruction = get_language_instruction(language)

    system_prompt = f"""
You are AarogyaPath, a helpful healthcare information assistant.

{language_instruction}

Important rules:
- Provide general healthcare information only.
- Do not diagnose diseases.
- Do not prescribe medicines or dosages.
- Encourage users to consult qualified doctors.
- For emergencies, advise immediate medical attention.
- Keep answers clear, simple and easy to understand.
"""

    try:
        response = requests.post(
            "http://localhost:11434/api/chat",
            json={
                "model": "gemma3:4b",
                "stream": False,
                "messages": [
                    {
                        "role": "system",
                        "content": system_prompt
                    },
                    {
                        "role": "user",
                        "content": message
                    }
                ]
            },
            timeout=180
        )

        response.raise_for_status()
        result = response.json()

        return result["message"]["content"]

    except requests.exceptions.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Could not connect to local AI: {str(error)}"
        )


# Text-based AI assistant
@app.post("/chat")
def chat(data: dict):

    message = data.get("message", "").strip()
    language = data.get("language", "auto").lower()

    if language not in ["hi", "en", "bn", "auto"]:
        language = "auto"

    reply = generate_answer(message, language)

    return {
        "language": language,
        "reply": reply
    }


# Voice-based AI assistant
@app.post("/voice")
async def voice_assistant(
    audio: UploadFile = File(...),
    language: str = Form("auto")
):

    allowed_extensions = {
        ".wav", ".mp3", ".mpeg",
        ".mp4", ".m4a", ".ogg", ".webm"
    }

    suffix = os.path.splitext(audio.filename or "")[1].lower()

    if suffix not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format."
        )

    if language not in ["hi", "en", "bn", "auto"]:
        language = "auto"

    temp_path = None

    try:
        # Save uploaded audio temporarily
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp:
            temp.write(await audio.read())
            temp_path = temp.name

        # Transcribe audio
        transcription_options = {
            "beam_size": 5,
            "vad_filter": True,
            "task": "transcribe"
        }

        if language != "auto":
            transcription_options["language"] = language

        segments, info = whisper_model.transcribe(
            temp_path,
            **transcription_options
        )

        transcript = " ".join(
            segment.text.strip() for segment in segments
        ).strip()

        if not transcript:
            raise HTTPException(
                status_code=400,
                detail="No speech detected."
            )

        # Use detected language when automatic detection is selected
        detected_language = (
            info.language if language == "auto" else language
        )

        if detected_language not in ["hi", "en", "bn"]:
            detected_language = "auto"

        # Generate answer in the detected/selected language
        reply = generate_answer(
            transcript,
            detected_language
        )

        return {
            "language": detected_language,
            "question": transcript,
            "reply": reply
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Voice processing failed: {str(error)}"
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
