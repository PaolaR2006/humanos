// Modo técnico: señales en vivo, métricas de la calibración, matriz de activación cruzada,
// validación y descarga de datos. Es para el equipo y para el video, no para la persona usuaria.
import { useRef, useState } from "react";
import { useMotor, useMotorEvento, usePerfil } from "../motor/useMotor.jsx";
import { SENALES, NOMBRES, ACCIONES, CONFIG } from "../motor/humanos-senales.js";

export default function Laboratorio({ onCerrar }) {
  const motor = useMotor();
  const perfil = usePerfil();
  const [paso, setPaso] = useState({ titulo: "Modo técnico", detalle: "", progreso: 0 });
  const [ocupado, setOcupado] = useState(false);
  const [prueba, setPrueba] = useState(false);
  const [evento, setEvento] = useState("—");
  const barras = useRef({});
  const inicioSobre = useRef({});

  useMotorEvento("paso", (p) => setPaso((prev) => ({ ...p, progreso: p.progreso ?? prev.progreso })));
  useMotorEvento("senal", ({ senal, accion }) => { if (prueba) setEvento(`${accion.toUpperCase()} · ${SENALES[senal]?.etiqueta ?? senal}`); });

  // Las barras se actualizan directo en el DOM (60 veces por segundo, sin re-render de React)
  useMotorEvento("senales", (v) => {
    const ahora = performance.now();
    for (const s of NOMBRES) {
      const b = barras.current[s]; if (!b) continue;
      const x = v ? v[s] : 0;
      b.relleno.style.width = `${x * 100}%`;
      b.val.textContent = v ? x.toFixed(2) : "–";
      const p = motor.perfil;
      if (p) {
        const { umbral, sostener } = p.senales[s];
        b.umbral.style.display = "block"; b.umbral.style.left = `${umbral * 100}%`;
        if (x >= umbral) inicioSobre.current[s] ??= ahora; else inicioSobre.current[s] = null;
        const sostenida = inicioSobre.current[s] != null && ahora - inicioSobre.current[s] >= sostener;
        b.fila.classList.toggle("cruza", x >= umbral && !sostenida);
        b.fila.classList.toggle("activa", sostenida);
      }
    }
  });

  async function correr(tarea) {
    setPrueba(false); motor.activar(false); setOcupado(true);
    try { await tarea(); } catch (e) { setPaso({ titulo: "Algo falló", detalle: e.message, progreso: 0 }); }
    setOcupado(false);
  }
  function alternarPrueba() {
    const nuevo = !prueba; setPrueba(nuevo); motor.activar(nuevo); setEvento("—");
    setPaso({ titulo: nuevo ? "Modo prueba" : "Modo técnico", detalle: nuevo ? motor.describir() : "", progreso: 0 });
  }
  function descargar(nombre, contenido, tipo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    a.download = nombre; a.click();
  }

  const f = (x, d = 2) => (x == null ? "–" : x.toFixed(d));
  const val = perfil?.validacion;

  return (
    <main className="lab">
      <section className="lab-col">
        <div className="lab-panel lab-camara-hueco" />
        <div className="lab-panel">
          <h2 className="lab-instruccion">{paso.titulo}</h2>
          <p className="lab-dim">{paso.detalle}</p>
          <div className="progreso oscuro"><div style={{ width: `${(paso.progreso || 0) * 100}%` }} /></div>
          <div className="lab-botones">
            <button disabled={ocupado} onClick={() => correr(() => motor.calibrar())}>Calibrar</button>
            <button disabled={ocupado || !perfil} onClick={alternarPrueba}>{prueba ? "Detener prueba" : "Modo prueba"}</button>
            <button disabled={ocupado || !perfil} onClick={() => correr(() => motor.validar())}>Validar (60 s)</button>
          </div>
          <div className="lab-botones">
            <button className="lab-sec" disabled={!perfil} onClick={() => descargar("humanos-perfil.json", JSON.stringify(perfil, null, 2), "application/json")}>Descargar perfil</button>
            <button className="lab-sec" disabled={!motor.tieneDatosCalibracion} onClick={() => descargar(`humanos-datos-${Date.now()}.csv`, motor.exportarCSV(), "text/csv")}>Descargar datos (CSV)</button>
            <button className="lab-sec" onClick={onCerrar}>Cerrar</button>
          </div>
        </div>
        <div className="lab-panel">
          <h3>Modo prueba</h3>
          <div className="lab-evento">{evento}</div>
        </div>
      </section>

      <section className="lab-col">
        <div className="lab-panel">
          <h3>Señales en vivo</h3>
          {NOMBRES.map((s) => (
            <div className="barra" key={s} ref={(el) => {
              if (el) barras.current[s] = { fila: el, relleno: el.querySelector(".relleno"), umbral: el.querySelector(".umbral"), val: el.querySelector(".val") };
            }}>
              <span>{SENALES[s].etiqueta}</span>
              <div className="pista"><div className="relleno" /><div className="umbral" /></div>
              <span className="val">–</span>
            </div>
          ))}
          <p className="lab-dim">Línea clara = umbral personal. Dorado = cruzó pero aún no cuenta; terracota = cuenta como señal.</p>
        </div>

        <div className="lab-panel">
          <h3>Resultado de la calibración</h3>
          {!perfil ? <p className="lab-dim">Aún no hay calibración.</p> : (
            <>
              <table>
                <thead><tr><th>Señal</th><th>Puntaje</th><th>Acierto</th><th>Margen</th><th>Falsos +/min</th><th>Latencia</th><th>Umbral</th><th>Disparos solos</th></tr></thead>
                <tbody>
                  {[...NOMBRES].sort((a, b) => perfil.senales[b].puntaje - perfil.senales[a].puntaje).map((s) => {
                    const r = perfil.senales[s], i = perfil.elegidas.indexOf(s);
                    const disp = val ? (val.porSenal[s].eventos === 0 ? "0 ✓" : `${val.porSenal[s].eventos} ✗`) : "–";
                    return (
                      <tr key={s} className={i >= 0 ? "elegida" : ""}>
                        <td>{i >= 0 ? `${ACCIONES[i]} · ` : ""}{SENALES[s].etiqueta}</td>
                        <td>{f(r.puntaje, 0)}</td><td>{Math.round(r.acierto * 100)}%</td><td>{f(r.margen)}</td>
                        <td>{f(r.fpMin, 1)}</td><td>{r.latencia == null ? "–" : `${Math.round(r.latencia)} ms`}</td>
                        <td>{f(r.umbral)}</td><td>{disp}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {perfil.historial?.length > 0 && (
                <p className="lab-dim">
                  {perfil.historial.map((h, i) => (
                    <span key={i}>Intento {i + 1}: {h.elegidas.map((s) => SENALES[s].etiqueta).join(" + ")} → {h.validacion.aprobada ? "aprobada" : "no aprobada"}<br /></span>
                  ))}
                </p>
              )}
              <h3 style={{ marginTop: 16 }}>Activación cruzada</h3>
              <p className="lab-dim">Fila = lo que hiciste; columna = cuánto se activó otra señal (1.00 = llegó a su umbral). Rojo = se confunden.</p>
              <table>
                <thead><tr><th></th>{NOMBRES.map((s) => <th key={s}>{SENALES[s].etiqueta}</th>)}</tr></thead>
                <tbody>
                  {NOMBRES.map((a) => (
                    <tr key={a}>
                      <td>{SENALES[a].etiqueta}</td>
                      {NOMBRES.map((b) => {
                        const v = perfil.cruzada[a][b];
                        const cls = a === b ? "" : v >= CONFIG.limiteConfusion ? "malo" : v >= CONFIG.limiteConfusion * 0.6 ? "medio" : "";
                        return <td key={b} className={cls}>{a === b ? "·" : v.toFixed(2)}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
