# 2026-11-30 · @ivanmaxor · Ícono del perfil gigante, y 1.4.3

- **Qué se hizo:** el dueño mandó una captura: al pasar el cursor por una sesión sin notas, su ícono del perfil salía como un cuadro de 48 px, encima de las filas vecinas. Era la clase `empty` del botón, que ya era la de la pantalla vacía (`padding: 24px`). Ahora se llama `no-notes`. Versión 1.4.3 con eso.
- **Commits / PR:** el PR de esta rama.
- **Probado:** `perfil.spec.ts` mide el botón (48 px sin el arreglo, 20 con él). La suite completa, en el CI del PR.
- **Sin verificar:** nada más.
- **Queda pendiente:** las ideas 52 a 55 (de @dedalexcr7), la guía #54.
