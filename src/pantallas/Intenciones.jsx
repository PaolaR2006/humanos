// ═══════════════════════════════════════════════════════════════
// PANTALLA DE INTENCIONES (rol C)
// Todo se maneja con dos acciones: "avanzar" (siguiente opción) y "elegir".
//
//   Menú (piedras) → listas con trazo (contacto, frase / doctor / qué)
//   → confirmar → agentes trabajando (pasos visibles) → resultado → menú
//
// Para agregar un flujo nuevo: una opción en MENU y sus pasos en vista().
// ═══════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";
import { useMotor, useMotorEvento } from "../motor/useMotor.jsx";
import { ejecutarIntencion } from "../agentes.js";
import { avisarPedido } from "../familia.js";
import { CONTACTOS, FRASES, DOCTORES, PEDIDOS, CUIDADOR } from "../datos.js";
import Piedras from "../componentes/Piedras.jsx";
import ListaTrazo from "../componentes/ListaTrazo.jsx";
import Icono from "../componentes/Icono.jsx";

const MENU = [
  { id: "cita", texto: "Hacer una cita", icono: "cita" },
  { id: "mensaje", texto: "Mandar un mensaje", icono: "mensaje" },
  { id: "pedir", texto: "Pedir algo", icono: "pedir" },
  { id: "ayuda", texto: "Pedir ayuda", icono: "ayuda" },
];
const REGRESAR = { id: "regresar", texto: "Regresar", icono: "regresar", regresar: true };

// Describe en palabras lo que se va a hacer (para la pantalla de confirmar)
function resumen(p) {
  if (p.tipo === "mensaje") return `Mandarle a ${p.contacto.nombre}: “${p.frase}”`;
  if (p.tipo === "cita") return `Pedir cita con ${p.doctor.nombre}. Tu agente elige el horario según tu calendario`;
  if (p.tipo === "pedir") return `Avisarle a ${CUIDADOR.nombre} que necesitas: ${p.que.toLowerCase()}`;
  if (p.tipo === "ayuda") return "Avisar a todos tus contactos que necesitas ayuda, con tu ubicación";
  return "";
}

export default function Intenciones({ sinCamara, onRecalibrar }) {
  const motor = useMotor();
  const [estado, setEstado] = useState({ id: "menu", pedido: {} });
  const [pila, setPila] = useState([]);           // para "Regresar"
  const [actual, setActual] = useState(0);
  const [pasos, setPasos] = useState([]);         // pasos de los agentes en vivo
  const [resultado, setResultado] = useState(null);
  const regresoAuto = useRef(null);

  useEffect(() => { motor.activar(true); }, [motor]);

  // ── Qué se ve en cada paso del flujo ─────────────────────────
  function vista({ id, pedido }) {
    const lista = (titulo, items, siguiente) => ({
      tipo: "lista", titulo,
      opciones: [...items, REGRESAR],
      alElegir: (o) => siguiente(o),
    });
    switch (id) {
      case "menu":
        return { tipo: "piedras", titulo: "¿Qué necesitas?", opciones: MENU, alElegir: (o) => {
          if (o.id === "cita") ir({ id: "doctor", pedido: { tipo: "cita" } });
          if (o.id === "mensaje") ir({ id: "contacto", pedido: { tipo: "mensaje" } });
          if (o.id === "pedir") ir({ id: "que", pedido: { tipo: "pedir" } });
          if (o.id === "ayuda") ir({ id: "confirmar", pedido: { tipo: "ayuda" } });
        } };
      case "contacto":
        return lista("¿A quién?", CONTACTOS.map((c) => ({ id: c.id, texto: c.nombre, detalle: c.detalle, icono: "persona", dato: c })),
          (o) => ir({ id: "frase", pedido: { ...pedido, contacto: o.dato } }));
      case "frase":
        return lista(`¿Qué le digo a ${pedido.contacto.nombre}?`, FRASES.map((f, i) => ({ id: `f${i}`, texto: f, dato: f })),
          (o) => ir({ id: "confirmar", pedido: { ...pedido, frase: o.dato } }));
      case "doctor":
        return lista("¿Con quién?", DOCTORES.map((d) => ({ id: d.id, texto: d.nombre, detalle: d.detalle, icono: "llamar", dato: d })),
          (o) => ir({ id: "confirmar", pedido: { ...pedido, doctor: o.dato } }));
      case "que":
        return lista("¿Qué necesitas?", PEDIDOS.map((p, i) => ({ id: `p${i}`, texto: p, dato: p })),
          (o) => ir({ id: "confirmar", pedido: { ...pedido, que: o.dato } }));
      case "confirmar":
        return { tipo: "lista", titulo: resumen(pedido), kicker: "¿Lo hago?",
          opciones: [{ id: "si", texto: "Sí, hazlo", icono: "check" }, { id: "no", texto: "Cancelar", icono: "regresar", regresar: true }],
          alElegir: (o) => (o.id === "si" ? trabajar(pedido) : inicio()) };
      default:
        return { tipo: "vacio" };
    }
  }

  function ir(siguiente) {
    setPila((p) => [...p, estado]);
    setEstado(siguiente);
    setActual(0);
    const v = vista(siguiente);
    motor.decir(v.kicker ? `${v.kicker} ${v.titulo}` : v.titulo);
  }
  function regresar() {
    const anterior = pila.at(-1) ?? { id: "menu", pedido: {} };
    setPila((p) => p.slice(0, -1));
    setEstado(anterior);
    setActual(0);
  }
  function inicio() {
    clearTimeout(regresoAuto.current);
    setPila([]); setEstado({ id: "menu", pedido: {} }); setActual(0); setPasos([]); setResultado(null);
  }

  async function trabajar(pedido) {
    setEstado({ id: "trabajando", pedido });
    setPasos([]);
    const avisarFin = avisarPedido(pedido); // la familia lo ve en vivo en su panel de Deska
    try {
      const r = await ejecutarIntencion(pedido, (texto) => setPasos((ps) => [...ps, texto]));
      setResultado(r);
      avisarFin(r);
      motor.decir(r.titulo);
    } catch (e) {
      const fallo = { ok: false, titulo: "No se pudo", detalle: e.message };
      setResultado(fallo);
      avisarFin(fallo);
    }
    setEstado({ id: "resultado", pedido });
    regresoAuto.current = setTimeout(inicio, 12000); // vuelve solo al menú
  }

  // ── Las dos acciones ─────────────────────────────────────────
  const v = vista(estado);
  useMotorEvento("avanzar", () => {
    if (estado.id === "trabajando") return;
    if (estado.id === "resultado") return inicio();
    const n = v.opciones.length;
    const sig = (actual + 1) % n;
    setActual(sig);
  });
  useMotorEvento("elegir", () => {
    if (estado.id === "trabajando") return;
    if (estado.id === "resultado") return inicio();
    const o = v.opciones[actual];
    if (o.regresar && estado.id !== "confirmar") return regresar();
    v.alElegir(o);
  });

  const ayuda = sinCamara ? "Modo teclado: → avanzar · Enter elegir" : `Usa: ${motor.describir()}`;

  // ── Pantallas ────────────────────────────────────────────────
  if (estado.id === "trabajando" || estado.id === "resultado") {
    const listo = estado.id === "resultado";
    return (
      <main className="pantalla">
        <p className="kicker">{listo ? (resultado?.ok ? "Hecho" : "Algo falló") : "Tus agentes están trabajando"}</p>
        <h1>{listo ? resultado?.titulo : resumen(estado.pedido)}</h1>
        <ol className="pasos-agente">
          {pasos.map((p, i) => {
            const terminado = listo || i < pasos.length - 1;
            return (
              <li key={i} className={terminado ? "hecho" : "activo"}>
                <span className="marca">{terminado ? <Icono nombre="check" tamano={20} /> : <span className="punto" />}</span>
                {p}
              </li>
            );
          })}
        </ol>
        {listo && resultado?.detalle && <p className="detalle-resultado">{resultado.detalle}</p>}
        {listo && <p className="ayuda">Haz cualquier movimiento para volver al inicio.</p>}
      </main>
    );
  }

  return (
    <main className="pantalla">
      {v.kicker && <p className="kicker">{v.kicker}</p>}
      <h1 className={v.tipo === "lista" && estado.id !== "menu" ? "titulo-lista" : ""}>{v.titulo}</h1>
      <p className="ayuda">{ayuda}</p>
      {v.tipo === "piedras" ? <Piedras opciones={v.opciones} actual={actual} /> : <ListaTrazo opciones={v.opciones} actual={actual} />}
      {!sinCamara && estado.id === "menu" && <button className="secundario" onClick={onRecalibrar}>Calibrar de nuevo</button>}
    </main>
  );
}
