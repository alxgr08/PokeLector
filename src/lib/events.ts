// Historial del foro de cada Nuzlocke: entradas y salidas de la partida, muertes y cambios de jugadores.
// Cada evento se guarda una vez y se publica en el canal en vivo del Nuzlocke.
import { sql } from "./db";
import { lockeChannel, publish } from "./realtime";

export type EventKind = "game_join" | "game_leave" | "death" | "death_repeat" | "member_join" | "member_leave" | "start"
  | "draw" | "milestone" | "tournament" | "award" | "revive" | "life" | "life_lost" | "rules"
  | "finish_request" | "finish_cancel" | "finish_rejected" | "finish";

// Tope de eventos por Nuzlocke: al pasarlo se borran los más antiguos.
export const MAX_EVENTS = 5000;

const COLUMNS = `e.id, e.kind, e.data, e.created_at AS "at", e.user_id AS "userId", u.nick, u.trainer, u.color`;

export async function addEvent(lockeId: number, userId: number | null, kind: EventKind, data: Record<string, unknown> = {}) {
  const [event] = await sql(
    `WITH e AS (INSERT INTO locke_events (locke_id, user_id, kind, data) VALUES ($1, $2, $3, $4) RETURNING *)
     SELECT ${COLUMNS} FROM e LEFT JOIN users u ON u.id = e.user_id`,
    [lockeId, userId, kind, JSON.stringify(data)],
  );
  // Limpieza ocasional: una de cada 100 inserciones recorta el historial al tope.
  if (Number(event.id) % 100 === 0) {
    await sql(
      `DELETE FROM locke_events WHERE locke_id = $1 AND id <= (
         SELECT id FROM locke_events WHERE locke_id = $1 ORDER BY id DESC OFFSET $2 LIMIT 1)`,
      [lockeId, MAX_EVENTS],
    );
  }
  return { event, realtime: await publish(lockeChannel(lockeId), "event", event) };
}

// Eventos más recientes, de 50 en 50 hacia atrás. Con all, todo el historial para exportarlo.
export async function listEvents(lockeId: number, before: number | null, all = false) {
  const rows = await sql(
    `SELECT ${COLUMNS} FROM locke_events e LEFT JOIN users u ON u.id = e.user_id
     WHERE e.locke_id = $1 AND ($2::int IS NULL OR e.id < $2) ORDER BY e.id DESC LIMIT $3`,
    [lockeId, before, all ? MAX_EVENTS : 50],
  );
  const [{ total }] = await sql<{ total: number }>("SELECT count(*)::int AS total FROM locke_events WHERE locke_id = $1", [lockeId]);
  return { events: rows.reverse(), total, max: MAX_EVENTS };
}

export async function clearEvents(lockeId: number) {
  await sql("DELETE FROM locke_events WHERE locke_id = $1", [lockeId]);
}
