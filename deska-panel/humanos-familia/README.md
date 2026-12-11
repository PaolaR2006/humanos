# HumanOS Familia (panel para Deska)

Panel de la comunidad para Deska. La familia o la cuidadora ve **en vivo** lo que pide una persona que usa HumanOS con su cara (citas, mensajes, pedidos, ayuda) y lo que sus agentes hicieron. Si pide ayuda, llega una **notificación** de Deska y aparece una alerta con el botón «Ya voy».

## Cómo se conecta con la app
- La app de HumanOS publica cada pedido en un canal de [ntfy.sh](https://ntfy.sh) (ver `src/familia.js`).
- El canal se identifica con el **código de familia** (`CODIGO_FAMILIA` en `src/datos.js`).
- El panel lee ese mismo canal. El código se cambia en **Ajustes** dentro del panel.

## Probarlo en Deska
1. Abre Deska → **Marketplace** → **Tuyos** → **Mis paneles** → **Crear un panel**.
2. **Cargar una carpeta** y elige esta carpeta (`humanos-familia`, la que tiene `panel.json`).
3. El panel aparece en tu lienzo. Si no hay actividad, usa **Ver una demostración**.
4. Con la app corriendo (`npm run dev`), pide algo con la cara o con el teclado: aparece en el panel en unos segundos.

## Enviarlo a revisión
En **Mis paneles**, sobre la carpeta cargada, usa **Enviar…**. En las notas del envío explica los permisos:
- `notify`: avisar a la familia cuando la persona pide ayuda o necesita algo.
- `network: ntfy.sh`: leer los pedidos que publica la app de HumanOS de la persona.

Para actualizar: sube `version` en `panel.json` y usa **Actualizar…**.
