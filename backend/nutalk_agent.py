
import requests
import os
import uuid
import json
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

API_KEY = os.getenv("NUTALK_API_KEY")
CHANNEL_ID = os.getenv("NUTALK_CHANNEL_ID")
PHONE = os.getenv("NUTALK_TEST_PHONE")

BASE_URL = "https://www.nutalk.ai/v1"


def make_call(confirmed=False, request_id=None):

    if not confirmed:
        raise ValueError("Debes confirmar la llamada")

    if not all([API_KEY, CHANNEL_ID, PHONE]):
        raise ValueError("Faltan datos en .env")

    request_id = request_id or str(uuid.uuid4())

    print("Request ID:", request_id)

    response = requests.post(
        f"{BASE_URL}/calls",
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Content-Type": "application/json",
            "Idempotency-Key": request_id
        },
        json={
            "channel_id": CHANNEL_ID,
            "to": PHONE,
            "test_call": True,
            "notes": "Cita medica - HumanOS"
        },
        timeout=45
    )

    result = response.json()

    print("Status:", response.status_code)

    if response.status_code == 201:
        print("Llamada iniciada correctamente")

    elif response.status_code == 202:
        print("Llamada en espera")

    else:
        print("Error:", result)
        raise RuntimeError("No se pudo iniciar la llamada")

    return result["data"]


def get_call(call_id):

    response = requests.get(
        f"{BASE_URL}/calls/{call_id}",
        headers={
            "Authorization": f"Bearer {API_KEY}"
        },
        timeout=30
    )

    response.raise_for_status()

    return response.json()["data"]


if __name__ == "__main__":

    print("\nHumanOS - Asistente Medico")
    print("Numero destinatario:", PHONE)

    confirm = input("Confirmar llamada (s/n): ")

    if confirm.lower() == "s":

        result = make_call(confirmed=True)

        print(json.dumps(
            result,
            indent=2,
            ensure_ascii=False
        ))

    else:
        print("Llamada cancelada")
