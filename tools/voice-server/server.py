"""
Voice server for the AI assistant of Build One Zambia.

Speaks with an authorised copy of one voice, made with Chatterbox (MIT licence).
It runs on a computer with an NVIDIA graphics card (8 GB is enough). On an
ordinary processor it works too, but it is much too slow for a conversation.

    pip install chatterbox-tts
    VOICE_SERVER_KEY=<a long random text> VOICE_SAMPLE=vincent.wav python server.py

VOICE_SAMPLE is a clean recording of 10 to 20 seconds. Use only the voice of a
person who agreed to it. Put the server behind https, and set VOICE_SERVER_URL
and VOICE_SERVER_KEY on the backend of the website. Every sound it makes carries
the inaudible mark of Chatterbox that says it was made with a computer.
"""
import hmac
import io
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
import soundfile as sf
import torch
from chatterbox.tts import ChatterboxTTS

KEY = os.environ.get("VOICE_SERVER_KEY", "")
if len(KEY) < 24:
    raise SystemExit("Please set VOICE_SERVER_KEY to a random text of at least 24 characters.")
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
MODEL = ChatterboxTTS.from_pretrained(device=DEVICE)
MODEL.prepare_conditionals(os.environ["VOICE_SAMPLE"], exaggeration=0.5)
ONE_AT_A_TIME = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def answer(self, status, body=b"{}", kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.answer(200 if self.path == "/health" else 404)

    def do_POST(self):
        if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), f"Bearer {KEY}".encode()):
            return self.answer(401)
        length = int(self.headers.get("Content-Length") or 0)
        if self.path != "/speak" or not 0 < length < 10_000:
            return self.answer(400)
        try:
            data = json.loads(self.rfile.read(length))
            text = str(data["text"]).strip()[:500]
            if not text or data.get("language", "en") != "en":
                return self.answer(422)  # this voice speaks English only
            with ONE_AT_A_TIME, torch.inference_mode():
                wav = MODEL.generate(text, cfg_weight=0.3, exaggeration=0.5, temperature=0.7)[0].cpu().numpy()
        except Exception as e:  # the website goes on with the browser's own voice
            print("speak failed:", e, flush=True)
            return self.answer(500)
        out = io.BytesIO()
        sf.write(out, np.clip(wav, -1, 1), MODEL.sr, format="WAV", subtype="PCM_16")
        self.answer(200, out.getvalue(), "audio/wav")

    def log_message(self, *args):
        pass  # what people hear is not written down


if __name__ == "__main__":
    print(f"Voice server ready on {DEVICE}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", 8080))), Handler).serve_forever()
