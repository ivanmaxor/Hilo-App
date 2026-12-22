# 2026-12-22 · @ivanmaxor · Codex y otros agentes: investigación y plan

- **Qué se hizo:** pedido del dueño: ver qué hacen Orca y los demás gestores, y cómo sumar Codex para que comparta el contexto con Claude, se revisen entre ellos y haya reuniones de proyecto. Salió [progreso.md](../progreso.md), un plan por fases con casillas, y [paso-a-paso.md](../paso-a-paso.md), con el orden, el reparto propuesto y las paradas. No se tocó código.
- **Commits / PR:** la rama `docs/progreso-agentes`.
- **Probado:** en Windows 11, con la terminal de Hilo. Claude Code 2.1.355 real (dos mensajes con haiku) y Codex 0.179.0 real, sin cuenta y contra un modelo falso local: estado, permiso, id, retomar, duplicar, última respuesta y qué archivos del proyecto lee. Codex se borró al terminar.
- **Sin verificar:** Codex con cuenta y modelos reales, teclado español, y el aviso de estado de Claude con hooks propios, subagentes y varias sesiones a la vez.
- **Queda pendiente:** las cinco decisiones del dueño que abren `progreso.md`. Las ideas 52 a 55 (de @dedalexcr7, ya aprobadas) son los pasos 1, 2, 3 y 16. La guía #54 sigue igual.
