import { sql } from "./db";
import { addEvent } from "./events";
import { GYMS } from "./quadra";
import { counted } from "./score";

// Medallas nuevas del guardado: cada una es su gimnasio vencido. Sin muertes si no hubo ninguna desde el hito anterior.
export async function applyBadges(lockeId: number, userId: number, value: number) {
  const [row] = await sql<{ badges: number }>("SELECT badges FROM locke_members WHERE locke_id = $1 AND user_id = $2", [lockeId, userId]);
  if (!row || row.badges === value) return;
  await sql("UPDATE locke_members SET badges = $3 WHERE locke_id = $1 AND user_id = $2", [lockeId, userId, value]);
  const gained = GYMS.map((g, i) => ({ g, i })).filter(({ i }) => (value & (1 << i)) && !(row.badges & (1 << i)));
  for (const { g, i } of gained) {
    const [{ clean }] = await sql<{ clean: boolean }>(
      `SELECT NOT EXISTS (
         SELECT 1 FROM deaths d JOIN lockes l ON l.id = d.locke_id WHERE ${counted("$1")} AND d.user_id = $2
         AND d.received_at > COALESCE((SELECT max(at) FROM locke_progress WHERE locke_id = $1 AND user_id = $2 AND milestone LIKE 'gym%'), l.started_at)
       ) AS clean`,
      [lockeId, userId],
    );
    const added = await sql(
      "INSERT INTO locke_progress (locke_id, user_id, milestone, clean, source) VALUES ($1, $2, $3, $4, 'auto') ON CONFLICT DO NOTHING RETURNING milestone",
      [lockeId, userId, g.id, clean],
    );
    if (added.length) await addEvent(lockeId, userId, "milestone", { milestone: g.id, gym: i + 1, clean, auto: true });
  }
}

// Al empezar el Nuzlocke: las medallas de los guardados subidos antes cuentan sin esperar a que se vuelva a guardar.
export async function applySavedBadges(lockeId: number) {
  const rows = await sql<{ user_id: number; badges: number }>(
    "SELECT user_id, badges FROM locke_teams WHERE locke_id = $1 AND badges IS NOT NULL", [lockeId]);
  for (const r of rows) await applyBadges(lockeId, r.user_id, r.badges);
}
