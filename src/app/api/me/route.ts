import { champions, checkCharacter, claimChampion, currentUser, fail, json, readBody, updateCharacter } from "@/lib/auth";
import { isChampion } from "@/lib/character";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const [[device], [deaths], activity, champion] = await Promise.all([
    sql<{ devices: number; last_seen: string | null }>("SELECT count(*)::int AS devices, max(last_seen) AS last_seen FROM devices WHERE user_id = $1", [user.id]),
    sql<{ total: number }>("SELECT count(*)::int AS total FROM deaths WHERE user_id = $1", [user.id]),
    // Últimos movimientos del jugador en sus Nuzlockes.
    sql(
      `SELECT e.id, e.kind, e.data, e.created_at AS "at", e.user_id AS "userId", u.nick, u.trainer, u.color, l.id AS "lockeId", l.name AS "lockeName"
       FROM locke_events e JOIN lockes l ON l.id = e.locke_id JOIN users u ON u.id = e.user_id
       WHERE e.user_id = $1 ORDER BY e.id DESC LIMIT 15`,
      [user.id],
    ),
    champions(user.id),
  ]);
  return json({ user, deaths: deaths.total, device: { linked: device.devices > 0, lastSeen: device.last_seen }, activity, champion });
}

// Crear o cambiar el personaje: entrenador y color.
export async function PATCH(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  const body = await readBody(request);
  const mine = await champions(user.id);
  const trainer = body?.trainer;
  // claim: el jugador estrena aquí una de sus versiones campeón ganadas.
  if (typeof trainer === "string" && isChampion(trainer) && !mine.owned.includes(trainer) && body?.claim === true) {
    if (!(await claimChampion(user.id, trainer))) return fail("No te quedan versiones campeón por elegir: gana otro Nuzlocke.");
    mine.owned.push(trainer);
  }
  const problem = checkCharacter(trainer, body?.color, mine.owned);
  if (problem) return fail(problem);
  return json({ user: await updateCharacter(user.id, body!.trainer as string, body!.color as string) });
}

// Solo el administrador: borra sus muertes de prueba. Las de un Nuzlocke en curso no se tocan.
export async function DELETE(request: Request) {
  const user = await currentUser(request);
  if (!user) return fail("Sin sesión.", 401);
  if (!user.isAdmin) return fail("Solo el administrador puede reiniciar sus muertes.", 403);
  const removed = await sql(
    `DELETE FROM deaths d WHERE d.user_id = $1 AND NOT EXISTS (
       SELECT 1 FROM lockes l WHERE l.id = d.locke_id AND l.started_at IS NOT NULL AND d.received_at >= l.started_at)
     RETURNING d.id`,
    [user.id],
  );
  return json({ removed: removed.length });
}
