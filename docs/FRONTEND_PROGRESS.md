# Progreso frontend de PokeLector

## Auditoría final — Fase 11 (2026-12-08)

Se revisó el árbol local `testing`, base `9dd4867`, incluidos los cambios de entregas anteriores que todavía estaban en el árbol de trabajo. Al faltar `FRONTEND_ROADMAP.md`, se usó la sección 11 del adjunto autorizado. Esta auditoría solo actualiza el registro.

- **Verificación técnica.** Lint, TypeScript, build y `git diff --check` correctos. `node --test tests/frontend-runtime.test.mjs` pasó **47/47**, incluidos casos de temporizadores, reconexión, reconciliación, deduplicación de eventos y fallback sin Ably con transportes simulados. La deduplicación de muertes del lector es una comprobación aparte.
- **Navegador.** `node tests/responsive-browser.mjs` pasó **72/72 escenarios** con Chrome headless, 320–1440 px, sin desbordamiento global ni excepciones. Usó el build local con APIs interceptadas y cubrió navegación, acceso y personaje, ficha, comparador, comunidad, foro, scroll, Showdown y recuperación ante fallos simulados. El informe está en `.data/responsive-audit/after.json`.
- **Integración HTTP.** Con `next start` en loopback y un directorio PGlite nuevo y aislado, se verificaron registro de cuatro usuarios de prueba, cierre de sesión y posterior 401, login, edición de personaje, creación de Locke, solicitud, invitaciones, ingreso, acceso a equipos y clasificación y transición `open` → `closed` → `finished` por votación. Se comprobó el rol visitante, el 403 al pedir el historial como visitante y el evento de finalización en la exportación para un miembro. Inicio y exportación respondieron 200. Ambos prototipos de desarrollo devolvieron 404. Se detuvo el servidor de auditoría.
- **Rendimiento pendiente.** El registro carece de un baseline comparable de Lighthouse, Network y Performance. El recorrido responsive y las pruebas de temporizadores aportan evidencia funcional. Quedan por medir antes y después con la misma sesión de cuatro participantes y 24 Pokémon, incluyendo consumo de memoria, peticiones y actividad prolongada.
- **Validación pendiente.** Lector Windows actual y antiguo, vinculación PC, equipos y muerte real con deduplicación, cambios de medallas/vidas/puntos, cementerio y torneo de extremo a extremo. También quedan Ably real, red intermitente real, Android/iOS físicos y lector de pantalla. Se mantienen los bloqueos de catálogo e historial persistente de capturas, datos ROM, reacciones, perfil/Discord y foro general.
- **Estado.** Auditoría local aprobada para los escenarios ejecutados. La validación integral de release queda pendiente de las mediciones y flujos anteriores en un entorno de pruebas. El trabajo queda en local.

## Footer e identidad visual — Fase 10 (2026-12-08)

- Consultados AGENTS.md, este registro y la sección Fase 10 del adjunto autorizado, al seguir ausente FRONTEND_ROADMAP.md. Cambios anteriores preservados.
- Footer reutilizable de servidor, incluido una sola vez en el layout raíz: nombre PokeLector, versión real de package.json y aviso de proyecto independiente de fans con atribución a los titulares de Pokémon. Sin JavaScript cliente, peticiones, dependencias ni cambios de marca/activos existentes.
- Diseño discreto con tokens azul/dorado, ancho máximo y texto adaptable; en flujo normal, sin posición fija que cubra contenido. No se añadieron URLs, redes, soporte, changelog ni políticas inventadas.
- Archivos de esta tarea: src/app/footer.tsx (nuevo), src/app/layout.tsx, src/app/globals.css y este registro.
- Comprobaciones: lint, TypeScript y build correctos; navegador de producción local con APIs interceptadas: **72/72 escenarios sin desbordamiento y 0 excepciones**, incluidos seis anchos entre 320 y 1440 px. HTTP 200 con un único footer y versión 0.1.0, normalizando comentarios de separación del HTML React. git diff --check correcto. Servidor de comprobación detenido al finalizar.
- Pendientes: redes de creadores, soporte y políticas necesitan contenido/URLs aprobados. El aviso no concede derechos ni sustituye revisión legal. Validación física Android/iOS y lector de pantalla pendiente. Sin modificaciones de backend, DB, autenticación ni avance a otras tareas.

## Estado y alcance

- Fecha de auditoría: 2026-12-06; última actualización: 2026-12-08 (America/Lima).
- Base: `8bb2321369e6756d35216a5206d9267ca82ae856`; árbol limpio antes de esta intervención.
- Referencia contrastada: `PokeLector_Ruta_Critica_Frontend.md`, adjunto del usuario. El commit coincide con su base; sus contratos futuros son propuestas, no APIs implementadas.
- **Fase 0: parcial.** Auditoría estática y documentación realizadas; baseline y acuerdos con backend pendientes.
- Entrega inicial (Fase 0): solo `AGENTS.md` y este registro, sin cambios funcionales. La tarea de rendimiento de Fase 1 fue autorizada después; ver su registro al final.
- **Fase 1: optimizaciones de red y estabilidad implementadas y comprobadas en lógica; mediciones y regresión con servicios reales pendientes.** Su entrega no avanzó a otras fases.
- **Fase 2: responsive y componentes implementados y validados en Chrome headless local.** 60 combinaciones sin desbordamiento global; pendiente validación en dispositivos reales.
- **Fase 3: ficha individual funcional con los datos básicos disponibles y selección segura.** Datos avanzados e identidad persistente entre partidas pendientes de lector/backend.
- **Fases 4–5: motor/presentación de tipos preparados y comparador básico funcional.** Producción indica cobertura incompleta; matriz ROM, tipos y estadísticas avanzadas reales siguen pendientes.
- **Fase 6: registro de capturas preparado como prototipo aislado de desarrollo, solo lectura.** Sin integración ni persistencia en producción: bloqueadas por historial, identidad y catálogo ROM/backend ausentes. No se avanzó a otras tareas.
- **Comunidad y foro (Fase 9): búsqueda de grupos sobre el contrato actual implementada.** Foro general y perfiles buscando grupo pendientes de persistencia, privacidad y moderación acordadas.
- **Eventos, perfiles y Discord (Fases 7–8): filtros locales del foro funcionales; presentación social preparada en desarrollo.** Reacciones, guardado/visibilidad del perfil y OAuth Discord pendientes de contratos del backend. En producción el perfil social indica que todavía no está disponible.
- Prioridad: estabilidad y ligereza, datos fiables, herramientas de análisis, funciones sociales.

## Contexto confirmado y mapa de archivos

| Subsistema | Archivos relevantes | Responsabilidad / situación |
| --- | --- | --- |
| Stack y scripts | `package.json`, `package-lock.json`, `next.config.ts` | Next 16.5.0, React 19.3.1, TypeScript, CSS global. Scripts dev/build/start/lint; sin script de test. `cacheComponents` y `partialPrefetching` ya habilitados. |
| Sesión, acceso y perfil | `src/app/shell.tsx`, `auth.tsx`, `home.tsx`, `character.tsx` (estos tres también en `src/app/`) | Sesión, presencia, acceso/registro, actividad y edición de personaje. Perfil y acceso pertenecen a `/`; no son rutas independientes. |
| Jugadores e invitaciones | `src/app/people.tsx` | Búsqueda local por nick, invitaciones y refresco visible cada 30 s. |
| Datos cliente y canal | `src/app/api.ts`, `src/app/live.tsx` | Tipos, selección live/save, prefetch y canal SSE centralizado. |
| Orquestación del Locke | `src/app/locke/[id]/locke.tsx` | Detalle, permisos de vista, pestañas y estados compartidos. |
| Vistas del Locke | `forum.tsx`, `players.tsx`, `league.tsx`, `settings.tsx`, `finish.tsx` en `src/app/locke/[id]/` | Eventos/paginación, equipos, clasificación/cementerio, configuración y finalización. |
| UI y activos | `src/app/party.tsx`, `character.tsx`, `globals.css`, `layout.tsx` (en `src/app/`), `public/pokemon/`, `public/trainers/`, `public/faro.png` | Reutilizar Sprite/Party y TrainerCard. PNG pixel art y WebP locales; tres familias de fuentes. |
| Contratos servidor (solo lectura) | `src/app/api/lockes/[id]/`, `src/app/api/device/{party,team}/route.ts`, `src/app/api/{me,players,realtime}/route.ts`, `src/lib/{events,realtime,db}.ts` | Evidencias de payloads, permisos, persistencia, paginación y mensajes. No modificar durante esta fase. |

## Hallazgos comprobados por inspección

Las referencias `archivo:línea` corresponden al commit base. Son evidencias del comportamiento del código; no cuantifican latencia, bytes ni frecuencia real de fallos. P0: estabilidad/consistencia; P1: carga y recursos; P2: documentación.

| ID / prioridad | Evidencia | Consecuencia o riesgo |
| --- | --- | --- |
| A01 / P1 | `src/app/locke/[id]/locke.tsx:7` y `:11`: imports estáticos; `:108`–`:112`: tres loaders y `loadAll` al montar. | Todas las pestañas entran en el grafo estático y se consultan equipos/eventos/standings aunque no todos se usen. El ahorro posible de JS requiere analizar el build. |
| A02 / P0 | `locke.tsx:125`, `:130`–`:145` y `:158` (directorio anterior): eventos, changed, reconexión, polling, acciones y botón disparan loaders sin deduplicación. `src/app/api/lockes/[id]/route.ts:114` y `:155` publica event y changed para iniciar. | Existen caminos de recarga redundante de detalle/standings y consultas simultáneas; volumen efectivo pendiente de Network. |
| A03 / P0 | `src/app/locke/[id]/locke.tsx:109`: `then(setEvents)`; `:165`: prepend sin deduplicación. `src/app/locke/[id]/forum.tsx:81`: página anterior y ajuste de scroll. | Refrescar sustituye las páginas anteriores por la última página; no borra datos del servidor. Mezclas concurrentes pueden repetir filas o alterar scroll. |
| A04 / P0 | `src/app/live.tsx:26`–`:28`: falta comprobar cierre tras await; `:39`, `:41`, `:44`: reasignaciones de timer; `:51`: cleanup solo del último timer referenciado. | El timer de renovación puede quedar pendiente al programar reintento; una respuesta tardía puede crear fuente después del cleanup. Hay un único hook central; no se observaron conexiones duplicadas en navegador. |
| A05 / P0 | `src/app/locke/[id]/locke.tsx:108` y `:129`; `src/app/api.ts:65`. | GET de equipos y SSE escriben el mismo estado sin control de antigüedad. Una respuesta HTTP anterior puede sobrescribir live reciente; un live recibido antes de disponer de la lista no se conserva por `applyLive(null, ...)`. |
| A06 / P0 | `src/app/api.ts:72`–`:80`; `src/app/home.tsx:16`; `src/app/shell.tsx:40`. | `early` se indexa solo por ruta y no se vacía al salir ni caduca. Una respuesta no consumida puede sobrevivir a un cambio de cuenta en la misma ejecución cliente. Los fallos se convierten en null y se reintentan al consumir; no afirmar que se reutilizan indefinidamente después del consumo. |
| A07 / P1 | `src/app/locke/[id]/locke.tsx:138`; `src/app/people.tsx:19`–`:24`; `src/app/shell.tsx:21`–`:25`. | Polling visible de 15/30/60 s sin guardas de solicitud en curso ni backoff. People no escucha retorno de visibilidad; Shell sí envía latido al volver. El canal reconcilia al volver solo si no está live (`live.tsx:49`). |
| A08 / P2 | `README.md:12`–`:15`, contrastado con A07. | El README afirma que no hay consultas automáticas y omite el fallback periódico. Registrar discrepancia; no editar un tercer archivo en esta intervención. |

## Hipótesis pendientes de medición

- **Renderizados:** los estados compartidos actualizan MemberArea y su vista activa; medir commits/duración antes de separar filas o introducir memo. `Forum` recorre todos los eventos cargados (`src/app/locke/[id]/forum.tsx:119`); no justificar virtualización sin perfil.
- **Grafo de módulos:** LockeStatus se importa desde home, eventText desde forum y CharacterSetup comparte módulo con TrainerCard. Verificar qué elimina el empaquetador antes de afirmar cuántos bytes arrastran.
- **Pintado móvil:** fondo fixed (`src/app/globals.css:28`), blur/sombras (`:37`, `:56`, `:176`) y animaciones infinitas (`:64`, `:133`) son candidatos. No existe regla `prefers-reduced-motion` en ese archivo; su coste en scroll/GPU no está medido.
- **Imágenes y fuentes:** `src/app/layout.tsx:2`–`:7` configura Geist, Geist Mono y Silkscreen. Reutilizar sprites con dimensiones/fallback y pixel art; evaluar bytes efectivamente transferidos, sin equiparar el tamaño total de public al de una visita.
- Al cerrar Fase 0 no había cifras de LCP, INP, CLS, TBT, JS inicial, memoria, peticiones o ahorro, ni validación UX en PC/móvil. La comprobación de layout posterior de Fase 2 no sustituye el baseline de rendimiento ni la prueba en dispositivos reales.

## Contrato actual y límites para funcionalidades futuras

| Contrato existente | Uso y límites verificados |
| --- | --- |
| `Mon` / `Team` en `src/app/api.ts:30` | Mon básico: slot, PID opcional/nulo, nickname, especie/nombre, nivel, down opcional. Team incluye instantáneas save/live y fechas. No hay identidad individual estable acordada ni estadísticas/tipos/movimientos estructurados. |
| `POST /api/device/party` | Hasta seis Pokémon básicos; persiste live y fechas; publica `team` con userId, live, liveAt, liveClosedAt. Registra entradas/salidas. |
| `POST /api/device/team` | Instantánea del último guardado, Showdown, validación y medallas; publica `team` con userId sin live, por lo que requiere GET. No ofrece historial individual de capturas. |
| `GET /api/lockes/[id]`, `/teams`, `/standings` | Detalle y recursos existentes. Teams devuelve ambas instantáneas y Showdown; teams/standings exigen membresía. Preservar permisos actuales de cada ruta. |
| `GET /api/lockes/[id]/events` | Página de 50 eventos cronológicos; `before=<id>` pagina hacia atrás; `all=1` reservado para exportación. Total y max; limpieza ocasional alrededor de 5000 (`src/lib/events.ts:11`, `:33`–`:40`). No existe cursor incremental hacia delante. |
| `GET /api/realtime?locke=<id>` | Token restringido a miembros; enabled=false si no hay canal disponible. Mensajes event/team/changed; no hay versión global de snapshot para reconciliación. |
| `GET/PATCH /api/me` | Sesión, actividad, personaje y premios; PATCH para apariencia/reclamo de campeón. No implementa Discord/bio/búsqueda de grupo. |
| `GET/POST /api/players` | GET hasta 500 jugadores con búsqueda en cliente; GET y POST tocan presencia con escritura condicionada a 30 s. El latido no es información del juego; no retirarlo por considerarlo duplicado sin coordinación. |

Preservar `cache: "no-store"` en API privada. `currentParty` compara liveAt con savedAt (uploadedAt solo como fallback), no siempre con la subida. `down` no equivale a muerte oficial. No cambiar roles, vidas/puntos, medallas, torneos, deduplicación de muertes ni Showdown.

| Funcionalidad futura | Dependencia del responsable de backend/lector/ROM, aún no acordada |
| --- | --- |
| Ficha, tipos y comparador (3–5) | Identidad por Locke/jugador/individuo, compatibilidad con PID ausente, formas y catálogo/reglas de Boundless Black 2 verificados; stats reales, movimientos/habilidad y procedencia/fechas. Validar ejemplos reales antes de vincular Showdown a un individuo. |
| Capturas (6) | Historial persistente, IDs de ubicación ROM, cajas/regalos/evoluciones y encuentros fallidos. No deducirlos de la ausencia del equipo. |
| Reacciones (7) | API/persistencia, unicidad, permisos, conteos por página y sincronización SSE; filtros globales requieren contrato de paginación/búsqueda. |
| Perfil/Discord (8) | Campos opcionales, visibilidad impuesta por servidor, OAuth/verificación y webhooks protegidos. Sin secretos en cliente. |
| Comunidad (9) | Visibilidad de grupos, publicaciones, paginación, permisos y moderación. Reutilizar invitaciones existentes. |

El contrato conceptual del adjunto queda pendiente de acuerdo: campos avanzados opcionales/nulos para lectores antiguos, identidad, versionado, semántica de fechas, errores y privacidad HTTP/SSE. No añadir endpoints ni tipos como si ya estuvieran disponibles. Fixtures tipados aislados en desarrollo se definirán con esos acuerdos; no se crean en esta entrega documental. Footer (10) requiere enlaces/créditos verificados.

## Comprobaciones ejecutadas y bloqueos

Estado histórico al cerrar Fase 0: Windows/PowerShell, Node v24.12.0, sin node_modules. No se instalaron paquetes ni se levantó servidor durante aquella entrega documental. Los resultados posteriores de Fase 1 se registran al final.

| Comprobación (2026-12-06) | Resultado real |
| --- | --- |
| `git status --short` antes de editar | Limpio; commit coincide con el adjunto. |
| Validación documental | `git diff --check` sin errores; ambos documentos UTF-8 válidos y sin espacios finales. Bloques Next originales conservados y solo los dos documentos autorizados cambiados. |
| `npm.cmd run lint` | Exit 1: eslint no se reconoce; herramienta ausente. |
| `node node_modules/typescript/bin/tsc --noEmit` | Exit 1: MODULE_NOT_FOUND; TypeScript local ausente. Se invocó el binario local para evitar descargar otro compilador mediante npx. |
| `npm.cmd run build` | Exit 1: next no se reconoce; herramienta ausente. |
| Guías `node_modules/next/dist/docs/` | No disponibles; lectura obligatoria antes de cambios de código Next tras instalar. |
| Producción local / navegador / Lighthouse / Profiler | No ejecutados: no hay instalación/build local disponible. Sin baseline ni regresiones manuales verificadas. |

Estos resultados son bloqueos de entorno, no errores demostrados de lint, tipos o compilación del proyecto. No se consultaron secretos ni se utilizó una base de producción.

## Procedimiento pendiente para baseline reproducible

1. Ejecutar `npm ci` con el lockfile, registrar versión de npm y resolver explícitamente cualquier fallo; no actualizar dependencias para ocultarlo. Leer las guías Next locales pertinentes. Ejecutar lint, TypeScript y build; registrar errores preexistentes por separado.
2. Preparar entorno local aislado sin `DATABASE_URL`, `POSTGRES_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_PRISMA_URL` ni configuración VERCEL; comprobar que no se cargan desde archivos de entorno. Usar `PGLITE_DIR` local separado. No imprimir valores secretos. Configurar sesión local compatible con la cookie Secure del modo producción; no cambiar autenticación para medir.
3. Crear cuatro cuentas locales y un Locke de prueba con seis Pokémon por participante y más de 50 eventos mediante flujos existentes y muestras aprobadas. Sin lector/muestras, marcar escenario bloqueado; fixtures nunca en producción. Baseline de fallback sin Ably; reconexión SSE requiere servicio/entorno de prueba autorizado, no credenciales de producción.
4. Medir `npm run start`, no solo dev: acceso sin sesión en `/`, inicio/perfil con sesión en `/`, `/locke/<id>#foro` y `#jugadores`. Diferenciar navegación directa y cambio de pestaña.
5. Registrar navegador/versión, dispositivo/SO y estado de datos. Defaults de laboratorio: desktop 1440×900 sin throttling; móvil emulado 390×844 con CPU ×4 y red 1,6 Mbps descarga / 750 Kbps subida / 150 ms latencia. Guardar parámetros efectivos de la herramienta; si no admite esos valores, documentar la variación y mantenerla en todas las comparaciones.
6. Tres corridas por escenario/dispositivo con caché fría y otras tres caliente; conservar sesión de prueba. Registrar resultados individuales y mediana, sin mezclar ambas cachés. Capturar Lighthouse y Network: peticiones API/SSE, bytes transferidos, JS inicial, LCP/CLS/TBT. Performance: tareas largas, scroll y renders; React Profiler si disponible en configuración de profiling separada, anotando su sobrecoste.
7. Observar 5 min en primer plano, 60 s en segundo plano y retorno; simular latencia/fallos, reconexión, token tardío, desmontaje/cambio de Locke, logout/cambio de cuenta y más de 50 eventos durante desconexión. Capturar memoria/timers y consultas simultáneas. El refresh de una sola página no garantiza reconciliar un hueco mayor de 50 eventos.
8. Comparar antes/después con iguales datos/condiciones. Objetivos orientativos: LCP ≤2,5 s, INP ≤200 ms y CLS ≤0,1 en p75 de campo; laboratorio no acredita p75 ni TBT equivale a INP. Android Chrome e iOS Safari reales quedan pendientes hasta disponer de dispositivos.

Registro a completar por corrida: fecha/commit, escenario, dispositivo/viewport, CPU/red/caché, número de participantes/eventos, peticiones, bytes, JS, LCP/CLS/TBT, tareas largas, commits React, memoria, errores y ubicación de evidencias sin secretos.

## Backlog ordenado: siguiente fase solo con autorización

Cada fila representa una entrega pequeña revisable; no crear ramas/PR ni modificar código en esta Fase 0.

| Orden / tarea | Archivos candidatos | Aceptación y dependencia |
| --- | --- | --- |
| 0. Completar Fase 0 | Entorno local y este registro | Instalación/guías/checks, baseline reproducible y acuerdos de datos pendientes registrados. No afirmar Fase 0 completa sin medición y contrato acordado. |
| 1. Ciclo SSE y recuperación | `src/app/live.tsx`, orquestación en `locke.tsx` | Máximo una fuente y un timer de renovación/reintento por vista; sin altas tras cleanup ni mensajes de otro Locke. Recuperar eventos tras desconexión con API actual y paginación; no asumir replay ilimitado. Si falta garantía de orden/versiones, documentar límite y coordinar contrato, sin inventarlo. |
| 2. Datos y polling | `src/app/api.ts`, `locke.tsx`, `people.tsx`, `shell.tsx` | Deduplicar por sesión/Locke/recurso; invalidación específica, ignorar respuestas obsoletas, conservar SSE reciente y páginas anteriores por ID. Respetar limpieza explícita/retención de eventos; no resucitar filas borradas. Sin solapamientos ni nuevos polls ocultos, refresco al volver/backoff y presencia conservada. |
| 3. Recursos y módulos por pestaña | `locke.tsx` y vistas; utilidades compartidas de home/forum/character si el build lo justifica | Cargar solo recursos necesarios sin canal por pestaña. Foro requiere teams+events; jugadores teams+standings; clasificación/gimnasios/torneos standings; configuración necesita contadores de events actuales. Conservar Finish/detalle, selección y skeletons estables; no suponer que todo recurso de pestaña inactiva es prescindible. Comparar JS/peticiones y LCP. |
| 4. Render y coste visual medidos | `forum.tsx`, `players.tsx`, `party.tsx`, `character.tsx`, `globals.css`, `layout.tsx` | Optimizar solo cuellos medidos; conservar nitidez/fallback, paleta, fuentes necesarias y dimensiones. Respetar reduced-motion. Sin memoización/virtualización general ni dependencia pesada. Comparar métricas en PC/móvil. |

Puerta de aceptación de cada entrega funcional: lint/TS/build, comparación con baseline y regresión de acceso/personaje, permisos, invitaciones, equipo live/save, muerte/deduplicación, medallas, vidas/puntos, cementerio, torneo, finalización y Showdown. Comprobar propietario/miembro/visitante, open/closed/finished, lector antiguo, ausencia de Ably y red intermitente. Scroll anterior estable y sin duplicados tras refrescar/reconectar; ampliar la cobertura según lo tocado. No añadir framework de tests sin acordar y justificar.

## Decisiones y próximos puntos de control

- 2026-12-06: preservar ambos bloques Next de AGENTS y añadir reglas permanentes; separar esta documentación de cualquier optimización funcional.
- 2026-12-06: conservar arquitectura, canal central, fallback, caché privada no-store y activos locales. No cambiar backend/DB/ROM/reglas para resolver problemas frontend.
- 2026-12-06: priorizar consistencia SSE/HTTP e historial antes de dividir módulos; render/imágenes/CSS se deciden con perfiles. No prometer mejoras cuantitativas sin baseline.
- Pendientes de Fase 0: entorno/checks y guías locales, medición de producción PC/móvil, muestras/cuentas locales y acuerdo de identidad/datos/permisos/versionado con backend.
- Punto de control al cerrar Fase 0: revisar la auditoría y completar sus pendientes. Las fases 1–11 estaban sin implementar; cualquier avance requería autorización independiente.

## Fase 1 — Rendimiento y optimización web (2026-12-06)

### Alcance y decisiones

- Autorización del usuario: implementar únicamente rendimiento y optimización web. `FRONTEND_ROADMAP.md` no está en el repositorio ni en las ubicaciones revisadas; el usuario confirmó usar **solo la sección Fase 1** del adjunto anterior. No se creó un roadmap sustituto ni se ejecutaron otras fases.
- Instalación del lockfile realizada con `npm ci --ignore-scripts --no-audit --no-fund`, caché en `.next/npm-cache`, sin cambios en package.json/package-lock.json. npm emitió avisos de peers de ESLint 10; lint funciona. Se consultaron las guías locales de Next sobre Server/Client Components, fetching y lazy loading.
- Se priorizaron los defectos comprobados de red, ciclo de vida y consistencia. No se dividieron módulos ni se alteraron imágenes, fuentes, estilos o identidad visual sin medir su coste. No se añadieron dependencias ni se modificaron backend, DB, autenticación, contratos HTTP/SSE o reglas del juego.
- Se retiró el prefetch privado global en lugar de ampliar su caché: la lista del inicio se pide tras disponer de sesión y se conserva en el estado de Profile. Se elimina la petición especulativa sin sesión y la reutilización entre cuentas; el coste de esperar a la sesión en un acceso autenticado queda pendiente de comparar en navegador.

### Cambios y archivos de esta tarea

| Archivos | Cambio y finalidad |
| --- | --- |
| `src/app/refresh.ts` (nuevo) | Control de una carga en curso por recurso y vista; agrupa invalidaciones pendientes en una pasada adicional. Polling al terminar la petición anterior, pausa oculta, refresco al volver, cleanup y backoff de hasta ×4. |
| `src/app/live.tsx` | Un timer de renovación/reintento; abort del token y descarte de respuestas/callbacks antiguos al desmontar. Reconciliación al abrir, renovar y volver visible. Reintentos desconectados pausados en segundo plano; un canal central conservado. |
| `src/app/api.ts`, `src/app/home.tsx` | Eliminación de early/prefetch/firstLoad, carga deduplicada del listado y estado de perfil separado por usuario. applyLive ignora actualizaciones con liveAt anterior; no-store y selección live/save conservados. |
| `src/app/locke/[id]/locke.tsx` | Cargas por pestaña, con datos conservados en la vista y deduplicación por recurso. Estado separado por Locke/usuario; buffer live para no perder datos recibidos antes del GET. Snapshot HTTP fusionado con live más reciente. |
| `src/app/locke/[id]/data.ts` (nuevo), `forum.tsx` (mismo directorio) | Fusión ordenada por ID, conservación de páginas y recuperación de huecos mediante before. Reconstrucción de la ventana ante limpieza/retención; invalidación de cargas previas a clear_events y protección frente a páginas antiguas con cursor ya ausente. Carga anterior sin doble envío, abort al desmontar, error recuperable y conservación del desplazamiento. |
| `src/app/people.tsx`, `src/app/shell.tsx` | Polling compartido sin solapamientos, con visibilidad/backoff; se mantiene el latido de presencia. |
| `tests/frontend-runtime.test.mjs` (nuevo) | Pruebas con node:test y TypeScript ya instalado, sin framework/dependencia nueva. |
| `docs/FRONTEND_PROGRESS.md` | Actualización del estado, decisiones, verificaciones y pendientes. El cambio previo de AGENTS.md pertenece a Fase 0 y no se alteró en esta tarea. |

Recursos necesarios: foro teams+events; jugadores teams+standings; clasificación/gimnasios/torneos standings; configuración events para sus contadores. Detalle y Finish siguen disponibles para todas las pestañas. Los recursos inactivos se revalidan al entrar en su pestaña; no se instala una caché global de datos privados. Las invalidaciones simultáneas comparten carga y, si llegan durante un GET, solicitan una pasada adicional para no perder cambios.

### Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| Base antes de editar: lint, TypeScript y build | Correctos tras instalar dependencias y permitir la descarga de fuentes. Los bloqueos por herramientas ausentes de Fase 0 quedan resueltos. |
| `npm.cmd run lint` final | Correcto, exit 0. |
| `node node_modules/typescript/bin/tsc --noEmit` final | Correcto, exit 0. También pasa el chequeo de tipos dentro del build final. |
| `npm.cmd run build` final | Correcto, exit 0; mismas rutas y configuración de caché. Necesitó acceso de red para las fuentes existentes. |
| `node --test tests/frontend-runtime.test.mjs` | **18/18 correctas**, exit 0. |
| `npm.cmd run start -- --hostname 127.0.0.1 --port 3100` | Arranque correcto; smoke HTTP 200 para `/`, `/locke/7` y `/faro.png`, con HTML/imagen esperados. No se llamaron APIs ni se accedió a una base de datos. Servidor local detenido tras comprobar. |
| `git diff --check` | Correcto. Sin cambios en backend, manifiestos ni lockfile. |

Cobertura automatizada: single-flight y reintento tras fallo con invalidación, polling visible/backoff/cleanup, SSE con una fuente/timer, token tardío, callbacks cerrados, renovación, retorno visible y ausencia de Ably. Historial con más de 50 eventos perdidos, páginas existentes, duplicados y eventos fuera de orden, limpieza/retención y cursor sin avance. Orquestación de foro/jugadores, live recibido antes del primer GET y clear_events mientras una respuesta antigua está pendiente.

Las pruebas usan VM y dobles de transporte/hooks con datos mínimos aislados. Validan lógica y peticiones esperadas; no equivalen a pruebas DOM, concurrencia React real ni una sesión con lector/Ably. La selección de dos recursos en foro/jugadores está comprobada con doble HTTP; no es una cifra medida en navegador.

### Bloqueos y pendientes reales

- Las restricciones de caché/red de npm y Google Fonts se resolvieron ejecutando instalación/build con acceso ampliado; no se cambió el stack ni se sustituyeron fuentes. El build restringido había fallado por red, no por código.
- Sigue faltando baseline Lighthouse/Network/Performance/Profiler antes/después en PC/móvil, tres corridas repetibles por escenario, dispositivos reales y sesión prolongada con cuatro jugadores/24 Pokémon. El smoke HTTP no ejecuta hidratación, navegación, scroll ni APIs privadas.
- Pendiente regresión con usuarios/lector antiguos, propietario/miembro/visitante, estados del Locke, muerte/deduplicación, medallas, vidas/puntos, torneos, cementerio, finalización y Showdown. No se dispone de cuentas/muestras del lector ni servicio Ably de prueba preparado; no se inventaron resultados.
- La API actual carece de versión global de snapshot/cursor incremental hacia delante; lista y conteo se consultan por separado. La reconciliación usa los IDs/fechas existentes y páginas before, pero no acredita atomicidad del contador bajo escrituras concurrentes ni recupera eventos ya eliminados por retención. Cualquier ampliación contractual exige acuerdo con backend.
- La recuperación de un hueco grande o una limpieza puede necesitar varias páginas; all=1 sigue reservado a exportación. Medir su coste con actividad real antes de optimizar más.
- Pendientes de medición: separación de bundles/utilidades compartidas, memoización/virtualización, coste de CSS/animaciones/reduced-motion, imágenes y fuentes. Permanecen pendientes los acuerdos de datos de Fase 0. No se afirma cumplimiento de Web Vitals ni ahorro de bytes/latencia.
- Próximo punto de control: revisar estas optimizaciones y realizar la validación pendiente dentro de rendimiento. No avanzar a diseño responsive, herramientas Pokémon ni funciones sociales automáticamente.

## Fase 2 — Responsive y componentes (2026-12-06)

### Alcance y decisiones

- Tarea autorizada expresamente: **Responsive y componentes**. `FRONTEND_ROADMAP.md` sigue ausente; se reutilizó el adjunto previamente confirmado como referencia y se leyó únicamente su sección Fase 2. No se creó otro roadmap ni se implementaron funcionalidades Pokémon/sociales.
- Se conservaron paleta, fuentes, sprites, TrainerCard/Party, botones/tarjetas/estadísticas existentes y breakpoints 340/640/860 px. Los cambios de layout corrigen contención y adaptación; no sustituyen la arquitectura.
- La navegación principal se pliega hasta 860 px con un botón de 44 px, conserva todas las acciones y cierra con Escape devolviendo el foco. Es una sección desplegable en el flujo, sin modal ni dependencia nueva.
- Base compartida limitada a usos reales: TabList/TabPanel para acceso, categorías de personaje y Locke; ScrollRegion para las tres tablas de liga; StateMessage para carga, vacío y error con reintento en Shell/People/Locke. Se mantienen los componentes/clases existentes de botones, tarjetas e indicadores.
- Tokens CSS de espaciado, radios, tipografía y tamaño táctil se suman a los colores/estados existentes. Foco visible, enlace para saltar al contenido, controles de al menos 44 px y reduced-motion. Las pestañas largas y tablas desplazan su propio contenedor.
- Las respuestas fallidas muestran reintento y conservan los datos cargados. El error se propaga al polling existente para mantener backoff; no cambia su contrato ni su frecuencia. No se modificaron backend, DB, autenticación, reglas, APIs, manifiestos ni lockfile.

### Archivos de esta tarea

| Archivos | Cambios |
| --- | --- |
| `src/app/globals.css` | Tokens compartidos, contención de flex/grid y textos largos, perfil compacto, brillo decorativo contenido, cabecera adaptativa, tablas/pestañas con scroll local y estilos de foco/movimiento reducido. |
| `src/app/ui.tsx` (nuevo) | TabList con flechas/Home/End y foco itinerante; TabPanel con relaciones ARIA; ScrollRegion enfocable y etiquetado; StateMessage accesible con reintento opcional. |
| `src/app/shell.tsx` | Menú responsive con nombre accesible, Escape/restauración de foco, salto al contenido y estado de carga compartido. |
| `src/app/auth.tsx`, `src/app/character.tsx` | Reutilización de pestañas/paneles; flujos de acceso y guardado conservados. |
| `src/app/locke/[id]/locke.tsx`, `league.tsx` (mismo directorio) | Pestañas/panel compartidos, aviso de carga fallida con reintento y regiones accesibles para tablas. Datos y acciones de juego conservados. |
| `src/app/people.tsx` | Estados de carga/vacío/error compartidos, fallo de conexión en español y reintento; lista previa conservada ante fallo de refresco. |
| `tests/frontend-runtime.test.mjs` | Adaptación del driver a useId/TabList sin retirar los 18 escenarios de Fase 1. |
| `tests/responsive-browser.mjs` (nuevo) | Verificación real de DOM/CSS/interacciones con Chrome/Edge headless y CDP nativo de Node, sin dependencias nuevas. Perfil aislado y APIs interceptadas solo en localhost; fixtures sintéticos exclusivos de prueba, sin DB ni datos ROM reales. |
| `docs/FRONTEND_PROGRESS.md` | Registro de resultados, límites y pendientes. Los cambios anteriores de AGENTS.md y de rendimiento se conservan. |

### Validación realizada

Entorno: Windows, Node v24.12.0, **Chrome/158.0.8127.108 headless**, build de producción y `npm run start` local en 127.0.0.1:3100. Todas las peticiones API se interceptaron antes de llegar al servidor; tráfico externo bloqueado en el navegador de prueba. Servidor de prueba detenido al terminar.

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run lint` | Correcto, exit 0; también comprobado el script de navegador tras ajustar la carpeta de evidencias. |
| `node node_modules/typescript/bin/tsc --noEmit` | Correcto, exit 0. |
| `npm.cmd run build` | Correcto, exit 0; mismas rutas. Acceso a Google Fonts necesario para las fuentes existentes. |
| `node --test tests/frontend-runtime.test.mjs` | **18/18 correctas**; sin regresión detectada en los escenarios de red/historial de Fase 1. |
| `node tests/responsive-browser.mjs` con servidor local iniciado | **60/60 combinaciones sin desbordamiento global**, 0 excepciones JS no capturadas. Anchos: 320, 360, 390, 768, 1024 y 1440 px; altura 900 px, escala 1. |
| Interacciones en el navegador | Flechas/Home/End y foco en pestañas de acceso/personaje/Locke; relaciones ARIA; menú con touch emulado, Escape y foco; enlace para saltar al contenido; áreas de botones de al menos 44×44 px; tablas desplazadas con teclado sin mover toda la página. Correctas. |
| Estados y preferencias | Carga con respuesta demorada, jugadores vacíos, error HTTP/offline con reintento, lista anterior conservada ante fallo de refresco, equipo de último guardado etiquetado y reduced-motion. Correctos con fixtures. Layout adicional 720×450 con escala 2 como aproximación de zoom 200%; sin desbordamiento. |
| `git diff --check` | Correcto. Backend, manifiestos y lockfile sin cambios. |

Las diez pantallas/estados de cada ancho: registro, acceso, inicio, edición de personaje, foro, jugadores, clasificación, gimnasios, torneos y configuración. Criterio de contención: scrollWidth del documento ≤ clientWidth + 1 px, descontando correctamente la barra vertical del navegador; no se ocultó el overflow del body para superar la prueba.

Evidencia inicial observada antes de cambiar layout (scrollWidth a viewport nominal de 320 px): inicio 457 px; foro/clasificación/gimnasios/torneos 660 px; jugadores 774 px; configuración 809 px. Resultado final para esas vistas: **305 px de contenido y 305 px disponibles**, con la barra vertical ocupando los otros 15 px. Registro también queda en 305 px; acceso sin barra en 320 px. Estos valores corresponden únicamente a los fixtures y condiciones indicados, no a métricas de campo.

Se inspeccionaron capturas de móvil y desktop. Evidencia final: `.data/responsive-audit/after.json` y capturas `after-*.png` (ignorados por git). El script admite `--baseline` para registrar el estado de cualquier build antes de editar; las capturas iniciales en .next fueron limpiadas por builds posteriores y sus lecturas relevantes se conservaron arriba. Las evidencias finales se guardaron fuera de .next para que otro build no las borre.

### Pendientes y límites

- Validar Android Chrome e iOS Safari físicos, teclado virtual, lector de pantalla, zoom manual y dispositivos touch reales. Headless con touch emulado y escala 2 no acredita esa compatibilidad.
- No se realizaron escrituras ni regresiones contra backend/lector/Ably reales. Las pruebas de DOM de esta fase complementan las pruebas lógicas; no sustituyen los pendientes de integración y rendimiento de las fases anteriores.
- No se añadieron footer, modales/drawers ni componentes de datos Pokémon sin una función actual que los consuma. Mantener los acuerdos de datos y permisos pendientes; no inventar contenido o APIs para completar una biblioteca genérica.
- Punto de control: revisar estos ajustes y validar dispositivos reales. No avanzar automáticamente a ficha Pokémon ni a otras tareas.

## Fase 3 — Ficha individual Pokémon (2026-12-06)

### Alcance implementado y decisiones

- Tarea autorizada: **Ficha individual Pokémon**. FRONTEND_ROADMAP.md continúa ausente; se consultó únicamente Fase 3 del adjunto utilizado como referencia en las entregas anteriores. No se avanzó a análisis de tipos, comparador ni otras funciones.
- Las tarjetas de Party en Jugadores abren una ficha con el Sprite, alias, especie, nivel, estado y procedencia existentes. Callback opcional: otros usos de Party, incluida la exportación, conservan su presentación sin interacción nueva.
- Modal nativo en escritorio y panel inferior desplazable en móvil, montado solo al seleccionar. Nombre accesible, foco inicial, ciclo Tab/Shift+Tab, Escape/Cerrar, bloqueo/restauración de scroll y retorno de foco a la tarjeta; si desaparece, al panel de Jugadores. No necesita dependencias, peticiones API adicionales ni otro canal SSE.
- La selección se limita al jugador y al contexto ROM/guardado de la vista del Locke. Con PID único en ese equipo sigue cambios de nivel, evolución, alias, estado y posición sin cerrar la ficha. No se compara por alias o posición; los slots de fallback en React son claves de render, no identidad individual.
- Sin PID o con PID inicialmente duplicado se muestra una **instantánea fechada**, explícitamente no actualizable de forma segura. Un cambio de composición/datos invalida su identificación. PID ausente/ambiguo posteriormente, salida del equipo, cambio de jugador/ROM/nombre de guardado o retroceso de fecha de guardado producen aviso y conservan solo los datos de la selección inicial, claramente etiquetados.
- Fuente y fechas usan la misma decisión de currentParty: live/save. La fecha de guardado no se sustituye por uploadedAt; recepción y cierre se muestran por separado. Debilitado no equivale a muerte oficial del Nuzlocke.
- El modelo visual mantiene Mon básico compatible. Tipos, habilidad, género, movimientos y las seis estadísticas actuales aparecen como **No disponible** mientras no exista una fuente estructurada fiable. No se usaron ceros, estadísticas base, fórmulas estándar ni datos ROM externos. Naturaleza/IV/EV/objeto quedan pendientes de datos reales.
- No se parseó ni se copió Showdown individual: el texto actual del equipo no ofrece un vínculo individual verificable con el PID. Se conserva íntegra la exportación existente; no se asocian bloques por posición, alias o especie para rellenar la ficha.

### Archivos de esta tarea

| Archivos | Cambio |
| --- | --- |
| `src/app/api.ts` | partyObservation comparte la selección live/save existente y entrega metadatos visuales sin cambiar HTTP/SSE ni Mon. |
| `src/app/pokemon.ts` (nuevo) | Adaptador visual y funciones puras de selección/resolución; contexto, PID único, instantánea conservadora y seis estadísticas desconocidas explícitas. |
| `src/app/pokemon-details.tsx` (nuevo) | Contenido de ficha con datos básicos, avisos de identificación, fuente/fechas y campos avanzados no disponibles. Reutiliza Sprite, monLabel, StateMessage y estilos facts. |
| `src/app/party.tsx` | Callback opcional, botón accesible y claves PID únicas cuando existen; conserva representación de especie/alias/nivel/debilitado y modo sin callback. |
| `src/app/locke/[id]/players.tsx` | Selección de individuo y ficha vinculada a los equipos ya cargados; estado independiente de la selección de participante. |
| `src/app/ui.tsx` | Dialog compartido nativo con gestión de foco/scroll y cierre accesible. |
| `src/app/globals.css` | Botones de Pokémon, modal/panel móvil y distribución de campos/estadísticas reutilizando tokens existentes. |
| `tests/frontend-runtime.test.mjs`, `tests/responsive-browser.mjs` | Casos de identidad/procedencia/datos parciales y validación DOM real de ficha, foco, actualizaciones y exportación. |
| `docs/FRONTEND_PROGRESS.md` | Estado, decisiones, evidencia, dependencias y pendientes. |

### Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run lint` | Correcto, exit 0. |
| `node node_modules/typescript/bin/tsc --noEmit` | Correcto, exit 0. |
| `npm.cmd run build` | Correcto, exit 0; mismas rutas, configuración y fuentes. Necesitó acceso a Google Fonts. |
| `node --test tests/frontend-runtime.test.mjs` | **25/25 correctas**: conserva las 18 previas y añade 7 de ficha. |
| `node tests/responsive-browser.mjs`, con producción local iniciada | **60/60 combinaciones sin desbordamiento global**, 0 excepciones no capturadas, más las verificaciones de ficha en los seis anchos. Chrome/158.0.8127.108 headless, altura 900 px; APIs interceptadas y datos exclusivamente de prueba. |
| `git diff --check` | Correcto. Backend/DB, manifiestos, lockfile, reglas y autenticación sin cambios. |

Pruebas puras: evolución/reordenamiento/nivel/debilitado con PID y alias repetidos; separación entre jugadores; salida, PID ambiguo/ausente, cambio de ROM/guardado y rollback; fechas de guardado/recepción/cierre distintas; campos avanzados no inventados. Sin PID la observación mantiene su fecha inicial aunque llegue otra recepción idéntica.

Pruebas en navegador: abrir por teclado a 320/360/390/768/1024/1440 px sin ninguna API adicional; seis stats ausentes bien etiquetadas; contención de foco Tab/Shift+Tab; cierre Escape/Cerrar y retorno de foco/scroll; fallback de foco si se elimina la tarjeta. Ficha abierta que se actualiza por refresco de equipos, conserva el individuo al reordenar/evolucionar, avisa al salir y al cambiar guardado. Exportar equipo conserva Party sin botones de ficha, textarea con el texto recibido y acción Copiar para Showdown; la prueba no escribe en el portapapeles.

Se inspeccionaron capturas móvil/desktop: `.data/responsive-audit/pokemon-320.png` y `pokemon-1440.png`; informe final `after.json` en la misma carpeta, ignorada por git. Se detectó y corrigió salida de foco con Tab en un modal con un único botón. El servidor local se detuvo tras validar; no se usó DB, lector ni Ably reales.

### Bloqueos y pendientes

- Backend/lector debe proporcionar identidad persistente por Locke/jugador/individuo, contexto de partida/guardado y campos avanzados con fechas, versión ROM y permisos acordados. PID único dentro del equipo y nombres de archivo no demuestran identidad global ni detectan todos los cambios de partida; el seguimiento implementado se limita al contexto disponible.
- Sin ese contrato no se pueden presentar tipos, habilidad, movimientos, género ni stats reales, ni vincular Showdown individual fielmente. No ampliar el payload, persistencia o parser por suposición. La ficha básica sigue utilizable con campos desconocidos explícitos.
- Validación pendiente con datos reales aprobados del lector, SSE/Ably, Android Chrome/iOS Safari físicos y lector de pantalla. Los fixtures verifican comportamiento frontend, no exactitud de la ROM ni compatibilidad completa con dispositivos.
- Revisar esta entrega antes de otra tarea. Mantener Fase 4 y siguientes sin implementar.

## Fases 4–5 — Análisis de tipos y comparador (2026-12-06)

### Alcance y decisiones

- El usuario autorizó conjuntamente **Análisis de tipos y comparador**. FRONTEND_ROADMAP.md sigue ausente; se consultaron únicamente las secciones Fases 4–5 del adjunto usado en las entregas anteriores. No se implementaron capturas, funciones sociales ni otras tareas.
- Se verificó la ausencia de matriz/catálogo de tipos de Boundless Black 2 y de campos avanzados en el contrato actual. No se asumieron las reglas de Pokémon estándar ni se dedujeron tipos por especie/sprite/Showdown.
- Motor puro con matriz explícita inyectada, sin valores predeterminados: multiplica uno/dos tipos defensivos y clasifica débiles, resistentes, inmunes, neutros y desconocidos. Campos/celdas ausentes, tipos repetidos/inválidos y factores no finitos no se convierten en neutros.
- Presentación de matriz compacta, selección de tipo atacante, detalle por Pokémon y debilidades compartidas preparada para una matriz verificada. En producción se pasa chart=null: solo se muestra cobertura incompleta del equipo seleccionado. No hay una matriz provisional ni cifras de efectividad inventadas. El cálculo se memoriza por composición/tipos y matriz; nivel/alias no lo invalidan.
- Comparador desplegable en Jugadores: dos Pokémon del equipo propio o de participantes que figuran en los equipos/membresía ya cargados del mismo Locke. Sin peticiones API nuevas, caché pública ni otro canal SSE. Reutiliza PokemonSelection, resolvePokemon, pokemonDetails, Sprite, monLabel, fechas, StateMessage y ScrollRegion.
- Evita elegir la misma entrada dos veces; PID no se considera global entre jugadores. Conserva selecciones por PID al evolucionar/reordenar/actualizar. Sin identidad suficiente usa la instantánea y avisos de Fase 3; salida/cambio de contexto produce selección no identificable y suspende diferencias actuales hasta volver a elegir. No asocia individuos solo por alias o índice del selector.
- Muestra nivel, tipos, habilidad, movimientos y seis stats en paralelo. Diferencias B − A y barras CSS requieren dos números disponibles; desconocido sigue siendo No disponible, no cero. Valores al nivel observado, sin normalización, fórmulas de daño, suma de stats ni recomendación de ganador.
- Selectores/vistas previas en dos columnas desktop y apiladas en móvil, tabla con scroll local accesible. Respeta los componentes, paleta y tokens existentes. No hay dependencias nuevas ni cambios de permisos, backend, DB, reglas o autenticación.

### Archivos de esta tarea

| Archivos | Cambio |
| --- | --- |
| `src/app/type-analysis.ts` (nuevo) | Efectividad y cobertura con reglas explícitas y desconocidos separados. No contiene datos de ROM. |
| `src/app/pokemon-tools.tsx` (nuevo) | Análisis/cobertura y comparador con selección, procedencia, datos parciales y diferencias seguras. |
| `src/app/pokemon.ts` | Tipo visual nullable, comparación de selecciones, formato de fechas compartido y diferencias/barras; Mon/API no se amplían. El adaptador sigue ignorando campos avanzados sin contrato. |
| `src/app/pokemon-details.tsx` | Reutiliza el formato de fecha extraído y contempla tipos/movimientos como listas del modelo visual; los datos actuales continúan no disponibles. |
| `src/app/locke/[id]/players.tsx` | Herramientas sobre equipos autorizados, sin perder el comparador al cambiar/desaparecer el participante seleccionado. |
| `src/app/globals.css` | Desplegables accesibles, distribución responsive y barras CSS sencillas. |
| `tests/frontend-runtime.test.mjs`, `tests/responsive-browser.mjs` | Matemática con matriz artificial aislada, render de desconocidos, selección/actualización y comprobaciones de comparador responsive. |
| `docs/FRONTEND_PROGRESS.md` | Registro de resultados y límites. Se preservaron las modificaciones previas de otras fases. |

### Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run lint` | Correcto, exit 0. |
| `node node_modules/typescript/bin/tsc --noEmit` | Correcto, exit 0. |
| `npm.cmd run build` | Correcto, exit 0; mismas rutas, sin cambios de configuración. Necesitó acceso a las fuentes Google existentes. |
| `node --test tests/frontend-runtime.test.mjs` | **31/31 correctas**: 25 anteriores y 6 nuevas. |
| `node tests/responsive-browser.mjs` con producción local iniciada | **60/60 combinaciones sin desbordamiento global**, 0 excepciones no capturadas; comparador y cobertura comprobados a 320/360/390/768/1024/1440 px. |
| `git diff --check` | Correcto. Backend, manifiestos y lockfile sin cambios. |

Pruebas nuevas de lógica: monotipo/doble tipo, x0/x0,25/x4, ausencia de reglas/tipos/celdas, cobertura parcial y desconocidos fuera de neutros; dos selecciones con alias repetidos y PID iguales entre jugadores diferentes; identidad conservada al reordenar; ceros reales frente a valores ausentes/no finitos, diferencias y porcentajes. Render React de la matriz con etiquetas artificiales comprueba que Sin datos y Neutros se muestran por separado. Estas matrices existen solo en tests y no representan reglas de la ROM.

En Chrome/158.0.8127.108 headless se comprobó: cobertura incompleta sin tabla falsa; dos participantes distintos, opción duplicada deshabilitada, campos avanzados sin ceros/barras, cero API adicionales al abrir/seleccionar; conservación de selección y diferencia de nivel tras actualizar/reordenar; individuo desaparecido conservado como no identificable y diferencias suspendidas. Se mantuvieron las comprobaciones de ficha, foco, exportación y estados previos. Las APIs se interceptaron en localhost; no se usaron DB, lector ni Ably reales. Servidor de prueba detenido al finalizar.

Capturas inspeccionadas en `.data/responsive-audit/comparison-320.png` y `comparison-1440.png`; informe `after.json` en la misma carpeta ignorada por git. Las pruebas de matriz/barras usan valores sintéticos aislados; no acreditan resultados con stats reales ni exactitud de Boundless Black 2.

### Bloqueos y pendientes

- Para activar debilidades/resistencias/inmunidades reales se necesita matriz completa y catálogo de tipos/formas verificados para la versión de Boundless Black 2, acordados con el responsable ROM/backend. Hasta entonces la cobertura de producción permanece explícitamente incompleta.
- Tipos, habilidad, movimientos y stats reales siguen sin fuente estructurada ni contrato acordado. No se aceptaron nuevos campos HTTP por suposición ni se vinculó Showdown por posición/alias. El comparador básico es utilizable; sus apartados avanzados muestran No disponible.
- Identidad persistente y contexto de partida/guardado, permisos de datos competitivos y exclusión de campos privados en HTTP/SSE deben resolverse en backend. Los controles UI no se presentan como barrera de privacidad.
- Pendientes validación con muestras reales aprobadas, lector/Ably y dispositivos Android/iOS físicos/lector de pantalla; los fixtures solo validan frontend. No se normalizaron niveles ni se implementó cobertura ofensiva/sustituciones.
- Punto de control de esta entrega: acordar las fuentes faltantes antes de dar por completas las funciones de análisis avanzado. La tarea de Fase 6 fue autorizada posteriormente; se registra a continuación.

## Fase 6 — Registro de capturas (2026-12-06)

### Alcance y decisiones

- Se consultaron AGENTS.md, este registro y únicamente la Fase 6 del adjunto `PokeLector_Ruta_Critica_Frontend.md`, según la sustitución autorizada anteriormente. `FRONTEND_ROADMAP.md` continúa ausente.
- Comprobado por inspección: los contratos actuales de equipos/dispositivo entregan instantáneas; no hay fuente de historial persistente de encuentros ni catálogo verificado de ubicaciones, metLocation o metLevel. No se reconstruyen capturas desde el equipo, muertes, eventos o Showdown.
- Conforme a la sección «Si todavía no existe API», la implementación es una vista **exclusivamente de desarrollo**, accesible en `/dev/capturas` con `npm.cmd run dev`. En producción responde 404; no se añade navegación de capturas a Jugadores ni se simula persistencia mediante localStorage o estado de sesión.
- `CaptureRecord`, `CaptureLocation` y `CapturePlayer` son modelos de presentación del prototipo, **no contratos HTTP acordados**. Los datos artificiales viven en tests y se importan desde el servidor únicamente después de comprobar el entorno de desarrollo. No hay URLs API nuevas, peticiones, suscripciones ni controles para guardar encuentros.
- Historial por Locke/jugador y ubicación, alias/especie, nivel de encuentro, estado y origen; filtros combinables de participante, ubicación y estado, con limpieza. Reutiliza Sprite, StateMessage, tarjetas, selectores y tokens existentes; filtros apilados en móvil. Regalos/huevos/fósiles/intercambios y una zona compartida se muestran únicamente como casos ficticios sin imponer reglas.
- Los registros se reciben independientemente del equipo actual: evolucionar o cambiar el estado del individuo en la fuente no cambia su ubicación/nivel de encuentro ni elimina su fila. La persistencia real después de salir del equipo requiere backend y no queda acreditada por el prototipo.
- Una fuente ausente (`null`) se diferencia del historial vacío (`[]`). «Sin registro» no significa ruta libre ni encuentro fallido; fallecidos y fallidos siguen figurando como zonas con registro. El fallo manual solo se presenta si viene explícito en los datos de prueba; no se deduce de ausencias ni se permite registrarlo sin API.
- «Zonas con registro» cuenta ubicaciones del catálogo recibido, no capturas válidas ni cumplimiento de reglas. Sin catálogo no hay denominador/progreso; ubicaciones y estados desconocidos se muestran aparte. Cambiar de escenario y perder una ubicación del catálogo deja el filtro efectivo en Todas.

### Archivos de esta tarea

| Archivos | Cambio |
| --- | --- |
| `src/app/captures.ts` (nuevo) | Modelo visual, agrupación aislada por Locke/jugador y filtros puros. |
| `src/app/capture-log.tsx` (nuevo) | Historial de solo lectura con estados incompletos explícitos. |
| `src/app/dev/capturas/page.tsx`, `preview.tsx` (nuevos) | Vista bloqueada en producción, escenarios y advertencia de datos ficticios. |
| `src/app/globals.css` | Reglas acotadas de filtros/listado y disposición móvil. |
| `tests/fixtures/captures.ts` (nuevo) | Muestras sintéticas aisladas, sin IDs/datos de ROM reales. |
| `tests/frontend-runtime.test.mjs` | Siete pruebas adicionales de historial, aislamiento, filtros y render. |
| `tests/responsive-browser.mjs` | Modo `--captures` sobre desarrollo local (puerto 3101 por defecto); conserva el recorrido de producción. |
| `docs/FRONTEND_PROGRESS.md` | Estado, decisiones, resultados y contratos pendientes. Se preservaron los cambios anteriores. |

### Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run lint` | Correcto, exit 0. |
| `node node_modules/typescript/bin/tsc --noEmit` | Correcto, exit 0; también comprobado por el build final. |
| `npm.cmd run build` | Correcto, exit 0. Añade solo `/dev/capturas`, con bloqueo de entorno; usa las fuentes existentes. |
| `node --test tests/frontend-runtime.test.mjs` | **38/38 correctas**: 31 anteriores y 7 nuevas. |
| `node tests/responsive-browser.mjs` con producción local | **60/60 combinaciones sin desbordamiento**, regresiones de ficha/comparador/teclado/estados correctas y 0 excepciones no capturadas. APIs interceptadas, sin DB real. |
| `node tests/responsive-browser.mjs --captures` con desarrollo local | **6/6 anchos (320/360/390/768/1024/1440 px)** sin desbordamiento; filtros combinados, participantes separados, etiquetas/foco Tab, historial vacío, fuente/catálogo ausentes, recuperación del filtro y 0 APIs/0 excepciones. |
| HTTP local en producción (build final) | `/dev/capturas` devuelve **404**, sin nombres de fixtures en la respuesta ni en los bundles JavaScript cliente. |
| `git diff --check` | Correcto. No se modificaron backend, DB, reglas, manifiestos, lockfile ni autenticación en esta tarea. |

Chrome headless local; fixtures identificados como ficticios. Informes ignorados por git: `.data/responsive-audit/after.json` y `captures.json`. Se inspeccionaron `captures-320.png` y `captures-1440.png`. El test espera hidratación antes de emitir cambios sintéticos sobre el HTML prerenderizado; no necesita marcadores de prueba en la aplicación. Servidores locales detenidos al finalizar.

### Bloqueos y pendientes

- **Integración real bloqueada:** acordar API de lectura del historial por Locke/jugador, permisos, paginación/actualizaciones, identidad persistente de encuentro/individuo y contexto de partida/ROM. Debe conservar registros fuera del equipo, en cajas y después de evolución/muerte; la instantánea actual no garantiza esto.
- **Catálogo bloqueado:** fuente verificada de ubicaciones/encuentros de la versión ROM y relación con la ubicación/nivel originales. Acordar regalos, huevos, fósiles, intercambios y zonas compartidas con el responsable; no inventar equivalencias ni cambiar reglas Nuzlocke.
- **Registro manual bloqueado:** requiere contrato de escritura y permisos explícitos para encuentros fallidos. No hay formulario de creación ni persistencia falsa; su implementación y cualquier cambio de backend requieren autorización independiente.
- Pendientes validación con datos aprobados del lector/backend, accesibilidad con lector de pantalla y dispositivos Android/iOS físicos. Las pruebas verifican frontend y aislamiento del prototipo, no persistencia ni exactitud ROM.
- Fase 6 permanece **parcial/bloqueada en integración**. No avanzar a funciones sociales ni a otras tareas.

## Comunidad y foro — Fase 9 (2026-12-08)

### Alcance y decisiones

- Tarea autorizada expresamente: **Comunidad y foro**. Se consultaron AGENTS.md, este registro y únicamente la sección Fase 9 «Comunidad y búsqueda de compañeros» del adjunto previamente autorizado. `FRONTEND_ROADMAP.md` continúa ausente. No se implementaron reacciones, Discord, footer ni otras fases.
- Primera entrega de esa sección: vista ligera en inicio, reutilizando el listado de Nuzlockes abiertos, estilos `card`/`lockes`, controles nativos, StateMessage y el flujo existente de solicitar/cancelar. Búsqueda de jugadores, invitaciones, creación y foro privado se conservan; no se creó otro canal SSE ni una consulta nueva de datos de comunidad.
- Cada grupo muestra creador, capacidad/ocupación, plazas disponibles, modo Serio/Flexible y vidas del payload real. Filtros combinables por capacidad y modo, limpieza y páginas de seis filas. Al cambiar filtros se vuelve a la primera página; si desaparecen resultados se limita la página al rango válido. Estados de carga, error con reintento, lista vacía y filtro sin coincidencias explícitos.
- Solicitudes/cancelaciones usan las acciones existentes `request`/`decline` y refrescan la lista desde servidor. Durante acción y refresco se deshabilitan los botones, con guardia inmediata para doble clic; no se simula éxito optimista. Grupos completos impiden nuevas solicitudes, pero permiten cancelar las ya enviadas. Los errores de acción se mantienen en el aviso compartido del inicio y permiten reintentar.
- Se pasa **solo `lists.open` de `/api/lockes`**, sin mezclar los Nuzlockes propios o invitaciones en los grupos a descubrir ni consultar equipos/eventos privados. El contrato actual requiere sesión, excluye grupos de los que ya se es miembro e invitaciones pendientes y limita a **30 grupos abiertos**, ordenados por creación. No existe un campo nuevo público/privado ni se presenta el filtro visual como control de permisos.
- Paginación y filtros **locales sobre esos 30 registros como máximo**: no envían parámetros no soportados ni descargan todos los Lockes. No garantizan búsqueda global. La lista de usuarios de People conserva su contrato y búsqueda actuales; no se añadió otra descarga ni se amplió su alcance.
- El foro privado de eventos mantiene su autorización por membresía, historial, exportación y canal central. No se reutilizó `locke_events` como publicaciones públicas. La UI informa de que el foro general todavía no está disponible; no hay publicaciones, contactos ficticios ni persistencia de desarrollo en producción.

### Archivos de esta tarea

| Archivos | Cambio |
| --- | --- |
| `src/app/community.ts` (nuevo) | Selección de grupos abiertos, filtros y paginación visual puros; reutiliza Locke sin ampliar API. |
| `src/app/community-groups.tsx` (nuevo) | Vista responsive, disponibilidad, estados, filtros, navegación y acciones existentes. |
| `src/app/home.tsx` | Sustituye el listado abierto por el componente y espera el refresco para mantener bloqueada la acción pendiente. |
| `src/app/globals.css` | Cuatro reglas acotadas: filtros en dos columnas/una en móvil y espaciado de navegación. |
| `tests/frontend-runtime.test.mjs` | Cuatro pruebas nuevas de filtros, páginas, estados, grupos completos y escape HTML. |
| `tests/responsive-browser.mjs` | Amplía las APIs interceptadas y verifica comunidad con datos sintéticos solo en pruebas. |
| `docs/FRONTEND_PROGRESS.md` | Progreso, resultados y límites de integración. |

### Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run lint` | Correcto, exit 0. |
| `node node_modules/typescript/bin/tsc --noEmit` | Correcto, exit 0. |
| `npm.cmd run build` | Correcto, exit 0, mismas rutas y dependencias. TypeScript también comprobado en build. |
| `node --test tests/frontend-runtime.test.mjs` | **42/42 correctas**: 38 anteriores y 4 nuevas. |
| `node tests/responsive-browser.mjs` con producción local | **66/66 combinaciones sin desbordamiento global**: 60 anteriores y comunidad a 320/360/390/768/1024/1440 px; 0 excepciones no capturadas. |
| `git diff --check` | Correcto. Sin cambios en backend, DB, autenticación, reglas, manifiestos o lockfile. |

Lógica/render: excluye en curso/finalizados, no muta origen, combina filtros y limita páginas, distingue carga/error/vacío, escapa texto sin HTML arbitrario y permite cancelar en un grupo completo. Navegador: datos de trece grupos ficticios, tres páginas, filtros sin API adicionales, navegación por teclado, solicitar/cancelar y recarga, un solo POST ante doble clic, bloqueo por capacidad, errores sin éxito falso y reintento tanto de acción como de carga. Se conservaron las comprobaciones anteriores de foro, ficha, comparador y responsive. Sin DB de producción ni registros reales.

Chrome/158.0.8127.108 headless, producción local en puerto 3100. Informe `.data/responsive-audit/after.json`; inspección visual de `community-320.png` y `community-1440.png` en esa carpeta ignorada por git. Servidor de comprobación detenido al finalizar. No equivale a pruebas en Android/iOS físicos, lector de pantalla o servicios reales.

### Bloqueos y pendientes

- **Foro general bloqueado:** no existe contrato de publicaciones/categorías, persistencia, edición/borrado propios ni reportes. Acordar permisos, rate limits, moderación y sanitización con backend antes de habilitar escritura o contenidos comunitarios. Comentarios requieren aprobación; no construir chat privado/bot.
- **Búsqueda global pendiente:** la API actual no ofrece filtros/cursor/total del catálogo de grupos ni búsqueda/paginación de usuarios. Acordarlos sin cambiar backend en esta entrega; el contador de grupos se refiere solo a los recibidos, no al total del servidor.
- **Privacidad/perfiles pendientes:** estado voluntario buscando grupo, contacto autorizado, visibilidad pública/privada y sus permisos necesitan contrato y persistencia. No se deducen de presencia, modo de juego ni estado abierto/cerrado.
- Primera entrega de comunidad utilizable con contratos actuales; aceptación del foro general y funciones globales permanece pendiente. Validar con entorno de pruebas aprobado y dispositivos reales. No avanzar automáticamente a otras tareas.

## Eventos, perfiles y Discord — Fases 7–8 (2026-12-08)

### Alcance y decisiones

- Se consultaron AGENTS.md, este registro y únicamente las secciones Fases 7–8 del adjunto previamente autorizado: filtros/reacciones del foro y perfiles/Discord. `FRONTEND_ROADMAP.md` continúa ausente. Se preservaron los cambios pendientes de Comunidad y foro; no se amplió esa tarea.
- Comprobado: el endpoint de eventos es de lectura e historial; no existen contratos de reacciones. `/api/me` solo permite modificar entrenador/color y reclamar desbloqueos: no hay bio, contacto/visibilidad, estado buscando grupo, OAuth ni configuración de webhook. No se añadieron campos supuestos a User/Me/Player o a los payloads HTTP/SSE.
- Foro: filtros combinables por identidad del participante (incluye participantes históricos y eventos sin participante), tipo y texto de `eventText`, con limpieza. Búsqueda sin distinguir mayúsculas/tildes. Se conserva el orden recibido; no se transforma el historial ni el texto compartido con exportación.
- La interfaz aclara que filtra **solo eventos cargados**, mostrando coincidencias/cargados y manteniendo el total del servidor aparte. Los tipos desconocidos continúan seleccionables. Un filtro sin coincidencias conserva «Ver eventos anteriores»; su cursor sigue siendo el primer evento **sin filtrar**, evitando omitir páginas. No se agregaron consultas por filtro ni una búsqueda global no soportada.
- Scroll: el seguimiento del último evento depende del último **visible**, conservando el comportamiento de seguir novedades cuando ya se está abajo. Leer mensajes antiguos no desplaza al fondo al recibir otro; un evento excluido no mueve el scroll. Se conserva la restauración al cargar anteriores y el único canal central del Locke. Región de historial enfocable y controles etiquetados, en tres columnas desktop/apilados móvil.
- Perfil: se conserva CharacterSetup, colores, entrenadores, premios y sesiones. Un desplegable «Perfil social y Discord» en inicio recibe `profile=null` e informa de su indisponibilidad. No se ofrece guardar campos no soportados ni se exponen contactos en People sin autorización del servidor.
- `SocialProfileData` es un **modelo visual propuesto**, no un contrato HTTP: bio y búsqueda de grupo nullable; contacto no compartido o compartido; usuario manual siempre «No verificado» y estados OAuth vinculado/no vinculado/error explícitos. El componente debe recibir únicamente datos autorizados; ocultar en UI no constituye control de privacidad. No muestra/copiar contactos no compartidos ni usuarios de vínculos OAuth ausentes/fallidos. Texto renderizado con escape de React; sin HTML arbitrario.
- Copiar usuario usa Clipboard con confirmación y alternativa de selección manual si falla el permiso. No se generan enlaces de OAuth, se verifica la existencia del usuario ni se guardan tokens/secretos en el cliente.
- `/dev/perfiles` permite revisar un **borrador temporal de desarrollo** con bio corta, Discord opcional, contacto compartido/no compartido y búsqueda de grupo. Límites de 160/80 caracteres son propuestas visuales, no validaciones del backend. Escenarios de vinculación artificiales en fixtures de tests, importados desde servidor tras comprobar NODE_ENV. Banner de datos ficticios, sin botón Guardar, peticiones ni localStorage; recargar descarta el borrador. Producción responde 404 y no incluye los fixtures en bundles cliente.
- No se implementaron reacciones ficticias ni nuevas persistencias. La configuración de avisos/webhooks requería aprobación y API protegida; no se construyó en esta entrega ni se hicieron envíos a Discord.

### Archivos de esta tarea

| Archivos | Cambio |
| --- | --- |
| `src/app/forum-filters.ts` (nuevo) | Filtros puros de los eventos existentes y etiquetas de tipos. |
| `src/app/locke/[id]/forum.tsx` | Controles, resultados, región accesible y seguimiento del último evento visible; fuente/cursor originales conservados. |
| `src/app/social-profile.tsx` (nuevo) | Presentación nullable de perfil/contacto y copia con manejo de error. |
| `src/app/home.tsx` | Desplegable social sin datos ni API nuevos; conserva los cambios previos de comunidad. |
| `src/app/dev/perfiles/page.tsx`, `preview.tsx` (nuevos) | Borrador y estados de prueba, disponibles solo en desarrollo. |
| `tests/fixtures/social-profile.ts` (nuevo) | Perfiles/estados de vinculación artificiales, sin cuentas/tokens reales. |
| `src/app/globals.css` | Reglas acotadas de filtros, desplegable/bio y borrador de desarrollo. |
| `tests/frontend-runtime.test.mjs`, `tests/responsive-browser.mjs` | Cinco casos nuevos de lógica/render; historial/scroll y modo `--profiles` del navegador. |
| `docs/FRONTEND_PROGRESS.md` | Decisiones, evidencia, bloqueos y límites de validación. |

### Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run lint` | Correcto, exit 0. |
| `node node_modules/typescript/bin/tsc --noEmit` | Correcto, exit 0. |
| `npm.cmd run build` | Correcto, exit 0; incluye `/dev/perfiles` con bloqueo por entorno y sin dependencias nuevas. |
| `node --test tests/frontend-runtime.test.mjs` | **47/47 correctas**: 42 anteriores y 5 nuevas. |
| `node tests/responsive-browser.mjs` con producción local | **72/72 combinaciones sin desbordamiento**: 66 previas y eventos en seis anchos; 0 excepciones no capturadas. |
| `node tests/responsive-browser.mjs --profiles` con desarrollo local | **6/6 anchos** sin desbordamiento; 0 APIs y 0 excepciones. |
| Producción local `/dev/perfiles` | **HTTP 404**; fixture de cuenta vinculada ausente en HTML y bundles JavaScript cliente. |
| `git diff --check` | Correcto; backend, DB, autenticación, reglas, manifiestos y lockfile sin cambios. |

Lógica/render: IDs con alias repetidos, eventos de sistema, combinación de filtros, tildes/mayúsculas, referencias/orden de origen, tipos futuros y texto de exportación intacto; contacto no compartido omitido, manual sin verificación, estados sociales ausentes/fallidos y escape HTML.

Chrome/158.0.8127.108 headless a 320/360/390/768/1024/1440 px. Eventos: página de 50 sobre 90, filtro sin resultados que carga anteriores con cursor 41 y recupera los 90 al limpiar; texto filtrado correcto, lectura a scroll 150 preservada al entrar el evento 91 y posición estable tras el 92 excluido. Se conservaron ficha, comparador, comunidad y comprobaciones previas. Abrir el desplegable social en producción no añade APIs ni formularios falsos.

Prototipo: escritura del borrador, contacto inicialmente no compartido, alternar visibilidad/búsqueda, estados OAuth sintéticos y rechazo a HTML. Clipboard se sustituyó únicamente en test para comprobar éxito/error sin escribir el portapapeles real. Recargar borra cambios; no se probó OAuth real. Informes ignorados `.data/responsive-audit/after.json` y `profiles.json`; inspección visual de `events-{320,1440}.png` y `profiles-{320,1440}.png`. APIs interceptadas en localhost, sin DB de producción. Servidores de comprobación detenidos al finalizar.

### Bloqueos y pendientes

- **Reacciones:** acordar catálogo, API de lectura agrupada por página, escritura autenticada, unicidad evento/usuario/emoji, eliminación con evento y actualización SSE en el canal existente; permisos de finalizados. Sin ello no se acredita sincronización entre usuarios ni se habilitan controles optimistas/rollback de producción.
- **Perfil real:** faltan lectura/escritura, validación, persistencia y privacidad de bio, Discord y búsqueda de grupo. El servidor debe excluir los campos no autorizados de HTTP/SSE y devolver solo los contactos permitidos a People. La visibilidad del prototipo no protege datos enviados por servidor.
- **Discord:** OAuth, verificación, vinculación/desvinculación y errores pertenecen al responsable de autenticación/backend. No afirmar vínculo a partir de texto manual. Avisos por Locke, selección de acontecimientos y prueba de conexión requieren aprobación separada y endpoints protegidos; los webhooks y sus envíos quedan en servidor, sin devolver URLs secretas tras configurar.
- **Búsqueda global:** filtros/paginación de eventos desde servidor pendientes; el frontend no consulta páginas adicionales automáticamente al filtrar. Conservar controles actuales hasta acordar ese contrato.
- Pendientes lector de pantalla, Android/iOS físicos, Clipboard nativo, OAuth/reacciones y persistencia con un entorno de pruebas aprobado. No hay mediciones de rendimiento ni pruebas de servicios reales inventadas. Entrega **parcial por dependencias de backend**, sin avance a otras tareas.
