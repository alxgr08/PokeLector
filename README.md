# PokeLector · Nuzlockes en tiempo real

**[Abrir la web](https://poke-lector.vercel.app)**

El **Nuzlocke** es una forma exigente de jugar Pokémon: cuando un Pokémon se debilita, cuenta como muerto y queda fuera del juego. Hacerlo en grupo es muy entretenido, pero anotar las bajas de cada jugador, las vidas que le quedan y quién lidera la competencia termina casi siempre en un Excel caótico.

Esta plataforma se encarga de eso. Cada participante juega en el emulador melonDS con **PokeLector** en segundo plano; en cuanto pierde un Pokémon, la baja se publica **en ese mismo momento** en la web y todo el grupo la ve, sin registrar nada a mano.

## Funciones

- **Armar tu propio Nuzlocke** e invitar a otros por su nick, o sumarte a uno que esté abierto.
- **Seguir las bajas en tiempo real** de cada participante: qué Pokémon cayó, cuándo y de quién era.
- **Revisar el equipo actual** de cada jugador y exportarlo para Showdown.
- **Consultar la tabla de posiciones**: se suman puntos por progresar en la historia, derrotar gimnasios, ganar duelos entre jugadores y cumplir logros; cada baja descuenta.
- **Definir las reglas**: un modo estricto, donde no hay vuelta atrás, o uno más relajado, en el que el creador puede recuperar una vida.
- **Hablar en el foro** de cada reto y **votar su cierre** cuando el grupo lo considere.

## Cómo funciona

1. Cada jugador conecta PokeLector con su cuenta.
2. Durante la partida, PokeLector reconoce cuándo muere un Pokémon y lo reporta.
3. La web lo refleja para todos al instante. Si se pierde la conexión, la baja queda guardada y se envía más tarde, sin repetirse.

## Tecnologías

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
