// Menú principal en "piedras": formas orgánicas, cada una de un tono tierra.
// La seleccionada se pinta de terracota.
import Icono from "./Icono.jsx";

export default function Piedras({ opciones, actual }) {
  return (
    <div className="piedras">
      {opciones.map((o, i) => (
        <div key={o.id} className={`piedra piedra-${i % 4} ${i === actual ? "sel" : ""}`}>
          <Icono nombre={o.icono} tamano={52} />
          <span>{o.texto}</span>
        </div>
      ))}
    </div>
  );
}
