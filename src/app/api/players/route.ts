import { currentUser, fail, json } from "@/lib/auth";
import { sql } from "@/lib/db";

// En línea: la web le ha visto en los últimos 2 minutos. En partida: PokeLector envió algo en los últimos 5.
const ONLINE = "interval '2 minutes'";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  await touch(user.id);
  const players = await sql(
    `SELECT u.id, u.nick, u.trainer, u.color, u.seen_at AS "seenAt",
       COALESCE(u.seen_at > now() - ${ONLINE}, FALSE) AS online,
       EXISTS (SELECT 1 FROM devices d WHERE d.user_id = u.id AND d.last_seen > now() - interval '5 minutes') AS "inGame"
     FROM users u WHERE u.trainer IS NOT NULL
     ORDER BY (u.seen_at > now() - ${ONLINE}) DESC NULLS LAST, lower(u.nick) LIMIT 500`,
  );
  return json({ players });
}

// Latido de la página abierta: mantiene al jugador en línea.
export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  await touch(user.id);
  return json({ ok: true });
}

// Solo escribe si pasaron 30 s, para no cargar la base de datos.
function touch(id: number) {
  return sql("UPDATE users SET seen_at = now() WHERE id = $1 AND (seen_at IS NULL OR seen_at < now() - interval '30 seconds')", [id]);
}
