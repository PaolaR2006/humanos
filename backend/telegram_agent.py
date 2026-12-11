
import requests
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")

# Mensajes preestablecidos
MESSAGES = {
    "1": "¿Podrías traerme un vaso de agua, por favor?",
    "2": "Necesito que me ayudes a cambiar de posición.",
    "3": "No me siento bien. ¿Puedes venir a revisarme?",
    "4": "Necesito ayuda para ir al baño, por favor."
}

def send_message(text):
    url = f"https://api.telegram.org/bot{TOKEN}/sendMessage"

    response = requests.post(
        url,
        json={
            "chat_id": CHAT_ID,
            "text": text
        },
        timeout=30
    )

    result = response.json()

    if result.get("ok"):
        print("Mensaje enviado correctamente")
    else:
        print("Error:", result.get("description"))

    return result


def send_preset(option):
    option = str(option)

    if option in MESSAGES:
        return send_message(MESSAGES[option])

    print("Opcion no valida")


if __name__ == "__main__":

    print("\nSelecciona un mensaje:\n")
    print("1. Necesito agua")
    print("2. Cambiar de posicion")
    print("3. No me siento bien")
    print("4. Ir al baño")

    option = input("\nSelecciona una opcion: ")

    if option in MESSAGES:
        print("\nMensaje:", MESSAGES[option])

        confirm = input("Confirmar envio (s/n): ")

        if confirm.lower() == "s":
            send_preset(option)
        else:
            print("Envio cancelado")
    else:
        print("Opcion no valida")
