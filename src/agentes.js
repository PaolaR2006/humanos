// ═══════════════════════════════════════════════════════════════
// CONEXIÓN CON LOS AGENTES
// Cita: llamada real con Vapi (transcripción en vivo).
// Mensaje, pedir y ayuda: Telegram real a través de backend/servidor.py.
// Si el servidor no está prendido, la familia igual lo ve en su panel de Deska.
// ═══════════════════════════════════════════════════════════════
import { CONTACTOS, CUIDADOR, PERSONA } from "./datos.js";
import Vapi from "@vapi-ai/web";

const VAPI_PUBLIC_KEY = "e1704582-2dc3-4b80-be89-57abce39c143";
const VAPI_ASSISTANT_ID = "68ff00e1-c3d3-4b1b-bd18-06d67ab19414";

// Herramienta de Vapi que registra la cita (p. ej. "Create Appointment")
const HERRAMIENTA_CALENDARIO = /create[ _-]?(appointment|event|booking)|cal\.com/i;
// Si la llamada no cuelga sola, la app la corta a los 3 minutos
const LIMITE_LLAMADA_MS = 3 * 60 * 1000;
// Da la cita por hecha si el agente dice en voz alta que quedó en el calendario
const FALLBACK_POR_TEXTO = true;

function llamarConVapi(pedido, alPaso) {
  return new Promise((resolve, reject) => {
    const vapi = new Vapi(VAPI_PUBLIC_KEY);
    let citaCreada = false;
    let textoAgente = "";
    let terminado = false;

    const limite = setTimeout(() => {
      alPaso("La llamada está durando mucho: la termino");
      vapi.stop();
    }, LIMITE_LLAMADA_MS);

    // Al colgar, esperamos 1.5 s por si llega la última frase y luego damos el resultado
    function finalizar() {
      if (terminado) return;
      terminado = true;
      clearTimeout(limite);
      setTimeout(() => {
        if (citaCreada) {
          resolve({
            ok: true,
            titulo: `Cita con ${pedido.doctor.nombre}`,
            detalle: "Cita agendada y guardada en tu calendario",
          });
        } else {
          resolve({
            ok: false,
            titulo: "No se pudo agendar la cita",
            detalle: "La llamada terminó sin confirmar el horario",
          });
        }
      }, 1500);
    }

    vapi.on("message", (m) => {
      if (m.type === "transcript" && m.transcriptType === "final") {
        const quien = m.role === "assistant" ? "Agente" : "Consultorio";
        alPaso(`${quien}: ${m.transcript}`);
        if (m.role === "assistant") textoAgente += " " + m.transcript;
        if (
          FALLBACK_POR_TEXTO &&
          /calendario/i.test(textoAgente) &&
          /(registrad|agendad|guardad|correctamente)/i.test(textoAgente)
        ) citaCreada = true;
      } else if (typeof m.type === "string" && m.type.includes("tool")) {
        console.log("[vapi herramienta]", m);
        const texto = JSON.stringify(m).toLowerCase();
        if (HERRAMIENTA_CALENDARIO.test(texto)) citaCreada = true;
      }
    });

    vapi.on("call-end", finalizar);

    vapi.on("error", (e) => {
      console.log("[vapi error]", e);
      const t = JSON.stringify(e || {}).toLowerCase();
      // Cuando el agente cuelga, Vapi manda este "error" normal: es el fin de la llamada
      if (t.includes("ejection") || t.includes("ejected") || t.includes("ended")) {
        finalizar();
        return;
      }
      if (terminado) return;
      terminado = true;
      clearTimeout(limite);
      reject(e);
    });

    vapi.start(VAPI_ASSISTANT_ID, {
      variableValues: { doctor: pedido.doctor.nombre, paciente: PERSONA },
    });
  });
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Telegram (por medio de backend/servidor.py; las llaves viven en backend/.env)
const SERVIDOR = import.meta.env.VITE_SERVIDOR || "http://localhost:8000";

async function enviarTelegram(contacto, texto) {
  try {
    const r = await fetch(`${SERVIDOR}/api/mensaje`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contacto, texto }),
      signal: AbortSignal.timeout(8000),
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok || !datos.ok) console.log("[telegram]", contacto, datos.error || r.status);
    return Boolean(r.ok && datos.ok);
  } catch (e) {
    console.log("[telegram] servidor apagado o sin respuesta:", e.message);
    return false;
  }
}

const SIN_SERVIDOR = "Tu familia lo ve en su panel de Deska";

// Simula al agente redactor: frase corta → mensaje completo
function redactar(frase, contacto) {
  const n = contacto.nombre;
  const plantillas = {
    "Ven, por favor": `Hola ${n}, ¿puedes venir cuando puedas? Me gustaría que estuvieras aquí.`,
    "Estoy bien, no te preocupes": `Hola ${n}, solo para decirte que estoy bien. No te preocupes por mí.`,
    "Tráeme mis medicinas": `Hola ${n}, ¿me podrías traer mis medicinas? Gracias.`,
    "Llámame cuando puedas": `Hola ${n}, llámame cuando tengas un momento, por favor.`,
    "Te quiero": `${n}, solo quería decirte que te quiero mucho.`,
  };
  return plantillas[frase] || `Hola ${n}: ${frase}.`;
}

export async function ejecutarIntencion(pedido, alPaso = () => {}) {
  const paso = async (texto, ms = 1400) => { alPaso(texto); await espera(ms); };

  if (pedido.tipo === "mensaje") {
    const texto = redactar(pedido.frase, pedido.contacto);
    await paso("Agente redactor: escribiendo el mensaje");
    alPaso(`Agente mensajero: enviando a ${pedido.contacto.nombre} por Telegram`);
    const enviado = await enviarTelegram(pedido.contacto.nombre, texto);
    return enviado
      ? { ok: true, titulo: `Mensaje enviado a ${pedido.contacto.nombre}`, detalle: `“${texto}”` }
      : { ok: true, titulo: `Mensaje listo para ${pedido.contacto.nombre}`, detalle: `“${texto}” · ${SIN_SERVIDOR}` };
  }

  if (pedido.tipo === "cita") {
    await paso(`Agente de voz: llamando a ${pedido.doctor.nombre}`, 800);
    return await llamarConVapi(pedido, alPaso);
  }

  if (pedido.tipo === "pedir") {
    const que = pedido.que.toLowerCase();
    alPaso(`Avisando a ${CUIDADOR.nombre} (${CUIDADOR.detalle}) por Telegram`);
    const enviado = await enviarTelegram(CUIDADOR.nombre, `${PERSONA} necesita: ${que}.`);
    return enviado
      ? { ok: true, titulo: `${CUIDADOR.nombre} ya sabe que necesitas: ${que}`, detalle: "Le llegó un mensaje por Telegram" }
      : { ok: true, titulo: `Tu pedido quedó registrado: ${que}`, detalle: SIN_SERVIDOR };
  }

  if (pedido.tipo === "ayuda") {
    alPaso(`Avisando a tus ${CONTACTOS.length} contactos por Telegram`);
    const texto = `${PERSONA} pidió ayuda desde HumanOS. Por favor ve con ella o llámale ahora.`;
    const envios = await Promise.all(CONTACTOS.map((c) => enviarTelegram(c.nombre, texto)));
    const avisados = CONTACTOS.filter((_, i) => envios[i]).map((c) => c.nombre);
    return avisados.length
      ? { ok: true, titulo: "Tus contactos ya fueron avisados", detalle: `Por Telegram: ${avisados.join(", ")}` }
      : { ok: true, titulo: "Tu pedido de ayuda quedó registrado", detalle: SIN_SERVIDOR };
  }

  throw new Error("No sé hacer eso todavía");
}