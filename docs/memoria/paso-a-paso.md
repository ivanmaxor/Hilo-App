# Paso a paso: Hilo al siguiente nivel

Actualizado: 2026-12-22. En qué orden se haría, quién toma cada paso y dónde se para a decidir. El detalle, las pruebas y las casillas de cada punto están en [progreso.md](progreso.md) (de ahí salen números como 2.3 o A.1).

**Meta:** que Claude y Codex trabajen en el mismo proyecto, con las mismas reglas y la misma memoria, y que uno revise lo que hace el otro sin salir de Hilo.

**Qué está aprobado hoy:** solo las ideas 52, 53, 54 y 55, que son de @dedalexcr7. **Todo lo demás es propuesta**, también el reparto de la columna "Quién".

## Reglas del camino

- Un paso es un Issue y un PR chico. Si crece, se parte.
- No se empieza un tramo sin que @ivanmaxor cierre la parada anterior.
- Hilo la usan personas todos los días: con cada PR fusionado, todo lo de Claude tiene que seguir igual.
- Al fusionar, el mismo PR marca la casilla en `progreso.md`.

## Tramo 1. Lo que no depende de Codex

| Paso | Qué | Quién | Toca |
|---|---|---|---|
| 1 | Botones de la barra solo con ícono (idea 53) | @dedalexcr7, aprobada | `workspace.tsx` |
| 2 | Un solo botón para el reparto (idea 55) | @dedalexcr7, aprobada | `workspace.tsx` |
| 3 | Pantallas chicas, por piezas (idea 54) | @dedalexcr7, aprobada | `main.tsx`, `sidebar.tsx`, `workspace.tsx` |
| 4 | Varias copias del estado (A.4) | @ivanmaxor | `store.ts` |
| 5 | «Te necesitan» dice si es permiso o pregunta, y primero la que lleva más tiempo (A.1) | @ivanmaxor | `statusMachine.ts`, `controller.ts`, `sidebar.tsx` |

Los pasos 3 y 5 tocan `sidebar.tsx`: el que llegue segundo trae `main` a su rama antes de pedir revisión.

> **Parada 1.** @ivanmaxor responde las [cinco decisiones](progreso.md#lo-que-decide-el-dueño-antes-de-empezar) y confirma el reparto. Los pasos 1 a 3 no esperan esta parada.

## Tramo 2. Un solo contexto, sin tocar la app

| Paso | Qué | Quién | Listo cuando |
|---|---|---|---|
| 6 | `AGENTS.md` como original, `CLAUDE.md` que lo importa y una comprobación en el CI (1.1 y 1.2) | @ivanmaxor | Claude y Codex, en sesiones nuevas, dicen lo mismo sobre en qué va el proyecto |
| 7 | La bitácora dice qué agente trabajó y deja un relevo (1.3) | Los dos | Está en la plantilla de `docs/memoria/README.md` |
| 8 | Contratar un plan y repetir las pruebas con Codex real. El detalle queda en `docs/investigacion/R7-codex.md` (fase 0) | @ivanmaxor | Están respondidos los límites, el teclado y la solo lectura en Windows |
| 9 | Una semana con los dos: Codex en una PowerShell de Hilo, y cinco relevos a mano en cada sentido (1.4) | Quien tenga la cuenta | Hay una lista de lo que el otro agente tuvo que volver a preguntar |

> **Parada 2.** ¿Sirvieron los relevos a mano? Si no, se arregla el texto del relevo antes de programar nada. Si las pruebas del paso 8 fallan, se revisa el tramo 3.

## Tramo 3. Codex como una sesión más

En este orden, porque cada uno se apoya en el anterior:

| Paso | Qué | Depende de |
|---|---|---|
| 10 | Separar lo que es propio de Claude, sin que cambie nada a la vista (2.1) | 1 y 2 |
| 11 | Leer el aviso de estado `OSC 7501`, solo para Codex (2.2) | 10 |
| 12 | Crear una sesión de Codex, elegir qué agentes puede usar cada proyecto, y permisos (2.3, 2.5 y 2.8) | 11 |
| 13 | Dormir, despertar y recuperar al abrir Hilo (2.4) | 12 |
| 14 | Copiar y enviar la última respuesta, con Codex (2.7) | 13 |
| 15 | Lo que queda: PowerShell, uso del plan, atajos, distinguirlos en la lista y aviso de contexto (2.6 y 2.9 a 2.12) | 13 |

- El paso 10 es el más delicado: toca 11 archivos, entre ellos `sessions.ts`, `controller.ts` y `workspace.tsx`. **Mientras esté abierto, nadie más cambia esos archivos.** Por eso las ideas 53 y 55 van antes.
- Las pruebas (2.13) van dentro de cada paso, no al final.
- Quién lo hace se decide en la parada 1. Conviene que los pasos 10 a 13 los lleve una sola persona y la otra los revise.
- Ninguna versión sale con Codex antes del paso 13: una sesión que no se recupera al reabrir es peor que no tenerla.

> **Parada 3.** Un día entero de trabajo con Codex en Hilo, los dos. Después, una versión de prueba (`-rc.1`) y su guía, y el dueño decide si se publica.

## Tramo 4. Que se pasen el trabajo

| Paso | Qué | Quién |
|---|---|---|
| 16 | «Continuar en sesión nueva» con el botón «Enviar relevo» (idea 52), y que el destino pueda ser otro agente (3.1) | @dedalexcr7: la 52 está aprobada; lo de otro agente, no |
| 17 | «Que lo revise el otro»: sesión nueva, en solo lectura y con tope de vueltas (3.2 y 3.3) | Por repartir |
| 18 | Aviso de que el otro cambió archivos (3.4), y ver los mensajes entre sesiones de Claude (3.5) | Por repartir |

La idea 52 se puede adelantar a cualquier momento, salvo mientras el paso 10 esté abierto. Basta con que su código reciba la sesión de destino como dato y no dé por hecho que es de Claude.

> **Parada 4.** Tres reuniones a mano (4.1). Solo se sigue si en dos de las tres aparece un riesgo o una alternativa que no se había visto.

## Tramo 5. Reuniones y más agentes

| Paso | Qué |
|---|---|
| 19 | Sala de reunión en Hilo, con acta (4.2) |
| 20 | Ficha genérica, Gemini con Antigravity y OpenCode para DeepSeek (5.1 a 5.3) |

El 20 no depende del 19: solo necesita los pasos 10 y 11.

## Por dónde parte cada uno

- **@ivanmaxor:** las cinco decisiones de la parada 1.
- **@dedalexcr7:** el paso 1 (idea 53), que ya está aprobado, y leer `progreso.md` para decir qué cambiaría.
