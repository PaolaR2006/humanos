# HumanOS (React)

Control con movimientos de la cara para personas con discapacidad motriz.
La calibración aprende qué movimientos le funcionan a cada persona y los convierte en dos acciones: **avanzar** y **elegir**.

## Cómo correrlo

Necesitas **Node.js** (versión LTS). Para revisar si ya lo tienes, abre Terminal y escribe `node -v`. Si no aparece un número, descárgalo de https://nodejs.org.

```bash
cd ~/Desktop/humanos/humanos-react
npm install        # solo la primera vez
npm run dev
```

Abre en **Chrome** la dirección que aparece (normalmente http://localhost:5173).

> Como es otra dirección, el perfil que guardaste en la versión HTML no se comparte aquí: calibra una vez de nuevo.

**Sin Node (solo para ver la app):** la carpeta `dist/` ya está compilada.
```bash
cd ~/Desktop/humanos/humanos-react/dist
python3 -m http.server 8000
```
y abre http://localhost:8000.

## Flujo de la app

1. **Inicio** → prende la cámara (si falla, ofrece "Seguir con teclado").
2. **Calibración** (si no hay perfil) → prueba de 1 minuto opcional → si falla, el sistema se ajusta solo.
3. **Tus señales** → práctica: 3 veces avanzar, 2 veces elegir.
4. **Intenciones** → menú en piedras (cita, mensaje, pedir algo, pedir ayuda) → listas (¿a quién?, ¿qué le digo?, ¿cuándo?…) → confirmar → los agentes trabajan con pasos visibles → resultado. Cada lista tiene «Regresar».

**Modo técnico** (botón abajo a la izquierda): señales en vivo, métricas, matriz de activación cruzada, validación y descarga de datos.

**Teclado (para probar sin calibrar):** `→` = avanzar, `Enter` = elegir.

**Voz:** botón «Voz: sí/no» abajo a la izquierda (se recuerda). Usa la voz en español más natural del sistema (en Mac, Paulina si está instalada).

## Estructura y quién toca qué

```
src/
  motor/humanos-senales.js   ← Rol A. Visión, calibración, validación, aprendizaje, detección.
  motor/useMotor.jsx         ← Rol A. Conecta el motor con React (useMotor, useMotorEvento, usePerfil).
  pantallas/Inicio.jsx       ← Rol A.
  pantallas/Calibracion.jsx  ← Rol A.
  pantallas/TusSenales.jsx   ← Rol A.
  pantallas/Laboratorio.jsx  ← Rol A (modo técnico).
  pantallas/Intenciones.jsx  ← Rol C. Opciones, confirmación, estados.
  agentes.js                 ← Rol B/C. Hoy es una simulación; aquí se llama al backend de los agentes.
  datos.js                   ← Contactos, frases, doctores, horarios y pedidos (editar para la demo).
  componentes/Piedras.jsx    ← Menú principal en formas orgánicas.
  componentes/ListaTrazo.jsx ← Listas de submenú (contactos, frases…).
  componentes/Icono.jsx      ← Íconos de línea (sin emojis).
  App.jsx                    ← Flujo entre pantallas.
  styles.css                 ← Estilos (papel, tinta, rojo).
```

### Usar el motor en cualquier componente

```jsx
import { useMotor, useMotorEvento } from "../motor/useMotor.jsx";

const motor = useMotor();
useMotorEvento("avanzar", () => { /* siguiente opción */ });
useMotorEvento("elegir",  () => { /* seleccionar */ });
motor.activar(true);   // empieza a escuchar
motor.decir("Listo");  // voz
```

## Ajustes (src/motor/humanos-senales.js → CONFIG)

| Parámetro | Qué hace |
|---|---|
| `segReposo` | Segundos de reposo natural en la calibración (ruido de fondo) |
| `segValidacion` | Duración de la prueba de uso normal |
| `limiteConfusion` | Qué tanto pueden "mezclarse" dos señales antes de descartarlas juntas |
| `enfriamiento` | Pausa tras cada señal para evitar dobles disparos |

## Notas

- La cámara solo funciona en `localhost` o en sitios con HTTPS (por ejemplo, publicado en Vercel).
- La librería de visión (MediaPipe) y el modelo se descargan de internet al iniciar.
- Los datos de la cara se procesan en el navegador; no se envía video a ningún servidor.
