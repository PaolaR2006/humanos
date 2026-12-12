# HumanOS

**Tu cuerpo, tu control.** HumanOS deja que una persona con discapacidad motriz pida cosas a un equipo de agentes de IA usando solo los movimientos de la cara que le funcionan, y recibe el resultado terminado: una cita agendada, un mensaje enviado, un aviso a su familia.

Proyecto para el hackathon **"Agentes para todos"** (Deskathon, diciembre 2026).

🔗 **Pruébalo:** https://humanos-chi.vercel.app (Safari, Chrome o Edge en computadora, con cámara) · con métricas de la calibración: https://humanos-chi.vercel.app/?tecnico

---

## El problema

Las herramientas de accesibilidad suelen estar pensadas para *una* discapacidad: un control con la mirada, un botón de soplido, un interruptor. Pero cada cuerpo es distinto, y cambia con el tiempo. Alguien con ELA puede girar la cabeza este mes y el siguiente solo parpadear.

Y aunque la persona logre manejar la computadora, todavía tiene que hacer el trámite completo ella misma: buscar el teléfono, llamar, esperar, explicar.

## Qué hace HumanOS

1. **Aprende tu cuerpo (≈ 1.5 min).** Te pide algunos movimientos (cejas, ojos, boca, cabeza) y mide cuáles puedes hacer de forma confiable. Elige los dos mejores **para ti**: uno para *avanzar* y otro para *elegir*.
2. **Se pone a prueba.** Te pide usar la computadora un minuto como siempre y revisa que ninguna señal se active sola. Si alguna falla, **aprende del error**: ajusta los umbrales o cambia de movimiento, y te pide probar otra vez.
3. **Con esos dos movimientos pides lo que necesitas.** Hacer una cita, mandar un mensaje, pedir algo o pedir ayuda. Las acciones importantes piden confirmación.
4. **Los agentes hacen el trabajo completo.**
   - **Cita:** un agente de voz (Vapi) llama al consultorio, revisa la disponibilidad, elige el horario y registra la cita en el calendario. Tú ves la conversación en vivo.
   - **Mensaje:** eliges una frase corta («Ven, por favor») y un agente la convierte en un mensaje completo que llega por **Telegram** a tu contacto.
   - **Pedir algo:** tu cuidadora recibe por Telegram lo que necesitas.
   - **Pedir ayuda:** todos tus contactos reciben un aviso por Telegram al mismo tiempo.
5. **Tu familia se entera en Deska.** El panel **HumanOS Familia** muestra en vivo lo que pediste y lo que hicieron los agentes, y le manda una notificación si pides ayuda. En el panel **HumanOS Bitácora**, la familia y los agentes de Deska anotan y consultan los cuidados del día.

## La parte de ciencia de datos

La calibración es un pequeño modelo personalizado por usuario:

| Métrica | Qué mide |
|---|---|
| **Acierto** | En cuántas repeticiones lograste la señal |
| **Margen** | Qué tan separada está la señal del "ruido" de tu cara en reposo |
| **Falsos positivos / min** | Cuántas veces se activaría sola |
| **Latencia** | Qué tan rápido reaccionas |
| **Activación cruzada** | Si al hacer un movimiento se activa otro sin querer (por ejemplo, abrir la boca y sonreír) |

- Se usa el **nivel sostenido** de cada señal, no el valor instantáneo: así un parpadeo normal no se confunde con un parpadeo largo intencional.
- Los dos movimientos elegidos tienen el mejor puntaje **y no se confunden entre sí**.
- La **validación** usa datos nuevos (un minuto de uso real), como el conjunto de prueba de un modelo. Si falla, esos datos se suman como ruido de fondo y el perfil se recalcula.

### Aprende de sus errores

En la primera calibración, el sistema eligió girar la cabeza a ambos lados. En la prueba de un minuto, el giro a la derecha se activó solo una vez (la persona volteó sin querer); el sistema lo reemplazó por *abrir la boca* y la segunda prueba dio **0 activaciones accidentales en 61 s**.

![Un minuto de uso normal cambió las señales elegidas](docs/grafica-calibracion.png)

### Movimientos distintos para cada persona

Con datos reales de tres integrantes del equipo: *girar la cabeza* fue la mejor señal para una persona (100/100) y casi inútil para otra (15/100), que mueve mucho la cabeza sin querer. *Sonreír* fue la peor señal para una (25/100) y la mejor para otra (100/100). En la prueba de un minuto, el parpadeo de una persona se activó solo 7 veces, y el sistema no lo eligió. Ninguna persona recibió la misma combinación.

![El mismo sistema eligió movimientos distintos para cada persona](docs/grafica-personas.png)

> Son pruebas con personas del equipo, sin discapacidad motriz. Falta validar con usuarias reales.

## Integración con Deska

HumanOS tiene dos paneles de la comunidad para Deska. Son dos porque Deska no permite que un panel con acciones para agentes use internet, y el panel que recibe los pedidos en vivo sí lo necesita.

### HumanOS Familia: lo que pide, en vivo

[`deska-panel/humanos-familia`](deska-panel/humanos-familia)

- Muestra en vivo cada pedido y su estado (en curso, hecho, no se pudo).
- Si la persona pide ayuda, aparece una alerta con el botón «Ya voy» y llega una notificación de Deska.
- Se conecta con la app mediante un **código de familia** (canal de [ntfy.sh](https://ntfy.sh)); el panel solo puede hablar con ese sitio.

### HumanOS Bitácora: los cuidados del día, con acciones para agentes

[`deska-panel/humanos-bitacora`](deska-panel/humanos-bitacora)

La familia anota medicinas, comidas, ánimo y pendientes, y **los agentes de Deska también**, con las acciones del panel (MCP):

| Acción | Tipo | Qué hace |
|---|---|---|
| `anotar` | escribir | Anota algo del cuidado (medicina, comida, cita, ánimo u otro) |
| `agregar_pendiente` | escribir | Agrega un pendiente para la familia y quién lo hace |
| `completar_pendiente` | escribir | Marca un pendiente como hecho |
| `leer_bitacora` | leer | Devuelve las notas de las últimas 48 h y los pendientes |

Se le habla a Deska en español normal, por ejemplo:

- «Anota en la bitácora de Rosa que cenó sopa de verduras»
- «Marca como hecho el pendiente de comprar baclofeno»
- «Lee la bitácora de Rosa y prepárame un resumen para su cita con la Dra. Vargas» → [ejemplo de resumen](docs/ejemplo-resumen-cita.md)

Cada nota que escribe un agente aparece con la etiqueta «agente». Las tareas de Deska pueden usar las cuatro acciones; Dex usa las de escribir cuando el panel está instalado desde el Marketplace. No usa internet: todo se guarda en la computadora.

La cámara no puede usarse dentro de los paneles de Deska (por seguridad), así que la persona usa HumanOS en el navegador y su familia la acompaña desde Deska.

## Privacidad

- El video de la cámara **se procesa en el navegador** y no se envía a ningún servidor. Solo se guardan números (las métricas de calibración) en el propio navegador.
- Los avisos a la familia viajan por un canal de ntfy.sh identificado por el código de familia. Para la demo es un canal público; en producción iría un servidor propio con acceso privado.
- Las llaves de los servicios (Vapi, Telegram) viven en un archivo `.env` o en la configuración de cada servicio, nunca en el repositorio.

## Estado del proyecto

| Parte | Estado |
|---|---|
| Detección de señales, calibración, validación y aprendizaje | ✅ Funciona |
| Interfaz: calibración guiada, práctica, menú y submenús | ✅ Funciona |
| Cita médica: el agente de voz (Vapi) llama, revisa disponibilidad y registra la cita en el calendario, con transcripción en vivo | ✅ Funciona (llamada por navegador) |
| Panel HumanOS Familia en Deska, con notificaciones | ✅ Funciona · enviado a revisión de Deska |
| Panel HumanOS Bitácora, con acciones para los agentes de Deska | ✅ Funciona con tareas de Deska · enviado a revisión (Dex lo podrá usar al publicarse) |
| Mensaje, pedir algo y pedir ayuda por Telegram | ✅ Funciona con `backend/servidor.py` encendido; si está apagado, la app lo dice y la familia igual lo ve en Deska |

**Siguientes pasos:** comprar un número de teléfono en Vapi para que el agente llame a consultorios reales (hoy la llamada es por navegador), que el servidor viva en internet (hoy corre en la computadora de la persona) y validar con usuarias reales.

Para llamar a un teléfono real exploramos NuTalk (`backend/nutalk_agent.py`), pero para la demo nos quedamos con la llamada por navegador de Vapi.

## Probarlo

**En línea:** https://humanos-chi.vercel.app

**En tu computadora:** necesitas [Node.js](https://nodejs.org) (versión LTS).

```bash
git clone https://github.com/PaolaR2006/humanos.git
cd humanos
npm install
npm run dev
```

Abre la dirección que aparece (normalmente http://localhost:5173) y da permiso a la cámara.

- **Sin cámara:** en la pantalla de inicio, si la cámara falla, elige «Seguir con teclado»: `→` = avanzar, `Enter` = elegir.
- **Modo técnico:** abre la app con `?tecnico` al final (https://humanos-chi.vercel.app/?tecnico) y aparece un botón abajo a la izquierda. Muestra las señales en vivo, las métricas, la matriz de activación cruzada y permite descargar los datos. Está escondido para que la persona usuaria vea una app limpia.
- **Paneles de Deska:** en Deska, Marketplace → My panels → Create a panel → Load a folder → `deska-panel/humanos-familia` y `deska-panel/humanos-bitacora`. Para la Bitácora, revisa que esté encendido «Your agents can use this panel's MCP» (Settings → Panels → HumanOS Bitácora). Luego abre una tarea en Deska y pide, por ejemplo, «Anota en la bitácora de Rosa que ya tomó su medicina».

> La cámara solo funciona en `localhost` o en sitios con HTTPS.

### Agentes del backend

Los agentes de `backend/` usan Python 3 y leen sus llaves de `backend/.env` (que no se sube al repositorio).

**Servidor** (conecta la app con Telegram). Para la demo completa se usan dos terminales:

```bash
# Terminal 1: servidor
cd backend
pip3 install -r requirements.txt
python3 servidor.py       # queda en http://localhost:8000

# Terminal 2: app
npm run dev               # http://localhost:5173
```

`backend/.env` necesita `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` y `TELEGRAM_CONTACTS`, por ejemplo `{"Anel": "<chat id>", "Paola": "<chat id>", "Mariana": "<chat id>"}`. Cada persona tiene que escribirle «Hola» al bot (@AccessibilityHackathon2026_bot) antes, porque Telegram no deja que un bot inicie la conversación.

En la demo, cada contacto de la app le llega a una integrante del equipo (`ALIAS` en `servidor.py`):

| Contacto en la app | Le llega a |
|---|---|
| Daniela (hija) | Mariana |
| Juan (hermano) | Paola |
| Ana (cuidadora) | Anel |
| Luis (amigo) | Chat principal (`TELEGRAM_CHAT_ID`), con «Para Luis:» al inicio |

La app publicada en Vercel también puede usar el servidor si está encendido en la misma computadora (Chrome puede pedir permiso para la red local).

| Ruta | Qué hace |
|---|---|
| `GET /api/salud` | Revisa que el servidor esté encendido |
| `GET /api/contactos` | Contactos de Telegram configurados |
| `POST /api/mensaje` | `{"contacto", "texto"}` → envía el mensaje por Telegram |
| `POST /api/cita`, `GET /api/cita/<id>` | Experimental: llamada telefónica con NuTalk (no se usa en la demo) |

**Scripts:**

| Script | Qué hace | Variables |
|---|---|---|
| `main.py` | Crea una llamada web con el asistente de Vapi | `VAPI_API_KEY`, `VAPI_ASSISTANT_ID` |
| `nutalk_agent.py` | Experimental: llamada telefónica de prueba con NuTalk | `NUTALK_API_KEY`, `NUTALK_CHANNEL_ID`, `NUTALK_TEST_PHONE` |
| `telegram_agent.py` | Envía un mensaje por Telegram a un contacto | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_CONTACTS` |

## Tecnología

- **React + Vite**, publicado en **Vercel**
- **MediaPipe Face Landmarker**: detección de la cara y de 52 expresiones faciales en el navegador
- **Vapi**: plataforma del agente de voz que llama, revisa disponibilidad y agenda citas. El agente usa Deepgram para transcribir, GPT-4.1 mini (OpenAI) como modelo y ElevenLabs (voz «Bella») para hablar
- **Telegram**: mensajes y avisos a los contactos con el bot @AccessibilityHackathon2026_bot (creado con BotFather), por medio de un servidor en Python (Flask)
- **Deska**: dos paneles de la comunidad, uno en vivo con notificaciones y otro con acciones para agentes (MCP)
- **Web Speech API**: instrucciones en voz alta

## Estructura

```
src/
  motor/humanos-senales.js   Detección, calibración, validación, aprendizaje
  motor/useMotor.jsx         Conexión del motor con React
  pantallas/                 Inicio, Calibración, Práctica, Intenciones, Modo técnico
  componentes/               Piedras (menú), Lista con trazo (submenús), Íconos
  agentes.js                 Conexión con los agentes (llamada Vapi + Telegram por el servidor)
  familia.js                 Avisos al panel de Deska
  datos.js                   Contactos, frases, doctores y código de familia de la demo
backend/                     Servidor y agentes en Python: Vapi, Telegram (y NuTalk, experimental)
deska-panel/humanos-familia  Panel de Deska: pedidos en vivo y avisos
deska-panel/humanos-bitacora Panel de Deska: bitácora de cuidados con acciones para agentes
docs/                        Gráficas de la calibración y un resumen de ejemplo hecho por un agente
```

Los parámetros de la calibración (duración del reposo, de la validación, límites) están en `CONFIG`, dentro de `src/motor/humanos-senales.js`.

## Equipo

Hecho en tres días por tres estudiantes de ciencia de datos.
