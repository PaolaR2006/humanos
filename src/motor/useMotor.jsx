// Conecta el motor de señales con React.
//
//   <MotorProvider> ... </MotorProvider>   → envuelve la app (ya está en main.jsx)
//   const motor = useMotor();              → el motor (iniciar, calibrar, validar, perfil…)
//   useMotorEvento("avanzar", fn)          → escucha un evento y se limpia solo
//   const perfil = usePerfil();            → el perfil actual, se actualiza solo
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { crearMotor } from "./humanos-senales.js";

const MotorContext = createContext(null);

export function MotorProvider({ children }) {
  const videoRef = useRef(null);
  const motorRef = useRef(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!motorRef.current) motorRef.current = crearMotor({ video: videoRef.current });
    setListo(true);
  }, []);

  return (
    <MotorContext.Provider value={motorRef.current}>
      {/* La cámara vive aquí una sola vez; las pantallas solo la muestran u ocultan */}
      <video ref={videoRef} className="camara-mini" autoPlay playsInline muted />
      {listo && children}
    </MotorContext.Provider>
  );
}

export function useMotor() {
  const motor = useContext(MotorContext);
  if (!motor) throw new Error("useMotor debe usarse dentro de <MotorProvider>");
  return motor;
}

export function useMotorEvento(evento, fn) {
  const motor = useMotor();
  const fnRef = useRef(fn);
  fnRef.current = fn; // siempre la versión más reciente, sin re-suscribirse
  useEffect(() => {
    const h = (dato) => fnRef.current(dato);
    motor.on(evento, h);
    return () => motor.off(evento, h);
  }, [motor, evento]);
}

export function usePerfil() {
  const motor = useMotor();
  const [perfil, setPerfil] = useState(motor.perfil);
  useMotorEvento("perfil", setPerfil);
  return perfil;
}
