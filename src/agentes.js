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
    await paso("Agente planificador: buscando espacios libres en tu calendario");
    await paso(`Agente de voz: llamando a ${pedido.doctor.nombre}`, 2000);
    await paso("Agente de voz: proponiendo horarios y negociando con el consultorio", 2000);
    await paso("Agente planificador: guardando la cita en tu calendario");
    return { ok: true, titulo: `Cita con ${pedido.doctor.nombre}`, detalle: "Martes 15 de diciembre, 10:00 am · ya está en tu calendario (simulado)" };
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
