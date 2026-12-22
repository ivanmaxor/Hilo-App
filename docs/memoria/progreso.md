# Progreso: Claude, Codex y otros agentes en Hilo

Actualizado: 2026-12-22. Lo que podríamos sumar, en qué orden y en qué va. **Son propuestas: de aquí solo está aprobada la idea 52 (en 3.1).** El orden, quién hace qué y dónde se para están en [paso-a-paso.md](paso-a-paso.md). Las demás ideas del proyecto siguen en [roadmap.md](roadmap.md).

**Cómo se usa.** Cuando el dueño aprueba algo, se abre su Issue y aquí se anota el número. `[ ]` es pendiente y `[x]` es hecho. El tamaño dice cuánto código toca, no cuánto demora: **chico** (uno o dos archivos), **mediano** (varias partes y sus pruebas) o **grande** (cambia cómo está armada la app). Los números de idea son los de la lista del 23-nov, que tienen los dos.

## En una mirada

| Fase | Qué se gana | En qué va |
|---|---|---|
| [0. Preparar](#fase-0-preparar) | Saber que funciona antes de pagar | Lo técnico está probado; falta la cuenta |
| [1. Un solo contexto](#fase-1-un-solo-contexto-sin-tocar-la-app) | Claude y Codex leen las mismas reglas y la misma memoria, y se prueban juntos sin programar | Por aprobar |
| [2. Codex como una sesión más](#fase-2-codex-como-una-sesión-más) | Abrirlo, ver su estado, dormirlo y retomarlo igual que a Claude | Por aprobar |
| [3. Que se pasen el trabajo](#fase-3-que-se-pasen-el-trabajo) | Uno construye y el otro revisa; tú decides qué pasa de uno a otro | Por aprobar |
| [4. Reuniones de proyecto](#fase-4-reuniones-de-proyecto) | Una pregunta, varias propuestas, una decisión y un acta | Primero, tres a mano |
| [5. Más agentes](#fase-5-más-agentes) | Gemini, DeepSeek y otros | Después de la 2 |
| [Aparte](#aparte-mejoras-que-no-dependen-de-codex) | Mejoras que sirven aunque nunca haya Codex | Se toman cuando se quiera |

## Lo que decide el dueño antes de empezar

1. **¿Hilo se abre a otros agentes?** Hoy se presenta como gestor de Claude Code. *Recomendado: sí, con Codex primero, y que no aparezca nada de Codex si no está instalado.* Sería la D40.
2. **¿Cuántos planes de ChatGPT?** El más barato que incluye Codex en la terminal es [Plus, USD 20 al mes](https://learn.chatgpt.com/docs/pricing.md), y los términos prohíben compartir una cuenta. *Recomendado: partir con uno, el de quien haga la fase 2, y sumar el otro cuando funcione.*
3. **¿`AGENTS.md` pasa a ser el archivo principal de instrucciones?** Cambia cómo trabajan los dos. *Recomendado: sí (1.1).* La opción más chica es dejar `CLAUDE.md` como está y que `AGENTS.md` solo mande a leerlo; depende de que Codex obedezca esa orden cada vez.
4. **¿Qué va antes, la fase 2 o las ideas 52 a 55?** *Recomendado: la 52 («Enviar relevo») puede ir ya, si se diseña para que el destino sea cualquier agente. Es la mitad de la fase 3.*
5. **¿Hilo puede mirar los nombres de archivo de las conversaciones de Codex?** Hace falta para completar el id (2.4). *Recomendado: sí, solo la carpeta `sessions`, nunca el archivo de credenciales, y abriendo una conversación solo cuando la persona pide su última respuesta, como en D26.*

## Lo que ya se probó

El 22-dic-2026, en Windows 11 y con la misma terminal que usa Hilo. Codex 0.179.0 corrió **sin cuenta**, contra un modelo falso en el mismo PC y con su configuración en una carpeta temporal.

| Qué necesita Hilo | Cómo lo da Codex | ¿Funcionó? |
|---|---|---|
| Saber si trabaja, terminó o espera | Lo avisa solo por la terminal, con una secuencia llamada `OSC 7501`: `working`, `done`, `blocked`, `idle` | Sí |
| Saber qué espera | `kind=permission` o `kind=question` en el mismo aviso, sin el texto | Permiso, sí. Pregunta, sin probar |
| El id de la conversación | No se puede elegir al crearla. Sale en el título si se pide `thread-id`, cortado a 29 caracteres, y se completa con el nombre del archivo guardado | Sí |
| Retomarla y duplicarla | `codex resume <id>` y `codex fork <id>` | Sí |
| Copiar la última respuesta | Campo `last_agent_message` del último `task_complete` del archivo | Sí |
| Pegar sin enviar | Igual que en Claude | Sí |
| No tocar su configuración global | Todo va en las opciones al abrirlo | Sí |
| El uso del plan | En el título, o con `codex app-server` | Falta la cuenta |

Así se abrió:

```
codex.exe --no-daemon --no-alt-screen -c tui.terminal_title=["activity","run-state","thread-id"] -c check_for_update_on_startup=false
```

**Cuidado con esto:**

- La pantalla de inicio de sesión no avisa nada. "Sin señal" significa que está abriendo o que falta entrar con la cuenta.
- Una sesión sin mensajes no deja archivo, así que no se puede retomar. Con Claude pasa lo mismo.
- OpenAI marcó `-c` como obsoleto. Si lo quitan, la alternativa es un perfil dentro de `~/.codex`, y eso habría que decidirlo.
- Codex saca versiones cada pocos días, y varias de estas señales están en su código pero no en su documentación. Hilo tiene que seguir funcionando si falta una.
- Codex también tiene un aviso para el id (`OSC 7577`), pero su código lo apaga en Windows.

## Fase 0. Preparar

- [x] Comprobar que el aviso de estado atraviesa la terminal de Hilo, con Claude y con Codex reales.
- [x] Comprobar sin cuenta que Codex se abre, se retoma, se duplica y se le puede leer la última respuesta.
- [ ] Contratar ChatGPT Plus y apagar en sus ajustes el uso de los datos para entrenar. *(dueño)*
- [ ] Con la cuenta, repetir la prueba con modelos reales: límites del plan, una pregunta de Codex, AltGr y Shift+Enter, cambio de tamaño con una conversación larga y su modo de solo lectura en Windows.
- [ ] Pasar el detalle técnico a `docs/investigacion/R7-codex.md`.

## Fase 1. Un solo contexto, sin tocar la app

- [ ] **1.1 `AGENTS.md` como original** (chico; cambia `CLAUDE.md`). Ahí van las reglas comunes, los comandos, los límites y la orden de leer `estado.md` y `aprendizajes.md` al empezar. `CLAUDE.md` queda corto: importa `AGENTS.md` y la memoria, y suma lo que es solo de Claude. Es así porque Codex no lee `CLAUDE.md` ni sigue las líneas `@archivo` (probado), y [Claude solo lee `AGENTS.md` por su cuenta si no hay `CLAUDE.md`](https://code.claude.com/docs/en/memory.md).
- [ ] **1.2 Una comprobación en el CI** (chico) que falle si `CLAUDE.md` deja de importar `AGENTS.md` o si este crece demasiado. [Otro equipo de dos](https://hackernoon.com/how-i-run-two-ai-coding-agents-on-one-codebase) tenía dos copias y se separaron sin que nadie lo notara.
- [ ] **1.3 La bitácora dice qué agente trabajó** (chico) y deja un relevo de media página: objetivo, qué se hizo, archivos, última prueba, decisiones, límites, dudas y siguiente paso.
- [ ] **1.4 Trabajar una semana con los dos.** Codex ya se puede abrir en una sesión de PowerShell de Hilo; solo le falta mostrar su estado. Hacer cinco relevos en cada sentido, copiando a mano, y anotar qué tuvo que volver a preguntar el que recibe. *Si a mano no sirve, el botón de la fase 3 tampoco servirá.*
- [ ] **1.5 Una regla mientras tanto:** en la misma carpeta, uno escribe y el otro solo lee. Si escriben los dos, cada uno en su copia del repo (idea 3; Claude trae `--worktree`).

**Está lista cuando** Claude y Codex, en sesiones nuevas, contestan lo mismo a "¿en qué va el proyecto y qué no se puede hacer?".

## Fase 2. Codex como una sesión más

- [ ] **2.1 Separar lo que es propio de Claude** (mediano). Hoy, 38 comparaciones en 11 archivos preguntan si la sesión es de Claude o de PowerShell. Pasan a una ficha por agente: cómo se encuentra el programa, cómo se abre y se retoma, qué señales da y dónde queda su última respuesta. No cambia nada a la vista, y cada agente que venga después cuesta mucho menos.
- [ ] **2.2 Leer el aviso de estado** (mediano; D2, idea 46). En el proceso principal, junto al lector de títulos. Los avisos llevan un `id` y se guardan por separado (la confianza de la carpeta llega con uno propio). Lo estrena Codex; Claude sigue igual.
- [ ] **2.3 Crear una sesión de Codex** (mediano; D22, D31). Botón, atajo y menú. Con `--no-daemon`: sin eso, todas las sesiones comparten un servicio de fondo y heredan variables de otra.
- [ ] **2.4 Dormir, despertar y recuperar al abrir Hilo** (mediano; D9). El id se sigue leyendo siempre, porque cambia con `/new`, `/fork` y `/resume`.
- [ ] **2.5 Qué agentes puede usar cada proyecto** (mediano). Abrir Codex en un proyecto es compartir ese código con otra empresa. Un proyecto con datos sensibles queda solo con los aprobados.
- [ ] **2.6 Reconocer Codex dentro de una PowerShell** (chico; D30), como ya pasa con Claude.
- [ ] **2.7 «Copiar respuesta» y «Enviar su última respuesta a…»** con Codex de origen y de destino (chico; D26).
- [ ] **2.8 Permisos** (chico; D8, D17). Interruptor propio para saltárselos, apagado de fábrica. Y una sesión de **solo lectura** para revisar: en Codex la impone el sistema, no la buena voluntad del modelo.
- [ ] **2.9 El uso del plan de Codex en la barra lateral** (mediano; D25, D29). *Recomendado: leerlo del título, que no abre nada nuevo.* `codex app-server` da más datos, pero es otro proceso que se conecta a OpenAI: decide el dueño.
- [ ] **2.10 Atajos** (chico; R4). Hay un choque: `Ctrl+Shift+Z` duerme la sesión en Hilo y es rehacer en Codex.
- [ ] **2.11 Distinguir a Claude de Codex en la lista** (chico). Sin logos hasta revisar las reglas de marca de cada empresa.
- [ ] **2.12 Avisar si a un proyecto le falta el contexto común** (mediano). Hilo mira si tiene `AGENTS.md`, `CLAUDE.md` o los dos sin conectar, y ofrece pegar en la sesión un encargo para ordenarlos. Lo escribe el agente, no Hilo.
- [ ] **2.13 Pruebas** (mediano). Grabaciones reales, como las de Claude, y e2e con Codex real contra un modelo falso: corren sin cuenta y sin gasto, también en el CI.

**Está lista cuando** se puede trabajar un día con Codex en Hilo, cerrar la app y encontrar todo como quedó.

## Fase 3. Que se pasen el trabajo

- [ ] **3.1 «Enviar relevo» a otro agente** (mediano; idea 52). Lo escribe el agente que hizo el trabajo, Hilo le suma la rama, los archivos y los commits, tú lo revisas y queda pegado en la otra sesión sin Enter.
- [ ] **3.2 «Que lo revise el otro»** (mediano; idea 27). Abre una sesión nueva del otro agente, en solo lectura, con el objetivo y los cambios, sin el razonamiento de quien los hizo. Tú eliges qué hallazgos vuelven. Una vuelta de corrección, otra para comprobarla, y ahí se detiene.
- [ ] **3.3 Textos listos** (chico; idea 17): "revisa este cambio", "critica este plan", "propón tu versión".
- [ ] **3.4 Aviso de que el otro cambió archivos** desde tu último turno (mediano). Lo ves tú y decides si se lo cuentas.
- [ ] **3.5 Ver los mensajes que las sesiones de Claude se mandan solas** (mediano; idea 49). [Vienen encendidos en Windows desde la 2.1.234](https://code.claude.com/docs/en/cross-session-messaging.md): una sesión puede abrirle un turno a otra sin que lo notes.

**Por qué con tope y contigo en medio.** Una segunda mirada suma: una revisión propia más una de otra empresa encontró [56,7 % de los errores plantados, contra 42,7 % con dos propias](https://arxiv.org/html/2610.01471v2), aunque el estudio no separa si fue por ser de otra empresa o por ser buen revisor. Discutir más no suma: en [otro estudio](https://arxiv.org/abs/2609.26145), una ronda de debate subió el acuerdo de 39,5 % a 95,2 % y el acierto casi no se movió.

## Fase 4. Reuniones de proyecto

- [ ] **4.1 Tres reuniones a mano, sin programar nada.** Una pregunta pendiente de verdad; el mismo texto a cada agente, sin que se vean; una ronda de crítica sin decir de quién es cada propuesta; decides tú y uno redacta el acta. *Se sigue solo si en dos de las tres aparece un riesgo o una alternativa que no tenías.*
- [ ] **4.2 Sala de reunión en Hilo** (grande). Lo mismo, con el gasto a la vista antes de empezar, tope de dos rondas, todos en solo lectura, botón de detener y acta en Markdown.
- [ ] **4.3 Voz** (mediano), después y solo si la sala se usa. Hay modelos locales y gratis para dictar y para leer en voz alta.

**Google Meet queda fuera de Hilo.** Se puede, pero con un bot de otro servicio que recibe el audio, y [Google apaga su conexión oficial el 15-ene-2027](https://developers.google.com/workspace/meet/release-notes). Para reunirse a distancia basta compartir pantalla con la sala abierta. Si se prueba un bot, que sea con un proyecto de juguete y avisando a todos.

## Fase 5. Más agentes

- [ ] **5.1 Ficha genérica** (chico, después de 2.1 y 2.2) para cualquier programa que use el mismo aviso de estado. Sin retomar.
- [ ] **5.2 Gemini, con Antigravity CLI** (mediano). Es la que reemplazó a Gemini CLI para cuentas personales. Retoma por id y usa el mismo aviso.
- [ ] **5.3 OpenCode** (mediano): una sola entrada para DeepSeek, GLM, Kimi y Qwen, en vez de una por empresa. Ojo: DeepSeek [declara que guarda los datos en China y los usa para entrenar](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html).

## Aparte: mejoras que no dependen de Codex

| | Mejora | Qué cambia | Tamaño | Relación |
|---|---|---|---|---|
| A.1 | «Te necesitan» dice si es un permiso o una pregunta | Y pone primero la que lleva más tiempo. Hilo ya recibe las dos cosas por separado, pero las junta | Chico | Idea 33 |
| A.2 | Y muestra qué pide exactamente | "Aprobar Write: …". Exige que Claude use el aviso de estado nuevo | Mediano | Idea 46, D2 |
| A.3 | Contestar una pregunta desde esa lista | Sin entrar a la sesión. Un permiso nunca se aprueba a ciegas | Mediano | Después de A.2 |
| A.4 | Varias copias del estado | Hoy hay una sola `.bak` | Chico | |
| A.5 | Papelera de sesiones | Recuperar una cerrada por error | Chico | Idea 22 |
| A.6 | Duplicar una conversación | Probar otro camino sin perder el actual (`--fork-session`) | Chico | Idea 7 |
| A.7 | Memoria por sesión | Y un aviso antes de abrir otra si el PC va justo | Mediano | Idea 31 |
| A.8 | Aviso de silencio | Una sesión "trabajando" que lleva mucho sin escribir nada | Chico | |
| A.9 | Plantillas de equipo | Abre Claude, Codex y una PowerShell en su lugar, con el primer mensaje escrito y sin enviar | Mediano | Ideas 14 y 47 |
| A.10 | Buscar en todas las sesiones | Encontrar dónde se habló de algo | Mediano | Idea 34 |
| A.11 | El mismo texto a varias sesiones | Las eliges tú; no cuentan las que esperan un permiso | Mediano | Idea 38 |
| A.12 | Seguir una sesión en el móvil | Con Remote Control, de Claude. La conversación queda en los servidores de Anthropic mientras está conectado | Chico | Idea 45, decide el dueño |

**Cuidado con A.2.** Claude solo da ese aviso si la terminal le contesta que lo entiende, y desde ese momento **deja de poner el ✳ en el título**, que es lo que Hilo lee hoy. Las dos cosas se cambian juntas, detrás de un interruptor y comparándolas un tiempo.

Siguen abiertos el explorador de archivos (#5) y el campo de texto propio (#11).

## Descartado por ahora, y por qué

- **Un agente jefe que dirige a los demás, y los "enjambres".** En [una prueba pública](https://www.dolthub.com/blog/2026-01-15-a-day-in-gas-town/), unos 100 USD en una hora y un cambio fusionado solo con las pruebas fallando.
- **Que discutan hasta ponerse de acuerdo.** Se ponen de acuerdo rápido sin acertar más (fase 3).
- **Escribir hooks o ajustes en `~/.codex`.** Es configuración global, y no hace falta.
- **Servidor, web o app móvil propios.** Rompe la regla de la única conexión (D19).
- **Cambiar entre cuentas o juntar planes.** Toca credenciales.
- **`codex mcp-server`**, porque [OpenAI lo eliminó](https://learn.chatgpt.com/docs/mcp-server.md), y **`codex app-server` como base**, porque es experimental.
- **Cambiar la terminal por un chat propio** (protocolo ACP). Se perdería la terminal real de cada agente, que es lo que hace a Hilo.
- **Claude Code con modelos de otras empresas.** Anthropic no le da soporte.

## De dónde salen las ideas

| App | Qué es | Qué vale la pena mirar |
|---|---|---|
| [Orca](https://github.com/stablyai/orca) | La más grande: gratis, con versión para Windows y más de 30 agentes | Historial con búsqueda y bandeja de pendientes. No copiar: se salta los permisos de fábrica y escribe en la configuración de Codex |
| [Agentrium](https://github.com/talayash/agentrium) | La más parecida a Hilo: terminales reales en Windows | "Continuar con otro agente", con un informe que la persona edita y envía |
| [herdr](https://github.com/herdrdev/herdr) | Gestor dentro de la terminal, con Claude y Codex en Windows | Copias con fecha del estado y cómo retoma Codex |
| [agentchattr](https://github.com/bcurts/agentchattr) y [Frenemy](https://github.com/noblehacks/frenemy) | Claude y Codex conversando | Turnos con tope y la persona como moderadora |
| [The Pair](https://github.com/timwuhaotian/the-pair) | Uno planea y revisa, el otro escribe | El revisor en solo lectura |

La investigación completa la tiene el dueño, fuera del repo.

## Sin verificar

- Codex con cuenta y modelos reales: límites, preguntas, teclado español y solo lectura en Windows.
- Si el aviso de "terminó" de Claude llega antes o después de los hooks Stop de la persona, y qué hace con subagentes en segundo plano (D24).
- Si Claude alcanza a recibir la respuesta cuando se despiertan muchas sesiones a la vez: espera unos dos segundos.
- Antigravity CLI, OpenCode y las apps de la tabla: solo se leyó lo que publican.
- Los tamaños son una estimación leyendo el código, no un diseño.
