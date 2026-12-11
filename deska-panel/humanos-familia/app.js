// HumanOS Familia: lo que pide, en vivo, una persona que usa HumanOS con su cara,
// y lo que sus agentes hicieron por ella. Avisa con una notificación si pide ayuda.
//
// Cómo llegan los datos
// - La app de HumanOS publica cada pedido en un "canal" de ntfy.sh (el código de familia).
// - Este panel lee ese canal cada pocos segundos (ntfy.sh está declarado en `network`).
// - Cada evento es un JSON: { v, id, t, tipo, estado, titulo, detalle, persona }.
//   tipo: cita | mensaje | pedir | ayuda      estado: en-curso | hecho | fallo
//   Varios eventos con el mismo `id` son el mismo pedido avanzando; gana el más reciente.

const deska = window.deska

const CODIGO_INICIAL = 'humanos-familia-demo-k7q2'
const CADA_VISIBLE_MS = 5_000
const CADA_OCULTO_MS = 30_000 // aunque no se vea, sigue revisando para avisar si piden ayuda
const RELOJ_MS = 20_000
const AYUDA_VIGENTE_MS = 60 * 60_000

const CLAVES = { codigo: 'codigo', nombre: 'nombre', eventos: 'eventos', avisados: 'avisados', atendidos: 'atendidos' }

const TIPOS = {
  cita: { etiqueta: 'Cita', icono: 'cita' },
  mensaje: { etiqueta: 'Mensaje', icono: 'mensaje' },
  pedir: { etiqueta: 'Pidió algo', icono: 'pedir' },
  ayuda: { etiqueta: 'Pidió ayuda', icono: 'ayuda' },
}
const ESTADOS = { 'en-curso': 'En curso', hecho: 'Hecho', fallo: 'No se pudo' }

const ICONOS = {
  cita: '<rect x="5" y="7" width="22" height="20" rx="3"/><path d="M5 13h22M11 4v6M21 4v6M11 19h4"/>',
  mensaje: '<path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H13l-6 5v-5H8a3 3 0 0 1-3-3z"/><path d="M11 12h10M11 16h6"/>',
  pedir: '<path d="M9 8h14l-2 18a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z"/><path d="M10 14h12"/>',
  ayuda: '<circle cx="16" cy="16" r="11"/><path d="M16 9v9M16 22.5v.5"/>',
}

const $ = (id) => document.getElementById(id)
const el = {
  panel: document.querySelector('.panel'),
  titulo: $('titulo'), estado: $('estado'), lista: $('lista'), vacio: $('vacio'),
  alerta: $('alerta'), alertaHora: $('alerta-hora'), alertaTexto: $('alerta-texto'), yaVoy: $('ya-voy'),
  ajustes: $('ajustes'), ajustesBtn: $('ajustes-btn'), inNombre: $('in-nombre'), inCodigo: $('in-codigo'),
  demo: $('demo'), demoAviso: $('demo-aviso'), salirDemo: $('salir-demo'), nota: $('nota'),
}

const estado = {
  init: null,
  codigo: CODIGO_INICIAL,
  nombre: '',
  eventos: [], // eventos crudos de las últimas horas
  avisados: [], // ids de pedidos de ayuda/pedir ya notificados
  atendidos: [], // ids de ayudas marcadas "Ya voy"
  ultimaRevision: 0,
  error: false,
  offline: !navigator.onLine,
  demo: false,
  timer: null,
  notaTimer: null,
}

iniciar()

async function iniciar() {
  estado.init = await deska.ready()

  // El panel puede recargarse en cualquier momento: todo vuelve del storage primero.
  const [codigo, nombre, eventos, avisados, atendidos] = await Promise.all(
    [CLAVES.codigo, CLAVES.nombre, CLAVES.eventos, CLAVES.avisados, CLAVES.atendidos].map(leer)
  )
  if (typeof codigo === 'string' && codigo) estado.codigo = codigo
  if (typeof nombre === 'string') estado.nombre = nombre
  if (Array.isArray(eventos)) estado.eventos = eventos
  if (Array.isArray(avisados)) estado.avisados = avisados
  if (Array.isArray(atendidos)) estado.atendidos = atendidos

  enlazarControles()
  pintar()
  el.panel.removeAttribute('aria-busy')

  deska.on('visibility', ({ visible }) => {
    if (visible) revisar()
    else programar()
  })
  window.addEventListener('online', () => { estado.offline = false; revisar() })
  window.addEventListener('offline', () => { estado.offline = true; pintar() })
  setInterval(() => deska.visible && pintarHoras(), RELOJ_MS)

  revisar()
}

// --- storage -----------------------------------------------------------------

async function leer(clave) {
  try { return await deska.storage.get(clave) } catch (err) { console.warn(`[humanos] storage.get(${clave}): ${err.code}`); return null }
}
async function guardar(clave, valor) {
  try { await deska.storage.set(clave, valor) } catch (err) {
    if (err.code === 'storage_full') mostrarNota('No hay espacio para guardar; se perderá al recargar.')
    else console.warn(`[humanos] storage.set(${clave}): ${err.code}`)
  }
}

// --- lectura del canal -------------------------------------------------------

function programar() {
  clearTimeout(estado.timer)
  estado.timer = setTimeout(revisar, deska.visible ? CADA_VISIBLE_MS : CADA_OCULTO_MS)
}

async function revisar() {
  clearTimeout(estado.timer)
  if (estado.demo) return pintar()
  estado.offline = !navigator.onLine
  if (estado.offline) { pintar(); return programar() }

  try {
    const r = await fetch(`https://ntfy.sh/${encodeURIComponent(estado.codigo)}/json?poll=1&since=12h`, { cache: 'no-store' })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const texto = await r.text()
    const nuevos = []
    for (const linea of texto.split('\n')) {
      if (!linea.trim()) continue
      try {
        const m = JSON.parse(linea)
        if (m.event !== 'message' || !m.message) continue
        const ev = JSON.parse(m.message)
        if (ev && ev.v === 1 && ev.id && TIPOS[ev.tipo]) nuevos.push({ ...ev, t: ev.t || m.time * 1000 })
      } catch { /* mensajes que no son de HumanOS se ignoran */ }
    }
    estado.eventos = nuevos
    estado.error = false
    estado.ultimaRevision = Date.now()
    if (!estado.nombre) {
      const conNombre = [...nuevos].reverse().find((e) => e.persona)
      if (conNombre) estado.nombre = conNombre.persona
    }
    await guardar(CLAVES.eventos, estado.eventos.slice(-200))
    await avisar()
  } catch (err) {
    console.warn('[humanos] no se pudo leer el canal', err)
    estado.error = true
  }
  pintar()
  programar()
}

// Junta los eventos por pedido: el estado más reciente gana.
function pedidos() {
  const porId = new Map()
  for (const ev of [...estado.eventos].sort((a, b) => a.t - b.t)) {
    const previo = porId.get(ev.id)
    porId.set(ev.id, { ...previo, ...ev, inicio: previo?.inicio ?? ev.t })
  }
  return [...porId.values()].sort((a, b) => b.t - a.t)
}

// --- notificaciones ----------------------------------------------------------

async function avisar() {
  const pendientes = pedidos().filter((p) =>
    (p.tipo === 'ayuda' || p.tipo === 'pedir') && !estado.avisados.includes(p.id) && Date.now() - p.inicio < AYUDA_VIGENTE_MS)
  if (!pendientes.length) return

  // notify está limitado a una cada 10 s por panel: todo lo nuevo va en un solo aviso.
  const ayuda = pendientes.find((p) => p.tipo === 'ayuda')
  const quien = estado.nombre || 'La persona'
  const aviso = ayuda
    ? { title: `${quien} pidió ayuda`, body: recortar(ayuda.detalle || ayuda.titulo || 'Necesita ayuda ahora.', 240) }
    : { title: `${quien} necesita algo`, body: recortar(pendientes.map((p) => p.titulo).join(' · '), 240) }
  try {
    await deska.notify(aviso)
  } catch (err) {
    if (err.code === 'rate_limited') return // se intenta en la siguiente revisión
    if (err.code !== 'permission_denied') console.warn(`[humanos] notify: ${err.code}`)
  }
  estado.avisados = [...estado.avisados, ...pendientes.map((p) => p.id)].slice(-200)
  await guardar(CLAVES.avisados, estado.avisados)
}

const recortar = (t, max) => (t.length > max ? `${t.slice(0, max - 1)}…` : t)

// --- pintar ------------------------------------------------------------------

function pintar() {
  const quien = estado.nombre || 'la persona'
  el.titulo.textContent = `Lo que pidió ${estado.nombre || 'hoy'}`
  document.querySelectorAll('.nombre-persona').forEach((n) => { n.textContent = quien })
  el.demoAviso.hidden = !estado.demo

  const lista = pedidos()
  el.vacio.hidden = lista.length > 0
  el.lista.hidden = lista.length === 0
  el.lista.innerHTML = lista.map(fila).join('')

  // Alerta grande si hay una ayuda reciente sin atender
  const ayuda = lista.find((p) => p.tipo === 'ayuda' && !estado.atendidos.includes(p.id) && Date.now() - p.inicio < AYUDA_VIGENTE_MS)
  el.alerta.hidden = !ayuda
  if (ayuda) {
    el.alertaHora.textContent = `Pidió ayuda · ${hora(ayuda.inicio)}`
    el.alertaTexto.textContent = ayuda.detalle || ayuda.titulo || ''
    el.yaVoy.dataset.id = ayuda.id
  }

  pintarEstado()
  ponerTitulo(lista[0])
}

function fila(p) {
  const tipo = TIPOS[p.tipo]
  const chip = ESTADOS[p.estado] || ''
  return `<li class="fila tipo-${p.tipo} estado-${esc(p.estado || '')}">
    <span class="icono" aria-hidden="true"><svg viewBox="0 0 32 32">${ICONOS[tipo.icono]}</svg></span>
    <div class="cuerpo">
      <p class="fila-titulo">${esc(p.titulo || tipo.etiqueta)}</p>
      ${p.detalle ? `<p class="fila-detalle">${esc(p.detalle)}</p>` : ''}
    </div>
    <div class="lado">
      <time datetime="${new Date(p.t).toISOString()}" data-t="${p.inicio}">${hora(p.inicio)}</time>
      ${chip ? `<span class="chip">${chip}</span>` : ''}
    </div>
  </li>`
}

function pintarEstado() {
  if (estado.demo) el.estado.textContent = 'Datos de ejemplo'
  else if (estado.offline) el.estado.textContent = 'Sin conexión · se mostrará lo último guardado'
  else if (estado.error) el.estado.textContent = 'No pude conectarme · reintentando…'
  else if (!estado.ultimaRevision) el.estado.textContent = 'Conectando…'
  else el.estado.textContent = `En vivo · ${hace(estado.ultimaRevision)}`
}

function pintarHoras() {
  pintarEstado()
  el.lista.querySelectorAll('time').forEach((t) => { t.textContent = hora(Number(t.dataset.t)) })
}

function ponerTitulo(ultimo) {
  let txt = 'Sin actividad'
  if (ultimo) {
    const etiqueta = TIPOS[ultimo.tipo].etiqueta
    txt = !ultimo.titulo || ultimo.titulo === etiqueta ? etiqueta : `${etiqueta}: ${ultimo.titulo}`
    txt = recortar(txt, 60)
  }
  try { deska.setTitle(txt) } catch { /* sin título no pasa nada */ }
}

const fmtHora = () => new Intl.DateTimeFormat(estado.init?.locale || 'es-MX', { hour: 'numeric', minute: '2-digit' })
const hora = (t) => fmtHora().format(new Date(t))
function hace(t) {
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 10) return 'ahora'
  if (s < 60) return `hace ${s} s`
  return `hace ${Math.round(s / 60)} min`
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function mostrarNota(texto) {
  el.nota.textContent = texto
  clearTimeout(estado.notaTimer)
  estado.notaTimer = setTimeout(() => { el.nota.textContent = '' }, 4000)
}

// --- controles ---------------------------------------------------------------

function enlazarControles() {
  el.yaVoy.addEventListener('click', async () => {
    const id = el.yaVoy.dataset.id
    if (!id) return
    estado.atendidos = [...estado.atendidos, id].slice(-200)
    await guardar(CLAVES.atendidos, estado.atendidos)
    pintar()
    mostrarNota('Marcado como atendido.')
  })

  el.ajustesBtn.addEventListener('click', () => {
    const abrir = el.ajustes.hidden
    el.ajustes.hidden = !abrir
    el.ajustesBtn.setAttribute('aria-expanded', String(abrir))
    if (abrir) { el.inNombre.value = estado.nombre; el.inCodigo.value = estado.codigo; el.inNombre.focus() }
  })

  el.ajustes.addEventListener('submit', async (e) => {
    e.preventDefault()
    const codigo = el.inCodigo.value.trim()
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(codigo)) { mostrarNota('El código usa solo letras, números, - y _ (mínimo 6).'); return }
    const cambio = codigo !== estado.codigo
    estado.codigo = codigo
    estado.nombre = el.inNombre.value.trim()
    if (cambio) { estado.eventos = []; estado.avisados = []; estado.atendidos = [] }
    await Promise.all([guardar(CLAVES.codigo, estado.codigo), guardar(CLAVES.nombre, estado.nombre),
      guardar(CLAVES.eventos, estado.eventos), guardar(CLAVES.avisados, estado.avisados), guardar(CLAVES.atendidos, estado.atendidos)])
    el.ajustes.hidden = true
    el.ajustesBtn.setAttribute('aria-expanded', 'false')
    mostrarNota('Guardado.')
    salirDeDemo()
    revisar()
  })

  el.demo.addEventListener('click', entrarADemo)
  el.salirDemo.addEventListener('click', () => { salirDeDemo(); revisar() })
}

let respaldo = null
function entrarADemo() {
  respaldo = { eventos: estado.eventos, nombre: estado.nombre, atendidos: estado.atendidos }
  const ahora = Date.now()
  const min = 60_000
  estado.demo = true
  estado.nombre = estado.nombre || 'Mamá'
  estado.atendidos = []
  estado.eventos = [
    { v: 1, id: 'd1', t: ahora - 95 * min, tipo: 'mensaje', estado: 'hecho', titulo: 'Mensaje a Juan', detalle: '“Hola Juan, ¿puedes venir cuando puedas? Me gustaría que estuvieras aquí.”' },
    { v: 1, id: 'd2', t: ahora - 52 * min, tipo: 'cita', estado: 'hecho', titulo: 'Cita con Dra. López', detalle: 'Martes 15, 10:00 am · el agente llamó y la agendó en su calendario' },
    { v: 1, id: 'd3', t: ahora - 18 * min, tipo: 'pedir', estado: 'hecho', titulo: 'Agua', detalle: 'Se le avisó a Ana (cuidadora)' },
    { v: 1, id: 'd4', t: ahora - 2 * min, tipo: 'ayuda', estado: 'hecho', titulo: 'Pidió ayuda', detalle: 'Se avisó a 4 contactos con su ubicación' },
  ]
  pintar()
}
function salirDeDemo() {
  if (!estado.demo) return
  estado.demo = false
  if (respaldo) { estado.eventos = respaldo.eventos; estado.nombre = respaldo.nombre; estado.atendidos = respaldo.atendidos }
  pintar()
}
