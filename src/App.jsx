// Flujo de la app:
//   inicio → calibración (si no hay perfil) → tus señales (práctica) → intenciones
// El laboratorio ("modo técnico") se abre con el botón de abajo a la izquierda.
import { useEffect, useState } from "react";
import { useMotor } from "./motor/useMotor.jsx";
import Inicio from "./pantallas/Inicio.jsx";
import Calibracion from "./pantallas/Calibracion.jsx";
import TusSenales from "./pantallas/TusSenales.jsx";
import Intenciones from "./pantallas/Intenciones.jsx";
import Laboratorio from "./pantallas/Laboratorio.jsx";

export default function App() {
  const motor = useMotor();
  const [pantalla, setPantalla] = useState("inicio");
  const [lab, setLab] = useState(false);
  const [sinCamara, setSinCamara] = useState(false);
  const [voz, setVoz] = useState(motor.vozActiva);
  // El modo técnico solo aparece si la dirección lleva ?tecnico (para el jurado y el equipo)
  const conTecnico = new URLSearchParams(window.location.search).has("tecnico");

  // Para que el CSS sepa en qué pantalla estamos (tamaño de la cámara, etc.)
  useEffect(() => { document.body.dataset.pantalla = lab ? "laboratorio" : pantalla; }, [pantalla, lab]);
  useEffect(() => { document.body.dataset.sincamara = sinCamara ? "si" : "no"; }, [sinCamara]);

  // Respaldo con teclado: → = avanzar, Enter = elegir (pruebas, o si la cámara falla en la demo)
  useEffect(() => {
    const tecla = (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); motor.simular("avanzar"); }
      if (e.key === "Enter") { e.preventDefault(); motor.simular("elegir"); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [motor]);

  const irDespuesDeIniciar = () => setPantalla(motor.perfil ? "senales" : "calibracion");

  return (
    <>
      {lab ? (
        <Laboratorio onCerrar={() => setLab(false)} />
      ) : (
        <>
          {pantalla === "inicio" && (
            <Inicio
              onListo={irDespuesDeIniciar}
              onSinCamara={() => { setSinCamara(true); setPantalla("intenciones"); }}
            />
          )}
          {pantalla === "calibracion" && <Calibracion onTerminar={() => setPantalla("senales")} />}
          {pantalla === "senales" && (
            <TusSenales onContinuar={() => setPantalla("intenciones")} onRecalibrar={() => setPantalla("calibracion")} />
          )}
          {pantalla === "intenciones" && (
            <Intenciones sinCamara={sinCamara} onRecalibrar={() => setPantalla("calibracion")} />
          )}
        </>
      )}
      <div className="esquina">
        {conTecnico && pantalla !== "inicio" && !sinCamara && (
          <button className="boton-chico" onClick={() => setLab(!lab)}>{lab ? "Cerrar modo técnico" : "Modo técnico"}</button>
        )}
        <button className="boton-chico" onClick={() => { motor.setVoz(!voz); setVoz(!voz); }}>{voz ? "Voz: sí" : "Voz: no"}</button>
      </div>
    </>
  );
}
