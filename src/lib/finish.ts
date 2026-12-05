// Final del Nuzlocke: el creador lo propone, todos los jugadores votan y, si todos dicen que sí, termina.
// Gana quien tenga más puntos en la clasificación y recibe el derecho a elegir una versión campeón.
import { sql } from "./db";
import { addEvent } from "./events";
import type { LockeRow } from "./lockes";
import { standings } from "./score";

export async function finishVotes(lockeId: number) {
  return sql<{ userId: number; vote: boolean }>('SELECT user_id AS "userId", vote FROM locke_finish_votes WHERE locke_id = $1', [lockeId]);
}

async function clear(lockeId: number) {
  await sql("UPDATE lockes SET finish_requested_at = NULL WHERE id = $1", [lockeId]);
  await sql("DELETE FROM locke_finish_votes WHERE locke_id = $1", [lockeId]);
}

export async function finishAction(locke: LockeRow, userId: number, owner: boolean, action: string, yes: unknown): Promise<string | null> {
  if (locke.status !== "closed") return "Solo se puede finalizar un Nuzlocke en curso.";
  switch (action) {
    case "finish_request": {
      if (!owner) return "Solo el creador puede proponer el final.";
      if (locke.finish_requested_at) return "Ya hay una votación abierta.";
      await sql("UPDATE lockes SET finish_requested_at = now() WHERE id = $1", [locke.id]);
      await sql("DELETE FROM locke_finish_votes WHERE locke_id = $1", [locke.id]);
      await sql("INSERT INTO locke_finish_votes (locke_id, user_id, vote) VALUES ($1, $2, TRUE)", [locke.id, userId]);
      await addEvent(locke.id, userId, "finish_request");
      return settle(locke, userId);
    }
    case "finish_cancel": {
      if (!owner) return "Solo el creador puede cancelar la votación.";
      if (!locke.finish_requested_at) return null;
      await clear(locke.id);
      await addEvent(locke.id, userId, "finish_cancel");
      return null;
    }
    case "finish_vote": {
      if (!locke.finish_requested_at) return "No hay ninguna votación abierta.";
      // Basta un «no» para seguir jugando; el creador puede volver a proponerlo.
      if (yes !== true) {
        await clear(locke.id);
        await addEvent(locke.id, userId, "finish_rejected");
        return null;
      }
      await sql(
        "INSERT INTO locke_finish_votes (locke_id, user_id, vote) VALUES ($1, $2, TRUE) ON CONFLICT (locke_id, user_id) DO UPDATE SET vote = TRUE",
        [locke.id, userId],
      );
      return settle(locke, userId);
    }
  }
  return "Acción desconocida.";
}

// Termina cuando todos los miembros votaron que sí.
async function settle(locke: LockeRow, userId: number): Promise<null> {
  const [{ missing }] = await sql<{ missing: number }>(
    `SELECT count(*)::int AS missing FROM locke_members m
     WHERE m.locke_id = $1 AND NOT EXISTS (SELECT 1 FROM locke_finish_votes v WHERE v.locke_id = m.locke_id AND v.user_id = m.user_id AND v.vote)`,
    [locke.id],
  );
  if (missing > 0) return null;
  const { players } = await standings(locke);
  const pool = players.some((p) => p.status === "activo") ? players.filter((p) => p.status === "activo") : players;
  const best = Math.max(...pool.map((p) => p.total));
  const winners = pool.filter((p) => p.total === best);
  // Solo una petición puede cerrar el Nuzlocke: así el premio se entrega una vez.
  const done = await sql(
    "UPDATE lockes SET status = 'finished', finished_at = now(), finish_requested_at = NULL, winners = $2 WHERE id = $1 AND status = 'closed' RETURNING id",
    [locke.id, JSON.stringify(winners.map((w) => w.id))],
  );
  if (!done.length) return null;
  for (const w of winners) await sql("UPDATE users SET champion_credits = champion_credits + 1 WHERE id = $1", [w.id]);
  await addEvent(locke.id, userId, "finish", { winners: winners.map((w) => w.nick), points: best });
  return null;
}
