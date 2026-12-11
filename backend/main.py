
import requests
import os
import webbrowser
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

api_key = os.getenv("VAPI_API_KEY")
assistant_id = os.getenv("VAPI_ASSISTANT_ID")

response = requests.post(
    "https://api.vapi.ai/call/web",
    headers={
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    },
    json={
        "assistantId": assistant_id,
        "assistantOverrides": {
            "customerJoinTimeoutSeconds": 60
        }
    },
    timeout=30
)

print("Status:", response.status_code)

if response.ok:
    data = response.json()

    link = data.get("webCallUrl") or (
        data.get("transport") or {}
    ).get("callUrl")

    if link:
        print("Llamada creada correctamente")
        print("Link:", link)
        webbrowser.open(link)
    else:
        print("No se encontro el enlace")
else:
    print(response.text)
