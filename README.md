# Creador de Nuzlocke Pokémon

Web de muertes en tiempo real para PokeLector. Next.js en Vercel + Neon Postgres + Ably (opcional). No necesita Render.

## Arquitectura

- **PokeLector (Windows)** detecta la muerte, la guarda en una cola local y la envía con `POST /api/deaths`
  usando el token que obtiene al vincular la cuenta (`POST /api/device/link`). Cada muerte lleva un `eventId`,
  así que los reintentos no la duplican.
- **Vercel** sirve la web y la API (funciones serverless).
- **Neon** guarda usuarios, programas vinculados y muertes.
- La web **no consulta sola**: carga los datos al abrirla. Cuando llega una muerte, el servidor la publica en
  Ably y el navegador la recibe al instante por SSE, sin tocar Vercel ni la base de datos. Con la web cerrada
  o sin muertes, no se gasta nada.
- Sin `ABLY_API_KEY`, la web se actualiza al abrirla, al volver a la pestaña o con el botón **Actualizar**.

## Local

```powershell
npm install
$env:ADMIN_NICK="ALX"; npm run dev
```

Sin `DATABASE_URL` usa una base PGlite en `.data/`.

## Despliegue en Vercel

1. Sube esta carpeta a un repositorio de GitHub e impórtalo en Vercel.
2. En el proyecto: **Storage → Create Database → Neon**. Rellena `DATABASE_URL`.
3. En **Settings → Environment Variables** añade `SESSION_SECRET` (aleatoria) y `ADMIN_NICK`.
   Para avisos al instante, crea una app gratis en ably.com y añade su clave como `ABLY_API_KEY`
   (API Keys → la clave con permisos *publish* y *subscribe*).
4. Despliega y registra primero el nick de administrador.
5. En PokeLector: **Monitor de muertes → Cuenta web**, con la dirección de la web, el nick y la contraseña.
