// ═══════════════════════════════════════════════════════════════
// CONEXIÓN CON LOS AGENTES (rol B)
// La interfaz le pide al backend que haga el trabajo completo y va
// mostrando cada paso. HOY ES UNA SIMULACIÓN.
//
// Cuando el backend exista, reemplazar el cuerpo de ejecutarIntencion por:
//
//   const r = await fetch("http://localhost:8000/api/intencion", {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify(pedido),          // { tipo, contacto, frase, doctor, que }
//   });
//   return await r.json();                    // { ok, titulo, detalle }
//
// (Para ver los pasos en vivo, el backend puede mandar eventos con
//  Server-Sent Events o WebSocket y aquí llamar alPaso(texto) por cada uno.)
// ═══════════════════════════════════════════════════════════════
import { CONTACTOS, CUIDADOR } from "./datos.js";

import Vapi from "@vapi-ai/web";

const VAPI_PUBLIC_KEY = "e1704582-2dc3-4b80-be89-57abce39c143";
const VAPI_ASSISTANT_ID = "68ff00e1-c3d3-4b1b-bd18-06d67ab19414";

function llamarConVapi(pedido, alPaso) {
  return new Promise((resolve, reject) => {
    const vapi = new Vapi(VAPI_PUBLIC_KEY);

    vapi.on("message", (m) => {
      if (m.type === "transcript" && m.transcriptType === "final") {
        const quien = m.role === "assistant" ? "Agente" : "Consultorio";
        alPaso(`${quien}: ${m.transcript}`);
      }
    });

    vapi.on("call-end", () => {
      resolve({
        ok: true,
        titulo: `Cita con ${pedido.doctor.nombre}`,
        detalle: "Cita agendada y guardada en tu calendario",
      });
    });

    vapi.on("error", (e) => reject(e));

    vapi.start(VAPI_ASSISTANT_ID);
  });
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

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
    await paso(`Agente mensajero: enviando a ${pedido.contacto.nombre}`);
    return { ok: true, titulo: `Mensaje enviado a ${pedido.contacto.nombre}`, detalle: `“${texto}”` };
  }

  if (pedido.tipo === "cita") {
    await paso(`Agente de voz: llamando a ${pedido.doctor.nombre}`, 800);
    return await llamarConVapi(pedido, alPaso);
  }
  
  if (pedido.tipo === "pedir") {
    await paso(`Avisando a ${CUIDADOR.nombre} (${CUIDADOR.detalle})`);
    return { ok: true, titulo: `${CUIDADOR.nombre} ya sabe que necesitas: ${pedido.que.toLowerCase()}`, detalle: "Te confirmo cuando lo vea (simulado)" };
  }

  if (pedido.tipo === "ayuda") {
    await paso("Obteniendo tu ubicación");
    await paso(`Avisando a ${CONTACTOS.length} contactos`);
    return { ok: true, titulo: "Tus contactos ya fueron avisados", detalle: CONTACTOS.map((c) => c.nombre).join(", ") + " (simulado)" };
  }

  throw new Error("No sé hacer eso todavía");
}
