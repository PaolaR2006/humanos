// ═══════════════════════════════════════════════════════════════
// AVISOS A LA FAMILIA (panel "HumanOS Familia" en Deska)
// Cada pedido se publica en un canal de ntfy.sh identificado por el
// código de familia. El panel de Deska lee ese mismo canal.
// Ojo: en ntfy.sh cualquiera que conozca el código puede leer el canal;
// para la demo está bien, en producción iría un servidor propio con acceso.
// ═══════════════════════════════════════════════════════════════
import { CODIGO_FAMILIA, PERSONA, CUIDADOR } from "./datos.js";

function tituloDe(p) {
  if (p.tipo === "mensaje") return `Mensaje a ${p.contacto?.nombre ?? "un contacto"}`;
  if (p.tipo === "cita") return `Cita con ${p.doctor?.nombre ?? "su doctor"}`;
  if (p.tipo === "pedir") return p.que ?? "Pidió algo";
  if (p.tipo === "ayuda") return "Pidió ayuda";
  return "Pedido";
}

function detalleInicial(p) {
  if (p.tipo === "mensaje") return `“${p.frase}”`;
  if (p.tipo === "cita") return "El agente está llamando al consultorio";
  if (p.tipo === "pedir") return "Avisando a su cuidadora";
  if (p.tipo === "ayuda") return "Avisando a sus contactos";
  return "";
}

// Cómo terminó, contado desde el punto de vista de la familia
function detalleFinal(p, r) {
  if (r?.ok === false) return r.detalle || "No se pudo completar";
  if (p.tipo === "pedir") return `Se le avisó a ${CUIDADOR?.nombre ?? "su cuidadora"}`;
  if (p.tipo === "ayuda") return "Se avisó a sus contactos con su ubicación";
  return (r?.detalle || r?.titulo || "").replace(/\s*\(simulado\)\s*$/, "");
}

// Nunca truena: si no hay internet, la app sigue funcionando igual.
async function publicar(evento) {
  try {
    await fetch(`https://ntfy.sh/${encodeURIComponent(CODIGO_FAMILIA)}`, {
      method: "POST",
      body: JSON.stringify({ v: 1, t: Date.now(), persona: PERSONA, ...evento }),
    });
  } catch (e) {
    console.warn("No se pudo avisar a la familia:", e);
  }
}

// Llamar al empezar un pedido: regresa una función para avisar cómo terminó.
export function avisarPedido(pedido) {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const base = { id, tipo: pedido.tipo, titulo: tituloDe(pedido) };
  publicar({ ...base, estado: "en-curso", detalle: detalleInicial(pedido) });
  return (resultado) =>
    publicar({
      ...base,
      estado: resultado?.ok === false ? "fallo" : "hecho",
      detalle: detalleFinal(pedido, resultado),
    });
}
