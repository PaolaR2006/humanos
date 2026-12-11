// Calibración pensada para la persona usuaria: una instrucción a la vez, letra grande, voz.
// Por dentro usa todo el análisis del motor (umbrales, validación, aprendizaje).
import { useState } from "react";
import { useMotor, useMotorEvento } from "../motor/useMotor.jsx";
import { SENALES, ACCIONES } from "../motor/humanos-senales.js";

export default function Calibracion({ onTerminar }) {
  const motor = useMotor();
  const [fase, setFase] = useState("intro"); // intro | calibrando | resultado | validando | validado
  const [paso, setPaso] = useState({ titulo: "", detalle: "", progreso: 0 });
  const [validacion, setValidacion] = useState(null);
  const [error, setError] = useState("");

  useMotorEvento("paso", (p) => setPaso((prev) => ({ ...p, progreso: p.progreso ?? prev.progreso })));

  async function calibrar() {
    setError(""); setFase("calibrando"); motor.activar(false);
    try { await motor.calibrar(); setFase("resultado"); }
    catch (e) { setError(e.message); setFase("intro"); }
  }

  async function validar() {
    setError(""); setFase("validando");
    try { setValidacion(await motor.validar()); setFase("validado"); }
    catch (e) { setError(e.message); setFase("resultado"); }
  }

  if (fase === "intro") {
    return (
      <main className="pantalla centrada">
        <p className="kicker">Paso 1 de 2 · Calibración</p>
        <h1>Vamos a conocer tus movimientos</h1>
        <p className="lead">
          Durante 1 minuto y medio te pediré algunos movimientos: cejas, ojos, boca y cabeza.
          Hazlos a una intensidad cómoda. Si alguno no puedes hacerlo, no pasa nada: elegiré los que mejor te funcionen.
        </p>
        <p className="lead">Te iré guiando en voz alta.</p>
        {error && <p className="error">{error}</p>}
        <button className="primario" onClick={calibrar}>Empezar calibración</button>
      </main>
    );
  }

  if (fase === "calibrando" || fase === "validando") {
    return (
      <main className="pantalla centrada">
        <p className="kicker">{fase === "calibrando" ? "Calibrando" : "Probando un minuto"}</p>
        <h1 className="gigante">{paso.titulo}</h1>
        <p className="lead">{paso.detalle}</p>
        <div className="progreso"><div style={{ width: `${(paso.progreso || 0) * 100}%` }} /></div>
      </main>
    );
  }

  const perfil = motor.perfil;
  const lista = perfil?.elegidas.map((s, i) => (
    <li key={s}><strong>{SENALES[s].instruccion}</strong> para <em>{ACCIONES[i]}</em></li>
  ));

  // Si no hubo dos movimientos confiables, no seguimos como si nada
  if ((fase === "resultado" || fase === "validado") && (perfil?.elegidas?.length ?? 0) < 2) {
    return (
      <main className="pantalla centrada">
        <p className="kicker">Calibración</p>
        <h1>No encontré dos movimientos confiables</h1>
        <p className="lead">
          Puede ser la luz o la distancia a la cámara. Ponte de frente, con luz delante de ti,
          y hagamos la calibración otra vez. Haz cada movimiento de forma clara y sostenida.
        </p>
        <button className="primario" onClick={calibrar}>Calibrar de nuevo</button>
      </main>
    );
  }

  if (fase === "resultado") {
    return (
      <main className="pantalla centrada">
        <p className="kicker">Calibración lista</p>
        <h1>Estos son tus movimientos</h1>
        <ul className="senales-lista">{lista}</ul>
        <p className="lead">
          Recomiendo una prueba de 1 minuto: usas la compu normal y reviso que nada se active solo.
        </p>
        {error && <p className="error">{error}</p>}
        <button className="primario" onClick={validar}>Probar 1 minuto (recomendado)</button>
        <button className="secundario" onClick={onTerminar}>Continuar sin probar</button>
      </main>
    );
  }

  // fase === "validado"
  const { aprobada, ajustado } = validacion || {};
  return (
    <main className="pantalla centrada">
      <p className="kicker">{aprobada ? "Prueba aprobada" : ajustado ? "Ajusté tu perfil" : "Prueba no aprobada"}</p>
      <h1>{aprobada ? "Todo listo ✓" : ajustado ? "Aprendí de la prueba" : "Algo se activó solo"}</h1>
      {(aprobada || ajustado) && <ul className="senales-lista">{lista}</ul>}
      <p className="lead">{paso.detalle}</p>
      {aprobada && <button className="primario" onClick={onTerminar}>Continuar</button>}
      {ajustado && (
        <>
          <button className="primario" onClick={validar}>Probar otra vez</button>
          <button className="secundario" onClick={onTerminar}>Continuar así</button>
        </>
      )}
      {!aprobada && !ajustado && <button className="primario" onClick={calibrar}>Calibrar de nuevo</button>}
    </main>
  );
}
