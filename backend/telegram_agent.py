
import requests
import os
import json
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")

CONTACTS = json.loads(
    os.getenv("TELEGRAM_CONTACTS", "{}")
)

MESSAGES = {
    "1": "¿Podrías traerme un vaso de agua, por favor?",
    "2": "Necesito que me ayudes a cambiar de posición.",
    "3": "No me siento bien. ¿Puedes venir a revisarme?",
    "4": "Necesito ayuda para ir al baño, por favor."
}


def get_contacts():
    return list(CONTACTS.keys())


def send_message(text, contact=None):

    if contact is None:
        destination = CHAT_ID
    elif contact in CONTACTS:
        destination = CONTACTS[contact]
    else:
        raise ValueError("Contacto no registrado")

    if not TOKEN or not destination:
        raise ValueError("Faltan credenciales")

    if not text.strip():
        raise ValueError("Mensaje vacio")

    url = f"https://api.telegram.org/bot{TOKEN}/sendMessage"

    response = requests.post(
        url,
        json={
            "chat_id": destination,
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


def send_preset(option, contact=None):
    return send_message(MESSAGES[str(option)], contact)


def select_option(options):

    for i, option in enumerate(options, 1):
        print(f"{i}. {option}")

    while True:
        choice = input("Selecciona una opcion: ").strip()

        if choice.isdigit():
            index = int(choice) - 1

            if 0 <= index < len(options):
                return options[index]

        print("Opcion no valida")


if __name__ == "__main__":

    print("\nHumanOS - Telegram")

    contacts = get_contacts()

    if not contacts:
        exit("No hay contactos registrados")

    print("\nSelecciona un contacto:\n")

    contact = select_option(contacts)

    print("\nSelecciona un mensaje:\n")

    message = select_option(
        list(MESSAGES.values()) +
        ["Escribir mensaje personalizado", "Cancelar"]
    )

    if message == "Cancelar":
        exit("Envio cancelado")

    if message == "Escribir mensaje personalizado":
        message = input("Escribe tu mensaje: ")

    print("\nDestinatario:", contact)
    print("Mensaje:", message)

    confirm = input("Confirmar envio (s/n): ")

    if confirm.lower() == "s":
        send_message(message, contact)
    else:
        print("Envio cancelado")

