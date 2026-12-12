# HumanOS Bitácora · panel para Deska

La bitácora de cuidados de quien usa HumanOS: medicinas, comidas, citas, ánimo y los pendientes de la familia. La familia anota a mano, y **los agentes de Deska también pueden anotar y consultar** con las acciones del panel (MCP del panel).

Acompaña a [HumanOS Familia](../humanos-familia), que muestra en vivo lo que la persona pide con su cara. Son dos paneles porque Deska no permite que un panel con acciones para agentes use internet, y HumanOS Familia necesita internet para recibir los pedidos.

## Acciones para agentes

| Acción | Tipo | Qué hace |
|---|---|---|
| `anotar` | escribir | Anota algo del cuidado: `{ "texto", "tipo": medicina · comida · cita · animo · otro }` |
| `agregar_pendiente` | escribir | Agrega un pendiente para la familia: `{ "texto", "quien"? }` |
| `completar_pendiente` | escribir | Marca como hecho el primer pendiente que contiene `texto` |
| `leer_bitacora` | leer | Devuelve la persona, las notas de las últimas 48 h y los pendientes |

Dex usa las acciones de escribir, por ejemplo: «Dex, anota en la bitácora que Rosa ya tomó su medicina». Las tareas de agentes también pueden leer, por ejemplo: «lee la bitácora y prepara un resumen para la cita con la Dra. Vargas».

## Instalar

En Deska: Marketplace → My panels → Create a panel → Load a folder → `deska-panel/humanos-bitacora`. Al instalarlo, deja encendido «Tus agentes pueden usar el MCP de este panel».

## Privacidad

No usa internet. Todo se guarda en `deska.storage`, en la computadora.
