# Roadmap

Ideas, no compromisos. Cuando alguien toma una, la pasa a un Issue y se lo asigna. Lo que decide el dueño lleva la etiqueta "decide el dueño".

## Propuestas

- **Codex y otros agentes junto a Claude:** el plan por fases, con lo que ya se probó, está en [progreso.md](progreso.md).
- **Explorador de archivos dentro de Hilo** (pedido del dueño): ver las carpetas del proyecto, abrir o previsualizar imágenes, copiar y pegar archivos, sin salir de la app. Hoy hay un botón que abre la carpeta en el Explorador de Windows (D28).
- **Importar sesiones** de Claude Code que se abrieron fuera de Hilo.
- **Papelera de sesiones:** recuperar una sesión cerrada por error.
- **Línea de tiempo de cambios** en el panel Cambios.

## Descartado, y por qué

- **Chrome con claude.ai dentro de cada proyecto:** sería una segunda conexión a internet (rompe D19), guardaría la sesión de claude.ai dentro de Hilo y gastaría mucha memoria por proyecto. El botón "Copiar respuesta" ya cubre pasar respuestas entre chats.
- **El límite semanal por modelo** (por ejemplo, el de Fable) en el medidor de uso: Claude Code no se lo pasa a la línea de estado, y leerlo de otra forma exigiría el token, que Hilo nunca lee (D25, D29).
