# R7 - Señales reales de Codex CLI 0.179.0 en un pty propio (Windows)

Fecha: 2026-12-21. Windows 11, node-pty con el backend `dll` (ConPTY propio), `@xterm/headless` para la pantalla, 120x30. Modelo de las pruebas: `gpt-6-luna`, esfuerzo bajo. Herramienta: `tools/record.js` (la de R2). Idea 56 de la lista.

Niveles de evidencia, como en R2:
- **[E]** observado en una grabación o ejecución.
- **[A]** leído en la ayuda del propio `codex.exe`.
- **[I]** inferencia sin observación directa.

Todo se probó con `CODEX_HOME` apuntando a una carpeta aparte, con su propio login: no se tocó `~/.codex`. La grabación reducida (solo OSC 0 y 7501, sin pantalla ni rutas) está en `fixtures/codex-turno-osc.jsonl`.

## 1. Instalación y proceso

- `npm install @openai/codex` en una carpeta local: **486 MB** en disco, de los que `codex.exe` son 406 MB [E]. Es un binario nativo de Windows: **no hace falta WSL** [E].
- La TUI corre dentro del pty de Hilo con ConPTY `dll`, sin respuestas especiales al terminal [E].
- **Servidor compartido:** sin opciones, la primera sesión arranca un servidor en segundo plano (3 procesos `codex.exe` en el árbol) que **sobrevive a la sesión**: al matar la sesión quedaron vivos 2 hijos [E]; al cerrar todas y la app seguía un rato y luego se cerraba solo [E]. **`--no-daemon` lo evita: queda 1 solo proceso** [E, 2026-12-22, Codex 0.179.0; lo recomendaba el plan de @ivanmaxor, PR #66]. Hilo lo pasa siempre, así que todo cae con el árbol de la sesión.
- RAM [E]: **sin** `--no-daemon`, medida con working set privado, 1 sesión 99 MB y 3 sesiones 142 MB (≈16 MB por sesión más ~85-90 MB del servidor compartido). **Con** `--no-daemon`, un solo proceso de unos 142 MB (working set del grabador, no es la misma medida). **Hipótesis [I]:** con una sesión por servidor la RAM crece con cada sesión; falta medir 3 sesiones con `--no-daemon`.
- **Pantalla alterna** [E]: por defecto Codex usa `?1049h` (sin historial: la rueda y la barra de Hilo no la desplazan, D31). **`--no-alt-screen` la quita** y lo que sale queda en el historial de xterm. Hilo lo pasa siempre.

## 2. El estado: OSC 7501

Codex **anuncia su estado por sí solo**, sin que nadie pregunte [E]:

```
OSC 7501 ; state=<estado> [: app=codex] [: kind=<tipo>] [: id=<id>]  BEL
```

Los cinco estados vistos:

| Estado | Cuándo |
|---|---|
| `idle` | Listo para recibir un mensaje. Sale al arrancar y después de `done`. |
| `working` | Trabajando un turno. |
| `done` | Acabó el turno. Llega **antes** del `idle` que lo sigue. |
| `blocked` | Espera a la persona. Con `kind=permission` (visto al revisar hooks al arrancar, `id=startup/hooks`, y al pedir un permiso a mitad de turno). |
| `clear` | Quita un bloqueo anunciado antes (`clear:id=…`). También sale suelto al cerrar. |

Un turno real, en orden: `blocked(startup/hooks)`, `clear`, `idle`, `working`, `done`, `idle`, `clear`.

- Esc mientras trabaja: pasa a `idle` **sin** `done` [E].
- **Claude Code usa el mismo número al revés:** lo *consulta* (`OSC 7501;?`) y Hilo no responde (R2, idea 46). Codex lo *emite*.
- El título (OSC 0) también cambia: `trabajo` en reposo y `<spinner braille> <texto del mensaje> | <carpeta>` mientras trabaja [E]. **Lleva el texto que escribió la persona**: no usarlo en avisos ni nombres. Hilo no lo necesita para Codex.
- Modos DEC pedidos: 1004, 1006, 1007, 1049 (pantalla alternativa), 2004, 2026, 25, 9001 [E]. En la 1049 la rueda del ratón la maneja Codex, no el historial de Hilo (D31) [I].

## 3. Reanudar y sesiones

- `codex resume <id|nombre>`, `--last`, `fork`, `queue`, `archive`, `delete` [A].
- **Reanudar funciona** [E]: `codex exec resume <uuid>` recordó el mensaje anterior y siguió escribiendo en el **mismo** archivo `rollout-<fecha>-<uuid>.jsonl` (99 a 130 KB, sin archivo nuevo).
- Sesiones en `$CODEX_HOME/sessions/AAAA/MM/DD/rollout-<fecha>-<uuid>.jsonl`, más `session_index.jsonl` [E]. Cada rollout pesa unos 94-100 KB aun con un mensaje de una palabra (lleva las instrucciones base). La primera línea trae ids de cuenta: **no copiar ni registrar su contenido**.
- El prototipo de Hilo **no reanuda**: al despertar una sesión de Codex empieza de cero.

## 4. Hooks (no usados por el prototipo)

- `hooks.json` en `CODEX_HOME`; se disparan `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PermissionRequest`, `Stop` y `SessionEnd` [E]. Traen `session_id`, `transcript_path` y `cwd`; `Stop` añade `last_assistant_message` [E].
- **Exigen confianza.** Un hook nuevo o cambiado no corre hasta que la persona lo acepta: en la TUI sale «Hooks need review», y lo aceptado queda en `config.toml` como `[hooks.state.'<ruta>:<evento>:0:0'] trusted_hash = "sha256:…"` [E]. `--dangerously-bypass-hook-trust` existe [A]; no se usa.
- `-c clave=valor` aparece como «Deprecated» [A]. No se comprobó si aún sirve para hooks.
- Pasar hooks solo a las sesiones de Hilo exigiría un `CODEX_HOME` propio (login aparte, sesiones que una terminal normal no vería). Escribir en `~/.codex` queda descartado por las reglas. Por eso el prototipo usa solo OSC 7501.

## 5. Sandbox y permisos

- En Windows, `-s workspace-write` sin configurar dijo que el espacio era de solo lectura. Con `windows.sandbox="unelevated"` pudo escribir [E]. Sin esa configuración, pide permiso para cada escritura.
- La pantalla de aprobación ofrece `1. Yes, proceed (y)`, `2. Yes, and don't ask again… (p)` y `3. No, and tell Codex what to do differently (esc)`; Esc cancela y la sesión vuelve a «Lista» o «Terminó» (la prueba acepta cualquiera de los dos; no distinguí cuál) [E]. Hilo no responde estas preguntas por la persona.
- `codex doctor` avisa de que Microsoft Defender puede interferir [E].

## 6. Teclas: salto de línea

En la caja de Codex, probado con la terminal de `record.js` [E]: `ESC CR` (Alt+Enter) y `CSI 13;2 u` (Shift+Enter del teclado extendido) insertan un salto de línea; un LF suelto no. **En Hilo, un Shift+Enter común puede enviar el mensaje:** si se pulsa justo al arrancar, xterm manda un Enter y Codex lo toma como envío. En `codex-real.spec.ts` pasó 3 veces de unas 21 corridas sin tratar a Codex como Claude (dos con la pantalla capturada: «Working», lo escrito después en la caja y el título con el primer texto) [E]. Con `ESC CR`, como a Claude, pasaron 20 de 20 [E]. Por eso Hilo manda `ESC CR` también a Codex. Que la causa sea que Codex activa el teclado extendido un instante después de arrancar es hipótesis [I]: no lo medí.

## 7. Lo que no se verificó

- Reanudar **desde Hilo** (el prototipo no lo implementa).
- Si `-c` sirve aún para hooks; el contenido de la línea de estado de Codex (`tui_extensions_statusline`).
- Más de 3 sesiones a la vez, y el servidor compartido con otras herramientas de la persona.
- El pegado de varias líneas en Codex (pide `?2004`, bracketed paste, al arrancar [E]; no lo probé).
- Qué pasa si una versión futura cambia o quita OSC 7501: la sesión quedaría en «Arrancando» hasta el temporizador de arranque.
