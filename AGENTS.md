<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Reglas permanentes de PokeLector

- Trabajar solo en la fase autorizada; no avanzar automáticamente. Registrar progreso, decisiones, comprobaciones, bloqueos y pendientes en `docs/FRONTEND_PROGRESS.md`.
- Inspeccionar únicamente los archivos pertinentes. Reutilizar arquitectura, componentes, estilos y dependencias; hacer cambios pequeños y revisables, sin refactorizaciones masivas, sobreingeniería ni dependencias innecesarias.
- Priorizar estabilidad, rendimiento y UX en PC/móvil; conservar todas las funcionalidades, el español y la identidad visual azul/dorada de Pokémon. El alcance es Boundless Black 2 y melonDS.
- Frontend: interfaz y consumo de contratos existentes. Backend, base de datos, lector Windows, datos ROM, autenticación, permisos y webhooks requieren autorización y coordinación con su responsable. No modificar reglas Nuzlocke, vidas/puntos, detección/deduplicación de muertes ni exportación Showdown sin autorización.
- No inventar datos ROM ni APIs. Distinguir contratos actuales de propuestas; usar fixtures solo aislados en desarrollo y mostrar datos desconocidos como no disponibles. Mantener compatibilidad con lectores antiguos.
- Preservar `open` = antes del inicio, `closed` = en curso y `finished` = finalizado. No confundir debilitado con muerte oficial ni fecha de guardado con subida; reutilizar los adaptadores existentes.
- Mantener privados los datos de sesión y de miembros; no convertir respuestas privadas en caché pública. Conservar un canal central por Locke y el fallback sin Ably; cualquier optimización debe preservar reconciliación, historial y presencia.
- Antes de cambiar código Next.js, leer las guías locales indicadas arriba. Respetar el lockfile y no actualizar el stack por iniciativa propia.
- Ejecutar comprobaciones pertinentes; para cambios funcionales, lint, TypeScript, build y regresiones afectadas. Medir antes/después en condiciones repetibles; separar evidencia estática, mediciones e hipótesis. Nunca afirmar resultados no ejecutados.
- No usar bases de producción para pruebas ni exponer secretos. No desplegar sin autorización. Comunicar brevemente archivos cambiados, motivos, resultados y limitaciones; no reproducir archivos completos en el chat.
