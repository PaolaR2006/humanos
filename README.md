# HumanOS

**Tu cuerpo, tu control.** HumanOS deja que una persona con discapacidad motriz pida cosas a un equipo de agentes de IA usando solo los movimientos de la cara que le funcionan, y recibe el resultado terminado: una cita agendada, un mensaje enviado, un aviso a su cuidadora.

Proyecto para el hackathon **"Agentes para todos"**.

---

## El problema

Las herramientas de accesibilidad suelen estar pensadas para *una* discapacidad: un control con la mirada, un botón de soplido, un interruptor. Pero cada cuerpo es distinto, y cambia con el tiempo. Alguien con ELA puede girar la cabeza este mes y el siguiente solo parpadear.

Y aunque la persona logre manejar la computadora, todavía tiene que hacer el trámite completo ella misma: buscar el teléfono, llamar, esperar, explicar.

## Qué hace HumanOS

1. **Aprende tu cuerpo (≈ 1.5 min).** Te pide algunos movimientos (cejas, ojos, boca, cabeza) y mide cuáles puedes hacer de forma confiable. Elige los dos mejores **para ti**: uno para *avanzar* y otro para *elegir*.
2. **Se pone a prueba.** Te pide usar la computadora un minuto como siempre y revisa que ninguna señal se active sola. Si alguna falla, **aprende del error**: ajusta los umbrales o cambia de movimiento, y te pide probar otra vez.
3. **Con esos dos movimientos pides lo que necesitas.** Hacer una cita, mandar un mensaje, pedir algo o pedir ayuda.
4. **Los agentes hacen el trabajo completo.** Redactan el mensaje y lo envían, llaman al consultorio y negocian el horario, guardan la cita en tu calendario. Tú ves cada paso en pantalla.

## La parte de ciencia de datos

La calibración es un pequeño modelo personalizado por usuario:

| Métrica | Qué mide |
|---|---|
| **Acierto** | En cuántas repeticiones lograste la señal |
| **Margen** | Qué tan separada está la señal del "ruido" de tu cara en reposo |
| **Falsos positivos / min** | Cuántas veces se activaría sola |
| **Latencia** | Qué tan rápido reaccionas |
| **Activación cruzada** | Si al hacer un movimiento se activa otro sin querer (por ejemplo, abrir la boca y sonreír) |

- Se usa el **nivel sostenido** de cada señal, no el valor instantáneo: así un parpadeo normal no se confunde con un parpadeo largo intencional.
- Los dos movimientos elegidos tienen el mejor puntaje **y no se confunden entre sí**.
- La **validación** usa datos nuevos (un minuto de uso real), como el conjunto de prueba de un modelo. Si falla, esos datos se suman como ruido de fondo y el perfil se recalcula.

En nuestras pruebas, la primera calibración eligió girar la cabeza a ambos lados. En la validación, el giro a la derecha se activó solo una vez (la persona volteó sin querer); el sistema lo reemplazó por *abrir la boca* y la segunda prueba dio **0 activaciones accidentales en 61 s**.

## Privacidad

El video de la cámara **se procesa en el navegador** y no se envía a ningún servidor. Solo se guardan números (las métricas de calibración) en el propio navegador.

## Estado del proyecto

| Parte | Estado |
|---|---|
| Detección de señales, calibración, validación y aprendizaje | ✅ Funciona |
| Interfaz: calibración guiada, práctica, menú y submenús | ✅ Funciona |
| Agentes (llamadas, mensajes, calendario) | 🚧 En integración; hoy la interfaz usa una simulación |

## Probarlo

Requisitos: [Node.js](https://nodejs.org) (versión LTS) y Chrome.

```bash
git clone https://github.com/PaolaR2006/humanos.git
cd humanos
npm install
npm run dev
```

Abre en Chrome la dirección que aparece (normalmente http://localhost:5173) y da permiso a la cámara.

- **Sin cámara:** en la pantalla de inicio, si la cámara falla, elige "Seguir con teclado": `→` = avanzar, `Enter` = elegir.
- **Modo técnico:** botón abajo a la izquierda. Muestra las señales en vivo, las métricas, la matriz de activación cruzada y permite descargar los datos.

> La cámara solo funciona en `localhost` o en sitios con HTTPS.

## Tecnología

- **React + Vite**
- **MediaPipe Face Landmarker**: detección de la cara y de 52 expresiones faciales en el navegador
- **Web Speech API**: instrucciones en voz alta
- **Agentes de IA y voz telefónica**: en integración

## Estructura

```
src/
  motor/humanos-senales.js   Detección, calibración, validación, aprendizaje
  motor/useMotor.jsx         Conexión del motor con React
  pantallas/                 Inicio, Calibración, Práctica, Intenciones, Modo técnico
  componentes/               Piedras (menú), Lista con trazo (submenús), Íconos
  agentes.js                 Conexión con los agentes (hoy simulada)
  datos.js                   Contactos, frases, doctores y horarios de la demo
```

Los parámetros de la calibración (duración del reposo, de la validación, límites) están en `CONFIG`, dentro de `src/motor/humanos-senales.js`.

## Equipo

Hecho en tres días por tres estudiantes de ciencia de datos.
