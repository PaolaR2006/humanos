// ═══════════════════════════════════════════════════════════════
// DATOS DE LA PERSONA USUARIA
// En la vida real los cargaría un familiar una sola vez.
// Para la demo: editar aquí nombres, frases y teléfonos.
// ═══════════════════════════════════════════════════════════════

export const CONTACTOS = [
  { id: "mama", nombre: "Daniela", detalle: "hija" },
  { id: "juan", nombre: "Juan", detalle: "hermano" },
  { id: "ana", nombre: "Ana", detalle: "cuidadora" },
  { id: "luis", nombre: "Luis", detalle: "amigo" },
];

// Frases cortas: el agente las convierte en un mensaje completo y natural
export const FRASES = [
  "Ven, por favor",
  "Estoy bien, no te preocupes",
  "Tráeme mis medicinas",
  "Llámame cuando puedas",
  "Te quiero",
];

export const DOCTORES = [
  { id: "neuro", nombre: "Dra. Vargas", detalle: "neurología", telefono: "+52 55 0000 0000" },
  { id: "general", nombre: "Dr. Mendoza", detalle: "medicina general", telefono: "+52 55 0000 0001" },
  { id: "terapia", nombre: "Terapia física", detalle: "Centro Ser", telefono: "+52 55 0000 0002" },
];

// El horario de las citas lo decide el agente según el calendario (no se pregunta).

export const PEDIDOS = [
  "Agua",
  "Algo de comer",
  "Mis medicinas",
  "Cambiar de posición",
  "Ir al baño",
];

// A quién se avisa cuando la persona pide algo
export const CUIDADOR = CONTACTOS.find((c) => c.id === "ana");

// Nombre de la persona que usa HumanOS (así aparece en el panel de la familia)
export const PERSONA = "Rosa";

// Código de familia: une esta app con el panel "HumanOS Familia" en Deska.
// Tiene que ser el mismo que se pone en los ajustes del panel.
export const CODIGO_FAMILIA = "humanos-familia-demo-k7q2";