// Lista tipo revista con una línea terracota que marca dónde estás.
// Sirve para opciones "desplegables": contactos, frases, doctores, horarios…
import { useEffect, useRef } from "react";
import Icono from "./Icono.jsx";

export default function ListaTrazo({ opciones, actual }) {
  const refs = useRef([]);
  useEffect(() => { refs.current[actual]?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [actual]);

  return (
    <div className="lista-trazo">
      {opciones.map((o, i) => (
        <div key={o.id ?? i} ref={(el) => (refs.current[i] = el)}
          className={`fila ${i === actual ? "sel" : ""} ${o.regresar ? "regresar" : ""}`}>
          <span className="num">{o.regresar ? "" : String(i + 1).padStart(2, "0")}</span>
          {o.icono && <Icono nombre={o.icono} tamano={28} />}
          <span className="texto">{o.texto}</span>
          {o.detalle && <span className="detalle">{o.detalle}</span>}
        </div>
      ))}
    </div>
  );
}
