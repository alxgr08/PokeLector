import { currentUser, deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deviceLocke } from "@/lib/lockes";
import { lockeChannel, publish } from "@/lib/realtime";

function int(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

// PokeLector envía cada muerte con un eventId propio: los reintentos no la duplican.
export async function POST(request: Request) {
  const user = await deviceUser(request);
  if (!user) return fail("Programa no vinculado o token revocado.", 401);
  const body = await readBody(request);
  const eventId = typeof body?.eventId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(body.eventId) ? body.eventId : null;
  const nickname = typeof body?.nickname === "string" ? body.nickname.slice(0, 24) : null;
  const speciesName = typeof body?.speciesName === "string" && body.speciesName.trim() ? body.speciesName.trim().slice(0, 24) : null;
  const pid = typeof body?.pid === "string" && /^[0-9a-f]{8}$/i.test(body.pid) ? body.pid.toLowerCase() : null;
  const species = int(body?.species, 1, 2000), level = int(body?.level, 1, 100), slot = int(body?.slot, 1, 6);
  const time = typeof body?.time === "string" ? new Date(body.time) : null;
  if (!eventId || nickname === null || !pid || !species || !level || !slot || !time || Number.isNaN(time.getTime()))
    return fail("Datos de muerte inválidos.");
  // La muerte pertenece al Nuzlocke que el jugador eligió en PokeLector.
  const locke = await deviceLocke(body?.lockeId, user.id);
  if (!locke) return fail("Elige en PokeLector un Nuzlocke del que seas miembro.", 403);
  const rows = await sql(
    `INSERT INTO deaths (user_id, locke_id, event_id, nickname, species, species_name, level, slot, pid, died_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (event_id) DO NOTHING RETURNING id`,
    [user.id, locke.id, eventId, nickname, species, speciesName, level, slot, pid, time.toISOString()],
  );
  let realtime = rows.length === 0 ? "duplicate" : "Nuzlocke sin empezar";
  if (rows.length > 0 && locke.status === "closed") {
    const death = { id: rows[0].id, player: user.nick, nickname, species, speciesName, level, slot, diedAt: time.toISOString() };
    realtime = await publish(lockeChannel(locke.id), "death", death);
  }
  return json({ ok: true, duplicate: rows.length === 0, realtime });
}

// Todas las muertes: solo para el panel de administración.
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user?.isAdmin) return fail("Solo el administrador.", 403);
  const deaths = await sql(
    `SELECT d.id, u.nick AS player, d.nickname, d.species, d.species_name AS "speciesName", d.level, d.slot, d.died_at AS "diedAt"
     FROM deaths d JOIN users u ON u.id = d.user_id ORDER BY d.id DESC LIMIT 50`,
  );
  const [mine] = await sql<{ total: number }>("SELECT count(*)::int AS total FROM deaths WHERE user_id = $1", [user.id]);
  return json({ deaths, mine: mine.total });
}
