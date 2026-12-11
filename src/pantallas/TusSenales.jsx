// Paso 2: la persona aprende y practica sus dos movimientos antes de usarlos de verdad.
import { useEffect, useState } from "react";
import { useMotor, useMotorEvento } from "../motor/useMotor.jsx";
import { SENALES } from "../motor/humanos-senales.js";

const META = { avanzar: 3, elegir: 2 }; // cuántas veces practicar cada uno

export default function TusSenales({ onContinuar, onRecalibrar }) {
  const motor = useMotor();
  const [conteo, setConteo] = useState({ avanzar: 0, elegir: 0 });
  const [flash, setFlash] = useState(null);
  const perfil = motor.perfil;
  const listo = conteo.avanzar >= META.avanzar && conteo.elegir >= META.elegir;

  useEffect(() => {
    motor.activar(true);
    motor.decir("Vamos a practicar tus movimientos.");
  }, [motor]);

  useMotorEvento("senal", ({ accion }) => {
    if (!accion) return;
    setConteo((c) => ({ ...c, [accion]: c[accion] + 1 }));
    setFlash(accion);
    setTimeout(() => setFlash(null), 400);
  });

  useEffect(() => {
    if (!listo) return;
    motor.decir("¡Muy bien! Ya sabes usar tus movimientos.");
    const t = setTimeout(onContinuar, 2500);
    return () => clearTimeout(t);
  }, [listo]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!perfil) return null;
  const tarjeta = (accion, indice) => {
    const s = perfil.elegidas[indice];
    const n = Math.min(conteo[accion], META[accion]);
    return (
      <div className={`tarjeta ${flash === accion ? "flash" : ""} ${n >= META[accion] ? "hecha" : ""}`}>
        <p className="kicker">Para {accion}</p>
        <h2>{s ? SENALES[s].instruccion : "—"}</h2>
        <p className="puntos">{"●".repeat(n)}{"○".repeat(META[accion] - n)}</p>
      </div>
    );
  };

  return (
    <main className="pantalla centrada">
      <p className="kicker">Paso 2 de 2 · Práctica</p>
      <h1>{listo ? "¡Muy bien!" : "Practica tus movimientos"}</h1>
      <p className="lead">{listo ? "Ya puedes usarlos. Vamos…" : "Haz cada movimiento hasta llenar los círculos."}</p>
      <div className="tarjetas">{tarjeta("avanzar", 0)}{tarjeta("elegir", 1)}</div>
      <button className="secundario" onClick={onRecalibrar}>Calibrar de nuevo</button>
      <button className="secundario" onClick={onContinuar}>Saltar práctica</button>
    </main>
  );
}
