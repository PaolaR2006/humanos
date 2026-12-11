"""
Servidor de HumanOS: conecta la app (navegador) con los agentes de Python.

La app no puede ejecutar Python ni guardar llaves secretas, así que le pide
las cosas a este servidor. Este servidor usa las funciones que ya existen en
telegram_agent.py y nutalk_agent.py (no las modifica) y lee las llaves del
mismo backend/.env.

Encender:
    cd backend
    pip install -r requirements.txt
    python servidor.py

Rutas (todas responden JSON):
    GET  /api/salud              -> {"ok": true} si el servidor está vivo
    GET  /api/contactos          -> nombres de contactos de Telegram del .env
    POST /api/mensaje            {"contacto": "Juan", "texto": "..."}
    POST /api/cita               {"doctor": "Dra. Vargas", "paciente": "Rosa"}
    GET  /api/cita/<id>          -> estado de la llamada de NuTalk
"""

import os
import uuid

from flask import Flask, jsonify, request
from flask_cors import CORS

import nutalk_agent
import telegram_agent

PUERTO = int(os.getenv("PUERTO", "8000"))

# Desde dónde se puede llamar a este servidor
ORIGENES = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://humanos-chi.vercel.app",
]

# Contactos de la app (datos.js) -> contacto real de Telegram (TELEGRAM_CONTACTS en .env).
# En el demo, cada integrante del equipo recibe los mensajes de un personaje.
# Luis no tiene a nadie: sus mensajes van al chat principal (TELEGRAM_CHAT_ID).
ALIAS = {
    "Daniela": "Mariana",
    "Juan": "Paola",
    "Ana": "Anel",
}

app = Flask(__name__)
CORS(app, origins=ORIGENES)


@app.after_request
def permitir_red_local(respuesta):
    # Chrome pide este permiso cuando una página publicada (Vercel) llama a localhost
    respuesta.headers["Access-Control-Allow-Private-Network"] = "true"
    return respuesta


def error(mensaje, codigo=400):
    return jsonify({"ok": False, "error": mensaje}), codigo


# ---------------------------------------------------------------- salud

@app.get("/api/salud")
def salud():
    return jsonify({"ok": True})


# ---------------------------------------------------------------- Telegram

@app.get("/api/contactos")
def contactos():
    return jsonify({"ok": True, "contactos": telegram_agent.get_contacts()})


@app.post("/api/mensaje")
def mensaje():
    datos = request.get_json(silent=True) or {}
    contacto = (datos.get("contacto") or "").strip()
    texto = (datos.get("texto") or "").strip()
    if not contacto or not texto:
        return error("Faltan 'contacto' o 'texto'")

    # Si el contacto no está en TELEGRAM_CONTACTS, va al chat principal
    # (TELEGRAM_CHAT_ID) con su nombre al inicio, para que el demo nunca falle.
    registrados = telegram_agent.get_contacts()
    destino = contacto if contacto in registrados else ALIAS.get(contacto)
    registrado = destino in registrados
    try:
        if registrado:
            resultado = telegram_agent.send_message(texto, destino)
        else:
            resultado = telegram_agent.send_message(f"Para {contacto}: {texto}")
    except ValueError as e:
        # Contacto no registrado, faltan credenciales o mensaje vacío
        return error(str(e))
    except Exception as e:  # sin internet, Telegram caído, etc.
        return error(f"No se pudo enviar: {e}", 502)

    if not resultado.get("ok"):
        return error(resultado.get("description") or "Telegram rechazó el mensaje", 502)
    return jsonify({"ok": True, "contacto": contacto, "texto": texto, "registrado": registrado, "destino": destino if registrado else "chat principal"})


# ---------------------------------------------------------------- NuTalk

@app.post("/api/cita")
def crear_cita():
    datos = request.get_json(silent=True) or {}
    doctor = (datos.get("doctor") or "").strip()
    paciente = (datos.get("paciente") or "").strip()
    if not doctor or not paciente:
        return error("Faltan 'doctor' o 'paciente'")

    try:
        # PENDIENTE (B): make_call() todavía no recibe doctor ni paciente; llama al
        # teléfono de prueba del .env con la nota fija "Cita medica - HumanOS".
        llamada = nutalk_agent.make_call(confirmed=True, request_id=str(uuid.uuid4()))
    except ValueError as e:
        return error(str(e))
    except Exception as e:
        return error(f"No se pudo iniciar la llamada: {e}", 502)

    id_llamada = llamada.get("id") or llamada.get("call_id")
    return jsonify({"ok": True, "id": id_llamada, "doctor": doctor, "paciente": paciente, "llamada": llamada})


@app.get("/api/cita/<id_llamada>")
def estado_cita(id_llamada):
    try:
        llamada = nutalk_agent.get_call(id_llamada)
    except Exception as e:
        return error(f"No se pudo consultar la llamada: {e}", 502)

    estado = llamada.get("status") or llamada.get("state") or "desconocido"
    transcripcion = llamada.get("transcript") or llamada.get("transcription")
    return jsonify({
        "ok": True,
        "id": id_llamada,
        "estado": estado,
        "terminada": str(estado).lower() in {"completed", "ended", "finished", "done", "failed", "canceled", "cancelled"},
        "transcripcion": transcripcion,
        "llamada": llamada,  # todo lo que devuelve NuTalk, por si sirve otro campo
    })


if __name__ == "__main__":
    print(f"\nServidor de HumanOS en http://localhost:{PUERTO}")
    print("Contactos de Telegram:", ", ".join(telegram_agent.get_contacts()) or "(ninguno en .env)")
    app.run(host="127.0.0.1", port=PUERTO, debug=False)
