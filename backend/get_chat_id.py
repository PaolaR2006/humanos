
import requests
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

token = os.getenv("TELEGRAM_BOT_TOKEN")

print("Token encontrado:", bool(token))

if not token:
    raise ValueError("No se encontro el token en .env")

url = f"https://api.telegram.org/bot{token}/getUpdates"

response = requests.get(url, timeout=30)
data = response.json()

print("Status:", response.status_code)

if data.get("ok"):
    if not data["result"]:
        print("No hay mensajes. Envia Hola a tu bot.")

    for update in data["result"]:
        chat = update.get("message", {}).get("chat", {})

        if chat:
            print("Nombre:", chat.get("first_name"))
            print("Chat ID:", chat.get("id"))
else:
    print("Error:", data.get("description"))
