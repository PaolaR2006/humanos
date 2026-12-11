
import requests
import os
import json
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

API_KEY = os.getenv("NUTALK_API_KEY")

print("API Key encontrada:", bool(API_KEY))

if not API_KEY:
    raise ValueError("Falta NUTALK_API_KEY en .env")

response = requests.get(
    "https://www.nutalk.ai/v1/channels",
    headers={
        "Authorization": f"Bearer {API_KEY}"
    },
    params={"type": "voice"},
    timeout=30
)

print("Status:", response.status_code)

print(json.dumps(
    response.json(),
    indent=2,
    ensure_ascii=False
))
