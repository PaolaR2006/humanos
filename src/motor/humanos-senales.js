/* ═══════════════════════════════════════════════════════════════════
   HumanOS · Motor de señales
   ───────────────────────────────────────────────────────────────────
   Convierte movimientos de la cara en dos acciones: "avanzar" y "elegir".
   Aprende cuáles movimientos le funcionan mejor a cada persona.

   USO EN REACT: no lo uses directo; usa el hook de ./useMotor.jsx
     const motor = useMotor();
     useMotorEvento("avanzar", () => { ... });
     useMotorEvento("elegir",  () => { ... });

   EVENTOS (motor.on(nombre, función)):
     "avanzar" / "elegir"  → la persona hizo su señal 0 / su señal 1
     "senal"               → { senal, indice, accion } (lo mismo, con detalle)
     "paso"                → { titulo, detalle, progreso } durante calibrar/validar (para pintar la pantalla)
     "cara"                → true / false cuando la cara aparece o se pierde
     "senales"             → valores 0–1 de las 6 señales en cada cuadro (para el laboratorio)
     "perfil"              → el perfil cambió (calibración, validación o ajuste)
   ═══════════════════════════════════════════════════════════════════ */
const MP_VERSION = "1.3.0";
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const CLAVE_PERFIL = "humanos-perfil";

// ───────────────────────────────────────────────────────────────
// CONFIGURACIÓN (lo que más vas a querer mover)
// ───────────────────────────────────────────────────────────────
export const SENALES = {
  // nombre interno: etiqueta, instrucción, tiempo que hay que sostenerla (ms)
  cejas:      { etiqueta: "Levantar cejas", instruccion: "Levanta las cejas",             sostener: 250 },
  parpadeo:   { etiqueta: "Parpadeo largo", instruccion: "Cierra los ojos un segundo",    sostener: 500 },
  boca:       { etiqueta: "Abrir boca",     instruccion: "Abre la boca",                  sostener: 250 },
  sonrisa:    { etiqueta: "Sonreír",        instruccion: "Sonríe",                        sostener: 250 },
  cabeza_izq: { etiqueta: "Cabeza izq.",    instruccion: "Gira la cabeza a tu izquierda", sostener: 250 },
  cabeza_der: { etiqueta: "Cabeza der.",    instruccion: "Gira la cabeza a tu derecha",   sostener: 250 },
};
export const NOMBRES = Object.keys(SENALES);
export const ACCIONES = ["avanzar", "elegir"]; // señal 0 = avanzar (la más confiable), señal 1 = elegir

export const CONFIG = {
  repeticiones: 3,        // repeticiones por señal en la calibración
  segReposo: 20,          // segundos de reposo natural (ruido de fondo)
  segValidacion: 60,      // segundos de uso normal en la validación
  tPrepara: 1500, tAhora: 2500, tRelaja: 1500, // ms de cada fase de una repetición
  escalaYaw: 1.5,         // escala del giro de cabeza
  margenIdeal: 0.7,       // margen con el que una señal saca calificación completa
  limiteConfusion: 0.6,   // activación cruzada a partir de la cual dos señales "se confunden"
  enfriamiento: 700,      // ms sin escuchar nada después de una señal (evita dobles disparos)
  msSinCara: 500,         // ms sin ver la cara para avisar que se perdió
};

// ───────────────────────────────────────────────────────────────
// UTILIDADES NUMÉRICAS
// ───────────────────────────────────────────────────────────────
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
function percentil(arr, p) {
  if (!arr.length) return 0;
  const o = [...arr].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.floor(p * o.length))];
}
const mediana = (arr) => percentil(arr, 0.5);

// Nivel sostenido: para cada muestra, el mínimo de la señal en los últimos `ms` milisegundos.
// Un parpadeo normal llega alto pero dura poco, así que su nivel sostenido es bajo.
function sostenido(serie, s, ms) {
  return serie.map((m, i) => {
    let min = m[s], cubierto = 0;
    for (let j = i - 1; j >= 0 && m.t - serie[j].t <= ms; j--) { min = Math.min(min, serie[j][s]); cubierto = m.t - serie[j].t; }
    return cubierto >= ms * 0.8 ? min : 0; // sin suficiente historia aún no cuenta
  });
}

// Cuenta "eventos": tramos donde la señal se mantiene sobre el umbral al menos `sostener` ms
function contarEventos(serie, s, umbral, sostener) {
  let eventos = 0, inicio = null, contado = false, tPrevio = null;
  for (const m of serie) {
    if (tPrevio !== null && m.t - tPrevio > 250) inicio = null; // hueco entre bloques de datos
    tPrevio = m.t;
    if (m[s] >= umbral) {
      if (inicio === null) { inicio = m.t; contado = false; }
      if (!contado && m.t - inicio >= sostener) { eventos++; contado = true; }
    } else inicio = null;
  }
  return eventos;
}

// Giro de cabeza con signo → dos señales 0–1 (izquierda y derecha)
function senalesCabeza(yawCrudo, offsetYaw, signoYaw) {
  const yaw = signoYaw * (yawCrudo - offsetYaw) * CONFIG.escalaYaw;
  return { cabeza_izq: clamp(yaw, 0, 1), cabeza_der: clamp(-yaw, 0, 1) };
}

// ───────────────────────────────────────────────────────────────
// ANÁLISIS (la parte de ciencia de datos). Función pura: recibe muestras, regresa perfil.
//   muestras: [{ t, fase: "reposo"|"prepara"|"ahora"|"relaja", senal, rep, tInicio, yaw, ...6 señales }]
// ───────────────────────────────────────────────────────────────
function analizar(muestras, offsetYaw) {
  // Corrección automática de izquierda/derecha
  const yawIzq = mediana(muestras.filter((m) => m.fase === "ahora" && m.senal === "cabeza_izq").map((m) => m.yaw - offsetYaw));
  const signoYaw = yawIzq < 0 ? -1 : 1;
  for (const m of muestras) Object.assign(m, senalesCabeza(m.yaw, offsetYaw, signoYaw));

  const reposo = muestras.filter((m) => m.fase === "reposo");
  if (reposo.length < 30) throw new Error("Casi no vi tu cara durante el reposo. Revisa la luz y vuelve a calibrar.");
  let durMs = 0; // duración real del reposo (puede venir en varios bloques)
  for (let i = 1; i < reposo.length; i++) { const dt = reposo[i].t - reposo[i - 1].t; if (dt < 250) durMs += dt; }
  const durReposoMin = durMs / 60000;

  const stats = {};
  for (const s of NOMBRES) {
    const sost = SENALES[s].sostener;
    const p99Reposo = percentil(sostenido(reposo, s, sost), 0.99); // lo más alto que llega sin querer

    const reps = [];
    for (let r = 1; r <= CONFIG.repeticiones; r++) {
      const v = muestras.filter((m) => m.fase === "ahora" && m.senal === s && m.rep === r);
      if (v.length) reps.push({ pico: Math.max(...sostenido(v, s, sost)), muestras: v });
    }
    const picoMediano = mediana(reps.map((r) => r.pico));

    // Umbral personal: entre el ruido de reposo y la activación típica
    const umbral = clamp(p99Reposo + 0.4 * (picoMediano - p99Reposo), 0.05, 0.95);
    // Acierto: ¿en cuántas repeticiones se superó el umbral el tiempo suficiente?
    const acierto = reps.length ? reps.filter((r) => contarEventos(r.muestras, s, umbral, sost) > 0).length / reps.length : 0;
    // Latencia: desde "¡Ahora!" hasta cruzar el umbral
    const lat = reps.map((r) => { const c = r.muestras.find((m) => m[s] >= umbral); return c ? c.t - c.tInicio : null; }).filter((x) => x !== null);
    const latencia = lat.length ? mediana(lat) : null;
    // Falsos positivos en reposo, por minuto
    const fpMin = durReposoMin > 0 ? contarEventos(reposo, s, umbral, sost) / durReposoMin : 0;
    // Margen: qué tan separada está la señal del ruido
    const margen = Math.max(0, picoMediano - p99Reposo);
    const puntaje = 100 * acierto * clamp(margen / CONFIG.margenIdeal, 0, 1) / (1 + fpMin);

    stats[s] = { umbral, p99Reposo, picoMediano, acierto, latencia, fpMin, margen, puntaje, sostener: sost };
  }

  // Activación cruzada: al hacer A, cuánto se activa B (sostenido) respecto a su umbral
  const cruzada = {};
  for (const a of NOMBRES) {
    cruzada[a] = {};
    const v = muestras.filter((m) => m.fase === "ahora" && m.senal === a);
    for (const b of NOMBRES) cruzada[a][b] = v.length ? Math.max(...sostenido(v, b, SENALES[b].sostener)) / stats[b].umbral : 0;
  }

  // Selección: mejor puntaje (empate → la más rápida) y que no se confunda con las ya elegidas
  const orden = [...NOMBRES].sort((x, y) => (stats[y].puntaje - stats[x].puntaje) || ((stats[x].latencia ?? 9e9) - (stats[y].latencia ?? 9e9)));
  const elegidas = [];
  for (const s of orden) {
    if (elegidas.length >= ACCIONES.length) break;
    if (stats[s].puntaje <= 0) continue;
    if (!elegidas.some((e) => cruzada[e][s] >= CONFIG.limiteConfusion || cruzada[s][e] >= CONFIG.limiteConfusion)) elegidas.push(s);
  }

  return { version: 1, creado: new Date().toISOString(), signoYaw, offsetYaw, elegidas, senales: stats, cruzada };
}

// ───────────────────────────────────────────────────────────────
// MOTOR
// ───────────────────────────────────────────────────────────────
export function crearMotor({ video, voz = true } = {}) {
  if (!video) throw new Error("HumanOS: falta el elemento <video>.");

  const oyentes = {};
  const emitir = (ev, dato) => (oyentes[ev] || []).forEach((f) => { try { f(dato); } catch (e) { console.error(e); } });

  let landmarker = null;
  let ultimoTiempoVideo = -1;
  let actuales = null;        // valores 0–1 del cuadro más reciente
  let yawCrudo = 0;
  let offsetYaw = 0, signoYaw = 1;
  let grabando = null;        // etiqueta de fase mientras calibra/valida
  let destino = null;         // arreglo donde se guardan las muestras que se graban
  let muestras = [];          // datos de la última calibración (en esta sesión)
  let activo = false;         // ¿escuchando señales para "avanzar"/"elegir"?
  let ocupado = false;        // calibrando o validando
  let enfriarHasta = 0;
  let caraPresente = null, tUltimaCara = 0;
  const deteccion = {};
  let perfil = cargarPerfil();

  function cargarPerfil() {
    try {
      const p = JSON.parse(localStorage.getItem(CLAVE_PERFIL) || "null");
      if (p?.elegidas?.length) { offsetYaw = p.offsetYaw ?? 0; signoYaw = p.signoYaw ?? 1; return p; }
    } catch {}
    return null;
  }
  function guardarPerfil() {
    try { localStorage.setItem(CLAVE_PERFIL, JSON.stringify(perfil)); } catch {}
    emitir("perfil", perfil);
  }

  // ── Voz ──────────────────────────────────────────────────────
  // Voz normal del navegador en español. Se puede apagar con motor.setVoz(false) (se recuerda).
  let vozActiva = voz;
  try { const g = localStorage.getItem("humanos-voz"); if (g !== null) vozActiva = g === "1"; } catch {}

  // Safari (y a veces Chrome) solo deja hablar si la PRIMERA frase sale dentro de un clic o tecla.
  // Por eso, en el primer clic/tecla de la persona decimos algo mudo y así la voz queda "desbloqueada".
  let vozDesbloqueada = false;
  function desbloquearVoz() {
    if (vozDesbloqueada) return;
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); vozDesbloqueada = true; } catch {}
  }
  try {
    const alPrimerGesto = () => {
      desbloquearVoz();
      window.removeEventListener("pointerdown", alPrimerGesto, true);
      window.removeEventListener("keydown", alPrimerGesto, true);
    };
    window.addEventListener("pointerdown", alPrimerGesto, true);
    window.addEventListener("keydown", alPrimerGesto, true);
  } catch {}

  function decir(texto) {
    if (!vozActiva) return;
    try {
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = "es-MX";
      // Solo voces instaladas en la computadora (las "en línea" a veces fallan en silencio)
      const local = speechSynthesis.getVoices().find((v) => v.lang === "es-MX" && v.localService);
      if (local) u.voice = local;
      speechSynthesis.speak(u);
    } catch {}
  }
  const paso = (titulo, detalle = "", progreso = null) => emitir("paso", { titulo, detalle, progreso });

  // ── Modelo + cámara ──────────────────────────────────────────
  async function iniciar() {
    const { FaceLandmarker, FilesetResolver } = await import(/* @vite-ignore */ `${MP_URL}/vision_bundle.mjs`);
    const vision = await FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
    landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
      outputFaceBlendshapes: true,
      runningMode: "VIDEO",
      numFaces: 1,
    });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
    video.srcObject = stream;
    await video.play();
    requestAnimationFrame(ciclo);
  }

  function ciclo() {
    if (video.currentTime !== ultimoTiempoVideo) {
      ultimoTiempoVideo = video.currentTime;
      const ahora = performance.now();
      const res = landmarker.detectForVideo(video, ahora);
      if (res.faceBlendshapes?.length && res.faceLandmarks?.length) {
        actuales = calcularSenales(res);
        tUltimaCara = ahora;
        if (caraPresente !== true) { caraPresente = true; emitir("cara", true); }
        if (grabando && destino) destino.push({ t: ahora, ...grabando, yaw: yawCrudo, ...actuales });
        if (activo && !ocupado && perfil) detectar(actuales, ahora);
      } else {
        actuales = null;
        if (caraPresente !== false && ahora - tUltimaCara > CONFIG.msSinCara) {
          caraPresente = false;
          for (const s in deteccion) deteccion[s] = { inicio: null, disparado: false };
          emitir("cara", false);
        }
      }
      emitir("senales", actuales);
    }
    requestAnimationFrame(ciclo);
  }

  function calcularSenales(res) {
    const b = {};
    for (const c of res.faceBlendshapes[0].categories) b[c.categoryName] = c.score;
    // Giro de cabeza: posición de la nariz (1) entre los bordes de la cara (234 y 454)
    const L = res.faceLandmarks[0];
    yawCrudo = (L[1].x - L[234].x) / (L[454].x - L[234].x) - 0.5;
    const prom = (...k) => k.reduce((s, x) => s + (b[x] ?? 0), 0) / k.length;
    return {
      cejas: Math.max(b.browInnerUp ?? 0, prom("browOuterUpLeft", "browOuterUpRight")),
      parpadeo: prom("eyeBlinkLeft", "eyeBlinkRight"),
      boca: b.jawOpen ?? 0,
      sonrisa: prom("mouthSmileLeft", "mouthSmileRight"),
      ...senalesCabeza(yawCrudo, offsetYaw, signoYaw),
    };
  }

  // ── Detección en vivo ────────────────────────────────────────
  function detectar(v, ahora) {
    if (ahora < enfriarHasta) return;
    perfil.elegidas.forEach((s, indice) => {
      const { umbral, sostener } = perfil.senales[s];
      const e = (deteccion[s] ??= { inicio: null, disparado: false });
      if (v[s] >= umbral) {
        if (e.inicio === null) { e.inicio = ahora; e.disparado = false; }
        if (!e.disparado && ahora - e.inicio >= sostener) {
          e.disparado = true;
          enfriarHasta = ahora + CONFIG.enfriamiento;
          const accion = ACCIONES[indice];
          emitir("senal", { senal: s, indice, accion });
          emitir(accion);
          window.dispatchEvent(new CustomEvent("humanos-senal", { detail: { senal: s, indice, accion, t: Date.now() } }));
        }
      } else { e.inicio = null; e.disparado = false; }
    });
  }

  // ── Calibración ──────────────────────────────────────────────
  async function cuenta(seg, titulo, detalle, base, total) {
    for (let i = seg; i > 0; i--) { paso(titulo, `${detalle} ${i} s`, (base + (seg - i)) / total); await esperar(1000); }
  }

  async function calibrar() {
    if (!landmarker) throw new Error("Primero llama a motor.iniciar().");
    ocupado = true;
    try {
      muestras = []; destino = muestras;
      offsetYaw = 0; signoYaw = 1;
      const msRep = CONFIG.tPrepara + CONFIG.tAhora + CONFIG.tRelaja;
      const totalS = CONFIG.segReposo + (NOMBRES.length * CONFIG.repeticiones * msRep) / 1000;

      decir("Primero, quédate natural. Platica, mira alrededor y parpadea normal.");
      grabando = { fase: "reposo", senal: null, rep: 0 };
      await cuenta(CONFIG.segReposo, "Quédate natural", "Platica, mira alrededor, parpadea normal.", 0, totalS);
      offsetYaw = mediana(muestras.filter((m) => m.fase === "reposo").map((m) => m.yaw));

      let hecho = CONFIG.segReposo;
      for (const s of NOMBRES) {
        for (let rep = 1; rep <= CONFIG.repeticiones; rep++) {
          grabando = { fase: "prepara", senal: s, rep };
          paso(`Prepárate: ${SENALES[s].instruccion.toLowerCase()}`, `Repetición ${rep} de ${CONFIG.repeticiones}`, hecho / totalS);
          if (rep === 1) decir(SENALES[s].instruccion);
          await esperar(CONFIG.tPrepara);
          grabando = { fase: "ahora", senal: s, rep, tInicio: performance.now() };
          paso("¡Ahora!", SENALES[s].instruccion, (hecho + CONFIG.tPrepara / 1000) / totalS);
          decir("Ahora");
          await esperar(CONFIG.tAhora);
          grabando = { fase: "relaja", senal: s, rep };
          paso("Relaja", "", (hecho + (CONFIG.tPrepara + CONFIG.tAhora) / 1000) / totalS);
          await esperar(CONFIG.tRelaja);
          hecho += msRep / 1000;
        }
      }
      grabando = null;

      perfil = analizar(muestras, offsetYaw);
      signoYaw = perfil.signoYaw;
      guardarPerfil();
      const txt = describir();
      paso("Calibración lista", `Tus señales: ${txt}`, 1);
      decir(`Listo. ${txt}.`);
      return perfil;
    } finally { grabando = null; ocupado = false; }
  }

  // ── Validación (con aprendizaje si falla) ────────────────────
  async function validar() {
    if (!perfil) throw new Error("Primero calibra.");
    ocupado = true;
    try {
      const val = []; destino = val;
      decir("Durante un minuto, usa la computadora normal. Platica, lee, voltea. No hagas señales a propósito.");
      grabando = { fase: "validacion", senal: null, rep: 0 };
      await cuenta(CONFIG.segValidacion, "Usa la compu normal", "Sin hacer señales a propósito.", 0, CONFIG.segValidacion);
      grabando = null; destino = muestras;
      if (val.length < 100) throw new Error("Casi no vi tu cara durante la validación. Revisa la luz e inténtalo de nuevo.");

      let ms = 0; for (let i = 1; i < val.length; i++) { const dt = val[i].t - val[i - 1].t; if (dt < 250) ms += dt; }
      const minutos = ms / 60000;
      const porSenal = {};
      for (const s of NOMBRES) {
        const ev = contarEventos(val, s, perfil.senales[s].umbral, perfil.senales[s].sostener);
        porSenal[s] = { eventos: ev, fpMin: ev / minutos };
      }
      const aprobada = perfil.elegidas.every((s) => porSenal[s].eventos === 0);
      perfil.validacion = { fecha: new Date().toISOString(), segundos: Math.round(minutos * 60), porSenal, aprobada };

      if (aprobada) {
        guardarPerfil();
        paso("Validación aprobada ✅", "Tus señales no se dispararon solas en un minuto de uso normal.", 1);
        decir("Validación aprobada.");
        return { aprobada: true, ajustado: false, perfil };
      }

      const culpables = perfil.elegidas.filter((s) => porSenal[s].eventos > 0).map((s) => SENALES[s].etiqueta.toLowerCase()).join(" y ");
      if (!muestras.some((m) => m.fase === "ahora")) {
        // Perfil cargado de antes: no tenemos sus datos para reajustarlo
        guardarPerfil();
        paso("Validación no aprobada ⚠️", `Se disparó sola: ${culpables}. Calibra de nuevo y luego valida.`, 1);
        decir("Validación no aprobada. Calibra de nuevo y luego valida.");
        return { aprobada: false, ajustado: false, perfil };
      }

      // APRENDER DEL ERROR: el minuto de uso normal se suma como ruido de fondo y se re-analiza
      const historial = [...(perfil.historial ?? []), { elegidas: perfil.elegidas, validacion: perfil.validacion }];
      for (const m of val) muestras.push({ ...m, fase: "reposo", senal: null, rep: 0, origen: "validacion" });
      perfil = analizar(muestras, offsetYaw);
      signoYaw = perfil.signoYaw;
      perfil.historial = historial;
      guardarPerfil();

      const antes = historial.at(-1).elegidas;
      const mismas = perfil.elegidas.length === antes.length && perfil.elegidas.every((s) => antes.includes(s));
      if (mismas) {
        paso("Ajusté tu perfil 🔁", `Se disparó sola: ${culpables}. Mantengo tus señales con umbral más alto: hazlas un poco más marcadas. Valida otra vez.`, 1);
        decir("Aprendí de la prueba. Mantengo tus señales, pero ahora hazlas un poco más marcadas. Valida otra vez.");
      } else {
        paso("Ajusté tu perfil 🔁", `Se disparó sola: ${culpables}. Ahora: ${describir()}. Valida otra vez.`, 1);
        decir(`Aprendí de la prueba. ${describir()}. Valida otra vez.`);
      }
      return { aprobada: false, ajustado: true, perfil };
    } finally { grabando = null; destino = muestras; ocupado = false; }
  }

  // "Cabeza izq. para avanzar y abrir boca para elegir"
  function describir() {
    if (!perfil) return "";
    return perfil.elegidas.map((s, i) => `${SENALES[s].etiqueta.toLowerCase()} para ${ACCIONES[i]}`).join(" y ");
  }

  function exportarCSV() {
    const cols = ["t", "fase", "senal", "rep", "yaw", "origen", ...NOMBRES];
    return [cols.join(","), ...muestras.map((m) => cols.map((c) => m[c] ?? "").join(","))].join("\n");
  }

  return {
    iniciar, calibrar, validar, describir, exportarCSV, decir,
    on(ev, f) { (oyentes[ev] ??= []).push(f); return this; },
    off(ev, f) { oyentes[ev] = (oyentes[ev] || []).filter((g) => g !== f); return this; },
    // Dispara "avanzar"/"elegir" a mano (teclado, pruebas sin cámara)
    simular(accion) { const indice = ACCIONES.indexOf(accion); emitir("senal", { senal: "teclado", indice, accion }); emitir(accion); },
    activar(si = true) { activo = si; for (const s in deteccion) deteccion[s] = { inicio: null, disparado: false }; },
    borrarPerfil() { perfil = null; try { localStorage.removeItem(CLAVE_PERFIL); } catch {} emitir("perfil", null); },
    setVoz(si) {
      vozActiva = !!si;
      try { localStorage.setItem("humanos-voz", si ? "1" : "0"); } catch {}
      if (si) { desbloquearVoz(); decir("Voz activada"); } else { try { speechSynthesis.cancel(); } catch {} }
    },
    get vozActiva() { return vozActiva; },
    get perfil() { return perfil; },
    get actuales() { return actuales; },
    get ocupado() { return ocupado; },
    get caraPresente() { return caraPresente; },
    get tieneDatosCalibracion() { return muestras.some((m) => m.fase === "ahora"); },
  };
}

export const _interno = { analizar, contarEventos, sostenido, senalesCabeza, mediana, percentil };
