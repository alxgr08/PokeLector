import { deviceUser, fail, json, readBody } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deviceLocke } from "@/lib/lockes";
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
    slot: int(p?.slot), nickname: text(p?.nickname, 24), species: int(p?.species), speciesName: text(p?.speciesName, 24),
    level: int(p?.level), down: p?.down === true,
  }));
  const [row] = await sql<{ live_at: string }>(
    `INSERT INTO locke_teams (locke_id, user_id, live_party, live_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (locke_id, user_id) DO UPDATE SET live_party = $3, live_at = now() RETURNING live_at`,
    [locke.id, user.id, JSON.stringify(party)],
  );
  await publish(lockeChannel(locke.id), "team", { userId: user.id, live: party, liveAt: row.live_at });
  return json({ ok: true });
}
