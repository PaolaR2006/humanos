import { useState } from "react";
import { useMotor } from "../motor/useMotor.jsx";

export default function Inicio({ onListo, onSinCamara }) {
  const motor = useMotor();
  const [estado, setEstado] = useState("espera"); // espera | cargando | error
  const [error, setError] = useState("");

  async function empezar() {
    setEstado("cargando");
    try {
      await motor.iniciar();
      onListo();
    } catch (e) {
      console.error(e);
      setError(e.message);
      setEstado("error");
    }
  }

  return (
    <main className="pantalla centrada">
      <p className="kicker">HumanOS</p>
      <h1>Tu cuerpo, tu control</h1>
      <p className="lead">
        Vamos a encontrar los movimientos que mejor te funcionan para manejar todo con la cara.
        Solo necesitas la cámara.
      </p>

      {estado === "espera" && <button className="primario" onClick={empezar}>Empezar</button>}
      {estado === "cargando" && <p className="lead">Preparando la cámara…</p>}
      {estado === "error" && (
        <>
          <p className="error">No pude abrir la cámara: {error}</p>
          <button className="primario" onClick={empezar}>Intentar de nuevo</button>
          <button className="secundario" onClick={onSinCamara}>Seguir con teclado</button>
        </>
      )}
      <p className="nota">Si alguien te acompaña, puede presionar «Empezar» por ti. A partir de aquí todo se maneja con movimientos.</p>
    </main>
  );
}
