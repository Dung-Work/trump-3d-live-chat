from typing import Optional

import edge_tts
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

app = FastAPI(title="Edge TTS Local Server (Vietnamese Male)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEFAULT_VOICE = "vi-VN-NamMinhNeural"  # Giọng nam tiếng Việt (Microsoft Edge Neural)


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = DEFAULT_VOICE
    model: Optional[str] = "edge-tts"
    rate: Optional[float] = 1.0  # Frontend sends multiplier (e.g. 0.7..1.4)
    pitch: Optional[float] = 1.0  # Frontend sends multiplier (e.g. 0.6..1.25)


def format_rate(rate: Optional[float]) -> str:
    if rate is None:
        return "+0%"
    percent = round((rate - 1.0) * 100)
    percent = max(-50, min(50, percent))
    return f"{percent:+d}%"


def format_pitch(pitch: Optional[float]) -> str:
    if pitch is None:
        return "+0Hz"
    # Map frontend pitch multiplier (e.g. 0.88 -> -12Hz, 1.0 -> +0Hz)
    hz = round((pitch - 1.0) * 100)
    hz = max(-50, min(50, hz))
    return f"{hz:+d}Hz"


@app.get("/health")
async def health():
    return {"status": "ok", "default_voice": DEFAULT_VOICE}


@app.post("/v1/tts")
async def synthesize_tts(req: TTSRequest):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text must not be empty.")

    voice = (req.voice or DEFAULT_VOICE).strip() or DEFAULT_VOICE
    rate_str = format_rate(req.rate)
    pitch_str = format_pitch(req.pitch)

    try:
        communicate = edge_tts.Communicate(
            text=text,
            voice=voice,
            rate=rate_str,
            pitch=pitch_str,
        )
        audio_bytes = bytearray()
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio":
                audio_bytes.extend(chunk["data"])

        if not audio_bytes:
            raise HTTPException(status_code=502, detail="No audio returned from Edge TTS.")

        return Response(content=bytes(audio_bytes), media_type="audio/mpeg")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Edge TTS error: {exc}") from exc


if __name__ == "__main__":
    import os
    import uvicorn

    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
