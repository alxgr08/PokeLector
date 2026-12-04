import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deviceLocke } from "@/lib/lockes";
import { addEvent } from "@/lib/events";
import { lockeChannel, publish } from "@/lib/realtime";

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.slice(0, max) : null);
const int = (value: unknown) => (Number.isInteger(value) ? (value as number) : 0);

// Equipo en vivo leído de la RAM: cambia al evolucionar, capturar, subir de nivel o debilitarse.
export async function POST(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Token del programa no válido.", 401);
  const body = await readBody(request);
  const locke = await deviceLocke(body?.lockeId, user.id);
  if (!locke) return fail("No eres miembro de ese Nuzlocke.", 403);
  if (!Array.isArray(body?.party)) return fail("Equipo no válido.");
  const party = body.party.slice(0, 6).map((p: Record<string, unknown>) => ({
    slot: int(p?.slot), pid: typeof p?.pid === "string" && /^[0-9a-f]{8}$/.test(p.pid) ? p.pid : null, nickname: text(p?.nickname, 24), species: int(p?.species), speciesName: text(p?.speciesName, 24),
    level: int(p?.level), down: p?.down === true,
  }));
  // Una sola fila por jugador: cada envío reemplaza al anterior. Al cerrar PokeLector llega con closed y queda fijo.
  const closed = body.closed === true;
  // Entra a la partida: primer equipo desde que cerró PokeLector, o tras horas sin noticias (cierre inesperado).
  const [before] = await sql<{ joined: boolean }>(
    "SELECT live_closed_at IS NOT NULL OR live_at IS NULL OR live_at < now() - interval '3 hours' AS joined FROM locke_teams WHERE locke_id = $1 AND user_id = $2",
    [locke.id, user.id],
  );
  const joined = !closed && (before?.joined ?? true);
  const [row] = await sql<{ live_at: string; live_closed_at: string | null }>(
    `INSERT INTO locke_teams (locke_id, user_id, live_party, live_at, live_closed_at) VALUES ($1, $2, $3, now(), CASE WHEN $4 THEN now() END)
     ON CONFLICT (locke_id, user_id) DO UPDATE SET live_party = $3, live_at = now(), live_closed_at = CASE WHEN $4 THEN now() END
     RETURNING live_at, live_closed_at`,
    [locke.id, user.id, JSON.stringify(party), closed],
  );
  await publish(lockeChannel(locke.id), "team", { userId: user.id, live: party, liveAt: row.live_at, liveClosedAt: row.live_closed_at });
  if (joined) await addEvent(locke.id, user.id, "game_join");
  if (closed) await addEvent(locke.id, user.id, "game_leave");
  return json({ ok: true });
}
