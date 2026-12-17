# PokeLector · Nuzlockes en tiempo real

**[Ver la web en vivo →](https://poke-lector.vercel.app)**

Un **Nuzlocke** es un reto de Pokémon con reglas duras: si un Pokémon se debilita, se considera muerto y ya no puedes usarlo. Jugarlo con amigos es divertido, pero llevar la cuenta de quién perdió qué, cuántas vidas le quedan a cada uno y quién va ganando suele terminar en una hoja de cálculo desordenada.

Esta web lo resuelve. Cada jugador juega en su emulador (melonDS) con el programa **PokeLector** abierto: cuando uno de sus Pokémon cae, la muerte aparece **al instante** en la web para todo el grupo, sin que nadie tenga que anotarla.

## Qué puedes hacer

- **Crear un Nuzlocke** e invitar a tus amigos por su nick, o unirte a uno abierto.
- **Ver las muertes en vivo** de todos los jugadores, con el Pokémon, la hora y quién fue.
- **Ver el equipo actual** de cada jugador y exportarlo en formato Showdown.
- **Seguir la clasificación**: los puntos se ganan avanzando en el juego, venciendo gimnasios, ganando combates entre jugadores y logrando retos; cada muerte resta.
- **Elegir el modo de juego**: uno serio (lo que muere, muere) o uno más flexible, donde el creador puede devolver una vida.
- **Conversar en el foro** del reto y **votar para finalizarlo** cuando el grupo decida.

## Cómo funciona, en simple

1. El jugador vincula PokeLector con su cuenta de la web.
2. Mientras juega, PokeLector detecta cuando un Pokémon muere y lo envía.
3. La web lo muestra a todos al momento. Si se corta la conexión, la muerte se guarda y se envía después, sin duplicarse.

## Hecho con

Next.js · TypeScript · PostgreSQL (Neon) · Ably para el tiempo real · desplegado en Vercel.

<details>
<summary><b>Para desarrolladores: ejecutarlo en local y desplegarlo</b></summary>

### Local

```powershell
npm install
$env:ADMIN_NICK="ALX"; npm run dev
```

Sin `DATABASE_URL` usa una base PGlite local en `.data/`.

### Despliegue en Vercel

1. Importa el repositorio en Vercel.
2. **Storage → Create Database → Neon** y rellena `DATABASE_URL`.
3. Añade `SESSION_SECRET` (aleatoria) y `ADMIN_NICK`. Para avisos al instante, añade `ABLY_API_KEY` (clave con permisos *publish* y *subscribe*). Sin ella, la web se actualiza al abrirla, al volver a la pestaña o con el botón **Actualizar**.
4. Despliega y registra primero el nick de administrador.
5. En PokeLector: **Monitor de muertes → Cuenta web**, con la dirección de la web, el nick y la contraseña.

</details>
