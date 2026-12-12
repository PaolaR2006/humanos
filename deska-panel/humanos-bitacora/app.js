// HumanOS Bitácora: la bitácora de cuidados de quien usa HumanOS.
// La familia anota a mano; los agentes de Deska (y Dex) anotan y consultan
// con las acciones declaradas en panel.json → agent.actions.
//
// Este panel no usa internet (Deska no permite red en paneles con acciones
// para agentes). Todo vive en deska.storage, compartido entre las copias del panel.

const deska = window.deska

const TIPOS = {
  medicina: 'Medicina', comida: 'Comida', cita: 'Cita', animo: 'Ánimo', otro: 'Otro',
}
const VENTANA_MS = 48 * 60 * 60_000
const REFRESCO_MS = 3_000
const MAX_NOTAS = 300
const MAX_PENDIENTES = 100

const $ = (id) => document.getElementById(id)
const el = {
  panel: document.querySelector('.panel'), titulo: $('titulo'), estado: $('estado'),
  pendientes: $('pendientes'), sinPendientes: $('sin-pendientes'), notas: $('notas'), sinNotas: $('sin-notas'),
  nueva: $('nueva'), inTipo: $('in-tipo'), inTexto: $('in-texto'),
  ajustes: $('ajustes'), ajustesBtn: $('ajustes-btn'), inNombre: $('in-nombre'), ejemplo: $('ejemplo'),
  agentes: $('agentes'), nota: $('nota'),
}

const estado = { init: null, persona: '', notas: [], pendientes: [], conectado: null, timer: null, notaTimer: null, recientes: new Set() }

// Las llamadas de los agentes pueden llegar antes de ready(): el listener va primero.
deska.on('agent.action', atenderAccion)
deska.on('agent.connected', (v) => {
  const n = typeof v === 'object' && v !== null ? (v.connected ?? v.value) : v
  estado.conectado = Number(n) === 1
  pintarPie()
})

iniciar()

async function iniciar() {
  estado.init = await deska.ready()
  await cargar()
  enlazarControles()
  pintar()
  el.panel.removeAttribute('aria-busy')
  deska.on('visibility', ({ visible }) => { if (visible) refrescar(); else clearTimeout(estado.timer) })
  refrescar()
}

// --- storage -----------------------------------------------------------------

async function leer(clave) {
  try { return await deska.storage.get(clave) } catch (err) { console.warn(`[bitacora] storage.get(${clave}): ${err.code}`); return null }
}
async function guardar(clave, valor) {
  try { await deska.storage.set(clave, valor); return true } catch (err) {
    if (err.code === 'storage_full') mostrarNota('No hay espacio para guardar más notas.')
    else console.warn(`[bitacora] storage.set(${clave}): ${err.code}`)
    return false
  }
}

async function cargar() {
  const [persona, notas, pendientes] = await Promise.all(['persona', 'notas', 'pendientes'].map(leer))
  estado.persona = typeof persona === 'string' ? persona : ''
  estado.notas = Array.isArray(notas) ? notas : []
  estado.pendientes = Array.isArray(pendientes) ? pendientes : []
}

// Otras copias del panel (o la página oculta que atiende a los agentes) pueden
// escribir en el mismo storage: mientras se ve, se vuelve a leer cada pocos segundos.
async function refrescar() {
  clearTimeout(estado.timer)
  const antes = JSON.stringify([estado.persona, estado.notas, estado.pendientes])
  await cargar()
  if (JSON.stringify([estado.persona, estado.notas, estado.pendientes]) !== antes) pintar()
  if (deska.visible !== false) estado.timer = setTimeout(refrescar, REFRESCO_MS)
}

const nuevoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

// Cada cambio se hace sobre lo último guardado, para no pisar lo de otra copia.
async function agregarNota(tipo, texto, origen) {
  await cargar()
  const nota = { id: nuevoId(), t: Date.now(), tipo, texto, origen }
  estado.notas = [...estado.notas, nota].slice(-MAX_NOTAS)
  if (origen === 'agente') estado.recientes.add(nota.id)
  const ok = await guardar('notas', estado.notas)
  pintar()
  return ok
}
async function agregarPendiente(texto, quien, origen) {
  await cargar()
  const p = { id: nuevoId(), t: Date.now(), texto, quien, hecho: false, origen }
  estado.pendientes = [...estado.pendientes, p].slice(-MAX_PENDIENTES)
  if (origen === 'agente') estado.recientes.add(p.id)
  const ok = await guardar('pendientes', estado.pendientes)
  pintar()
  return ok
}
async function cambiarPendiente(id, hecho) {
  await cargar()
  estado.pendientes = estado.pendientes.map((p) => (p.id === id ? { ...p, hecho, tHecho: hecho ? Date.now() : undefined } : p))
  const ok = await guardar('pendientes', estado.pendientes)
  pintar()
  return ok
}

// --- acciones para agentes ----------------------------------------------------

const limpiar = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

async function atenderAccion({ callId, action, input = {} }) {
  let resultado
  try {
    resultado = await ejecutar(action, input)
  } catch (err) {
    console.warn('[bitacora] acción', action, err)
    resultado = { ok: false, error: 'failed' }
  }
  try { await deska.agent.respond(callId, resultado) } catch (err) { console.warn(`[bitacora] respond: ${err.code}`) }
}

async function ejecutar(action, input) {
  if (!estado.init) estado.init = await deska.ready()

  if (action === 'anotar') {
    const texto = limpiar(input.texto, 200)
    if (!texto || !TIPOS[input.tipo]) return { ok: false, error: 'invalid' }
    const ok = await agregarNota(input.tipo, texto, 'agente')
    if (ok) mostrarNota('Un agente anotó en la bitácora.')
    return ok ? { ok: true } : { ok: false, error: 'failed' }
  }

  if (action === 'agregar_pendiente') {
    const texto = limpiar(input.texto, 120)
    if (!texto) return { ok: false, error: 'invalid' }
    const ok = await agregarPendiente(texto, limpiar(input.quien, 40), 'agente')
    if (ok) mostrarNota('Un agente agregó un pendiente.')
    return ok ? { ok: true } : { ok: false, error: 'failed' }
  }

  if (action === 'completar_pendiente') {
    const buscado = sinAcentos(limpiar(input.texto, 120))
    if (!buscado) return { ok: false, error: 'invalid' }
    await cargar()
    const p = estado.pendientes.find((x) => !x.hecho && sinAcentos(x.texto).includes(buscado))
    if (!p) return { ok: false, error: 'not_found' }
    const ok = await cambiarPendiente(p.id, true)
    if (ok) mostrarNota(`Un agente marcó como hecho: ${p.texto}`)
    return ok ? { ok: true } : { ok: false, error: 'failed' }
  }

  if (action === 'leer_bitacora') {
    await cargar()
    const desde = Date.now() - VENTANA_MS
    return {
      persona: limpiar(estado.persona, 30),
      notas: estado.notas.filter((n) => n.t >= desde).slice(-100).map((n) => ({
        fecha: new Date(n.t).toISOString(),
        tipo: TIPOS[n.tipo] ? n.tipo : 'otro',
        texto: limpiar(n.texto, 200),
        origen: n.origen === 'agente' ? 'agente' : 'familia',
      })),
      pendientes: estado.pendientes
        .filter((p) => !p.hecho || (p.tHecho ?? p.t) >= desde)
        .slice(-50)
        .map((p) => ({ texto: limpiar(p.texto, 120), quien: limpiar(p.quien, 40), hecho: Boolean(p.hecho) })),
    }
  }

  return { ok: false, error: 'invalid' }
}

const sinAcentos = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// --- pintar ------------------------------------------------------------------

function pintar() {
  const quien = estado.persona
  el.titulo.textContent = quien ? `Bitácora de ${quien}` : 'Bitácora de cuidados'

  const desde = Date.now() - VENTANA_MS
  const pend = estado.pendientes
    .filter((p) => !p.hecho || (p.tHecho ?? p.t) >= desde)
    .sort((a, b) => Number(a.hecho) - Number(b.hecho) || b.t - a.t)
  el.pendientes.innerHTML = pend.map(filaPendiente).join('')
  el.sinPendientes.hidden = pend.length > 0

  const notas = estado.notas.filter((n) => n.t >= desde).sort((a, b) => b.t - a.t)
  el.notas.innerHTML = notas.map(filaNota).join('')
  el.sinNotas.hidden = notas.length > 0

  const abiertos = pend.filter((p) => !p.hecho).length
  el.estado.textContent = `${notas.length} ${notas.length === 1 ? 'nota' : 'notas'} · ${abiertos} ${abiertos === 1 ? 'pendiente' : 'pendientes'}`
  try { deska.setTitle(abiertos ? `Bitácora · ${abiertos} ${abiertos === 1 ? 'pendiente' : 'pendientes'}` : 'Bitácora al día') } catch { /* sin título */ }
  pintarPie()
}

function pintarPie() {
  if (estado.conectado === true) el.agentes.textContent = 'Agentes conectados'
  else el.agentes.textContent = ''
}

const sello = (origen, id) => (origen === 'agente'
  ? `<span class="sello${estado.recientes.has(id) ? ' nuevo' : ''}">agente</span>` : '')

function filaPendiente(p) {
  return `<li class="pendiente${p.hecho ? ' hecho' : ''}">
    <label>
      <input type="checkbox" data-id="${esc(p.id)}" ${p.hecho ? 'checked' : ''}>
      <span class="p-texto">${esc(p.texto)}</span>
    </label>
    <span class="p-lado">${p.quien ? `<span class="quien">${esc(p.quien)}</span>` : ''}${sello(p.origen, p.id)}</span>
  </li>`
}

function filaNota(n) {
  const tipo = TIPOS[n.tipo] ? n.tipo : 'otro'
  return `<li class="fila tipo-${tipo}">
    <time datetime="${new Date(n.t).toISOString()}">${cuando(n.t)}</time>
    <div class="cuerpo">
      <p class="fila-tipo">${TIPOS[tipo]} ${sello(n.origen, n.id)}</p>
      <p class="fila-texto">${esc(n.texto)}</p>
    </div>
  </li>`
}

const fmt = (opts) => new Intl.DateTimeFormat(estado.init?.locale || 'es-MX', opts)
function cuando(t) {
  const d = new Date(t)
  const hoy = new Date()
  const h = fmt({ hour: 'numeric', minute: '2-digit' }).format(d)
  return d.toDateString() === hoy.toDateString() ? h : `ayer ${h}`
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function mostrarNota(texto) {
  el.nota.textContent = texto
  clearTimeout(estado.notaTimer)
  estado.notaTimer = setTimeout(() => { el.nota.textContent = '' }, 5000)
}

// --- controles ---------------------------------------------------------------

function enlazarControles() {
  el.nueva.addEventListener('submit', async (e) => {
    e.preventDefault()
    const texto = limpiar(el.inTexto.value, 200)
    if (!texto) return
    const tipo = el.inTipo.value
    if (tipo === 'pendiente') await agregarPendiente(texto.slice(0, 120), '', 'familia')
    else await agregarNota(tipo, texto, 'familia')
    el.inTexto.value = ''
    el.inTexto.focus()
  })

  el.pendientes.addEventListener('change', (e) => {
    const id = e.target?.dataset?.id
    if (id) cambiarPendiente(id, e.target.checked)
  })

  el.ajustesBtn.addEventListener('click', () => {
    const abrir = el.ajustes.hidden
    el.ajustes.hidden = !abrir
    el.ajustesBtn.setAttribute('aria-expanded', String(abrir))
    if (abrir) { el.inNombre.value = estado.persona; el.inNombre.focus() }
  })

  el.ajustes.addEventListener('submit', async (e) => {
    e.preventDefault()
    estado.persona = limpiar(el.inNombre.value, 30)
    await guardar('persona', estado.persona)
    el.ajustes.hidden = true
    el.ajustesBtn.setAttribute('aria-expanded', 'false')
    pintar()
    mostrarNota('Guardado.')
  })

  el.ejemplo.addEventListener('click', llenarEjemplo)
}

async function llenarEjemplo() {
  const ahora = Date.now()
  const min = 60_000
  estado.persona = estado.persona || 'Rosa'
  estado.notas = [
    ...estado.notas,
    { id: nuevoId(), t: ahora - 190 * min, tipo: 'medicina', texto: 'Tomó su baclofeno de la mañana', origen: 'familia' },
    { id: nuevoId(), t: ahora - 150 * min, tipo: 'comida', texto: 'Comió bien y tomó agua', origen: 'familia' },
    { id: nuevoId(), t: ahora - 40 * min, tipo: 'animo', texto: 'Está de buen humor; pidió ver a Daniela', origen: 'agente' },
  ].slice(-MAX_NOTAS)
  estado.pendientes = [
    ...estado.pendientes,
    { id: nuevoId(), t: ahora - 60 * min, texto: 'Comprar baclofeno', quien: 'Juan', hecho: false, origen: 'familia' },
  ].slice(-MAX_PENDIENTES)
  await Promise.all([guardar('persona', estado.persona), guardar('notas', estado.notas), guardar('pendientes', estado.pendientes)])
  el.ajustes.hidden = true
  el.ajustesBtn.setAttribute('aria-expanded', 'false')
  pintar()
}
